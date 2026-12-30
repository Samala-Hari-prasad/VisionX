import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import App from './App';

vi.mock('./services/api', () => ({
  visionxApi: {
    getInferenceHealth: vi.fn().mockRejectedValue(new Error('offline')),
    getBackendHealth: vi.fn().mockRejectedValue(new Error('offline')),
    getAnalyticsOverview: vi.fn().mockRejectedValue(new Error('offline')),
    getAnalyticsCategories: vi.fn().mockRejectedValue(new Error('offline')),
    getAnalyticsTimeline: vi.fn().mockRejectedValue(new Error('offline')),
    getInferenceMetrics: vi.fn().mockRejectedValue(new Error('offline')),
    getDetections: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 12, totalPages: 1 }),
    getModelInfo: vi.fn().mockRejectedValue(new Error('offline')),
  },
}));

describe('VisionX Dashboard', () => {
  it('renders sidebar navigation and overview page with API offline error banner', async () => {
    render(<App />);
    expect(screen.getByText('VisionX')).toBeInTheDocument();
    expect(screen.getByText('Platform Overview')).toBeInTheDocument();
    expect(await screen.findByText(/Unable to reach VisionX services/i)).toBeInTheDocument();
  });

  it('switches to Live Detection view when clicked', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('Live Detection'));
    expect(screen.getByText('Run Detection')).toBeInTheDocument();
  });
});
