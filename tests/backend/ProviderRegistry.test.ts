import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ProviderRegistry } from '../../electron/services/ProviderRegistry';
import { SuccessProvider } from './FakeProviders';
import { providerHealthManager } from '../../electron/services/ProviderHealthManager';
import { UnknownProviderError, ProviderUnavailableError } from '../../electron/services/errors/ProviderErrors';

describe('ProviderRegistry', () => {
  let registry: ProviderRegistry;

  beforeEach(() => {
    registry = new ProviderRegistry();
    const fakeGemini = new SuccessProvider('Gemini Result');
    const fakeGoogle = new SuccessProvider('Google Result');
    
    registry.register('fake_gemini', fakeGemini);
    registry.register('fake_google', fakeGoogle);
    
    // Reset health manager
    providerHealthManager.resetHealth();
  });

  it('should resolve healthy provider', () => {
    const resolved = registry.resolve('fake_gemini');
    expect(resolved.providerId).toBe('fake_gemini');
    expect(resolved.provider).toBeDefined();
  });

  it('should throw UnknownProviderError for non-existent provider', () => {
    expect(() => registry.resolve('not_exist')).toThrow(UnknownProviderError);
  });

  it('should throw ProviderUnavailableError if provider is DEAD', () => {
    // Mock health manager to return DEAD
    vi.spyOn(providerHealthManager, 'isAvailable').mockReturnValueOnce(false);
    vi.spyOn(providerHealthManager, 'getHealth').mockReturnValueOnce({ state: 'DEAD' } as any);
    
    expect(() => registry.resolve('fake_gemini')).toThrow(ProviderUnavailableError);
  });
});
