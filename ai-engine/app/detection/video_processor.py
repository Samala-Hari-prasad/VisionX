"""Video processing pipeline with frame extraction, ByteTrack tracking, and annotated export."""

import time
from pathlib import Path
from typing import Dict, List, Optional

import cv2

from app.core.config import EngineConfig
from app.core.logging import get_logger
from app.detection.model_manager import ModelManager
from app.models.schemas import FrameTrackingSummary, VideoDetectionResult
from app.preprocessing.image_processor import ImageProcessor
from app.tracking.tracker import ObjectTracker


class VideoProcessor:
    """Processes video files frame-by-frame with YOLO11 + ByteTrack object tracking."""

    def __init__(
        self,
        model_manager: Optional[ModelManager] = None,
        config: Optional[EngineConfig] = None,
    ) -> None:
        self.config = config or EngineConfig()
        self.model_manager = model_manager or ModelManager(self.config)
        self.logger = get_logger("visionx.video_processor", self.config.log_level)

    def process_video(
        self,
        video_path: str | Path,
        output_path: Optional[str | Path] = None,
        conf: Optional[float] = None,
        imgsz: Optional[int] = None,
        frame_stride: int = 1,
        max_frames: int = 300,
    ) -> VideoDetectionResult:
        """Run object detection & ByteTrack tracking across frames of a video file."""
        src = Path(video_path)
        if not src.exists():
            raise FileNotFoundError(f"Video file not found: {src}")

        cap = cv2.VideoCapture(str(src))
        if not cap.isOpened():
            raise ValueError(f"Unable to open video file: {src}")

        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 0
        video_fps = float(cap.get(cv2.CAP_PROP_FPS)) or 30.0
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

        writer = None
        out_path_str: Optional[str] = None
        if output_path is not None:
            out_file = Path(output_path)
            out_file.parent.mkdir(parents=True, exist_ok=True)
            fourcc = cv2.VideoWriter_fourcc(*"mp4v")
            out_fps = max(1.0, video_fps / max(1, frame_stride))
            writer = cv2.VideoWriter(str(out_file), fourcc, out_fps, (width, height))
            out_path_str = str(out_file)

        tracker = ObjectTracker(model_manager=self.model_manager, config=self.config)
        tracker.reset()

        frames_summary: List[FrameTrackingSummary] = []
        peak_counts: Dict[str, int] = {}
        cumulative_counts: Dict[str, int] = {}

        frame_idx = 0
        processed = 0
        start = time.perf_counter()

        try:
            while cap.isOpened() and processed < max_frames:
                ret, frame = cap.read()
                if not ret:
                    break

                if frame_idx % max(1, frame_stride) == 0:
                    objects = tracker.track_frame(frame, conf=conf, imgsz=imgsz)
                    counts = ImageProcessor.count_objects(objects)

                    for cname, cnt in counts.items():
                        peak_counts[cname] = max(peak_counts.get(cname, 0), cnt)
                        cumulative_counts[cname] = cumulative_counts.get(cname, 0) + cnt

                    if writer is not None:
                        annotated = ImageProcessor.draw_detections(frame, objects)
                        writer.write(annotated)

                    frames_summary.append(
                        FrameTrackingSummary(
                            frame_index=frame_idx,
                            timestamp_sec=round(frame_idx / video_fps, 3),
                            objects=objects,
                            object_counts=counts,
                        )
                    )
                    processed += 1

                frame_idx += 1
        finally:
            cap.release()
            if writer is not None:
                writer.release()

        elapsed_ms = max(0.01, (time.perf_counter() - start) * 1000.0)
        processing_fps = round((processed / elapsed_ms) * 1000.0, 2) if processed > 0 else 0.0
        unique_counts = tracker.get_unique_counts_by_class()
        final_counts = unique_counts if unique_counts else peak_counts

        return VideoDetectionResult(
            source=src.name,
            total_frames=total_frames or frame_idx,
            processed_frames=processed,
            video_fps=round(video_fps, 2),
            processing_fps=processing_fps,
            processing_time_ms=round(elapsed_ms, 2),
            unique_track_ids=sorted(tracker.seen_track_ids),
            object_counts=final_counts,
            peak_object_counts=peak_counts,
            frames=frames_summary,
            output_video_path=out_path_str,
            model_name=Path(self.config.model_path).name,
            backend="pytorch",
        )
