import { describe, it, expect, beforeEach } from 'vitest';
import { MetricsCollector } from '../../electron/services/MetricsCollector';

describe('MetricsCollector', () => {
  let collector: MetricsCollector;

  beforeEach(() => {
    collector = new MetricsCollector();
  });

  it('should calculate percentiles and min/max correctly', () => {
    const latencies = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
    // 10 items. 
    // index 50% = 5 (600)
    // index 95% = 9 (1000)
    
    latencies.forEach(lat => {
      collector.record({
        providerId: 'gemini',
        success: true,
        latency: lat,
        isFallback: false,
        isRetry: false
      });
    });

    const metrics = collector.getMetricsForProvider('gemini');
    expect(metrics.totalRequests).toBe(10);
    expect(metrics.minLatency).toBe(100);
    expect(metrics.maxLatency).toBe(1000);
    expect(metrics.p50Latency).toBe(600);
    expect(metrics.p95Latency).toBe(1000);
    expect(metrics.p99Latency).toBe(1000);
    expect(metrics.averageLatency).toBe(550);
  });

  it('should isolate metrics between providers', () => {
    collector.record({ providerId: 'gemini', success: false, latency: 1000, isFallback: false, isRetry: false });
    collector.record({ providerId: 'google', success: true, latency: 200, isFallback: false, isRetry: false });

    const gemini = collector.getMetricsForProvider('gemini');
    const google = collector.getMetricsForProvider('google');

    expect(gemini.errorRate).toBe(1);
    expect(google.errorRate).toBe(0);
    expect(gemini.totalRequests).toBe(1);
    expect(google.totalRequests).toBe(1);
  });

  it('should drop old records based on WINDOW_SIZE', () => {
    for (let i = 0; i < 150; i++) {
      collector.record({ providerId: 'gemini', success: true, latency: 10, isFallback: false, isRetry: false });
    }

    const metrics = collector.getMetricsForProvider('gemini');
    // Assuming WINDOW_SIZE is 100
    expect(metrics.totalRequests).toBe(100);
  });
});
