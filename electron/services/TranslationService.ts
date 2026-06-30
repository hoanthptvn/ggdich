import { googleTranslator } from '../providers/GoogleTranslator';
import { geminiTranslator } from '../providers/GeminiTranslator';
import { windowManager } from '../managers/WindowManager';
import { Profiler } from '../utils/Profiler';

export class TranslationService {
  private currentAbortController: AbortController | null = null;
  private cache: Map<string, string> = new Map();
  private MAX_CACHE_SIZE = 500;

  private getCacheKey(text: string, sl: string, tl: string, model: string): string {
    return `${model}|${sl}|${tl}|${text}`;
  }

  private saveToCache(key: string, value: string) {
    this.cache.set(key, value);
    if (this.cache.size > this.MAX_CACHE_SIZE) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
  }

  public clearCache() {
    this.cache.clear();
    console.log('[TranslationService] Cache cleared manually');
  }

  public async handleTranslateText(text: string, sl: string, tl: string, initialModel: string) {
    const profiler = new Profiler(`Translate: ${initialModel}`);
    
    if (this.currentAbortController) {
      this.currentAbortController.abort('New request');
    }
    this.currentAbortController = new AbortController();
    const signal = this.currentAbortController.signal;

    const cacheKey = this.getCacheKey(text, sl, tl, initialModel);
    if (this.cache.has(cacheKey)) {
      const cachedResult = this.cache.get(cacheKey)!;
      // Bring to front (LRU)
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, cachedResult);
      
      windowManager.sendToMain('translation-chunk', cachedResult);
      windowManager.sendToMain('translation-done');
      profiler.step('LRU Cache Hit');
      profiler.end();
      return;
    }
    profiler.step('Init & Cache Miss');

    if (sl === 'auto') {
      // Tự động phát hiện ngôn ngữ ngầm qua Google API
      try {
        const detectUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(text.slice(0, 150))}`;
        fetch(detectUrl)
          .then(res => res.json())
          .then(json => {
            if (json && json[2]) {
              windowManager.sendToMain('translation-detected-lang', json[2]);
            }
          })
          .catch(() => {});
      } catch(e) {}
    }

    const wordCount = text.trim().split(/\s+/).length;
    let primaryModel = initialModel;
    
    // Auto-Routing: < 10 words -> Google (fast), >= 10 words -> Gemini (contextual)
    if (wordCount < 10) {
      primaryModel = 'google';
    } else if (initialModel === 'google' || initialModel === 'auto') {
      primaryModel = 'gemini-3.1-flash-lite';
    }

    const modelsToTry = [primaryModel, ...['gemini-3.1-flash-lite', 'gemini-2.5-flash', 'google'].filter(m => m !== primaryModel)];
    
    for (const model of modelsToTry) {
      try {
        if (model !== primaryModel) {
          windowManager.sendToMain('translation-chunk', `[ Mạng AI ${primaryModel} quá tải, đang chuyển sang ${model}... ]`);
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        if (signal.aborted) return;

        const provider = model === 'google' ? googleTranslator : geminiTranslator;
        let fullText = '';
        const stream = provider.translateStream(text, sl, tl, model, signal);
        let hasReceivedData = false;
        
        let firstChunk = true;
        for await (const chunk of stream) {
          if (signal.aborted) return;
          if (firstChunk) {
            profiler.step(`${model} API (TTFT)`);
            firstChunk = false;
          }
          hasReceivedData = true;
          fullText += chunk; // Note: Google yields once, Gemini yields chunks
          windowManager.sendToMain('translation-chunk', fullText);
        }
        
        if (!hasReceivedData) throw new Error("Empty response");
        
        this.saveToCache(cacheKey, fullText);
        windowManager.sendToMain('translation-done');
        profiler.step(`${model} API (Complete)`);
        profiler.end();
        return;
      } catch (e: any) {
        if (e.name === 'AbortError' || e.message === 'AbortError' || e === 'New request') {
          return;
        }
        
        console.error(`[TranslationService] Model ${model} failed:`, e.message || e);
        if (model === modelsToTry[modelsToTry.length - 1]) {
          windowManager.sendToMain('translation-chunk', '⚠️ Lỗi: Tất cả các server dịch vụ đều đang quá tải hoặc hết hạn ngạch. Xin vui lòng thử lại sau vài phút.');
        }
      }
    }
    windowManager.sendToMain('translation-done');
  }

  public async handleTranslateImage(base64Image: string, sl: string, tl: string, initialModel: string) {
    if (this.currentAbortController) {
      this.currentAbortController.abort('New request');
    }
    this.currentAbortController = new AbortController();
    const signal = this.currentAbortController.signal;

    if (initialModel === 'google') {
      initialModel = 'gemini-3.1-flash-lite';
    }
    
    const modelsToTry = [initialModel, ...['gemini-3.1-flash-lite', 'gemini-2.5-flash'].filter(m => m !== initialModel)];
    
    for (const model of modelsToTry) {
      try {
        let fullText = '';
        const stream = geminiTranslator.translateImageStream(base64Image, sl, tl, model, signal);
        let hasReceivedData = false;
        
        for await (const chunk of stream) {
          hasReceivedData = true;
          fullText += chunk;
          windowManager.sendToMain('translation-chunk', fullText);
        }
        
        if (!hasReceivedData) throw new Error("Empty response");
        
        windowManager.sendToMain('translation-done');
        return;
      } catch (e: any) {
        if (e.name === 'AbortError' || e.message === 'AbortError' || e === 'New request') {
          return; // Im lặng bỏ qua vì người dùng đã gửi hình ảnh mới
        }

        console.error(`[TranslationService] Model ${model} failed for image:`, e.message || e);
        if (model === modelsToTry[modelsToTry.length - 1]) {
          windowManager.sendToMain('translation-chunk', '⚠️ Lỗi: Cả 2 hệ thống AI đọc ảnh đều đang quá tải (Quota Exceeded). Xin vui lòng thử lại sau ít phút.');
        } else {
          windowManager.sendToMain('translation-chunk', `[ AI đọc ảnh ${model} đang quá tải, thử kết nối AI dự phòng... ]`);
          await new Promise(resolve => setTimeout(resolve, 800));
        }
      }
    }
    windowManager.sendToMain('translation-done');
  }
}

export const translationService = new TranslationService();
