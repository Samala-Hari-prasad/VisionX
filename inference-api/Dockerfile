FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY ai-engine/requirements.txt /app/ai-engine/requirements.txt
COPY inference-api/requirements.txt /app/inference-api/requirements.txt

RUN pip install --no-cache-dir -r /app/ai-engine/requirements.txt -r /app/inference-api/requirements.txt

COPY ai-engine /app/ai-engine
COPY inference-api /app/inference-api

WORKDIR /app/inference-api
ENV PYTHONPATH=/app/ai-engine:/app/inference-api
ENV MODEL_PATH=/app/ai-engine/weights/yolo11n.pt
ENV ONNX_MODEL_PATH=/app/ai-engine/weights/yolo11n.onnx

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -f http://localhost:8000/health || exit 1

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
