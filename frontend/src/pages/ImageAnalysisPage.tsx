import React, { useState } from 'react';
import { Upload, Loader2, AlertCircle } from 'lucide-react';
import { visionxApi } from '../services/api';
import type { BatchDetectionResponse } from '../types/visionx';

export const ImageAnalysisPage: React.FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [batchResult, setBatchResult] = useState<BatchDetectionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    setFiles(list);
    setBatchResult(null);
    setError(null);
  };

  const runBatch = async () => {
    if (files.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const res = await visionxApi.detectBatch(files);
      setBatchResult(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Batch analysis failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white tracking-tight">
          Batch Image Analysis
        </h1>
        <p className="text-sm text-zinc-400">
          Process multiple images concurrently via FastAPI `/detect/batch`
        </p>
      </div>

      <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5 flex flex-wrap items-center justify-between gap-4">
        <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition-colors">
          <Upload className="h-4 w-4 text-violet-400" />
          <span>{files.length > 0 ? `${files.length} images selected` : 'Select Images'}</span>
          <input type="file" accept="image/*" multiple className="hidden" onChange={handleFiles} />
        </label>

        <button
          disabled={files.length === 0 || loading}
          onClick={runBatch}
          className="inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 px-4 py-2 text-sm font-medium text-white transition-colors"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{loading ? 'Processing Batch...' : 'Analyze Batch'}</span>
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {batchResult && (
        <div className="space-y-4">
          <div className="text-xs text-zinc-400">
            Processed <strong className="text-white">{batchResult.batch_size}</strong> images in{' '}
            <strong className="text-white">{batchResult.total_processing_time_ms} ms</strong>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {batchResult.results.map((item) => (
              <div
                key={item.detection_id}
                className="rounded-xl border border-zinc-800/80 bg-[#111115] p-4 space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-white">{item.source}</span>
                  <span className="text-zinc-400 tabular-nums">
                    {item.total_objects} objects · {item.processing_time_ms} ms
                  </span>
                </div>
                {item.annotated_image_base64 && (
                  <img
                    src={item.annotated_image_base64}
                    alt={item.source}
                    className="w-full h-56 object-contain rounded-lg bg-zinc-950 border border-zinc-800/60"
                  />
                )}
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(item.object_counts).map(([cls, cnt]) => (
                    <span
                      key={cls}
                      className="rounded bg-zinc-900 border border-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300"
                    >
                      {cls}: {cnt}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
