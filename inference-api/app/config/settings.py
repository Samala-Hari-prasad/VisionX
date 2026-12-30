"""Configuration for VisionX FastAPI Inference Service."""

import sys
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


# Ensure ai-engine is importable whether running from repo root or inference-api/
REPO_ROOT = Path(__file__).resolve().parents[3]
AI_ENGINE_DIR = REPO_ROOT / "ai-engine"
if str(AI_ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_ENGINE_DIR))


class APISettings(BaseSettings):
    """Runtime settings for the FastAPI inference service."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    inference_host: str = "0.0.0.0"
    inference_port: int = 8000
    max_upload_size_mb: int = 50
    cors_origins: List[str] = ["*"]

    kafka_enabled: bool = True
    kafka_brokers: str = "localhost:9092"
    kafka_topic_detections: str = "visionx-detection-events"
    kafka_client_id: str = "visionx-inference-producer"

    # AI Engine passthrough
    model_path: str = str(AI_ENGINE_DIR / "weights" / "yolo11n.pt")
    onnx_model_path: str = str(AI_ENGINE_DIR / "weights" / "yolo11n.onnx")
    confidence_threshold: float = 0.25
    image_size: int = 640
    use_onnx: bool = False
    device: str = "cpu"
    log_level: str = "INFO"


settings = APISettings()
