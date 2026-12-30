"""Model loading, lifecycle management, warm-up, and ONNX Runtime session support."""

import time
from pathlib import Path
from typing import Any, Dict, Optional

import numpy as np
from ultralytics import YOLO

from app.core.config import EngineConfig
from app.core.logging import get_logger

try:
    import onnxruntime as ort
except ImportError:  # pragma: no cover
    ort = None


COCO_CLASSES: Dict[int, str] = {
    0: "person", 1: "bicycle", 2: "car", 3: "motorcycle", 4: "airplane", 5: "bus",
    6: "train", 7: "truck", 8: "boat", 9: "traffic light", 10: "fire hydrant",
    11: "stop sign", 12: "parking meter", 13: "bench", 14: "bird", 15: "cat",
    16: "dog", 17: "horse", 18: "sheep", 19: "cow", 20: "elephant", 21: "bear",
    22: "zebra", 23: "giraffe", 24: "backpack", 25: "umbrella", 26: "handbag",
    27: "tie", 28: "suitcase", 29: "frisbee", 30: "skis", 31: "snowboard",
    32: "sports ball", 33: "kite", 34: "baseball bat", 35: "baseball glove",
    36: "skateboard", 37: "surfboard", 38: "tennis racket", 39: "bottle",
    40: "wine glass", 41: "cup", 42: "fork", 43: "knife", 44: "spoon",
    45: "bowl", 46: "banana", 47: "apple", 48: "sandwich", 49: "orange",
    50: "broccoli", 51: "carrot", 52: "hot dog", 53: "pizza", 54: "donut",
    55: "cake", 56: "chair", 57: "couch", 58: "potted plant", 59: "bed",
    60: "dining table", 61: "toilet", 62: "tv", 63: "laptop", 64: "mouse",
    65: "remote", 66: "keyboard", 67: "cell phone", 68: "microwave", 69: "oven",
    70: "toaster", 71: "sink", 72: "refrigerator", 73: "book", 74: "clock",
    75: "vase", 76: "scissors", 77: "teddy bear", 78: "hair drier", 79: "toothbrush",
}


class ModelManager:
    """Manages loading, warm-up, and metadata for YOLO11 PyTorch and ONNX models."""

    def __init__(self, config: Optional[EngineConfig] = None) -> None:
        self.config = config or EngineConfig()
        self.logger = get_logger("visionx.model_manager", self.config.log_level)
        self.yolo_model: Optional[YOLO] = None
        self.onnx_session: Optional[Any] = None
        self.onnx_input_name: Optional[str] = None
        self.class_names: Dict[int, str] = dict(COCO_CLASSES)
        self.active_backend: str = "pytorch"
        self.is_loaded: bool = False
        self.load_time_ms: float = 0.0

    def load_pytorch_model(self, model_path: Optional[str] = None) -> YOLO:
        """Load YOLO11 PyTorch weights; downloads automatically if missing."""
        target = model_path or self.config.model_path
        path_obj = Path(target)
        path_obj.parent.mkdir(parents=True, exist_ok=True)

        start = time.perf_counter()
        self.logger.info(f"Loading YOLO11 PyTorch model from: {target}")
        if path_obj.exists():
            self.yolo_model = YOLO(str(path_obj))
        else:
            # Ultralytics downloads standard weights like 'yolo11n.pt' automatically
            model_name = path_obj.name if path_obj.name.endswith(".pt") else "yolo11n.pt"
            self.logger.info(f"Weights not found locally; loading/downloading {model_name}")
            self.yolo_model = YOLO(model_name)
            # Save a copy to configured weights path if downloaded into cwd
            cwd_file = Path(model_name)
            if cwd_file.exists() and cwd_file.resolve() != path_obj.resolve():
                cwd_file.replace(path_obj)
                self.yolo_model = YOLO(str(path_obj))

        if hasattr(self.yolo_model, "names") and isinstance(self.yolo_model.names, dict):
            self.class_names = {int(k): str(v) for k, v in self.yolo_model.names.items()}

        self.load_time_ms = round((time.perf_counter() - start) * 1000, 2)
        self.active_backend = "pytorch"
        self.is_loaded = True
        self.logger.info(f"YOLO11 PyTorch model loaded in {self.load_time_ms} ms")
        return self.yolo_model

    def load_onnx_model(self, onnx_path: Optional[str] = None) -> Any:
        """Load ONNX Runtime InferenceSession with CPU fallback."""
        if ort is None:
            raise RuntimeError("onnxruntime is not installed in the current environment.")

        target = Path(onnx_path or self.config.onnx_model_path)
        if not target.exists():
            raise FileNotFoundError(f"ONNX model not found at: {target}")

        start = time.perf_counter()
        providers = ["CPUExecutionProvider"]
        available = ort.get_available_providers()
        if "CUDAExecutionProvider" in available and self.config.device != "cpu":
            providers = ["CUDAExecutionProvider", "CPUExecutionProvider"]

        self.onnx_session = ort.InferenceSession(str(target), providers=providers)
        self.onnx_input_name = self.onnx_session.get_inputs()[0].name
        self.load_time_ms = round((time.perf_counter() - start) * 1000, 2)
        self.active_backend = "onnx"
        self.is_loaded = True
        self.logger.info(
            f"ONNX Runtime session loaded ({providers[0]}) in {self.load_time_ms} ms"
        )
        return self.onnx_session

    def initialize(self) -> None:
        """Initialize configured model backend and perform warm-up."""
        if self.config.use_onnx and Path(self.config.onnx_model_path).exists() and ort is not None:
            self.load_onnx_model()
        else:
            self.load_pytorch_model()
        self.warmup(runs=self.config.warmup_runs)

    def warmup(self, runs: int = 2) -> None:
        """Run dummy inference passes to warm up model execution."""
        if not self.is_loaded or runs <= 0:
            return
        size = self.config.image_size
        dummy_img = np.zeros((size, size, 3), dtype=np.uint8)
        self.logger.info(f"Warming up {self.active_backend} model ({runs} runs)...")
        for _ in range(runs):
            if self.active_backend == "onnx" and self.onnx_session is not None:
                dummy_tensor = np.zeros((1, 3, size, size), dtype=np.float32)
                self.onnx_session.run(None, {self.onnx_input_name: dummy_tensor})
            elif self.yolo_model is not None:
                self.yolo_model.predict(
                    source=dummy_img,
                    imgsz=size,
                    conf=self.config.confidence_threshold,
                    verbose=False,
                    device=self.config.device,
                )
        self.logger.info("Model warm-up complete.")

    def get_model_info(self) -> Dict[str, Any]:
        """Return structured metadata about the active model."""
        return {
            "model_name": Path(
                self.config.onnx_model_path if self.active_backend == "onnx" else self.config.model_path
            ).name,
            "model_path": (
                self.config.onnx_model_path if self.active_backend == "onnx" else self.config.model_path
            ),
            "backend": self.active_backend,
            "is_loaded": self.is_loaded,
            "load_time_ms": self.load_time_ms,
            "image_size": self.config.image_size,
            "confidence_threshold": self.config.confidence_threshold,
            "iou_threshold": self.config.iou_threshold,
            "device": self.config.device,
            "num_classes": len(self.class_names),
            "onnx_available": ort is not None and Path(self.config.onnx_model_path).exists(),
            "classes": list(self.class_names.values()),
        }
