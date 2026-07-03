import { HealthScore, ProviderHealth } from '../../shared/types';
import type { ProviderState } from '../../shared/types';
import { eventBus, AppEvent } from './EventBus';
import { metricsCollector } from './MetricsCollector';
import { logger } from '../utils/Logger';

export interface ProviderHealthConfig {
  minSamples: number;
  degradedSuccessRate: number;
  deadSuccessRate: number;
  rollingWindow: number;
}

const DEFAULT_CONFIG: ProviderHealthConfig = {
  minSamples: 5,
  degradedSuccessRate: 0.8,
  deadSuccessRate: 0.3,
  rollingWindow: 100
};

export class ProviderHealthManager {
  private states: Map<string, ProviderHealth> = new Map();
  private config: ProviderHealthConfig;

  constructor(config: Partial<ProviderHealthConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    eventBus.subscribe(AppEvent.PROVIDER_FAILED, (payload) => this.handleProviderFailed(payload));
    eventBus.subscribe(AppEvent.PROVIDER_SUCCESS, (payload) => this.handleProviderSuccess(payload));
  }

  public getHealth(providerId: string): ProviderHealth {
    if (!this.states.has(providerId)) {
      this.states.set(providerId, {
        providerId,
        state: 'UNKNOWN',
        healthScore: 100,
        errorRate: 0,
        averageLatency: 0
      });
    }
    return this.states.get(providerId)!;
  }

  public isAvailable(providerId: string): boolean {
    const health = this.getHealth(providerId);
    if (health.state === 'DEAD') return false;
    if (health.state === 'BLOCKED' && health.disabledUntil && Date.now() < health.disabledUntil) {
      return false;
    }
    return true;
  }

  public resetHealth(providerId?: string) {
    if (providerId) {
      this.states.delete(providerId);
      logger.info(`[HealthManager] Health state reset for provider: ${providerId}`);
    } else {
      this.states.clear();
      logger.info(`[HealthManager] Health state reset for all providers`);
    }
  }

  private handleProviderFailed({ providerId, error, retryDelayMs }: { providerId: string, error: any, retryDelayMs?: number }) {
    const health = this.getHealth(providerId);
    health.lastFailure = Date.now();

    const errMessage = (error.message || error.toString()).toLowerCase();
    const status = error.status || error.statusCode || 500;

    // Error Classifier
    if (error.name === 'ProviderConfigurationError') {
      health.state = 'DEAD';
      health.disabledUntil = Infinity;
      // We do not log here to avoid duplicate logs, since TranslationEngine already logs the event block.
    } else if (status === 401 || status === 403 || errMessage.includes('401') || errMessage.includes('403') || errMessage.includes('api_key') || errMessage.includes('unauthorized') || errMessage.includes('forbidden')) {
      health.state = 'DEAD';
      health.disabledUntil = Infinity;
      logger.error(`[HealthManager] ${providerId} marked as DEAD (Auth/Permission error).`);
    } else if (status === 429 || errMessage.includes('429') || errMessage.includes('quota')) {
      health.state = 'BLOCKED';
      const delay = retryDelayMs || 60000;
      health.disabledUntil = Date.now() + delay;
      logger.warn(`[HealthManager] ${providerId} marked as BLOCKED for ${Math.round(delay / 1000)}s (Rate Limit).`);
    } else if (status === 400 || errMessage.includes('400') || errMessage.includes('validation')) {
      // Validation error -> not provider's fault
    } else {
      // 5xx, Network, Timeout -> Update metrics and evaluate degraded state
      this.evaluateState(providerId);
    }
  }

  private handleProviderSuccess({ providerId }: { providerId: string }) {
    const health = this.getHealth(providerId);
    health.lastSuccess = Date.now();
    
    if (health.state === 'UNKNOWN' || health.state === 'DEGRADED') {
      health.state = 'HEALTHY';
    }
    this.evaluateState(providerId);
  }

  private evaluateState(providerId: string) {
    const health = this.getHealth(providerId);
    
    // Don't auto-evaluate if dead or explicitly blocked by time
    if (health.state === 'DEAD' || (health.state === 'BLOCKED' && health.disabledUntil && Date.now() < health.disabledUntil)) {
      return;
    }

    const metrics = metricsCollector.getMetricsForProvider(providerId);
    health.errorRate = metrics.errorRate;
    health.averageLatency = metrics.averageLatency;

    // Use total count to ensure minSamples
    if (metrics.totalRequests < this.config.minSamples) {
       health.state = 'HEALTHY';
       health.healthScore = 100;
       return;
    }

    const successRate = 1 - metrics.errorRate;

    if (successRate < this.config.deadSuccessRate) {
      health.state = 'DEAD'; // Statistically dead
      health.healthScore = 0;
      health.disabledUntil = Infinity; // Requires manual revive or very long cooldown
      logger.error(`[HealthManager] ${providerId} degraded to DEAD (Success Rate: ${(successRate*100).toFixed(1)}%).`);
    } else if (successRate < this.config.degradedSuccessRate) {
      health.state = 'DEGRADED';
      health.healthScore = Math.max(10, Math.round(successRate * 100));
      logger.warn(`[HealthManager] ${providerId} marked as DEGRADED (Success Rate: ${(successRate*100).toFixed(1)}%).`);
    } else {
      health.state = 'HEALTHY';
      // Health Score calculation (0 to 100) based on latency if healthy
      let score = 100;
      if (metrics.averageLatency > 1000) {
        score -= Math.min(40, (metrics.averageLatency - 1000) / 100);
      }
      health.healthScore = Math.max(0, Math.round(score));
    }
  }

  // Triggered by Background Health Monitor
  public revive(providerId: string) {
    const health = this.getHealth(providerId);
    health.state = 'HEALTHY';
    health.disabledUntil = undefined;
    health.healthScore = 100;
    eventBus.publish(AppEvent.PROVIDER_RECOVERED, { providerId });
    logger.info(`[HealthManager] ${providerId} manually revived.`);
  }
}

export const providerHealthManager = new ProviderHealthManager();
