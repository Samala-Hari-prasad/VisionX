import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { visionxApi } from '../services/api';
import type { CategoryStat, TimelinePoint } from '../types/visionx';

export const AnalyticsPage: React.FC = () => {
  const [categories, setCategories] = useState<CategoryStat[]>([]);
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);

  useEffect(() => {
    Promise.allSettled([
      visionxApi.getAnalyticsCategories(),
      visionxApi.getAnalyticsTimeline(),
    ]).then(([c, t]) => {
      if (c.status === 'fulfilled') setCategories(c.value);
      if (t.status === 'fulfilled') setTimeline(t.value);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white tracking-tight">Analytics</h1>
        <p className="text-sm text-zinc-400">
          Object class distribution, average confidence, and latency trends from PostgreSQL
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5">
          <h2 className="text-sm font-medium text-white mb-4">Top Detected Categories</h2>
          {categories.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-zinc-500">
              No category data available yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categories}>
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
                  <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-zinc-800/80 bg-[#111115] p-5">
          <h2 className="text-sm font-medium text-white mb-4">Average Latency Over Time</h2>
          {timeline.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-zinc-500">
              No timeline data available yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timeline}>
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
                  <Line type="monotone" dataKey="avgLatencyMs" stroke="#8b5cf6" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
