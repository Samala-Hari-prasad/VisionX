"""FastAPI routes for VisionX object detection, video tracking, model info, and metrics."""

import time
from typing import List, Optional

from fastapi import APIRouter, File, HTTPException, Query, UploadFile, status

from app.config.settings import settings
from app.models.schemas import BenchmarkResult, DetectionResult, VideoDetectionResult
from app.schemas.responses import (
    BatchDetectionResponse,
    HealthResponse,
    MetricsResponse,
    ModelSettingsUpdate,
)
from app.services.inference_service import inference_service


router = APIRouter()

ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
ALLOWED_VIDEO_EXTS = {".mp4", ".avi", ".mov", ".mkv", ".webm"}


def _validate_size(data: bytes) -> None:
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(data) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.max_upload_size_mb} MB.",
        )


@router.get("/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    """Return inference service, model, and Kafka connection health."""
    return HealthResponse(
        status="ok" if inference_service.model_manager.is_loaded else "initializing",
        model_loaded=inference_service.model_manager.is_loaded,
        active_backend=inference_service.model_manager.active_backend,
        kafka_status=inference_service.kafka.status,
        kafka_brokers=settings.kafka_brokers,
        kafka_error=inference_service.kafka.last_error,
    )


@router.get("/model/info", tags=["Model"])
def get_model_info() -> dict:
    """Return active YOLO11 / ONNX model metadata and thresholds."""
    if not inference_service.model_manager.is_loaded:
        inference_service.model_manager.initialize()
    return inference_service.model_manager.get_model_info()


@router.post("/model/settings", tags=["Model"])
def update_model_settings(payload: ModelSettingsUpdate) -> dict:
    """Update runtime confidence threshold, image size, or inference backend."""
    try:
        return inference_service.update_settings(payload)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/model/benchmark", response_model=List[BenchmarkResult], tags=["Model"])
def run_model_benchmark(runs: int = Query(default=10, ge=3, le=50)) -> List[BenchmarkResult]:
    """Run live PyTorch vs ONNX Runtime inference latency benchmark."""
    return inference_service.run_benchmark(runs=runs)


@router.post("/detect/image", response_model=DetectionResult, tags=["Detection"])
async def detect_image(
    file: UploadFile = File(...),
    conf: Optional[float] = Query(default=None, ge=0.05, le=0.95),
    imgsz: Optional[int] = Query(default=None, ge=160, le=1280),
    use_onnx: Optional[bool] = Query(default=None),
) -> DetectionResult:
    """Detect objects in an uploaded image and return structured JSON + annotated image."""
    raw = await file.read()
    _validate_size(raw)

    try:
        return inference_service.detect_image_bytes(
            image_bytes=raw,
            filename=file.filename or "upload.jpg",
            conf=conf,
            imgsz=imgsz,
            use_onnx=use_onnx,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc)) from exc


@router.post("/detect/video", response_model=VideoDetectionResult, tags=["Detection"])
async def detect_video(
    file: UploadFile = File(...),
    conf: Optional[float] = Query(default=None, ge=0.05, le=0.95),
    imgsz: Optional[int] = Query(default=None, ge=160, le=1280),
    frame_stride: int = Query(default=2, ge=1, le=30),
    max_frames: int = Query(default=120, ge=1, le=600),
) -> VideoDetectionResult:
    """Process an uploaded video frame-by-frame with YOLO11 + ByteTrack object tracking."""
    raw = await file.read()
    _validate_size(raw)

    try:
        return inference_service.detect_video_bytes(
            video_bytes=raw,
            filename=file.filename or "upload.mp4",
            conf=conf,
            imgsz=imgsz,
            frame_stride=frame_stride,
            max_frames=max_frames,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc)) from exc


@router.post("/detect/batch", response_model=BatchDetectionResponse, tags=["Detection"])
async def detect_batch(
    files: List[UploadFile] = File(...),
    conf: Optional[float] = Query(default=None, ge=0.05, le=0.95),
    imgsz: Optional[int] = Query(default=None, ge=160, le=1280),
) -> BatchDetectionResponse:
    """Run object detection across a batch of uploaded images."""
    if not files:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No files provided.")

    t0 = time.perf_counter()
    results: List[DetectionResult] = []
    for f in files:
        raw = await f.read()
        _validate_size(raw)
        try:
            res = inference_service.detect_image_bytes(
                image_bytes=raw,
                filename=f.filename or "batch_item.jpg",
                conf=conf,
                imgsz=imgsz,
            )
            results.append(res)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid image '{f.filename}': {exc}",
            ) from exc

    total_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return BatchDetectionResponse(
        batch_size=len(results),
        total_processing_time_ms=total_ms,
        results=results,
    )


@router.get("/metrics", response_model=MetricsResponse, tags=["System"])
def get_metrics() -> MetricsResponse:
    """Return runtime inference latency, FPS, detection counts, and Kafka telemetry."""
    return inference_service.get_metrics()
