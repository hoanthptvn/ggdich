import { HealthCheckResult } from '../../shared/types';

export interface ProviderCapabilities {
  streaming: boolean;
  supportsOCR: boolean;
  supportsGlossary: boolean;
  supportsMarkdown: boolean;
}

export interface ITranslationProvider {
  capabilities: ProviderCapabilities;

  /**
   * Translate text from source language to target language.
   * If the provider supports streaming, it should yield chunks.
   * If not, it can yield a single chunk containing the full translated text.
   */
  translateStream(
    text: string, 
    sl: string, 
    tl: string, 
    model: string, 
    signal?: AbortSignal
  ): AsyncGenerator<string, void, unknown>;
  
  /**
   * Translates a base64 image. Optional, for vision models.
   */
  translateImageStream?(
    base64Img: string, 
    sl: string, 
    tl: string, 
    model: string, 
    signal?: AbortSignal
  ): AsyncGenerator<string, void, unknown>;

  /**
   * Improves or re-translates text.
   */
  improveStream?(
    text: string,
    tl: string,
    model: string,
    signal?: AbortSignal
  ): AsyncGenerator<string, void, unknown>;

  /**
   * Health Check
   */
  healthCheck(): Promise<HealthCheckResult>;
}
