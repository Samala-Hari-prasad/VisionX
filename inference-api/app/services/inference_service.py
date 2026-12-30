"""Core inference service managing YOLO11, VideoProcessor, benchmarks, and metrics."""

import tempfile
from pathlib import Path
from typing import List, Optional

from app.config.settings import settings
from app.core.config import EngineConfig
from app.detection.detector import DetectionEngine
from app.detection.model_manager import ModelManager
from app.detection.video_processor import VideoProcessor
from app.evaluation.benchmark import InferenceBenchmark
from app.models.schemas import BenchmarkResult, DetectionResult, VideoDetectionResult
from app.preprocessing.image_processor import ImageProcessor
from app.schemas.responses import MetricsResponse, ModelSettingsUpdate
from app.services.kafka_producer import KafkaDetectionProducer


class InferenceService:
    """Orchestrates AI Engine inference, Kafka event publishing, and runtime telemetry."""

    def __init__(self) -> None:
        self.engine_config = EngineConfig(
            model_path=settings.model_path,
            onnx_model_path=settings.onnx_model_path,
            confidence_threshold=settings.confidence_threshold,
            image_size=settings.image_size,
            use_onnx=settings.use_onnx,
            device=settings.device,
            log_level=settings.log_level,
        )
        self.model_manager = ModelManager(self.engine_config)
        self.detector = DetectionEngine(self.model_manager, self.engine_config)
        self.video_processor = VideoProcessor(self.model_manager, self.engine_config)
        self.benchmark_runner = InferenceBenchmark(self.engine_config)
        self.kafka = KafkaDetectionProducer(
            brokers=settings.kafka_brokers,
            topic=settings.kafka_topic_detections,
            client_id=settings.kafka_client_id,
            enabled=settings.kafka_enabled,
        )

        self.total_requests: int = 0
        self.total_detections: int = 0
        self.total_objects_detected: int = 0
        self.latencies_ms: List[float] = []
        self.last_benchmarks: List[BenchmarkResult] = []

    def startup(self) -> None:
        """Initialize model weights and Kafka producer at service startup."""
        self.model_manager.initialize()
        self.kafka.connect()

    def shutdown(self) -> None:
        """Clean up resources on shutdown."""
        self.kafka.close()

    def detect_image_bytes(
        self,
        image_bytes: bytes,
        filename: str = "upload.jpg",
        conf: Optional[float] = None,
        imgsz: Optional[int] = None,
        use_onnx: Optional[bool] = None,
    ) -> DetectionResult:
        """Decode image bytes, run YOLO11 detection, record metrics, and emit Kafka event."""
        self.total_requests += 1
        image = ImageProcessor.load_from_bytes(image_bytes)
        result, _ = self.detector.detect_image(
            image=image,
            conf=conf,
            imgsz=imgsz,
            source=filename,
            include_annotated_image=True,
            use_onnx=use_onnx,
        )
        self._record_metrics(result.processing_time_ms, result.total_objects)
        self.kafka.publish_detection(result)
        return result

    def detect_video_bytes(
        self,
        video_bytes: bytes,
        filename: str = "upload.mp4",
        conf: Optional[float] = None,
        imgsz: Optional[int] = None,
        frame_stride: int = 2,
        max_frames: int = 120,
    ) -> VideoDetectionResult:
        """Save video temporarily, run ByteTrack tracking, clean up temp files, and emit Kafka event."""
        self.total_requests += 1
        suffix = Path(filename).suffix or ".mp4"
        with tempfile.TemporaryDirectory(prefix="visionx_vid_") as tmpdir:
            in_path = Path(tmpdir) / f"input{suffix}"
            in_path.write_bytes(video_bytes)
            result = self.video_processor.process_video(
                video_path=in_path,
                output_path=None,
                conf=conf,
                imgsz=imgsz,
                frame_stride=frame_stride,
                max_frames=max_frames,
            )
        self._record_metrics(result.processing_time_ms, sum(result.object_counts.values()))
        self.kafka.publish_video_detection(result)
        return result

    def update_settings(self, update: ModelSettingsUpdate) -> dict:
        """Update runtime inference parameters (confidence, image size, backend)."""
        if update.confidence_threshold is not None:
            self.engine_config.confidence_threshold = update.confidence_threshold
        if update.image_size is not None:
            self.engine_config.image_size = update.image_size
        if update.use_onnx is not None:
            self.engine_config.use_onnx = update.use_onnx
            if update.use_onnx:
                self.model_manager.load_onnx_model()
            else:
                self.model_manager.load_pytorch_model()
        return self.model_manager.get_model_info()

    def run_benchmark(self, runs: int = 10) -> List[BenchmarkResult]:
        """Run actual PyTorch vs ONNX inference benchmarks."""
        results = self.benchmark_runner.compare(runs=runs, warmup_runs=2)
        self.last_benchmarks = results
        return results

    def get_metrics(self) -> MetricsResponse:
        avg_lat = (
            round(sum(self.latencies_ms) / len(self.latencies_ms), 2)
            if self.latencies_ms
            else 0.0
        )
        avg_fps = round(1000.0 / avg_lat, 2) if avg_lat > 0 else 0.0
        return MetricsResponse(
            total_requests=self.total_requests,
            total_detections=self.total_detections,
            total_objects_detected=self.total_objects_detected,
            avg_latency_ms=avg_lat,
            avg_fps=avg_fps,
            active_backend=self.model_manager.active_backend,
            kafka_events_published=self.kafka.events_published,
            kafka_events_failed=self.kafka.events_failed,
            last_benchmarks=self.last_benchmarks,
        )

    def _record_metrics(self, latency_ms: float, object_count: int) -> None:
        self.total_detections += 1
        self.total_objects_detected += object_count
        self.latencies_ms.append(latency_ms)
        if len(self.latencies_ms) > 500:
            self.latencies_ms = self.latencies_ms[-500:]


inference_service = InferenceService()
