"""FastAPI application entry point for VisionX Inference Service."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from app.config.settings import settings
from app.routes.detection import router as detection_router
from app.services.inference_service import inference_service


@asynccontextmanager
async def lifespan(_app: FastAPI):
    inference_service.startup()
    try:
        yield
    finally:
        inference_service.shutdown()


app = FastAPI(
    title="VisionX Inference API",
    description="Real-time YOLO11 object detection, ByteTrack tracking, and ONNX Runtime inference service.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(detection_router)


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=settings.inference_host,
        port=settings.inference_port,
        reload=False,
    )
