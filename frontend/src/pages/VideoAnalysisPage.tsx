import React, { useState } from 'react';
import { Upload, Loader2, AlertCircle } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { visionxApi } from '../services/api';
import type { VideoDetectionResult } from '../types/visionx';

export const VideoAnalysisPage: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stride, setStride] = useState(2);
  const [maxFrames, setMaxFrames] = useState(90);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VideoDetectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const res = await visionxApi.detectVideo(file, {
        frame_stride: stride,
        max_frames: maxFrames,
      });
      setResult(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Video analysis failed');
    } finally {
      setLoading(false);
    }
  };

  const chartData =
    result?.frames.map((f) => ({
      frame: f.frame_index,
      objects: f.objects.length,
    })) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white tracking-tight">
          Video Analysis & ByteTrack
        </h1>
        <p className="text-sm text-zinc-400">
          Upload a video for frame-by-frame YOLO11 detection and ByteTrack multi-object tracking
        </p>
      </div>

      <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition-colors">
            <Upload className="h-4 w-4 text-blue-400" />
            <span>{file ? file.name : 'Choose Video (.mp4, .avi)'}</span>
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>

          <label className="text-xs text-zinc-400 flex items-center gap-2">
            Stride:
            <input
              type="number"
              min={1}
              max={15}
              value={stride}
              onChange={(e) => setStride(Number(e.target.value))}
              className="w-16 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-white"
            />
          </label>

          <label className="text-xs text-zinc-400 flex items-center gap-2">
            Max Frames:
            <input
              type="number"
              min={10}
              max={300}
              value={maxFrames}
              onChange={(e) => setMaxFrames(Number(e.target.value))}
              className="w-20 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-white"
            />
          </label>
        </div>

        <button
          disabled={!file || loading}
          onClick={handleAnalyze}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 px-4 py-2 text-sm font-medium text-white transition-colors"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{loading ? 'Tracking Frames...' : 'Process Video'}</span>
        </button>
      </div>

      {loading && (
        <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 space-y-2">
          <div className="text-xs font-medium text-blue-300">
            Running YOLO11 + ByteTrack across video frames...
          </div>
          <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
            <div className="h-full w-2/3 bg-blue-500 animate-pulse rounded-full" />
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatBox label="Processed Frames" value={`${result.processed_frames} / ${result.total_frames}`} />
            <StatBox label="Unique Track IDs" value={result.unique_track_ids.length} />
            <StatBox label="Processing FPS" value={result.processing_fps} />
            <StatBox label="Total Time" value={`${result.processing_time_ms} ms`} />
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5">
            <h2 className="text-sm font-medium text-white mb-3">
              Tracked Objects Per Frame
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="frame" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181d',
                      borderColor: '#27272a',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Line type="monotone" dataKey="objects" stroke="#3b82f6" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5">
            <h2 className="text-sm font-medium text-white mb-3">Tracked Object Counts</h2>
            <div className="flex flex-wrap gap-2">
              {Object.entries(result.object_counts).map(([cls, cnt]) => (
                <span
                  key={cls}
                  className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200"
                >
                  {cls}: <strong className="text-blue-400">{cnt}</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const StatBox: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-4">
    <div className="text-xs text-zinc-400">{label}</div>
    <div className="mt-1 text-xl font-semibold text-white tabular-nums">{value}</div>
  </div>
);
