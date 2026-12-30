import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { visionxApi } from '../services/api';
import type { BackendHealth, InferenceHealth, ModelInfo } from '../types/visionx';

export const SettingsPage: React.FC = () => {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [conf, setConf] = useState(0.25);
  const [imgsz, setImgsz] = useState(640);
  const [useOnnx, setUseOnnx] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infHealth, setInfHealth] = useState<InferenceHealth | null>(null);
  const [beHealth, setBeHealth] = useState<BackendHealth | null>(null);

  useEffect(() => {
    visionxApi.getModelInfo().then((m) => {
      setInfo(m);
      setConf(m.confidence_threshold);
      setImgsz(m.image_size);
      setUseOnnx(m.backend === 'onnx');
    }).catch(() => {});

    visionxApi.getInferenceHealth().then(setInfHealth).catch(() => {});
    visionxApi.getBackendHealth().then(setBeHealth).catch(() => {});
  }, []);

  const handleSave = async () => {
    setSaved(false);
    setError(null);
    try {
      const updated = await visionxApi.updateModelSettings({
        confidence_threshold: conf,
        image_size: imgsz,
        use_onnx: useOnnx,
      });
      setInfo(updated);
      setSaved(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update settings');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-semibold text-white tracking-tight">Settings</h1>
        <p className="text-sm text-zinc-400">
          Configure YOLO11 inference parameters, runtime backend, and verify service connectivity
        </p>
      </div>

      <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5 space-y-5">
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-2">
            Confidence Threshold ({conf.toFixed(2)})
          </label>
          <input
            type="range"
            min={0.1}
            max={0.9}
            step={0.05}
            value={conf}
            onChange={(e) => setConf(Number(e.target.value))}
            className="w-full accent-blue-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-2">
            Input Resolution
          </label>
          <select
            value={imgsz}
            onChange={(e) => setImgsz(Number(e.target.value))}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white"
          >
            <option value={320}>320 x 320 (Fastest CPU)</option>
            <option value={416}>416 x 416 (Balanced)</option>
            <option value={640}>640 x 640 (Standard YOLO11)</option>
          </select>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-zinc-200">Use ONNX Runtime</div>
            <div className="text-[11px] text-zinc-500">
              {info?.onnx_available
                ? 'ONNX weights detected and ready'
                : 'Export ONNX weights via export_onnx.py first'}
            </div>
          </div>
          <input
            type="checkbox"
            checked={useOnnx}
            disabled={!info?.onnx_available}
            onChange={(e) => setUseOnnx(e.target.checked)}
            className="h-4 w-4 accent-blue-500"
          />
        </div>

        {error && <div className="text-xs text-rose-400">{error}</div>}

        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm font-medium text-white transition-colors"
          >
            <Save className="h-4 w-4" /> Apply Settings
          </button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
              <CheckCircle2 className="h-4 w-4" /> Settings updated
            </span>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5 space-y-2 text-xs">
        <h2 className="text-sm font-medium text-white mb-2">Connected Services</h2>
        <div className="flex justify-between text-zinc-400">
          <span>FastAPI Inference Service</span>
          <span className="font-mono text-zinc-200">{infHealth?.status ?? 'unreachable'}</span>
        </div>
        <div className="flex justify-between text-zinc-400">
          <span>NestJS Backend</span>
          <span className="font-mono text-zinc-200">{beHealth?.status ?? 'unreachable'}</span>
        </div>
        <div className="flex justify-between text-zinc-400">
          <span>Kafka Event Bus</span>
          <span className="font-mono text-zinc-200">
            {beHealth?.kafka.status ?? infHealth?.kafka_status ?? 'unknown'}
          </span>
        </div>
      </div>
    </div>
  );
};
