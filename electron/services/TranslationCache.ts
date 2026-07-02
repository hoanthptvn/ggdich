export class TranslationCache {
  private cache: Map<string, { value: string; timestamp: number }> = new Map();
  private MAX_CACHE_SIZE = 1000;
  private TTL_MS = 60 * 60 * 1000; // 1 hour

  public getCacheKey(text: string, sl: string, tl: string, provider: string, model: string): string {
    return `${provider}|${model}|${sl}|${tl}|${text}`;
  }

  public get(key: string): string | null {
    const item = this.cache.get(key);
    if (!item) return null;

    if (Date.now() - item.timestamp > this.TTL_MS) {
      this.cache.delete(key);
      return null;
    }

    // Bring to front (LRU)
    this.cache.delete(key);
    this.cache.set(key, item);
    return item.value;
  }

  public set(key: string, value: string) {
    this.cache.set(key, { value, timestamp: Date.now() });
    
    if (this.cache.size > this.MAX_CACHE_SIZE) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
  }

  public clear() {
    this.cache.clear();
  }
}

export const translationCache = new TranslationCache();
