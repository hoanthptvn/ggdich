import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TranslationService } from '../../electron/services/TranslationService';
import { googleTranslator } from '../../electron/providers/GoogleTranslator';
import { geminiTranslator } from '../../electron/providers/GeminiTranslator';
import { windowManager } from '../../electron/managers/WindowManager';

vi.mock('../../electron/providers/GoogleTranslator', () => ({
  googleTranslator: {
    translate: vi.fn()
  }
}));

vi.mock('../../electron/providers/GeminiTranslator', () => ({
  geminiTranslator: {
    translateStream: vi.fn(),
    translateImageStream: vi.fn()
  }
}));

vi.mock('../../electron/managers/WindowManager', () => ({
  windowManager: {
    sendToMain: vi.fn()
  }
}));

describe('TranslationService', () => {
  let service: TranslationService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new TranslationService();
  });

  it('should translate using google translator', async () => {
    vi.mocked(googleTranslator.translate).mockResolvedValue('Xin chào');
    
    await service.handleTranslateText('hello', 'en', 'vi', 'google');
    
    expect(googleTranslator.translate).toHaveBeenCalledWith('hello', 'en', 'vi');
    expect(windowManager.sendToMain).toHaveBeenCalledWith('translation-chunk', 'Xin chào');
    expect(windowManager.sendToMain).toHaveBeenCalledWith('translation-done');
  });

  it('should handle Gemini stream correctly', async () => {
    async function* mockStream() {
      yield 'Xin ';
      yield 'chào';
    }
    vi.mocked(geminiTranslator.translateStream).mockReturnValue(mockStream() as any);
    
    await service.handleTranslateText('hello', 'en', 'vi', 'gemini-3.1-flash-lite');
    
    expect(windowManager.sendToMain).toHaveBeenCalledWith('translation-chunk', 'Xin ');
    expect(windowManager.sendToMain).toHaveBeenCalledWith('translation-chunk', 'Xin chào');
    expect(windowManager.sendToMain).toHaveBeenCalledWith('translation-done');
  });
});
