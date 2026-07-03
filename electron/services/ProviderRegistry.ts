import { ITranslationProvider } from '../providers/ITranslationProvider';
import { geminiTranslator } from '../providers/GeminiTranslator';
import { googleTranslator } from '../providers/GoogleTranslator';
import { providerHealthManager } from './ProviderHealthManager';
import { UnknownProviderError, ProviderUnavailableError } from './errors/ProviderErrors';

export class ProviderRegistry {
  private providers: Map<string, ITranslationProvider> = new Map();

  constructor() {
    this.register('gemini', geminiTranslator);
    this.register('google', googleTranslator);
  }

  public register(id: string, provider: ITranslationProvider) {
    this.providers.set(id, provider);
  }

  public get(id: string): ITranslationProvider {
    const provider = this.providers.get(id);
    if (!provider) {
      throw new UnknownProviderError(id);
    }
    return provider;
  }

  public resolve(id: string): { providerId: string, provider: ITranslationProvider } {
    const provider = this.get(id); // Will throw UnknownProviderError if not found
    
    if (!providerHealthManager.isAvailable(id)) {
      const state = providerHealthManager.getHealth(id).state;
      throw new ProviderUnavailableError(id, state);
    }

    return { providerId: id, provider };
  }

  public list(): string[] {
    return Array.from(this.providers.keys());
  }
}

export const providerRegistry = new ProviderRegistry();
