import { QualityMode } from '../../shared/types';
import { TextNormalizer } from '../utils/TextNormalizer';

export interface CacheConfig {
  maxEntries: number;
}

const DEFAULT_CACHE_CONFIG: CacheConfig = {
  maxEntries: 200
};

export class TranslationCache {
  private cache: Map<string, { result: string; createdAt: number }> = new Map();
  private config: CacheConfig;
  private TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

  constructor(config: CacheConfig = DEFAULT_CACHE_CONFIG) {
    this.config = config;
  }

  public setConfig(config: Partial<CacheConfig>) {
    this.config = { ...this.config, ...config };
    this.enforceSizeLimit();
  }

  public get(key: string): string | null {
    const item = this.cache.get(key);
    if (!item) return null;

    if (Date.now() - item.createdAt > this.TTL_MS) {
      this.cache.delete(key);
      return null;
    }

    // Bring to front (LRU)
    this.cache.delete(key);
    this.cache.set(key, item);
    return item.result;
  }

  public set(key: string, result: string) {
    this.cache.set(key, { result, createdAt: Date.now() });
    this.enforceSizeLimit();
  }

  private enforceSizeLimit() {
    while (this.cache.size > this.config.maxEntries) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
  }

  public clear() {
    this.cache.clear();
  }

  private pending: Map<string, Promise<string>> = new Map();

  public getCacheKey(text: string, sl: string, tl: string, mode: QualityMode, isImprove: boolean): string {
    const normalizedText = TextNormalizer.cleanText(text);
    return `${sl}|${tl}|${mode}|${isImprove}|${normalizedText}`;
  }

  public async getOrFetch(
    text: string,
    sl: string,
    tl: string,
    mode: QualityMode,
    isImprove: boolean,
    fetcher: () => Promise<string>
  ): Promise<string> {
    const key = this.getCacheKey(text, sl, tl, mode, isImprove);

    // 1. Cache Check
    const cached = this.get(key);
    if (cached) return cached;

    // 2. Request Coalescing (Cache Stampede Protection)
    if (this.pending.has(key)) {
      return this.pending.get(key)!;
    }

    // 3. Fetch
    const promise = (async () => {
      try {
        const result = await fetcher();
        this.set(key, result);
        return result;
      } finally {
        // Guaranteed Cleanup
        this.pending.delete(key);
      }
    })();

    this.pending.set(key, promise);
    return promise;
  }
}

export const translationCache = new TranslationCache();
