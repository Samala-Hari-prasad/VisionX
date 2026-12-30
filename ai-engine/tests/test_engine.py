"""Tests for VisionX AI Engine preprocessing, dataset validation, and YOLO11 inference."""

import sys
from pathlib import Path
import numpy as np
import pytest

AI_ENGINE_DIR = Path(__file__).resolve().parents[1]
if str(AI_ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_ENGINE_DIR))

from app.models.schemas import BoundingBox, DetectedObject
from app.preprocessing.image_processor import ImageProcessor
from app.training.dataset import DatasetValidator


def test_letterbox_preserves_target_dimensions():
    img = np.zeros((480, 640, 3), dtype=np.uint8)
    padded, ratio, (dw, dh) = ImageProcessor.letterbox(img, new_shape=640)
    assert padded.shape == (640, 640, 3)
    assert ratio == 1.0
    assert dw == 0.0
    assert dh == 80.0


def test_preprocess_for_onnx_shape_and_dtype():
    img = np.full((300, 500, 3), 128, dtype=np.uint8)
    tensor, ratio, _ = ImageProcessor.preprocess_for_onnx(img, image_size=640)
    assert tensor.shape == (1, 3, 640, 640)
    assert tensor.dtype == np.float32
    assert 0.0 <= float(tensor.min()) <= float(tensor.max()) <= 1.0
    assert ratio > 0


def test_draw_detections_and_count_objects():
    img = np.zeros((320, 320, 3), dtype=np.uint8)
    objs = [
        DetectedObject(
            class_id=0,
            class_name="person",
            confidence=0.92,
            bbox=BoundingBox(x1=10, y1=20, x2=100, y2=200),
            track_id=1,
        ),
        DetectedObject(
            class_id=2,
            class_name="car",
            confidence=0.85,
            bbox=BoundingBox(x1=120, y1=50, x2=280, y2=180),
        ),
        DetectedObject(
            class_id=0,
            class_name="person",
            confidence=0.77,
            bbox=BoundingBox(x1=200, y1=30, x2=250, y2=120),
        ),
    ]
    annotated = ImageProcessor.draw_detections(img, objs)
    assert annotated.shape == img.shape
    assert annotated.sum() > 0

    counts = ImageProcessor.count_objects(objs)
    assert counts == {"person": 2, "car": 1}


def test_dataset_validator_sample_creation(tmp_path: Path):
    ds_dir = tmp_path / "sample_ds"
    yaml_path = DatasetValidator.create_sample_dataset(ds_dir)
    assert yaml_path.exists()

    report = DatasetValidator.validate(ds_dir)
    assert report.is_valid is True
    assert report.train_images == 4
    assert report.val_images == 2
    assert report.missing_labels == []
    assert report.classes == {0: "object"}
