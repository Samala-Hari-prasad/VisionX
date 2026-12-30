"""Inference latency and FPS benchmarking for PyTorch vs ONNX Runtime."""

import time
from pathlib import Path
from typing import List, Optional

import numpy as np

from app.core.config import EngineConfig
from app.core.logging import get_logger
from app.detection.detector import DetectionEngine
from app.detection.model_manager import ModelManager, ort
from app.models.schemas import BenchmarkResult


class InferenceBenchmark:
    """Measures real inference latency and FPS across PyTorch and ONNX backends."""

    def __init__(self, config: Optional[EngineConfig] = None) -> None:
        self.config = config or EngineConfig()
        self.logger = get_logger("visionx.benchmark", self.config.log_level)

    def benchmark_backend(
        self,
        backend: str,
        runs: int = 10,
        warmup_runs: int = 3,
        image_size: Optional[int] = None,
    ) -> BenchmarkResult:
        """Benchmark either 'pytorch' or 'onnx' on synthetic RGB frames."""
        size = image_size or self.config.image_size
        manager = ModelManager(self.config)

        if backend == "onnx":
            if ort is None:
                raise RuntimeError("onnxruntime is not installed.")
            onnx_path = Path(self.config.onnx_model_path)
            if not onnx_path.exists():
                raise FileNotFoundError(f"ONNX model not found at {onnx_path}")
            manager.load_onnx_model(str(onnx_path))
            model_path = str(onnx_path)
            use_onnx = True
        else:
            manager.load_pytorch_model(self.config.model_path)
            model_path = self.config.model_path
            use_onnx = False

        engine = DetectionEngine(model_manager=manager, config=self.config)
        sample_img = np.random.randint(0, 255, (size, size, 3), dtype=np.uint8)

        for _ in range(warmup_runs):
            engine.detect_image(
                sample_img,
                imgsz=size,
                include_annotated_image=False,
                use_onnx=use_onnx,
            )

        latencies: List[float] = []
        for _ in range(runs):
            t0 = time.perf_counter()
            engine.detect_image(
                sample_img,
                imgsz=size,
                include_annotated_image=False,
                use_onnx=use_onnx,
            )
            latencies.append((time.perf_counter() - t0) * 1000.0)

        avg_ms = sum(latencies) / len(latencies)
        return BenchmarkResult(
            backend=backend,
            model_path=model_path,
            image_size=size,
            warmup_runs=warmup_runs,
            benchmark_runs=runs,
            avg_latency_ms=round(avg_ms, 2),
            min_latency_ms=round(min(latencies), 2),
            max_latency_ms=round(max(latencies), 2),
            fps=round(1000.0 / avg_ms, 2) if avg_ms > 0 else 0.0,
        )

    def compare(
        self,
        runs: int = 10,
        warmup_runs: int = 3,
        image_size: Optional[int] = None,
    ) -> List[BenchmarkResult]:
        """Run benchmarks for PyTorch and (if available) ONNX Runtime."""
        results: List[BenchmarkResult] = [
            self.benchmark_backend("pytorch", runs=runs, warmup_runs=warmup_runs, image_size=image_size)
        ]
        if ort is not None and Path(self.config.onnx_model_path).exists():
            results.append(
                self.benchmark_backend("onnx", runs=runs, warmup_runs=warmup_runs, image_size=image_size)
            )
        return results
