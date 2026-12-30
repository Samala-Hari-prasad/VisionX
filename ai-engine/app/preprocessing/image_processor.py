"""Image preprocessing, annotation, and encoding utilities."""

import base64
from pathlib import Path
from typing import Dict, List, Tuple

import cv2
import numpy as np

from app.models.schemas import DetectedObject


# Deterministic vibrant palette (BGR) for bounding box classes
_PALETTE: List[Tuple[int, int, int]] = [
    (255, 130, 59),   # Electric Blue
    (246, 92, 139),   # Violet
    (129, 185, 16),   # Emerald
    (11, 158, 245),   # Amber
    (68, 68, 239),    # Red
    (212, 182, 6),    # Cyan
    (153, 72, 236),   # Pink
    (22, 115, 249),   # Orange
]


class ImageProcessor:
    """Handles image decoding, letterbox resizing, normalization, and annotation."""

    @staticmethod
    def load_from_bytes(image_bytes: bytes) -> np.ndarray:
        """Decode raw image bytes into a BGR OpenCV ndarray."""
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        image = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError("Unable to decode image bytes. Unsupported or corrupt image.")
        return image

    @staticmethod
    def load_from_path(image_path: str | Path) -> np.ndarray:
        """Load an image file from disk as a BGR OpenCV ndarray."""
        path = Path(image_path)
        if not path.exists():
            raise FileNotFoundError(f"Image file not found: {path}")
        image = cv2.imread(str(path), cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError(f"Failed to read image at {path}")
        return image

    @staticmethod
    def letterbox(
        image: np.ndarray,
        new_shape: int | Tuple[int, int] = 640,
        color: Tuple[int, int, int] = (114, 114, 114),
    ) -> Tuple[np.ndarray, float, Tuple[float, float]]:
        """Resize and pad image while preserving aspect ratio (YOLO letterbox)."""
        shape = image.shape[:2]  # (height, width)
        if isinstance(new_shape, int):
            new_shape = (new_shape, new_shape)

        ratio = min(new_shape[0] / shape[0], new_shape[1] / shape[1])
        new_unpad = (int(round(shape[1] * ratio)), int(round(shape[0] * ratio)))
        dw = (new_shape[1] - new_unpad[0]) / 2.0
        dh = (new_shape[0] - new_unpad[1]) / 2.0

        if shape[::-1] != new_unpad:
            image = cv2.resize(image, new_unpad, interpolation=cv2.INTER_LINEAR)

        top, bottom = int(round(dh - 0.1)), int(round(dh + 0.1))
        left, right = int(round(dw - 0.1)), int(round(dw + 0.1))
        padded = cv2.copyMakeBorder(
            image, top, bottom, left, right, cv2.BORDER_CONSTANT, value=color
        )
        return padded, ratio, (dw, dh)

    @staticmethod
    def preprocess_for_onnx(
        image: np.ndarray, image_size: int = 640
    ) -> Tuple[np.ndarray, float, Tuple[float, float]]:
        """Prepare BGR image as NCHW float32 normalized tensor [0, 1] for ONNX Runtime."""
        padded, ratio, pad = ImageProcessor.letterbox(image, new_shape=image_size)
        rgb = cv2.cvtColor(padded, cv2.COLOR_BGR2RGB)
        tensor = rgb.astype(np.float32) / 255.0
        tensor = np.transpose(tensor, (2, 0, 1))  # HWC -> CHW
        tensor = np.expand_dims(tensor, axis=0)   # CHW -> NCHW
        return np.ascontiguousarray(tensor), ratio, pad

    @staticmethod
    def get_class_color(class_id: int) -> Tuple[int, int, int]:
        """Return a deterministic BGR color for a given class ID."""
        return _PALETTE[class_id % len(_PALETTE)]

    @classmethod
    def draw_detections(
        cls,
        image: np.ndarray,
        objects: List[DetectedObject],
        line_thickness: int = 2,
    ) -> np.ndarray:
        """Draw bounding boxes, class labels, confidence scores, and track IDs."""
        annotated = image.copy()
        h, w = annotated.shape[:2]
        scale = max(0.45, min(0.9, min(h, w) / 900.0))

        for obj in objects:
            color = cls.get_class_color(obj.class_id)
            x1 = max(0, int(round(obj.bbox.x1)))
            y1 = max(0, int(round(obj.bbox.y1)))
            x2 = min(w - 1, int(round(obj.bbox.x2)))
            y2 = min(h - 1, int(round(obj.bbox.y2)))

            cv2.rectangle(annotated, (x1, y1), (x2, y2), color, line_thickness)

            if obj.track_id is not None:
                label = f"#{obj.track_id} {obj.class_name} {obj.confidence:.2f}"
            else:
                label = f"{obj.class_name} {obj.confidence:.2f}"

            (tw, th), baseline = cv2.getTextSize(
                label, cv2.FONT_HERSHEY_SIMPLEX, scale, 1
            )
            label_y1 = max(0, y1 - th - baseline - 6)
            label_y2 = y1 if y1 - th - baseline - 6 >= 0 else y1 + th + baseline + 6
            cv2.rectangle(annotated, (x1, label_y1), (x1 + tw + 8, label_y2), color, -1)

            text_y = label_y2 - baseline - 3
            cv2.putText(
                annotated,
                label,
                (x1 + 4, text_y),
                cv2.FONT_HERSHEY_SIMPLEX,
                scale,
                (255, 255, 255),
                1,
                cv2.LINE_AA,
            )

        return annotated

    @staticmethod
    def encode_jpeg_bytes(image: np.ndarray, quality: int = 90) -> bytes:
        """Encode BGR image to JPEG bytes."""
        success, buffer = cv2.imencode(
            ".jpg", image, [int(cv2.IMWRITE_JPEG_QUALITY), quality]
        )
        if not success:
            raise RuntimeError("Failed to encode image to JPEG.")
        return buffer.tobytes()

    @classmethod
    def encode_base64(cls, image: np.ndarray, quality: int = 90) -> str:
        """Encode BGR image to a data-URI-compatible base64 JPEG string."""
        jpeg_bytes = cls.encode_jpeg_bytes(image, quality=quality)
        b64 = base64.b64encode(jpeg_bytes).decode("utf-8")
        return f"data:image/jpeg;base64,{b64}"

    @staticmethod
    def count_objects(objects: List[DetectedObject]) -> Dict[str, int]:
        """Count detected objects grouped by class_name."""
        counts: Dict[str, int] = {}
        for obj in objects:
            counts[obj.class_name] = counts.get(obj.class_name, 0) + 1
        return counts
