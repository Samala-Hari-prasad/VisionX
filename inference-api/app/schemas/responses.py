"""Pydantic response and request schemas for the FastAPI Inference Service."""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

from app.models.schemas import BenchmarkResult, DetectedObject, DetectionResult, VideoDetectionResult


class HealthResponse(BaseModel):
    status: str
    service: str = "visionx-inference-api"
    model_loaded: bool
    active_backend: str
    kafka_status: str
    kafka_brokers: str
    kafka_error: Optional[str] = None


class ModelSettingsUpdate(BaseModel):
    confidence_threshold: Optional[float] = Field(default=None, ge=0.05, le=0.95)
    image_size: Optional[int] = Field(default=None, ge=160, le=1280)
    use_onnx: Optional[bool] = None


class MetricsResponse(BaseModel):
    total_requests: int
    total_detections: int
    total_objects_detected: int
    avg_latency_ms: float
    avg_fps: float
    active_backend: str
    kafka_events_published: int
    kafka_events_failed: int
    last_benchmarks: List[BenchmarkResult] = Field(default_factory=list)


class BatchDetectionResponse(BaseModel):
    batch_size: int
    total_processing_time_ms: float
    results: List[DetectionResult]
