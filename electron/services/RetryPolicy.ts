import { logger } from '../utils/Logger';

export enum BackoffStrategy {
  Linear,
  Exponential,
  Constant,
  Immediate
}

export interface RetryPolicyConfig {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  strategy?: BackoffStrategy;
}

export class RetryPolicy {
  private readonly MAX_RETRIES: number;
  private readonly BASE_DELAY_MS: number;
  private readonly MAX_DELAY_MS: number;
  private readonly STRATEGY: BackoffStrategy;
  
  // Retry Budget
  private retryCount = 0;
  private totalRequests = 0;
  private readonly MAX_RETRY_RATIO = 0.2; // Max 20% retries out of total requests
  private readonly MIN_REQUESTS_BEFORE_BUDGET = 20;

  constructor(
    config: RetryPolicyConfig = {},
    private clock: { sleep: (ms: number) => Promise<void> } = { sleep: (ms) => new Promise(res => setTimeout(res, ms)) },
    private random: () => number = Math.random
  ) {
    this.MAX_RETRIES = config.maxRetries ?? 2;
    this.BASE_DELAY_MS = config.baseDelayMs ?? 500;
    this.MAX_DELAY_MS = config.maxDelayMs ?? 3000;
    this.STRATEGY = config.strategy ?? BackoffStrategy.Exponential;
  }

  public async execute<T>(
    operation: () => Promise<T>, 
    isRetryable: (error: any) => boolean
  ): Promise<T> {
    this.totalRequests++;
    let attempt = 0;

    while (true) {
      try {
        return await operation();
      } catch (error: any) {
        if (!isRetryable(error)) {
          throw error;
        }

        if (attempt >= this.MAX_RETRIES) {
          logger.warn(`[RetryPolicy] Exhausted max retries (${this.MAX_RETRIES})`);
          throw error;
        }

        if (!this.hasRetryBudget()) {
          logger.warn(`[RetryPolicy] Retry budget exhausted (total: ${this.totalRequests}, retries: ${this.retryCount}). Failing fast.`);
          throw error;
        }

        attempt++;
        this.retryCount++;
        
        let delay = this.BASE_DELAY_MS;
        switch (this.STRATEGY) {
          case BackoffStrategy.Immediate:
            delay = 0;
            break;
          case BackoffStrategy.Constant:
            delay = this.BASE_DELAY_MS;
            break;
          case BackoffStrategy.Linear:
            delay = this.BASE_DELAY_MS * attempt;
            break;
          case BackoffStrategy.Exponential:
            delay = this.BASE_DELAY_MS * Math.pow(2, attempt - 1);
            break;
        }
        
        delay = Math.min(this.MAX_DELAY_MS, delay);
        
        // Apply jitter only if there's a base delay
        let finalDelay = delay;
        if (delay > 0) {
           const jitter = this.random() * 200; // 0-200ms jitter
           finalDelay += jitter;
        }

        logger.info(`[RetryPolicy] Retrying in ${Math.round(finalDelay)}ms (Attempt ${attempt}/${this.MAX_RETRIES})`);
        
        if (finalDelay > 0) {
          await this.clock.sleep(finalDelay);
        }
      }
    }
  }

  private hasRetryBudget(): boolean {
    if (this.totalRequests < this.MIN_REQUESTS_BEFORE_BUDGET) return true;
    const ratio = this.retryCount / this.totalRequests;
    return ratio < this.MAX_RETRY_RATIO;
  }
}

export const retryPolicy = new RetryPolicy();
