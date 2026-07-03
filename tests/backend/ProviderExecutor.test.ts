import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ProviderExecutor } from '../../electron/services/ProviderExecutor';
import { providerRegistry } from '../../electron/services/ProviderRegistry';
import { providerHealthManager } from '../../electron/services/ProviderHealthManager';
import { fallbackPolicy } from '../../electron/services/FallbackPolicy';
import { NoProviderAvailableError } from '../../electron/services/errors/ProviderErrors';
import { SuccessProvider, FailProvider, ConfigProvider, AbortProvider } from './FakeProviders';

describe('ProviderExecutor', () => {
  let executor: ProviderExecutor;

  beforeEach(() => {
    executor = new ProviderExecutor();
    providerHealthManager.resetHealth();
    
    // Clear registry and add fakes
    // @ts-ignore
    providerRegistry.providers.clear();
    
    providerRegistry.register('gemini', new SuccessProvider('Gemini Result'));
    providerRegistry.register('google', new SuccessProvider('Google Result'));
    
    // Default fallback mock
    vi.spyOn(fallbackPolicy, 'getNextProviderId').mockImplementation((currentId) => {
      if (currentId === 'gemini') return 'google';
      return null;
    });
  });

  const consumeStream = async (stream: AsyncGenerator<string, void, unknown>) => {
    let text = '';
    for await (const chunk of stream) {
      text += chunk;
    }
    return text;
  };

  it('should execute successfully without fallback', async () => {
    const { stream, providerId } = await executor.executeStream('gemini', 'gemini-model', 'hello', 'en', 'vi');
    const result = await consumeStream(stream);
    
    expect(providerId).toBe('gemini');
    expect(result).toBe('Gemini Result');
  });

  it('should exhaust fallback chain and throw NoProviderAvailableError', async () => {
    providerRegistry.register('gemini', new FailProvider(500, 'Gemini Error'));
    providerRegistry.register('google', new FailProvider(500, 'Google Error'));

    await expect(
      executor.executeStream('gemini', 'gemini-model', 'hello', 'en', 'vi')
    ).rejects.toThrow(NoProviderAvailableError);
  });

  it('should fallback immediately on 429 and succeed on next provider', async () => {
    providerRegistry.register('gemini', new FailProvider(429, 'Rate limit exceeded'));
    
    const { stream, providerId, fallbackHistory } = await executor.executeStream('gemini', 'gemini-model', 'hello', 'en', 'vi');
    const result = await consumeStream(stream);
    
    expect(providerId).toBe('google');
    expect(result).toBe('Google Result');
    expect(fallbackHistory.length).toBe(1);
    expect(fallbackHistory[0]).toContain('gemini:Rate limit exceeded');
  });

  it('should bubble up AbortError immediately without fallback', async () => {
    providerRegistry.register('gemini', new AbortProvider());
    
    await expect(
      executor.executeStream('gemini', 'gemini-model', 'hello', 'en', 'vi')
    ).rejects.toThrow('AbortError');
  });

  it('should fallback on ConfigurationError (e.g. missing API key)', async () => {
    providerRegistry.register('gemini', new ConfigProvider());
    
    const { stream, providerId } = await executor.executeStream('gemini', 'gemini-model', 'hello', 'en', 'vi');
    const result = await consumeStream(stream);
    
    expect(providerId).toBe('google');
    expect(result).toBe('Google Result');
  });
});
