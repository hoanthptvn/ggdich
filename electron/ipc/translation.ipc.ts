import { ipcMain } from 'electron';
import { translationEngine } from '../services/TranslationEngine';
import { TranslationRequest, TranslationImageRequest } from '../../shared/types';

export function registerTranslationIpc() {
  ipcMain.on('translate-text', (e, request: TranslationRequest) => {
    // When triggered from UI (e.g. hitting Enter or changing language), we add a debounce of 300ms
    translationEngine.translateText(
      request.text, 
      request.sourceLang, 
      request.targetLang, 
      300, 
      request.model
    );
  });

  ipcMain.on('translate-image', (e, request: TranslationImageRequest) => {
    translationEngine.translateImage(
      request.base64Img,
      request.sourceLang,
      request.targetLang,
      request.model
    );
  });

  ipcMain.on('clear-translation-cache', () => {
    translationEngine.clearCache();
  });

  ipcMain.on('sync-config', (e, config: { sourceLang?: string, targetLang?: string }) => {
    translationEngine.updateConfig(config.sourceLang || '', config.targetLang || '');
  });

  // Placeholder for Snipping OCR feature
  ipcMain.handle('process-image-to-text', async (e, base64Img: string) => {
    // TODO: Send to Gemini 1.5 Flash Vision for OCR
    console.log('[TranslationIPC] process-image-to-text placeholder called');
    return null;
  });
}
