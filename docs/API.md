# VisionX API Reference

## FastAPI Inference Service (`http://localhost:8000`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service, model load, and Kafka producer status |
| `GET` | `/model/info` | Active model metadata, classes, thresholds, ONNX availability |
| `POST` | `/model/settings` | Update `confidence_threshold`, `image_size`, or `use_onnx` |
| `POST` | `/model/benchmark` | Run live PyTorch vs ONNX Runtime benchmark (`?runs=10`) |
| `POST` | `/detect/image` | Multipart image upload; returns `DetectionResult` + base64 image |
| `POST` | `/detect/video` | Multipart video upload; runs ByteTrack and returns `VideoDetectionResult` |
| `POST` | `/detect/batch` | Multi-image upload; returns `BatchDetectionResponse` |
| `GET` | `/metrics` | Runtime request count, latency, FPS, and Kafka publish stats |
| `GET` | `/docs` | Interactive OpenAPI / Swagger UI |

## NestJS Backend (`http://localhost:3001`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Database, Kafka consumer, and Inference API health |
| `GET` | `/api/detections` | Paginated detections (`page`, `limit`, `objectClass`, `source`, `startDate`, `endDate`) |
| `GET` | `/api/detections/:id` | Single detection record with `detectedObjects` |
| `POST` | `/api/detections` | Persist a detection record directly |
| `GET` | `/api/analytics/overview` | Total detections, total objects, avg latency, avg FPS, recent records |
| `GET` | `/api/analytics/categories` | Object counts and average confidence grouped by class |
| `GET` | `/api/analytics/timeline` | Time-bucketed detection and object counts |
