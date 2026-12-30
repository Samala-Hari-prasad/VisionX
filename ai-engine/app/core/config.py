"""Configuration settings for VisionX AI Engine."""

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class EngineConfig(BaseSettings):
    """Runtime configuration for YOLO11 detection, tracking, and ONNX inference."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    model_path: str = "ai-engine/weights/yolo11n.pt"
    onnx_model_path: str = "ai-engine/weights/yolo11n.onnx"
    confidence_threshold: float = 0.25
    iou_threshold: float = 0.45
    image_size: int = 640
    use_onnx: bool = False
    device: str = "cpu"
    warmup_runs: int = 2
    log_level: str = "INFO"

    def resolve_model_path(self) -> Path:
        """Return resolved Path for the PyTorch weights file."""
        return Path(self.model_path)

    def resolve_onnx_path(self) -> Path:
        """Return resolved Path for the ONNX weights file."""
        return Path(self.onnx_model_path)
