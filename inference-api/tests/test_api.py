"""Tests for VisionX FastAPI Inference Service endpoints and validation."""

import io
import sys
from pathlib import Path
import cv2
import numpy as np
from fastapi.testclient import TestClient

INFERENCE_DIR = Path(__file__).resolve().parents[1]
if str(INFERENCE_DIR) not in sys.path:
    sys.path.insert(0, str(INFERENCE_DIR))

from main import app  # noqa: E402


client = TestClient(app)


def _make_jpeg_bytes(width: int = 320, height: int = 240) -> bytes:
    img = np.full((height, width, 3), 64, dtype=np.uint8)
    cv2.rectangle(img, (40, 40), (160, 180), (200, 150, 50), -1)
    ok, buf = cv2.imencode(".jpg", img)
    assert ok
    return buf.tobytes()


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["service"] == "visionx-inference-api"
    assert "kafka_status" in data
    assert "active_backend" in data


def test_detect_image_empty_file_rejected():
    resp = client.post(
        "/detect/image",
        files={"file": ("empty.jpg", b"", "image/jpeg")},
    )
    assert resp.status_code == 400


def test_detect_image_corrupt_bytes_rejected():
    resp = client.post(
        "/detect/image",
        files={"file": ("bad.jpg", b"not-an-image", "image/jpeg")},
    )
    assert resp.status_code == 400


def test_detect_image_valid_payload():
    jpeg_bytes = _make_jpeg_bytes()
    resp = client.post(
        "/detect/image",
        files={"file": ("test.jpg", io.BytesIO(jpeg_bytes), "image/jpeg")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "detection_id" in data
    assert data["image_width"] == 320
    assert data["image_height"] == 240
    assert data["processing_time_ms"] > 0
    assert data["annotated_image_base64"].startswith("data:image/jpeg;base64,")
    assert isinstance(data["objects"], list)
    assert isinstance(data["object_counts"], dict)


def test_model_info_and_metrics():
    info_resp = client.get("/model/info")
    assert info_resp.status_code == 200
    info = info_resp.json()
    assert info["is_loaded"] is True
    assert info["num_classes"] == 80

    metrics_resp = client.get("/metrics")
    assert metrics_resp.status_code == 200
    metrics = metrics_resp.json()
    assert metrics["total_requests"] >= 1
