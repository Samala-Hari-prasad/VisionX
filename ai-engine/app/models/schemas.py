"""Pydantic schemas for VisionX AI Engine detection, tracking, and benchmarking."""

from datetime import datetime, timezone
from typing import Dict, List, Optional
from uuid import uuid4
from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    """2D bounding box in pixel coordinates [x1, y1, x2, y2]."""

    x1: float
    y1: float
    x2: float
    y2: float

    @property
    def width(self) -> float:
        return max(0.0, self.x2 - self.x1)

    @property
    def height(self) -> float:
        return max(0.0, self.y2 - self.y1)


class DetectedObject(BaseModel):
    """Single detected (and optionally tracked) object."""

    class_id: int
    class_name: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    bbox: BoundingBox
    track_id: Optional[int] = None


class DetectionResult(BaseModel):
    """Complete result of running object detection on an image or frame."""

    detection_id: str = Field(default_factory=lambda: str(uuid4()))
    source: str = "image"
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    image_width: int
    image_height: int
    objects: List[DetectedObject] = Field(default_factory=list)
    object_counts: Dict[str, int] = Field(default_factory=dict)
    total_objects: int = 0
    processing_time_ms: float
    fps: float
    model_name: str
    backend: str = "pytorch"
    annotated_image_base64: Optional[str] = None


class FrameTrackingSummary(BaseModel):
    """Per-frame tracking summary for video analysis."""

    frame_index: int
    timestamp_sec: float
    objects: List[DetectedObject]
    object_counts: Dict[str, int]


class VideoDetectionResult(BaseModel):
    """Aggregated result for video detection and ByteTrack tracking."""

    detection_id: str = Field(default_factory=lambda: str(uuid4()))
    source: str = "video"
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    total_frames: int
    processed_frames: int
    video_fps: float
    processing_fps: float
    processing_time_ms: float
    unique_track_ids: List[int] = Field(default_factory=list)
    object_counts: Dict[str, int] = Field(default_factory=dict)
    peak_object_counts: Dict[str, int] = Field(default_factory=dict)
    frames: List[FrameTrackingSummary] = Field(default_factory=list)
    output_video_path: Optional[str] = None
    model_name: str
    backend: str = "pytorch"


class BenchmarkResult(BaseModel):
    """Measured inference benchmark metrics for a model backend."""

    backend: str
    model_path: str
    image_size: int
    warmup_runs: int
    benchmark_runs: int
    avg_latency_ms: float
    min_latency_ms: float
    max_latency_ms: float
    fps: float
