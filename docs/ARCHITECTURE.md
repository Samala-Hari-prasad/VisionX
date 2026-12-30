# VisionX System Architecture

## 1. Service Boundaries

1. **AI Engine (`ai-engine/`)**: Pure computer vision library encapsulating YOLO11 weight loading (`ModelManager`), image preprocessing & annotation (`ImageProcessor`), PyTorch/ONNX inference (`DetectionEngine`), ByteTrack video tracking (`ObjectTracker`, `VideoProcessor`), dataset validation (`DatasetValidator`), and latency benchmarking (`InferenceBenchmark`).
2. **Inference API (`inference-api/`)**: Stateless FastAPI HTTP service wrapping `ai-engine`, enforcing upload size limits, cleaning up temporary video files, exposing runtime metrics, and publishing detection events to Apache Kafka.
3. **Backend (`backend/`)**: NestJS application acting as the system of record. Consumes Kafka events (`KafkaConsumerService`), persists `DetectionRecord` and `DetectedObjectEntity` rows into PostgreSQL via TypeORM, and serves paginated history and analytics queries.
4. **Frontend (`frontend/`)**: React + TypeScript SPA communicating with FastAPI for inference/benchmarking and NestJS for persisted history, analytics, and system health.

## 2. Data Flow

1. User uploads an image or video in the React dashboard.
2. FastAPI validates the payload, executes YOLO11 (PyTorch or ONNX Runtime), draws bounding boxes, and returns structured JSON + base64 annotated image.
3. FastAPI publishes a `KafkaDetectionEvent` to topic `visionx-detection-events`.
4. NestJS consumes the event in consumer group `visionx-detection-consumers` and persists it to PostgreSQL.
5. React Overview, History, and Analytics views query NestJS endpoints for real-time aggregates.
