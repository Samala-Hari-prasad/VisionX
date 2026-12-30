import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Search, X } from 'lucide-react';
import { visionxApi } from '../services/api';
import type { DetectionRecord, PaginatedDetections } from '../types/visionx';

export const DetectionHistoryPage: React.FC = () => {
  const [data, setData] = useState<PaginatedDetections | null>(null);
  const [page, setPage] = useState(1);
  const [objectClass, setObjectClass] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [selected, setSelected] = useState<DetectionRecord | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const res = await visionxApi.getDetections({
        page,
        limit: 12,
        objectClass: objectClass.trim() || undefined,
        source: sourceFilter.trim() || undefined,
      });
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, [page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchRecords();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white tracking-tight">Detection History</h1>
        <p className="text-sm text-zinc-400">
          Persistent detection records queried from PostgreSQL via NestJS
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="rounded-xl border border-zinc-800/80 bg-[#111115] p-4 flex flex-wrap items-center gap-3"
      >
        <input
          type="text"
          placeholder="Filter by class (e.g. person, car)"
          value={objectClass}
          onChange={(e) => setObjectClass(e.target.value)}
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none"
        />
        <input
          type="text"
          placeholder="Filter by source filename"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3.5 py-1.5 text-sm font-medium text-white transition-colors"
        >
          <Search className="h-3.5 w-3.5" /> Filter
        </button>
      </form>

      <div className="rounded-xl border border-zinc-800/80 bg-[#111115] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400 bg-zinc-900/40">
                <th className="px-4 py-3 font-medium">Detection ID</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Objects</th>
                <th className="px-4 py-3 font-medium">Latency</th>
                <th className="px-4 py-3 font-medium">Model</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 font-medium text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                    Loading records...
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                    No detection records found.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-zinc-900/40 text-zinc-300">
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-400">
                      {item.detectionId.slice(0, 12)}...
                    </td>
                    <td className="px-4 py-3 font-medium text-white">{item.source}</td>
                    <td className="px-4 py-3 tabular-nums">{item.totalObjects}</td>
                    <td className="px-4 py-3 tabular-nums">{item.processingTimeMs.toFixed(1)} ms</td>
                    <td className="px-4 py-3 text-blue-400">
                      {item.modelName} ({item.backend})
                    </td>
                    <td className="px-4 py-3 text-zinc-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelected(item)}
                        className="inline-flex items-center gap-1 rounded border border-zinc-700 px-2 py-1 text-[11px] text-zinc-200 hover:bg-zinc-800"
                      >
                        <Eye className="h-3 w-3" /> Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data && (
          <div className="flex items-center justify-between border-t border-zinc-800 px-4 py-3 text-xs text-zinc-400">
            <span>
              Page {data.page} of {data.totalPages} ({data.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-zinc-800 p-1 hover:bg-zinc-800 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-zinc-800 p-1 hover:bg-zinc-800 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-zinc-800 bg-[#111115] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                Detection Details — {selected.source}
              </h3>
              <button
                onClick={() => setSelected(null)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {selected.annotatedImageBase64 && (
              <img
                src={selected.annotatedImageBase64}
                alt={selected.source}
                className="w-full max-h-72 object-contain rounded-lg bg-zinc-950 border border-zinc-800"
              />
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
              {selected.detectedObjects.map((obj) => (
                <div
                  key={obj.id}
                  className="rounded border border-zinc-800 bg-zinc-900/60 px-2.5 py-2 text-xs"
                >
                  <div className="font-medium text-white capitalize">{obj.className}</div>
                  <div className="text-zinc-400">
                    Conf: {(obj.confidence * 100).toFixed(1)}%
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
