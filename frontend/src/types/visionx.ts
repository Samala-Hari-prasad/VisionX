export type NavPage =
  | 'overview'
  | 'live-detection'
  | 'image-analysis'
  | 'video-analysis'
  | 'detection-history'
  | 'model-performance'
  | 'analytics'
  | 'settings';

export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface DetectedObject {
  class_id: number;
  class_name: string;
  confidence: number;
  bbox: BoundingBox;
  track_id?: number | null;
}

export interface DetectionResult {
  detection_id: string;
  source: string;
  timestamp: string;
  image_width: number;
  image_height: number;
  objects: DetectedObject[];
  object_counts: Record<string, number>;
  total_objects: number;
  processing_time_ms: number;
  fps: number;
  model_name: string;
  backend: string;
  annotated_image_base64?: string | null;
}

export interface BatchDetectionResponse {
  batch_size: number;
  total_processing_time_ms: number;
  results: DetectionResult[];
}

export interface FrameTrackingSummary {
  frame_index: number;
  timestamp_sec: number;
  objects: DetectedObject[];
  object_counts: Record<string, number>;
}

export interface VideoDetectionResult {
  detection_id: string;
  source: string;
  timestamp: string;
  total_frames: number;
  processed_frames: number;
  video_fps: number;
  processing_fps: number;
  processing_time_ms: number;
  unique_track_ids: number[];
  object_counts: Record<string, number>;
  peak_object_counts: Record<string, number>;
  frames: FrameTrackingSummary[];
  model_name: string;
  backend: string;
}

export interface BenchmarkResult {
  backend: string;
  model_path: string;
  image_size: number;
  warmup_runs: number;
  benchmark_runs: number;
  avg_latency_ms: number;
  min_latency_ms: number;
  max_latency_ms: number;
  fps: number;
}

export interface ModelInfo {
  model_name: string;
  model_path: string;
  backend: string;
  is_loaded: boolean;
  load_time_ms: number;
  image_size: number;
  confidence_threshold: number;
  iou_threshold: number;
  device: string;
  num_classes: number;
  onnx_available: boolean;
  classes: string[];
}

export interface InferenceHealth {
  status: string;
  service: string;
  model_loaded: boolean;
  active_backend: string;
  kafka_status: string;
  kafka_brokers: string;
  kafka_error?: string | null;
}

export interface BackendHealth {
  status: string;
  service: string;
  timestamp: string;
  database: { status: string; type: string };
  kafka: {
    status: string;
    error?: string | null;
    messagesConsumed: number;
    messagesFailed: number;
  };
  inferenceApi: { status: string; url: string };
}

export interface InferenceMetrics {
  total_requests: number;
  total_detections: number;
  total_objects_detected: number;
  avg_latency_ms: number;
  avg_fps: number;
  active_backend: string;
  kafka_events_published: number;
  kafka_events_failed: number;
  last_benchmarks: BenchmarkResult[];
}

export interface StoredDetectedObject {
  id: string;
  classId: number;
  className: string;
  confidence: number;
  bboxX1: number;
  bboxY1: number;
  bboxX2: number;
  bboxY2: number;
  trackId?: number | null;
}

export interface DetectionRecord {
  id: string;
  detectionId: string;
  source: string;
  imageWidth: number;
  imageHeight: number;
  totalObjects: number;
  objectCounts: Record<string, number>;
  processingTimeMs: number;
  fps: number;
  modelName: string;
  backend: string;
  annotatedImageBase64?: string | null;
  createdAt: string;
  detectedObjects: StoredDetectedObject[];
}

export interface PaginatedDetections {
  items: DetectionRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AnalyticsOverview {
  totalDetections: number;
  totalObjectsIdentified: number;
  averageLatencyMs: number;
  averageFps: number;
  recentDetections: DetectionRecord[];
}

export interface CategoryStat {
  category: string;
  count: number;
  avgConfidence: number;
}

export interface TimelinePoint {
  timestamp: string;
  detections: number;
  objects: number;
  avgLatencyMs: number;
}
