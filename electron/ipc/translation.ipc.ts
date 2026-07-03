import { translationEngine } from '../services/TranslationEngine';
import { TranslateRequest } from '../../shared/types';
import { registerSafeHandler, registerSafeListener } from './IPCUtils';

export function registerTranslationIpc() {
  registerSafeListener('translate-text', async (e, request: TranslateRequest) => {
    translationEngine.translateText(request);
  }, { audit: true });

  registerSafeListener('improve-translation', async (e, request: TranslateRequest) => {
    translationEngine.improveTranslation(request);
  });

  registerSafeListener('translate-image', async (e, request: TranslateRequest) => {
    translationEngine.translateImage(request);
  });

  registerSafeListener('cancel-translation', async (e, requestId: string) => {
    translationEngine.stopTranslation(requestId);
  });

  // Provider Health IPCs
  registerSafeHandler('reset-provider-health', async (e, providerId?: string) => {
    const { providerHealthManager } = require('../services/ProviderHealthManager');
    providerHealthManager.resetHealth(providerId);
    return { success: true };
  });




  registerSafeListener('clear-translation-cache', async () => {
    translationEngine.clearCache();
  });

  registerSafeListener('sync-config', async (e, config: Record<string, any>) => {
    translationEngine.updateConfig(config);
  });

  // Placeholder for Snipping OCR feature
  registerSafeHandler('process-image-to-text', async (e, base64Img: string) => {
    // TODO: Send to Gemini 1.5 Flash Vision for OCR
    console.log('[TranslationIPC] process-image-to-text placeholder called');
    return null;
  });
}
