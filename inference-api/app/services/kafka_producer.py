"""Apache Kafka producer for publishing VisionX detection events."""

import json
import logging
from datetime import datetime, timezone
from typing import Any, Dict, Optional
from uuid import uuid4

from app.models.schemas import DetectionResult, VideoDetectionResult

try:
    from kafka import KafkaProducer
    from kafka.errors import KafkaError
except ImportError:  # pragma: no cover
    KafkaProducer = None  # type: ignore
    KafkaError = Exception  # type: ignore


logger = logging.getLogger("visionx.kafka_producer")


class KafkaDetectionProducer:
    """Publishes structured detection events to Apache Kafka without faking delivery."""

    def __init__(self, brokers: str, topic: str, client_id: str, enabled: bool = True) -> None:
        self.brokers = [b.strip() for b in brokers.split(",") if b.strip()]
        self.topic = topic
        self.client_id = client_id
        self.enabled = enabled
        self.producer: Optional[Any] = None
        self.status: str = "disabled" if not enabled else "disconnected"
        self.last_error: Optional[str] = None
        self.events_published: int = 0
        self.events_failed: int = 0

    def connect(self) -> bool:
        """Attempt to initialize the KafkaProducer connection."""
        if not self.enabled:
            self.status = "disabled"
            return False

        if KafkaProducer is None:
            self.status = "unavailable"
            self.last_error = "kafka-python-ng is not installed"
            return False

        try:
            self.producer = KafkaProducer(
                bootstrap_servers=self.brokers,
                client_id=self.client_id,
                value_serializer=lambda v: json.dumps(v).encode("utf-8"),
                key_serializer=lambda k: k.encode("utf-8") if k else None,
                request_timeout_ms=3000,
                max_block_ms=3000,
            )
            self.status = "connected"
            self.last_error = None
            logger.info(f"Connected Kafka producer to {self.brokers} (topic={self.topic})")
            return True
        except Exception as exc:
            self.producer = None
            self.status = "unavailable"
            self.last_error = str(exc)
            logger.warning(f"Kafka unavailable at {self.brokers}: {exc}")
            return False

    def publish_detection(self, result: DetectionResult) -> bool:
        """Publish an image detection event to Kafka."""
        primary_obj = result.objects[0] if result.objects else None
        payload: Dict[str, Any] = {
            "event_id": str(uuid4()),
            "detection_id": result.detection_id,
            "timestamp": result.timestamp.isoformat(),
            "source": result.source,
            "object_class": primary_obj.class_name if primary_obj else "none",
            "confidence": primary_obj.confidence if primary_obj else 0.0,
            "bounding_box": primary_obj.bbox.model_dump() if primary_obj else None,
            "processing_time": result.processing_time_ms,
            "fps": result.fps,
            "model_name": result.model_name,
            "backend": result.backend,
            "image_width": result.image_width,
            "image_height": result.image_height,
            "total_objects": result.total_objects,
            "object_counts": result.object_counts,
            "objects": [obj.model_dump() for obj in result.objects],
        }
        return self._send(key=result.detection_id, payload=payload)

    def publish_video_detection(self, result: VideoDetectionResult) -> bool:
        """Publish a summarized video detection & tracking event to Kafka."""
        top_class = (
            max(result.object_counts.items(), key=lambda x: x[1])[0]
            if result.object_counts
            else "none"
        )
        payload: Dict[str, Any] = {
            "event_id": str(uuid4()),
            "detection_id": result.detection_id,
            "timestamp": result.timestamp.isoformat(),
            "source": f"video:{result.source}",
            "object_class": top_class,
            "confidence": 1.0 if result.object_counts else 0.0,
            "bounding_box": None,
            "processing_time": result.processing_time_ms,
            "fps": result.processing_fps,
            "model_name": result.model_name,
            "backend": result.backend,
            "image_width": 0,
            "image_height": 0,
            "total_objects": sum(result.object_counts.values()),
            "object_counts": result.object_counts,
            "objects": [],
        }
        return self._send(key=result.detection_id, payload=payload)

    def _send(self, key: str, payload: Dict[str, Any]) -> bool:
        if not self.enabled:
            return False

        if self.producer is None:
            if not self.connect():
                self.events_failed += 1
                return False

        try:
            future = self.producer.send(self.topic, key=key, value=payload)
            future.get(timeout=3)
            self.status = "connected"
            self.last_error = None
            self.events_published += 1
            return True
        except Exception as exc:
            self.status = "unavailable"
            self.last_error = str(exc)
            self.events_failed += 1
            logger.warning(f"Failed to publish Kafka event: {exc}")
            return False

    def close(self) -> None:
        if self.producer is not None:
            try:
                self.producer.flush(timeout=2)
                self.producer.close(timeout=2)
            except Exception:
                pass
            self.producer = None
