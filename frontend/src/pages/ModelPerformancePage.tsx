import React, { useEffect, useState } from 'react';
import { Play, Loader2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { visionxApi } from '../services/api';
import type { BenchmarkResult, InferenceMetrics, ModelInfo } from '../types/visionx';

export const ModelPerformancePage: React.FC = () => {
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);
  const [metrics, setMetrics] = useState<InferenceMetrics | null>(null);
  const [benchmarks, setBenchmarks] = useState<BenchmarkResult[]>([]);
  const [running, setRunning] = useState(false);

  const load = async () => {
    try {
      const [info, met] = await Promise.all([
        visionxApi.getModelInfo(),
        visionxApi.getInferenceMetrics(),
      ]);
      setModelInfo(info);
      setMetrics(met);
      if (met.last_benchmarks.length > 0) {
        setBenchmarks(met.last_benchmarks);
      }
    } catch {
      // handled by empty state
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleBenchmark = async () => {
    setRunning(true);
    try {
      const res = await visionxApi.runBenchmark(8);
      setBenchmarks(res);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">
            Model Performance & ONNX
          </h1>
          <p className="text-sm text-zinc-400">
            Live YOLO11 model metadata, runtime latency, and PyTorch vs ONNX Runtime benchmarks
          </p>
        </div>

        <button
          onClick={handleBenchmark}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 px-4 py-2 text-sm font-medium text-white transition-colors"
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          <span>{running ? 'Benchmarking...' : 'Run Live Benchmark'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <InfoCard label="Active Model" value={modelInfo?.model_name ?? '—'} />
        <InfoCard label="Backend" value={modelInfo?.backend.toUpperCase() ?? '—'} />
        <InfoCard
          label="Avg Latency"
          value={metrics ? `${metrics.avg_latency_ms} ms` : '—'}
        />
        <InfoCard label="Avg FPS" value={metrics ? metrics.avg_fps : '—'} />
      </div>

      <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5">
        <h2 className="text-sm font-medium text-white mb-4">
          PyTorch vs ONNX Runtime Benchmark
        </h2>
        {benchmarks.length === 0 ? (
          <div className="py-10 text-center text-sm text-zinc-500">
            No benchmark measured yet. Click "Run Live Benchmark" to measure actual inference latency.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={benchmarks}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="backend" stroke="#71717a" fontSize={12} />
                  <YAxis stroke="#71717a" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181d',
                      borderColor: '#27272a',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="avg_latency_ms" fill="#3b82f6" name="Avg Latency (ms)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="fps" fill="#8b5cf6" name="FPS" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-3">
              {benchmarks.map((b) => (
                <div
                  key={b.backend}
                  className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-semibold text-white uppercase">
                    <span>{b.backend}</span>
                    <span className="text-emerald-400">{b.fps} FPS</span>
                  </div>
                  <div className="text-zinc-400 flex justify-between">
                    <span>Avg: {b.avg_latency_ms} ms</span>
                    <span>Min: {b.min_latency_ms} ms</span>
                    <span>Max: {b.max_latency_ms} ms</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const InfoCard: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-4">
    <div className="text-xs text-zinc-400">{label}</div>
    <div className="mt-1 text-lg font-semibold text-white tabular-nums">{value}</div>
  </div>
);
