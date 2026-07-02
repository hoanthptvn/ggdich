import { AIModel } from '../../shared/types';

export interface RouteResult {
  provider: 'google' | 'gemini';
  model: AIModel;
}

export class TranslationRouter {
  public route(text: string, preferredModel?: AIModel): RouteResult {
    const charCount = text.trim().length;

    // OCR Request (Image translation)
    if (preferredModel === 'gemini-1.5-flash') {
       return { provider: 'gemini', model: 'gemini-1.5-flash' };
    }

    // All text goes through Gemini (Google Free API is unreliable/blocked)
    if (charCount < 300) {
      return { provider: 'gemini', model: 'gemini-3.1-flash-lite' };
    } else if (charCount <= 1500) {
      return { provider: 'gemini', model: 'gemini-3.1-flash-lite' };
    } else {
      return { provider: 'gemini', model: 'gemini-2.5-flash' };
    }
  }
}

export const translationRouter = new TranslationRouter();
