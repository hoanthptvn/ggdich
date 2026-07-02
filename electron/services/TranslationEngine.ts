import { windowManager } from '../managers/WindowManager';
import { translationCache } from './TranslationCache';
import { translationRouter } from './TranslationRouter';
import { translationQueue } from './TranslationQueue';
import { googleTranslator } from '../providers/GoogleTranslator';
import { geminiTranslator } from '../providers/GeminiTranslator';
import { AIModel } from '../../shared/types';
import { Profiler } from '../utils/Profiler';
import { TextNormalizer } from '../utils/TextNormalizer';
import dns from 'node:dns/promises';

export class TranslationEngine {
  public currentSourceLang = 'auto';
  public currentTargetLang = 'vi';
  
  public updateConfig(sl: string, tl: string) {
    if (sl) this.currentSourceLang = sl;
    if (tl) this.currentTargetLang = tl;
  }

  private async checkNetwork(): Promise<boolean> {
    try {
      await dns.lookup('google.com');
      return true;
    } catch (e) {
      return false;
    }
  }

  private async fetchWithTimeoutAndRetry(
    text: string, sourceLang: string, targetLang: string, providerId: string, model: string, baseSignal: AbortSignal, requestId: string
  ): Promise<string> {
    let provider = providerId === 'google' ? googleTranslator : geminiTranslator;
    let currentProviderId = providerId;
    let currentModel = model;
    let hasFallenBack = false;

    while (true) {
      if (baseSignal.aborted) throw new Error('AbortError');
      
      const timeoutController = new AbortController();
      const timeoutId = setTimeout(() => timeoutController.abort(new Error('Timeout')), 6000); // 6s Fast Timeout
      
      const onBaseAbort = () => timeoutController.abort(new Error('UserAbort'));
      baseSignal.addEventListener('abort', onBaseAbort);

      const profiler = new Profiler(`Translate: ${currentModel}`);
      
      try {
        const stream = provider.translateStream(text, sourceLang, targetLang, currentModel, timeoutController.signal);
        let fullText = '';
        let hasReceivedData = false;

        for await (const chunk of stream) {
          if (timeoutController.signal.aborted) break;
          hasReceivedData = true;
          fullText += chunk;
          translationQueue.sendChunk(fullText, requestId);
        }

        clearTimeout(timeoutId);
        baseSignal.removeEventListener('abort', onBaseAbort);
        
        if (!hasReceivedData) throw new Error('Empty response');
        
        profiler.end();
        return fullText;

      } catch (e: any) {
        clearTimeout(timeoutId);
        baseSignal.removeEventListener('abort', onBaseAbort);

        // If the user triggered an actual abort, throw it upwards to kill the request.
        if (baseSignal.aborted) {
          throw new Error('AbortError');
        }

        console.error(`[Request #${requestId}] ${currentModel} failed:`, e.message || 'Timeout/Unknown');

        if (!hasFallenBack) {
          hasFallenBack = true;
          if (currentProviderId === 'google') {
            console.log(`[Request #${requestId}] Falling back to Gemini instantly...`);
            currentProviderId = 'gemini';
            currentModel = 'gemini-3.1-flash-lite';
            provider = geminiTranslator;
            continue;
          } else if (currentProviderId === 'gemini') {
            console.log(`[Request #${requestId}] Falling back to Google instantly...`);
            currentProviderId = 'google';
            currentModel = 'google';
            provider = googleTranslator;
            continue;
          }
        }

        throw e;
      }
    }
  }

