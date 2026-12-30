import React from 'react';
import {
  Activity,
  BarChart3,
  Camera,
  Cpu,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  Settings,
  Video,
} from 'lucide-react';
import type { NavPage } from '../types/visionx';

interface SidebarProps {
  activePage: NavPage;
  onSelect: (page: NavPage) => void;
  inferenceOnline: boolean;
  backendOnline: boolean;
}

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'live-detection', label: 'Live Detection', icon: Camera },
  { id: 'image-analysis', label: 'Image Analysis', icon: ImageIcon },
  { id: 'video-analysis', label: 'Video Analysis', icon: Video },
  { id: 'detection-history', label: 'Detection History', icon: History },
  { id: 'model-performance', label: 'Model Performance', icon: Cpu },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onSelect,
  inferenceOnline,
  backendOnline,
}) => {
  return (
    <aside className="w-64 shrink-0 border-r border-zinc-800/80 bg-[#0d0d11] flex flex-col justify-between min-h-screen">
      <div>
        <div className="px-5 py-5 border-b border-zinc-800/80 flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Activity className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">VisionX</div>
            <div className="text-[11px] text-zinc-400">CV Monitoring Platform</div>
          </div>
        </div>

        <nav className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/50 border border-transparent'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-zinc-800/80 space-y-2 text-xs">
        <div className="flex items-center justify-between text-zinc-400">
          <span>Inference API</span>
          <span className="flex items-center gap-1.5 font-medium text-zinc-200">
            <span
              className={`h-2 w-2 rounded-full ${
                inferenceOnline ? 'bg-emerald-400' : 'bg-rose-500'
              }`}
            />
            {inferenceOnline ? 'Online' : 'Offline'}
          </span>
        </div>
        <div className="flex items-center justify-between text-zinc-400">
          <span>NestJS Backend</span>
          <span className="flex items-center gap-1.5 font-medium text-zinc-200">
            <span
              className={`h-2 w-2 rounded-full ${
                backendOnline ? 'bg-emerald-400' : 'bg-rose-500'
              }`}
            />
            {backendOnline ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>
    </aside>
  );
};
