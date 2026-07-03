import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('electron', () => ({
  app: {
    getPath: vi.fn().mockReturnValue('/mock/path')
  }
}));

import { translationPipeline } from '../../electron/services/TranslationPipeline';
import { translationCache } from '../../electron/services/TranslationCache';
import { translationRequestManager } from '../../electron/managers/TranslationRequestManager';
import { historyRepository } from '../../electron/repositories/HistoryRepository';
import { providerRegistry } from '../../electron/services/ProviderRegistry';
import { SuccessProvider } from './FakeProviders';

describe('TranslationFlow Integration', () => {
  beforeEach(() => {
    // @ts-ignore
    providerRegistry.providers.clear();
    providerRegistry.register('gemini', new SuccessProvider('Integrated Gemini Result'));
    providerRegistry.register('google', new SuccessProvider('Integrated Google Result'));
    
    translationCache.clear();
    vi.spyOn(historyRepository, 'save').mockReturnValue(1);
  });

  it('should execute full pipeline: Router -> Executor -> Cache -> History', async () => {
    const text = 'hello integration';
    const request = {
      text,
      sourceLang: 'en',
      targetLang: 'vi',
      mode: 'best' as any,
      metadata: { isImprove: false, isOCR: false }
    };
    const result = await translationPipeline.execute(request);
    
    expect(result).toBe('Integrated Gemini Result');
    
    // Check Cache was populated
    const cacheKey = translationCache.getCacheKey(text, 'en', 'vi', 'best', false);
    expect(translationCache.get(cacheKey)).toBe('Integrated Gemini Result');
    
    // Check History was called
    expect(historyRepository.save).toHaveBeenCalledWith({
      sourceText: text,
      translatedText: 'Integrated Gemini Result',
      sourceLanguage: 'en',
      targetLanguage: 'vi',
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      mode: 'best',
      isFavorite: false,
    });
  });
});
