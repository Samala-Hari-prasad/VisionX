# VisionX — Intelligent Real-Time Computer Vision & Object Monitoring Platform

VisionX is a full-stack, event-driven computer vision platform built for real-time object detection, multi-object video tracking, ONNX Runtime inference optimization, asynchronous Kafka event streaming, PostgreSQL persistence, and live operational monitoring.

---

## Architecture

```mermaid
flowchart LR
    UI["React + Vite Dashboard\n(TypeScript, Tailwind, Recharts)"]
    API["FastAPI Inference Service\n(YOLO11, ByteTrack, ONNX Runtime)"]
    KAFKA["Apache Kafka (KRaft)\nTopic: visionx-detection-events"]
    NEST["NestJS Backend\n(KafkaJS Consumer, TypeORM, REST)"]
    PG[("PostgreSQL 16\ndetection_records, detected_objects")]

    UI -- "Multipart Image/Video Upload" --> API
    API -- "Annotated Image + JSON" --> UI
    API -- "Produce Detection Event" --> KAFKA
    KAFKA -- "Consume Event" --> NEST
    NEST -- "Persist & Query" --> PG
    UI -- "Analytics & History" --> NEST
```

---

## Key Features

- **YOLO11 Object Detection (`ai-engine/`)**: Modular Python OOP engine (`ModelManager`, `DetectionEngine`, `ImageProcessor`, `VideoProcessor`, `ObjectTracker`, `InferenceBenchmark`) supporting images, videos, and local webcams.
- **ByteTrack Multi-Object Tracking**: Frame-by-frame persistent track IDs and unique object counts across video streams.
- **ONNX Runtime Optimization**: Automated PyTorch-to-ONNX export (`export_onnx.py`) and CPU/GPU `InferenceSession` execution with measured latency & FPS benchmarking.
- **FastAPI Inference Service (`inference-api/`)**: Multipart image, batch, and video endpoints with size validation, temp-file cleanup, Swagger `/docs`, and Kafka event publishing.
- **Event-Driven NestJS Backend (`backend/`)**: TypeScript modular API with `KafkaConsumerService` (`kafkajs`), TypeORM PostgreSQL persistence, DTO validation, and analytics endpoints.
- **React Observability Dashboard (`frontend/`)**: Linear/Vercel-inspired dark monitoring UI with Overview KPIs, Live Detection, Batch Image Analysis, Video Tracking, Detection History, Model Performance, Analytics, and Settings.
- **Containerized Deployment**: `docker-compose.yml` orchestrating PostgreSQL 16, Apache Kafka 3.8 (KRaft mode), FastAPI, NestJS, and Nginx-served React.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **AI Engine** | Python 3.11+, Ultralytics YOLO11, PyTorch, OpenCV, NumPy, Pydantic, ByteTrack, ONNX Runtime |
| **Inference API** | FastAPI, Uvicorn, `kafka-python-ng`, Pydantic Settings |
| **Backend** | Node.js 20+, TypeScript, NestJS, TypeORM, `kafkajs`, `class-validator` |
| **Database** | PostgreSQL 16 (with `sql.js` option for local test isolation) |
| **Messaging** | Apache Kafka 3.8 (KRaft) |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Recharts, Lucide React, Axios |
| **DevOps** | Docker, Docker Compose, Nginx |

---

## Project Structure

```text
VisionX/
├── ai-engine/           # YOLO11 detection, ByteTrack tracking, training, ONNX export & benchmarks
├── inference-api/       # FastAPI REST service & Kafka detection event producer
├── backend/             # NestJS API, KafkaJS consumer, TypeORM entities & analytics
├── frontend/            # React + Vite + Tailwind monitoring dashboard
├── infrastructure/      # PostgreSQL init SQL & Kafka configuration
├── docs/                # Architecture, API, training, and system design docs
├── docker-compose.yml   # Full-stack containerized deployment
├── .env.example         # Environment variable template
└── LICENSE              # MIT License
```

---

## Quick Start (Docker Compose)

```bash
cp .env.example .env
docker compose up --build
```

Service URLs:
- **React Dashboard**: `http://localhost:5173`
- **FastAPI Inference Docs**: `http://localhost:8000/docs`
- **NestJS Backend Health**: `http://localhost:3001/health`

---

## Local Development (CPU-Friendly)

### 1. Python AI Engine & FastAPI
```bash
python -m venv .venv
# Windows: .\.venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
pip install -r ai-engine/requirements.txt -r inference-api/requirements.txt

cd inference-api
uvicorn main:app --host 0.0.0.0 --port 8000
```

### 2. NestJS Backend
```bash
cd backend
npm install
# For local testing without Postgres/Kafka:
# DB_TYPE=sqljs KAFKA_ENABLED=false npm run start:dev
npm run start:dev
```

### 3. React Frontend
```bash
cd frontend
npm install
npm run dev
```

---

## Model Training, Evaluation & ONNX Export

- **Train on custom or synthetic sample dataset**:
  ```bash
  python ai-engine/train.py --init-sample --epochs 10 --imgsz 640 --device cpu
  ```
- **Evaluate model (Precision, Recall, mAP50, mAP50-95)**:
  ```bash
  python ai-engine/evaluate.py --model ai-engine/weights/yolo11n.pt --data ai-engine/datasets/sample/data.yaml
  ```
- **Export to ONNX & benchmark PyTorch vs ONNX Runtime**:
  ```bash
  python ai-engine/export_onnx.py --runs 10
  ```
  Measured on 12th Gen Intel Core i5-1240P (CPU, `imgsz=640`, 5 runs after 3 warm-up runs):
  - **PyTorch (`yolo11n.pt`)**: `47.57 ms` avg latency (`21.02 FPS`)
  - **ONNX Runtime (`yolo11n.onnx`)**: `37.58 ms` avg latency (`26.61 FPS`)

---

## API Endpoints

See [docs/API.md](docs/API.md) for full request/response schemas.

- **FastAPI (`:8000`)**: `GET /health`, `GET /model/info`, `POST /model/settings`, `POST /model/benchmark`, `POST /detect/image`, `POST /detect/video`, `POST /detect/batch`, `GET /metrics`, `GET /docs`
- **NestJS (`:3001`)**: `GET /health`, `GET /api/detections`, `GET /api/detections/:id`, `POST /api/detections`, `GET /api/analytics/overview`, `GET /api/analytics/categories`, `GET /api/analytics/timeline`

---

## Testing

```bash
# Python AI Engine & FastAPI
pytest ai-engine/tests -v
pytest inference-api/tests -v

# NestJS Backend
cd backend && npm test

# React Frontend
cd frontend && npm test
```

---

## Limitations & Future Improvements

- **CPU Inference**: Default configuration targets CPU portability (`yolo11n.pt` / `yolo11n.onnx`); GPU acceleration (`CUDAExecutionProvider`) is supported when CUDA-enabled hardware is present.
- **Kafka Connectivity**: If Kafka is unreachable, `/health` explicitly reports `unavailable` rather than silently faking message delivery; the frontend also persists live detections via NestJS `POST /api/detections` as a direct fallback.
- **Future Improvements**: WebRTC/RTSP live camera stream ingestion, Prometheus/Grafana metrics export, and role-based authentication.
