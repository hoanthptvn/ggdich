import { AIModel, QualityMode, TranslateRequest } from '../../shared/types';
import { logger } from '../utils/Logger';

import { providerRegistry } from './ProviderRegistry';

export interface RouteResult {
  provider: string;
  model: string;
}

export class TranslationRouter {
  public route(request: TranslateRequest): RouteResult {
    const isOCR = request.metadata?.isOCR || false;
    const mode = request.mode;
    const text = request.text;
    
    const providers = providerRegistry.list().map(id => ({ id, provider: providerRegistry.get(id) }));
    
    // Helper to find a provider with specific capability
    const findProvider = (capability: keyof typeof providers[0]['provider']['capabilities']) => {
      return providers.find(p => p.provider.capabilities[capability])?.id || providers[0].id;
    };

    // 1. OCR Mode needs OCR capability
    if (isOCR) {
       return { provider: findProvider('supportsOCR'), model: 'gemini-2.5-flash' }; // Simplification for model name
    }

    // 2. Fast Mode
    if (mode === 'fast') {
      return { provider: 'google', model: 'google' }; // Can be improved to find fastest
    }

    // 3. Best Mode
    if (mode === 'best') {
      return { provider: findProvider('streaming'), model: 'gemini-2.5-flash' };
    }

    // 4. Smart Mode (Default) - Calculate Difficulty Score
    const score = this.calculateDifficultyScore(text);

    if (score <= 2) {
      return { provider: 'google', model: 'google' };
    } else if (score >= 3 && score <= 5) {
      return { provider: findProvider('streaming'), model: 'gemini-3.1-flash-lite' };
    } else {
      return { provider: findProvider('streaming'), model: 'gemini-2.5-flash' };
    }
  }

  private calculateDifficultyScore(text: string): number {
    let score = 0;
    const charCount = text.length;

    // Length check
    if (charCount < 20) {
      score += 0;
    } else if (charCount > 1000) {
      score += 3;
    } else if (charCount > 300) {
      score += 2;
    }

    // Mixed language check (e.g. Kana/Kanji + Latin)
    const hasLatin = /[a-zA-Z]/.test(text);
    const hasCJK = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff66-\uff9f]/.test(text);
    if (hasLatin && hasCJK) {
      score += 3;
    }

    // Markdown / HTML / Code check
    const hasMarkdown = /#{1,6}\s|\*\*|__|\*|_|`{1,3}|\[.+\]\(.+\)/.test(text);
    const hasHTML = /<\/?[a-z][\s\S]*>/i.test(text);
    const hasCode = /\b(const|let|var|function|return|if|else|import|export)\b/i.test(text);
    
    if (hasMarkdown || hasHTML || hasCode) {
      score += 3;
    }

    // Rare Kanji or Special Unicode check
    const hasRareUnicode = /[\u{20000}-\u{2A6DF}\u{2A700}-\u{2B73F}\u{2B740}-\u{2B81F}\u{2B820}-\u{2CEAF}\u{2CEB0}-\u{2EBEF}\u{30000}-\u{3134F}]/u.test(text);
    if (hasRareUnicode) {
      score += 2;
    }

    // Table or List check
    const hasListOrTable = /^(\-|\*|\d+\.)\s/m.test(text) || /\|.*\|.*\|/m.test(text);
    if (hasListOrTable) {
      score += 2;
    }

    return score;
  }
}

export const translationRouter = new TranslationRouter();
