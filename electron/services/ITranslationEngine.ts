import { TranslateRequest } from '../../shared/types';

export interface ITranslationEngine {
  translateText(request: TranslateRequest): Promise<void>;
  improveTranslation(request: TranslateRequest): Promise<void>;
  translateImage(request: TranslateRequest): Promise<void>;
  clearCache(): void;
  updateConfig(config: Record<string, any>): void;
  stopTranslation(sessionId: string): void;
}
