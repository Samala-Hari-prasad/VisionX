"""Object detection engine supporting PyTorch YOLO11 and ONNX Runtime."""

import time
from pathlib import Path
from typing import List, Optional, Tuple

import cv2
import numpy as np

from app.core.config import EngineConfig
from app.core.logging import get_logger
from app.detection.model_manager import ModelManager
from app.models.schemas import BoundingBox, DetectedObject, DetectionResult
from app.preprocessing.image_processor import ImageProcessor


class DetectionEngine:
    """Runs object detection on images using YOLO11 (PyTorch or ONNX Runtime)."""

    def __init__(
        self,
        model_manager: Optional[ModelManager] = None,
        config: Optional[EngineConfig] = None,
    ) -> None:
        self.config = config or EngineConfig()
        self.model_manager = model_manager or ModelManager(self.config)
        self.logger = get_logger("visionx.detection_engine", self.config.log_level)

    def ensure_loaded(self) -> None:
        """Lazy-load the model if not already initialized."""
        if not self.model_manager.is_loaded:
            self.model_manager.initialize()

    def detect_image(
        self,
        image: np.ndarray,
        conf: Optional[float] = None,
        iou: Optional[float] = None,
        imgsz: Optional[int] = None,
        source: str = "image",
        include_annotated_image: bool = True,
        use_onnx: Optional[bool] = None,
    ) -> Tuple[DetectionResult, np.ndarray]:
        """Run object detection on a BGR numpy image and return DetectionResult + annotated image."""
        self.ensure_loaded()

        conf_thresh = conf if conf is not None else self.config.confidence_threshold
        iou_thresh = iou if iou is not None else self.config.iou_threshold
        target_size = imgsz if imgsz is not None else self.config.image_size

        run_onnx = (
            use_onnx
            if use_onnx is not None
            else (self.model_manager.active_backend == "onnx")
        )

        height, width = image.shape[:2]
        start = time.perf_counter()

        if run_onnx and self.model_manager.onnx_session is not None:
            objects = self._infer_onnx(image, conf_thresh, iou_thresh, target_size)
            backend = "onnx"
            model_name = Path(self.config.onnx_model_path).name
        else:
            if self.model_manager.yolo_model is None:
                self.model_manager.load_pytorch_model()
            objects = self._infer_pytorch(image, conf_thresh, iou_thresh, target_size)
            backend = "pytorch"
            model_name = Path(self.config.model_path).name

        elapsed_ms = max(0.01, (time.perf_counter() - start) * 1000.0)
        fps = round(1000.0 / elapsed_ms, 2)

        annotated = ImageProcessor.draw_detections(image, objects)
        counts = ImageProcessor.count_objects(objects)

        result = DetectionResult(
            source=source,
            image_width=width,
            image_height=height,
            objects=objects,
            object_counts=counts,
            total_objects=len(objects),
            processing_time_ms=round(elapsed_ms, 2),
            fps=fps,
            model_name=model_name,
            backend=backend,
            annotated_image_base64=(
                ImageProcessor.encode_base64(annotated) if include_annotated_image else None
            ),
        )
        return result, annotated

    def _infer_pytorch(
        self,
        image: np.ndarray,
        conf: float,
        iou: float,
        imgsz: int,
    ) -> List[DetectedObject]:
        """Run Ultralytics YOLO11 PyTorch inference."""
        results = self.model_manager.yolo_model.predict(
            source=image,
            conf=conf,
            iou=iou,
            imgsz=imgsz,
            device=self.config.device,
            verbose=False,
        )
        objects: List[DetectedObject] = []
        if not results:
            return objects

        boxes = results[0].boxes
        if boxes is None:
            return objects

        xyxy = boxes.xyxy.cpu().numpy()
        confs = boxes.conf.cpu().numpy()
        cls_ids = boxes.cls.cpu().numpy().astype(int)

        for box, score, cid in zip(xyxy, confs, cls_ids):
            cname = self.model_manager.class_names.get(int(cid), f"class_{cid}")
            objects.append(
                DetectedObject(
                    class_id=int(cid),
                    class_name=cname,
                    confidence=round(float(score), 4),
                    bbox=BoundingBox(
                        x1=round(float(box[0]), 2),
                        y1=round(float(box[1]), 2),
                        x2=round(float(box[2]), 2),
                        y2=round(float(box[3]), 2),
                    ),
                )
            )
        return objects

    def _infer_onnx(
        self,
        image: np.ndarray,
        conf: float,
        iou: float,
        imgsz: int,
    ) -> List[DetectedObject]:
        """Run ONNX Runtime inference with YOLO11 output decoding and NMS."""
        tensor, ratio, (dw, dh) = ImageProcessor.preprocess_for_onnx(image, image_size=imgsz)
        outputs = self.model_manager.onnx_session.run(
            None, {self.model_manager.onnx_input_name: tensor}
        )
        # YOLO11 ONNX output shape is typically (1, 4 + num_classes, num_anchors)
        preds = np.squeeze(outputs[0], axis=0)
        if preds.shape[0] < preds.shape[1]:
            preds = preds.T  # (num_anchors, 4 + num_classes)

        boxes_xywh = preds[:, :4]
        class_scores = preds[:, 4:]
        class_ids = np.argmax(class_scores, axis=1)
        confidences = np.max(class_scores, axis=1)

        mask = confidences >= conf
        boxes_xywh = boxes_xywh[mask]
        confidences = confidences[mask]
        class_ids = class_ids[mask]

        if len(boxes_xywh) == 0:
            return []

        # Convert cx, cy, w, h -> x1, y1, w, h for cv2.dnn.NMSBoxes
        cx, cy, bw, bh = (
            boxes_xywh[:, 0],
            boxes_xywh[:, 1],
            boxes_xywh[:, 2],
            boxes_xywh[:, 3],
        )
        x1 = (cx - bw / 2.0 - dw) / ratio
        y1 = (cy - bh / 2.0 - dh) / ratio
        w_orig = bw / ratio
        h_orig = bh / ratio

        nms_boxes = np.stack([x1, y1, w_orig, h_orig], axis=1).tolist()
        indices = cv2.dnn.NMSBoxes(nms_boxes, confidences.tolist(), conf, iou)

        objects: List[DetectedObject] = []
        if len(indices) == 0:
            return objects

        img_h, img_w = image.shape[:2]
        for idx in np.array(indices).flatten():
            bx, by, bw_val, bh_val = nms_boxes[idx]
            cid = int(class_ids[idx])
            cname = self.model_manager.class_names.get(cid, f"class_{cid}")
            objects.append(
                DetectedObject(
                    class_id=cid,
                    class_name=cname,
                    confidence=round(float(confidences[idx]), 4),
                    bbox=BoundingBox(
                        x1=round(max(0.0, float(bx)), 2),
                        y1=round(max(0.0, float(by)), 2),
                        x2=round(min(float(img_w), float(bx + bw_val)), 2),
                        y2=round(min(float(img_h), float(by + bh_val)), 2),
                    ),
                )
            )
        return objects
