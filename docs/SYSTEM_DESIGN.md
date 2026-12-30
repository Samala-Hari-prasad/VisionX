# System Design & Kafka Event Schema

## Kafka Event Schema (`visionx-detection-events`)

```json
{
  "event_id": "uuid",
  "detection_id": "uuid",
  "timestamp": "2026-12-30T10:00:00+00:00",
  "source": "street_cam.jpg",
  "object_class": "person",
  "confidence": 0.91,
  "bounding_box": { "x1": 100.0, "y1": 120.0, "x2": 220.0, "y2": 410.0 },
  "processing_time": 37.58,
  "fps": 26.61,
  "model_name": "yolo11n.pt",
  "backend": "pytorch",
  "image_width": 1280,
  "image_height": 720,
  "total_objects": 3,
  "object_counts": { "person": 2, "car": 1 },
  "objects": []
}
```

## PostgreSQL Schema

Initialized via `infrastructure/postgres/init.sql` and managed by TypeORM entities:
- `detection_sessions`
- `detection_records` (indexed on `detection_id`, `source`, `created_at`)
- `detected_objects` (foreign key to `detection_records`, indexed on `class_name`)
- `model_metadata`
