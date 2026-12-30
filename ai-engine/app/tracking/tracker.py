"""ByteTrack multi-object tracking wrapper for YOLO11 video streams."""

from typing import Dict, List, Optional, Set

import numpy as np

from app.core.config import EngineConfig
from app.detection.model_manager import ModelManager
from app.models.schemas import BoundingBox, DetectedObject


class ObjectTracker:
    """Tracks objects across consecutive video frames using ByteTrack."""

    def __init__(
        self,
        model_manager: Optional[ModelManager] = None,
        config: Optional[EngineConfig] = None,
        tracker_config: str = "bytetrack.yaml",
    ) -> None:
        self.config = config or EngineConfig()
        self.model_manager = model_manager or ModelManager(self.config)
        self.tracker_config = tracker_config
        self.seen_track_ids: Set[int] = set()
        self.track_classes: Dict[int, str] = {}

    def reset(self) -> None:
        """Reset tracking state for a new video stream."""
        self.seen_track_ids.clear()
        self.track_classes.clear()
        if self.model_manager.yolo_model is not None:
            # Clear Ultralytics predictor tracker state if present
            predictor = getattr(self.model_manager.yolo_model, "predictor", None)
            if predictor is not None and hasattr(predictor, "trackers"):
                predictor.trackers = []

    def track_frame(
        self,
        frame: np.ndarray,
        conf: Optional[float] = None,
        iou: Optional[float] = None,
        imgsz: Optional[int] = None,
    ) -> List[DetectedObject]:
        """Run detection + ByteTrack association on a single BGR video frame."""
        if not self.model_manager.is_loaded or self.model_manager.yolo_model is None:
            self.model_manager.load_pytorch_model()

        conf_thresh = conf if conf is not None else self.config.confidence_threshold
        iou_thresh = iou if iou is not None else self.config.iou_threshold
        target_size = imgsz if imgsz is not None else self.config.image_size

        results = self.model_manager.yolo_model.track(
            source=frame,
            conf=conf_thresh,
            iou=iou_thresh,
            imgsz=target_size,
            persist=True,
            tracker=self.tracker_config,
            device=self.config.device,
            verbose=False,
        )

        tracked_objects: List[DetectedObject] = []
        if not results or results[0].boxes is None:
            return tracked_objects

        boxes = results[0].boxes
        xyxy = boxes.xyxy.cpu().numpy()
        confs = boxes.conf.cpu().numpy()
        cls_ids = boxes.cls.cpu().numpy().astype(int)
        track_ids = (
            boxes.id.cpu().numpy().astype(int).tolist()
            if boxes.id is not None
            else [None] * len(xyxy)
        )

        for box, score, cid, tid in zip(xyxy, confs, cls_ids, track_ids):
            cname = self.model_manager.class_names.get(int(cid), f"class_{cid}")
            if tid is not None:
                self.seen_track_ids.add(int(tid))
                self.track_classes[int(tid)] = cname
            tracked_objects.append(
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
                    track_id=int(tid) if tid is not None else None,
                )
            )
        return tracked_objects

    def get_unique_counts_by_class(self) -> Dict[str, int]:
        """Return unique tracked object counts grouped by class name."""
        counts: Dict[str, int] = {}
        for cname in self.track_classes.values():
            counts[cname] = counts.get(cname, 0) + 1
        return counts
