import { ipcMain } from 'electron';
import { translationService } from '../services/TranslationService';
import { TranslationRequest, TranslationImageRequest } from '../../shared/types';

export function registerTranslationIpc() {
  ipcMain.on('translate-text', (e, request: TranslationRequest) => {
    translationService.handleTranslateText(
      request.text, 
      request.sourceLang, 
      request.targetLang, 
      request.model
    );
  });

  ipcMain.on('translate-image', (e, request: TranslationImageRequest) => {
    translationService.handleTranslateImage(
      request.base64Img,
      request.sourceLang,
      request.targetLang,
      request.model
    );
  });

  ipcMain.on('clear-translation-cache', () => {
    translationService.clearCache();
  });

  // Placeholder for Snipping OCR feature
  ipcMain.handle('process-image-to-text', async (e, base64Img: string) => {
    // TODO: Send to Gemini 1.5 Flash Vision for OCR
    console.log('[TranslationIPC] process-image-to-text placeholder called');
    return null;
  });
}