  public async translateText(
    rawText: string, 
    sourceLang: string, 
    targetLang: string, 
    debounceMs = 0,
    preferredModel?: AIModel
  ) {
    if (!rawText.trim() || rawText === '[Đang phân tích hình ảnh...]') {
      windowManager.sendToMain('translation-chunk', '');
      return;
    }

    const text = TextNormalizer.cleanText(rawText);
    if (!text.trim()) {
      windowManager.sendToMain('translation-chunk', '');
      return;
    }

    const isOnline = await this.checkNetwork();
    if (!isOnline) {
      const { Notification } = require('electron');
      const path = require('path');
      if (Notification.isSupported()) {
        new Notification({
          title: 'Trợ lý dịch thuật',
          body: 'Không có kết nối Internet. Vui lòng kiểm tra lại mạng!',
          silent: false,
          icon: path.join(process.env.VITE_PUBLIC as string, 'icon.png')
        }).show();
      }
      translationQueue.sendSystemError('Không có kết nối Internet.');
      return;
    }

    windowManager.sendToMain('translation-started');

    const req = await translationQueue.createRequest(debounceMs);
    if (!req) return;
    const { signal, requestId } = req;

    const route = translationRouter.route(text, preferredModel);
    console.log(`[Request #${requestId}] Started: len=${text.length}, Src: ${sourceLang}, Tgt: ${targetLang}, Provider: ${route.provider}, Model: ${route.model}`);
    
    const cacheKey = translationCache.getCacheKey(text, sourceLang, targetLang, route.provider, route.model);
    const cached = translationCache.get(cacheKey);
    if (cached) {
      console.log(`[Request #${requestId}] Cached Hit. Target used: ${targetLang}`);
      translationQueue.sendChunk(cached, requestId, true);
      translationQueue.finishRequest(requestId);
      return;
    }

    if (sourceLang === 'auto') {
      this.detectLanguage(text, signal);
    }

    try {
      const fullText = await this.fetchWithTimeoutAndRetry(text, sourceLang, targetLang, route.provider, route.model, signal, requestId);
      
      translationCache.set(cacheKey, fullText);
      translationQueue.sendChunk(fullText, requestId, true);
      translationQueue.finishRequest(requestId);
      console.log(`[Request #${requestId}] Completed. Target used: ${targetLang}`);
    } catch (e: any) {
      if (e.name === 'AbortError' || e.message === 'AbortError' || e === 'New request') {
        console.log(`[Request #${requestId}] Aborted.`);
        return;
      }
      console.error(`[Request #${requestId}] Final Failure:`, e);
      translationQueue.sendSystemError('Hiện không thể kết nối tới dịch vụ dịch.');
      translationQueue.finishRequest(requestId);
    }
  }

  public async translateImage(base64Image: string, sourceLang: string, targetLang: string, preferredModel?: AIModel) {
    windowManager.sendToMain('translation-started');

    const req = await translationQueue.createRequest(0);
    if (!req) return;
    const { signal, requestId } = req;

    const modelToUse = preferredModel?.startsWith('gemini') ? preferredModel : 'gemini-1.5-flash';

    try {
      let fullText = '';
      const stream = geminiTranslator.translateImageStream(base64Image, sourceLang, targetLang, modelToUse, signal);
      let hasReceivedData = false;
      
      for await (const chunk of stream) {
        if (signal.aborted) return;
        hasReceivedData = true;
        fullText += chunk;
        translationQueue.sendChunk(fullText, requestId);
      }
      
      if (!hasReceivedData) throw new Error("Empty response");
      
      translationQueue.sendChunk(fullText, requestId, true);
      translationQueue.finishRequest(requestId);
    } catch (e: any) {
      if (e.name === 'AbortError' || e.message === 'AbortError' || e === 'New request') {
        return;
      }
      console.error(`[TranslationEngine] Image translation failed:`, e);
      translationQueue.sendSystemError(e.message || 'Dịch ảnh thất bại. Kiểm tra kết nối mạng hoặc API Key.');
      translationQueue.finishRequest(requestId);
    }
  }

  public clearCache() {
    translationCache.clear();
  }

  private detectLanguage(text: string, signal: AbortSignal) {
    try {
      const detectUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(text.slice(0, 150))}`;
      fetch(detectUrl, { signal })
        .then(res => res.json())
        .then(json => {
          if (json && json[2]) {
            windowManager.sendToMain('translation-detected-lang', json[2]);
          }
        })
        .catch(() => {});
    } catch(e) {}
  }
}

export const translationEngine = new TranslationEngine();
