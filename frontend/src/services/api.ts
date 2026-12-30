import axios from 'axios';
import type {
  AnalyticsOverview,
  BackendHealth,
  BatchDetectionResponse,
  BenchmarkResult,
  CategoryStat,
  DetectionRecord,
  DetectionResult,
  InferenceHealth,
  InferenceMetrics,
  ModelInfo,
  PaginatedDetections,
  TimelinePoint,
  VideoDetectionResult,
} from '../types/visionx';

const BACKEND_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';
const INFERENCE_URL = import.meta.env.VITE_INFERENCE_BASE_URL || 'http://localhost:8000';

export const backendClient = axios.create({
  baseURL: BACKEND_URL,
  timeout: 15000,
});

export const inferenceClient = axios.create({
  baseURL: INFERENCE_URL,
  timeout: 60000,
});

export const visionxApi = {
  // Health & Telemetry
  async getBackendHealth(): Promise<BackendHealth> {
    const { data } = await backendClient.get<BackendHealth>('/health');
    return data;
  },

  async getInferenceHealth(): Promise<InferenceHealth> {
    const { data } = await inferenceClient.get<InferenceHealth>('/health');
    return data;
  },

  async getInferenceMetrics(): Promise<InferenceMetrics> {
    const { data } = await inferenceClient.get<InferenceMetrics>('/metrics');
    return data;
  },

  async getModelInfo(): Promise<ModelInfo> {
    const { data } = await inferenceClient.get<ModelInfo>('/model/info');
    return data;
  },

  async updateModelSettings(payload: {
    confidence_threshold?: number;
    image_size?: number;
    use_onnx?: boolean;
  }): Promise<ModelInfo> {
    const { data } = await inferenceClient.post<ModelInfo>('/model/settings', payload);
    return data;
  },

  async runBenchmark(runs = 10): Promise<BenchmarkResult[]> {
    const { data } = await inferenceClient.post<BenchmarkResult[]>(
      `/model/benchmark?runs=${runs}`,
    );
    return data;
  },

  // Detection & Tracking
  async detectImage(
    file: File,
    params?: { conf?: number; imgsz?: number; use_onnx?: boolean },
  ): Promise<DetectionResult> {
    const form = new FormData();
    form.append('file', file);
    const { data } = await inferenceClient.post<DetectionResult>('/detect/image', form, {
      params,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async detectBatch(
    files: File[],
    params?: { conf?: number; imgsz?: number },
  ): Promise<BatchDetectionResponse> {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    const { data } = await inferenceClient.post<BatchDetectionResponse>('/detect/batch', form, {
      params,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async detectVideo(
    file: File,
    params?: { conf?: number; imgsz?: number; frame_stride?: number; max_frames?: number },
  ): Promise<VideoDetectionResult> {
    const form = new FormData();
    form.append('file', file);
    const { data } = await inferenceClient.post<VideoDetectionResult>('/detect/video', form, {
      params,
      timeout: 180000,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  // Persistence & Analytics (NestJS + PostgreSQL)
  async saveDetectionRecord(result: DetectionResult): Promise<DetectionRecord> {
    const { data } = await backendClient.post<DetectionRecord>('/api/detections', {
      detection_id: result.detection_id,
      source: result.source,
      image_width: result.image_width,
      image_height: result.image_height,
      total_objects: result.total_objects,
      object_counts: result.object_counts,
      processing_time_ms: result.processing_time_ms,
      fps: result.fps,
      model_name: result.model_name,
      backend: result.backend,
      annotated_image_base64: result.annotated_image_base64,
      objects: result.objects,
    });
    return data;
  },

  async getDetections(params: {
    page?: number;
    limit?: number;
    objectClass?: string;
    source?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<PaginatedDetections> {
    const { data } = await backendClient.get<PaginatedDetections>('/api/detections', { params });
    return data;
  },

  async getDetectionById(id: string): Promise<DetectionRecord> {
    const { data } = await backendClient.get<DetectionRecord>(`/api/detections/${id}`);
    return data;
  },

  async getAnalyticsOverview(): Promise<AnalyticsOverview> {
    const { data } = await backendClient.get<AnalyticsOverview>('/api/analytics/overview');
    return data;
  },

  async getAnalyticsCategories(): Promise<CategoryStat[]> {
    const { data } = await backendClient.get<CategoryStat[]>('/api/analytics/categories');
    return data;
  },

  async getAnalyticsTimeline(): Promise<TimelinePoint[]> {
    const { data } = await backendClient.get<TimelinePoint[]>('/api/analytics/timeline');
    return data;
  },
};
