import { providerRegistry } from './ProviderRegistry';
import { ITranslationProvider } from '../providers/ITranslationProvider';

export class FallbackPolicy {
  // Define fallback chains. e.g. 'gemini' -> 'google'
  private chains: Record<string, string[]> = {
    'gemini': ['google'], // If gemini fails, try google. If google fails, stop.
    'google': [] // No fallback for google currently
  };

  public getNextProviderId(currentProviderId: string, fallbackDepth: number): string | null {
    const chain = this.chains[currentProviderId];
    if (!chain) return null;
    
    // We only support maxFallbackDepth = 1 for now (to avoid infinite loops or long chains)
    const MAX_FALLBACK_DEPTH = 1;
    if (fallbackDepth >= MAX_FALLBACK_DEPTH) {
      return null;
    }

    // Return the fallback provider in the chain corresponding to the depth
    return chain[fallbackDepth] || null;
  }

  public getNextProvider(currentProviderId: string, fallbackDepth: number): ITranslationProvider | null {
    const nextId = this.getNextProviderId(currentProviderId, fallbackDepth);
    if (!nextId) return null;
    return providerRegistry.get(nextId);
  }
}

export const fallbackPolicy = new FallbackPolicy();
