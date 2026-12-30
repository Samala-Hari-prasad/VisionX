import React, { useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { OverviewPage } from './pages/OverviewPage';
import { LiveDetectionPage } from './pages/LiveDetectionPage';
import { ImageAnalysisPage } from './pages/ImageAnalysisPage';
import { VideoAnalysisPage } from './pages/VideoAnalysisPage';
import { DetectionHistoryPage } from './pages/DetectionHistoryPage';
import { ModelPerformancePage } from './pages/ModelPerformancePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { visionxApi } from './services/api';
import type { NavPage } from './types/visionx';

export function App() {
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [inferenceOnline, setInferenceOnline] = useState(false);
  const [backendOnline, setBackendOnline] = useState(false);

  useEffect(() => {
    const checkHealth = async () => {
      const [inf, be] = await Promise.allSettled([
        visionxApi.getInferenceHealth(),
        visionxApi.getBackendHealth(),
      ]);
      setInferenceOnline(inf.status === 'fulfilled' && inf.value.status === 'ok');
      setBackendOnline(be.status === 'fulfilled' && be.value.status === 'ok');
    };
    checkHealth();
    const id = setInterval(checkHealth, 15000);
    return () => clearInterval(id);
  }, []);

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return <OverviewPage />;
      case 'live-detection':
        return <LiveDetectionPage />;
      case 'image-analysis':
        return <ImageAnalysisPage />;
      case 'video-analysis':
        return <VideoAnalysisPage />;
      case 'detection-history':
        return <DetectionHistoryPage />;
      case 'model-performance':
        return <ModelPerformancePage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'settings':
        return <SettingsPage />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#09090b] text-zinc-100">
      <Sidebar
        activePage={activePage}
        onSelect={setActivePage}
        inferenceOnline={inferenceOnline}
        backendOnline={backendOnline}
      />
      <main className="flex-1 min-w-0 p-6 lg:p-8 overflow-y-auto">
        <div className="max-w-7xl mx-auto">{renderPage()}</div>
      </main>
    </div>
  );
}

export default App;
