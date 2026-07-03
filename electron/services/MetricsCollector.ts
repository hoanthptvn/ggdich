export interface MetricRecord {
  providerId: string;
  success: boolean;
  latency: number;
  timestamp: number;
  isFallback: boolean;
  isRetry: boolean;
}

export interface ProviderMetrics {
  successRate: number; // 0 to 1
  averageLatency: number;
  minLatency: number;
  maxLatency: number;
  p50Latency: number;
  p95Latency: number;
  p99Latency: number;
  errorRate: number; // 0 to 1
  totalRequests: number;
  fallbackCount: number;
  retryCount: number;
  lastSuccess?: number;
  lastFailure?: number;
}

export class MetricsCollector {
  private records: MetricRecord[] = [];
  private readonly WINDOW_SIZE = 100; // Rolling window

  public record(metric: Omit<MetricRecord, 'timestamp'>) {
    this.records.push({ ...metric, timestamp: Date.now() });
    
    // Keep only the last WINDOW_SIZE records to prevent memory leak and provide rolling metrics
    if (this.records.length > this.WINDOW_SIZE) {
      this.records.shift();
    }
  }

  public getMetricsForProvider(providerId: string): ProviderMetrics {
    const providerRecords = this.records.filter(r => r.providerId === providerId);
    
    if (providerRecords.length === 0) {
      return {
        successRate: 1, // Assume healthy if no data
        errorRate: 0,
        averageLatency: 0,
        minLatency: 0,
        maxLatency: 0,
        p50Latency: 0,
        p95Latency: 0,
        p99Latency: 0,
        totalRequests: 0,
        fallbackCount: 0,
        retryCount: 0
      };
    }

    let successCount = 0;
    let totalLatency = 0;
    let fallbackCount = 0;
    let retryCount = 0;
    let lastSuccess: number | undefined;
    let lastFailure: number | undefined;
    
    const latencies: number[] = [];

    for (const r of providerRecords) {
      if (r.success) {
        successCount++;
        lastSuccess = Math.max(lastSuccess || 0, r.timestamp);
      } else {
        lastFailure = Math.max(lastFailure || 0, r.timestamp);
      }
      
      latencies.push(r.latency);
      totalLatency += r.latency;
      if (r.isFallback) fallbackCount++;
      if (r.isRetry) retryCount++;
    }
    
    latencies.sort((a, b) => a - b);
    const minLatency = latencies[0];
    const maxLatency = latencies[latencies.length - 1];
    const p50Latency = latencies[Math.floor(latencies.length * 0.50)];
    const p95Latency = latencies[Math.floor(latencies.length * 0.95)];
    const p99Latency = latencies[Math.floor(latencies.length * 0.99)];

    return {
      successRate: successCount / providerRecords.length,
      errorRate: (providerRecords.length - successCount) / providerRecords.length,
      averageLatency: totalLatency / providerRecords.length,
      minLatency,
      maxLatency,
      p50Latency,
      p95Latency,
      p99Latency,
      totalRequests: providerRecords.length,
      fallbackCount,
      retryCount,
      lastSuccess,
      lastFailure
    };
  }
}

export const metricsCollector = new MetricsCollector();
