import { describe, it, expect, vi } from 'vitest';
import { RetryPolicy, BackoffStrategy } from '../../electron/services/RetryPolicy';
import { ProviderConfigurationError } from '../../electron/services/errors/ProviderConfigurationError';

describe('RetryPolicy', () => {
  it('should retry on retryable error and succeed', async () => {
    let attempts = 0;
    const policy = new RetryPolicy({ maxRetries: 2, strategy: BackoffStrategy.Immediate });
    
    const operation = async () => {
      attempts++;
      if (attempts === 1) throw new Error('Timeout');
      return 'Success';
    };

    const result = await policy.execute(operation, () => true);
    expect(result).toBe('Success');
    expect(attempts).toBe(2);
  });

  it('should not retry on non-retryable error (e.g. 429)', async () => {
    let attempts = 0;
    const policy = new RetryPolicy({ maxRetries: 2, strategy: BackoffStrategy.Immediate });
    
    const operation = async () => {
      attempts++;
      throw new Error('429 Too Many Requests');
    };

    await expect(policy.execute(operation, (e) => !e.message.includes('429'))).rejects.toThrow('429 Too Many Requests');
    expect(attempts).toBe(1); // Should fail fast
  });

  it('should apply exponential backoff exactly as configured', async () => {
    let sleeps: number[] = [];
    const clock = { sleep: async (ms: number) => { sleeps.push(ms); } };
    const random = () => 0.5; // Fixed random for jitter (0.5 * 200 = 100ms jitter)

    const policy = new RetryPolicy(
      { maxRetries: 3, baseDelayMs: 500, strategy: BackoffStrategy.Exponential },
      clock,
      random
    );
    
    let attempts = 0;
    const operation = async () => {
      attempts++;
      throw new Error('Fail');
    };

    await expect(policy.execute(operation, () => true)).rejects.toThrow('Fail');
    
    expect(attempts).toBe(4); // 1 initial + 3 retries
    expect(sleeps.length).toBe(3);
    
    // Exponential formula: delay = base * 2^(attempt-1) + jitter
    // Attempt 1: 500 * 2^0 + 100 = 600
    // Attempt 2: 500 * 2^1 + 100 = 1100
    // Attempt 3: 500 * 2^2 + 100 = 2100
    expect(sleeps).toEqual([600, 1100, 2100]);
  });
});
