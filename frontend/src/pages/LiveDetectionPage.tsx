import React, { useState } from 'react';
import { Upload, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { visionxApi } from '../services/api';
import type { DetectionResult } from '../types/visionx';

export const LiveDetectionPage: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [conf, setConf] = useState<number>(0.25);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [savedToDb, setSavedToDb] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setResult(null);
    setSavedToDb(false);
    setError(null);
  };

  const handleDetect = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setError(null);
    setSavedToDb(false);
    try {
      const res = await visionxApi.detectImage(selectedFile, { conf });
      setResult(res);
      // Persist to NestJS backend directly as well so history stays up-to-date even if Kafka is offline
      try {
        await visionxApi.saveDetectionRecord(res);
        setSavedToDb(true);
      } catch {
        // Backend optional if user only runs inference API
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Inference request failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white tracking-tight">Live Detection</h1>
        <p className="text-sm text-zinc-400">
          Upload an image to execute real-time YOLO11 object detection and bounding-box annotation
        </p>
      </div>

      <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition-colors">
            <Upload className="h-4 w-4 text-blue-400" />
            <span>{selectedFile ? selectedFile.name : 'Choose Image'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>

          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span>Confidence:</span>
            <input
              type="range"
              min={0.1}
              max={0.9}
              step={0.05}
              value={conf}
              onChange={(e) => setConf(Number(e.target.value))}
              className="accent-blue-500"
            />
            <span className="font-mono text-zinc-200 w-10">{conf.toFixed(2)}</span>
          </div>
        </div>

        <button
          disabled={!selectedFile || loading}
          onClick={handleDetect}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 px-4 py-2 text-sm font-medium text-white transition-colors"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{loading ? 'Running YOLO11...' : 'Run Detection'}</span>
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-zinc-800/80 bg-[#111115] p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-zinc-400">
              {result ? 'Annotated Output' : 'Input Preview'}
            </span>
            {result && (
              <div className="flex items-center gap-3 text-xs text-zinc-400">
                <span>
                  Latency:{' '}
                  <strong className="text-white tabular-nums">
                    {result.processing_time_ms} ms
                  </strong>
                </span>
                <span>
                  FPS: <strong className="text-emerald-400 tabular-nums">{result.fps}</strong>
                </span>
                {savedToDb && (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Saved
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="aspect-video w-full rounded-lg border border-zinc-800/80 bg-zinc-950 flex items-center justify-center overflow-hidden">
            {result?.annotated_image_base64 ? (
              <img
                src={result.annotated_image_base64}
                alt="Annotated detection"
                className="max-h-full max-w-full object-contain"
              />
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt="Preview"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <span className="text-sm text-zinc-500">
                Select an image to preview and run YOLO11 inference
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-white">Detected Objects</h2>
            <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-medium text-blue-400 tabular-nums">
              {result ? result.total_objects : 0} total
            </span>
          </div>

          {result && Object.keys(result.object_counts).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(result.object_counts).map(([cls, count]) => (
                <span
                  key={cls}
                  className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-300"
                >
                  {cls}: <strong className="text-white">{count}</strong>
                </span>
              ))}
            </div>
          )}

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {!result ? (
              <div className="text-xs text-zinc-500 py-6 text-center">
                No inference results yet.
              </div>
            ) : result.objects.length === 0 ? (
              <div className="text-xs text-zinc-500 py-6 text-center">
                No objects detected above confidence {conf.toFixed(2)}.
              </div>
            ) : (
              result.objects.map((obj, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-lg border border-zinc-800/60 bg-zinc-900/50 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-medium text-white capitalize">{obj.class_name}</div>
                    <div className="text-[11px] text-zinc-500 font-mono">
                      [{Math.round(obj.bbox.x1)}, {Math.round(obj.bbox.y1)},{' '}
                      {Math.round(obj.bbox.x2)}, {Math.round(obj.bbox.y2)}]
                    </div>
                  </div>
                  <span className="font-mono text-blue-400 font-medium">
                    {(obj.confidence * 100).toFixed(1)}%
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
