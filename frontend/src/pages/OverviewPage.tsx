import React, { useEffect, useState } from 'react';
import {
  Activity,
  Box,
  Cpu,
  Gauge,
  Radio,
  Timer,
  AlertCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KpiCard } from '../components/KpiCard';
import { visionxApi } from '../services/api';
import type {
  AnalyticsOverview,
  BackendHealth,
  CategoryStat,
  InferenceHealth,
  InferenceMetrics,
  TimelinePoint,
} from '../types/visionx';

export const OverviewPage: React.FC = () => {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [categories, setCategories] = useState<CategoryStat[]>([]);
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [backendHealth, setBackendHealth] = useState<BackendHealth | null>(null);
  const [inferenceHealth, setInferenceHealth] = useState<InferenceHealth | null>(null);
  const [metrics, setMetrics] = useState<InferenceMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setError(null);
    const results = await Promise.allSettled([
      visionxApi.getAnalyticsOverview(),
      visionxApi.getAnalyticsCategories(),
      visionxApi.getAnalyticsTimeline(),
      visionxApi.getBackendHealth(),
      visionxApi.getInferenceHealth(),
      visionxApi.getInferenceMetrics(),
    ]);

    if (results[0].status === 'fulfilled') setOverview(results[0].value);
    if (results[1].status === 'fulfilled') setCategories(results[1].value);
    if (results[2].status === 'fulfilled') setTimeline(results[2].value);
    if (results[3].status === 'fulfilled') setBackendHealth(results[3].value);
    if (results[4].status === 'fulfilled') setInferenceHealth(results[4].value);
    if (results[5].status === 'fulfilled') setMetrics(results[5].value);

    const anyRejected = results.every((r) => r.status === 'rejected');
    if (anyRejected) {
      setError('Unable to reach VisionX services. Ensure FastAPI and NestJS are running.');
    }
  };

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 10000);
    return () => clearInterval(timer);
  }, []);

  const totalDetections = overview?.totalDetections ?? metrics?.total_detections ?? 0;
  const totalObjects = overview?.totalObjectsIdentified ?? metrics?.total_objects_detected ?? 0;
  const avgLatency =
    (overview?.averageLatencyMs || metrics?.avg_latency_ms || 0).toFixed(1);
  const avgFps = (overview?.averageFps || metrics?.avg_fps || 0).toFixed(1);
  const modelStatus = inferenceHealth?.model_loaded
    ? `Ready (${inferenceHealth.active_backend.toUpperCase()})`
    : 'Offline';
  const kafkaStatus =
    backendHealth?.kafka.status || inferenceHealth?.kafka_status || 'unknown';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">
            Platform Overview
          </h1>
          <p className="text-sm text-zinc-400">
            Real-time computer vision telemetry, Kafka event throughput, and model health
          </p>
        </div>
        <button
          onClick={loadData}
          className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-200 transition-colors"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard
          title="Total Detections"
          value={totalDetections}
          subtitle="Persisted runs"
          icon={<Activity className="h-4 w-4" />}
          accent="blue"
        />
        <KpiCard
          title="Objects Identified"
          value={totalObjects}
          subtitle="Across all frames"
          icon={<Box className="h-4 w-4" />}
          accent="violet"
        />
        <KpiCard
          title="Avg Latency"
          value={`${avgLatency} ms`}
          subtitle="Per inference"
          icon={<Timer className="h-4 w-4" />}
          accent="amber"
        />
        <KpiCard
          title="Processing FPS"
          value={avgFps}
          subtitle="Throughput"
          icon={<Gauge className="h-4 w-4" />}
          accent="emerald"
        />
        <KpiCard
          title="Model Status"
          value={modelStatus}
          subtitle="YOLO11 Engine"
          icon={<Cpu className="h-4 w-4" />}
          accent={inferenceHealth?.model_loaded ? 'emerald' : 'rose'}
        />
        <KpiCard
          title="Kafka Status"
          value={kafkaStatus}
          subtitle="Event pipeline"
          icon={<Radio className="h-4 w-4" />}
          accent={kafkaStatus === 'connected' ? 'emerald' : 'amber'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5">
          <h2 className="text-sm font-medium text-white mb-4">Detection Activity</h2>
          {timeline.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-zinc-500">
              No detection events recorded yet. Run Live Detection to populate timeline.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeline}>
                  <defs>
                    <linearGradient id="colorObj" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="timestamp" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181d',
                      borderColor: '#27272a',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="objects"
                    stroke="#3b82f6"
                    fillOpacity={1}
                    fill="url(#colorObj)"
                    name="Objects"
                  />
                  <Area
                    type="monotone"
                    dataKey="detections"
                    stroke="#8b5cf6"
                    fillOpacity={0.15}
                    fill="#8b5cf6"
                    name="Detections"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5">
          <h2 className="text-sm font-medium text-white mb-4">
            Object Category Distribution
          </h2>
          {categories.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-zinc-500">
              No object categories recorded yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categories.slice(0, 10)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="category" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181d',
                      borderColor: '#27272a',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Count" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-zinc-800/80 bg-[#111115] p-5">
          <h2 className="text-sm font-medium text-white mb-4">Recent Detection Events</h2>
          {!overview?.recentDetections?.length ? (
            <div className="py-8 text-center text-sm text-zinc-500">
              No recent detection records in database.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-400">
                    <th className="pb-2 font-medium">Source</th>
                    <th className="pb-2 font-medium">Objects</th>
                    <th className="pb-2 font-medium">Latency</th>
                    <th className="pb-2 font-medium">Backend</th>
                    <th className="pb-2 font-medium">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {overview.recentDetections.slice(0, 6).map((rec) => (
                    <tr key={rec.id} className="text-zinc-300">
                      <td className="py-2.5 font-medium text-white">{rec.source}</td>
                      <td className="py-2.5 tabular-nums">{rec.totalObjects}</td>
                      <td className="py-2.5 tabular-nums">{rec.processingTimeMs.toFixed(1)} ms</td>
                      <td className="py-2.5 uppercase text-blue-400">{rec.backend}</td>
                      <td className="py-2.5 text-zinc-500">
                        {new Date(rec.createdAt).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5 space-y-3">
          <h2 className="text-sm font-medium text-white mb-2">Service Health</h2>
          <HealthRow
            label="FastAPI Inference"
            status={inferenceHealth?.status === 'ok' ? 'healthy' : 'offline'}
            detail={inferenceHealth?.active_backend || '—'}
          />
          <HealthRow
            label="NestJS Backend"
            status={backendHealth?.status === 'ok' ? 'healthy' : 'offline'}
            detail={backendHealth?.database.type || '—'}
          />
          <HealthRow
            label="PostgreSQL"
            status={backendHealth?.database.status === 'connected' ? 'healthy' : 'offline'}
            detail={backendHealth?.database.status || 'unreachable'}
          />
          <HealthRow
            label="Apache Kafka"
            status={kafkaStatus === 'connected' ? 'healthy' : 'degraded'}
            detail={kafkaStatus}
          />
        </div>
      </div>
    </div>
  );
};

const HealthRow: React.FC<{
  label: string;
  status: 'healthy' | 'degraded' | 'offline';
  detail: string;
}> = ({ label, status, detail }) => {
  const dot =
    status === 'healthy'
      ? 'bg-emerald-400'
      : status === 'degraded'
        ? 'bg-amber-400'
        : 'bg-rose-500';
  return (
    <div className="flex items-center justify-between rounded-lg border border-zinc-800/60 bg-zinc-900/40 px-3 py-2.5 text-xs">
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${dot}`} />
        <span className="font-medium text-zinc-200">{label}</span>
      </div>
      <span className="text-zinc-400 font-mono">{detail}</span>
    </div>
  );
};
