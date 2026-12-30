-- VisionX PostgreSQL Schema Initialization
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS detection_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source VARCHAR(255) NOT NULL,
    model_name VARCHAR(120) NOT NULL DEFAULT 'yolo11n.pt',
    backend VARCHAR(32) NOT NULL DEFAULT 'pytorch',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS detection_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    detection_id VARCHAR(128) NOT NULL UNIQUE,
    session_id UUID REFERENCES detection_sessions(id) ON DELETE SET NULL,
    source VARCHAR(255) NOT NULL,
    image_width INT NOT NULL DEFAULT 0,
    image_height INT NOT NULL DEFAULT 0,
    total_objects INT NOT NULL DEFAULT 0,
    object_counts JSONB,
    processing_time_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    fps DOUBLE PRECISION NOT NULL DEFAULT 0,
    model_name VARCHAR(120) NOT NULL DEFAULT 'yolo11n.pt',
    backend VARCHAR(32) NOT NULL DEFAULT 'pytorch',
    annotated_image_base64 TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_detection_records_source ON detection_records(source);
CREATE INDEX IF NOT EXISTS idx_detection_records_created_at ON detection_records(created_at DESC);

CREATE TABLE IF NOT EXISTS detected_objects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    detection_record_id UUID NOT NULL REFERENCES detection_records(id) ON DELETE CASCADE,
    class_id INT NOT NULL,
    class_name VARCHAR(100) NOT NULL,
    confidence DOUBLE PRECISION NOT NULL,
    bbox_x1 DOUBLE PRECISION NOT NULL,
    bbox_y1 DOUBLE PRECISION NOT NULL,
    bbox_x2 DOUBLE PRECISION NOT NULL,
    bbox_y2 DOUBLE PRECISION NOT NULL,
    track_id INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_detected_objects_class_name ON detected_objects(class_name);
CREATE INDEX IF NOT EXISTS idx_detected_objects_record_id ON detected_objects(detection_record_id);

CREATE TABLE IF NOT EXISTS model_metadata (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    model_name VARCHAR(120) NOT NULL UNIQUE,
    backend VARCHAR(32) NOT NULL DEFAULT 'pytorch',
    version VARCHAR(64) NOT NULL DEFAULT '1.0.0',
    precision DOUBLE PRECISION,
    recall DOUBLE PRECISION,
    map50 DOUBLE PRECISION,
    avg_latency_ms DOUBLE PRECISION,
    fps DOUBLE PRECISION,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
