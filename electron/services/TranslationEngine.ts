import { ITranslationEngine } from './ITranslationEngine';
import { translationPipeline } from './TranslationPipeline';
import { translationCache } from './TranslationCache';
import { TranslateRequest } from '../../shared/types';
import { logger } from '../utils/Logger';

export class TranslationEngine implements ITranslationEngine {
  
  public translateText(request: TranslateRequest): void {
    const isOCR = request.metadata?.isOCR || false;
    const isImprove = request.metadata?.isImprove || false;
    
    // Validation
    if (!request || typeof request.text !== 'string' || !request.text.trim()) {
      logger.warn('[TranslationEngine] Invalid translate request received');
      return;
    }
    
    logger.info("[Pipeline] START");
    
    // Fire and forget - completely asynchronous and event-driven
    translationPipeline.execute(request).catch(error => {
      logger.error("[TranslationEngine] Pipeline failed:", error);
    });
  }

  public improveTranslation(request: TranslateRequest): void {
    request.metadata = { ...request.metadata, isImprove: true };
    this.translateText(request);
  }

  public translateImage(request: TranslateRequest): void {
    request.metadata = { ...request.metadata, isOCR: true };
    this.translateText(request);
  }

  public clearCache(): void {
    logger.info('[TranslationEngine] Clearing translation cache.');
    translationCache.clear();
  }

  public updateConfig(config: Record<string, any>): void {
    logger.info(`[TranslationEngine] Config updated: ${JSON.stringify(config)}`);
  }

  public stopTranslation(sessionId: string): void {
    logger.info(`[TranslationEngine] Requesting cancellation for session: ${sessionId}`);
    translationPipeline.cancelRequest(sessionId);
  }
}

export const translationEngine = new TranslationEngine();
