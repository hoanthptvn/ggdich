import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TranslationCache } from '../../electron/services/TranslationCache';

describe('TranslationCache', () => {
  let cache: TranslationCache;

  beforeEach(() => {
    vi.useFakeTimers();
    cache = new TranslationCache({ maxEntries: 3 });
  });

  it('should get and set correctly', () => {
    const key = cache.getCacheKey('hello', 'en', 'vi', 'best', false);
    cache.set(key, 'xin chào');
    expect(cache.get(key)).toBe('xin chào');
  });

  it('should enforce LRU eviction limit', () => {
    cache.set('key1', 'val1');
    cache.set('key2', 'val2');
    cache.set('key3', 'val3');
    
    // Access key1 to make it recently used
    cache.get('key1');
    
    // Add key4, should evict key2 (oldest unaccessed)
    cache.set('key4', 'val4');
    
    expect(cache.get('key1')).toBe('val1');
    expect(cache.get('key2')).toBeNull();
    expect(cache.get('key3')).toBe('val3');
    expect(cache.get('key4')).toBe('val4');
  });

  it('should invalidate after TTL', () => {
    const key = 'ttl-key';
    cache.set(key, 'val');
    
    expect(cache.get(key)).toBe('val');
    
    // Fast forward 24h + 1ms
    vi.advanceTimersByTime(24 * 60 * 60 * 1000 + 1);
    
    expect(cache.get(key)).toBeNull();
  });

  it('should manually clear', () => {
    cache.set('k1', 'v1');
    cache.clear();
    expect(cache.get('k1')).toBeNull();
  });

  it('should perform Request Coalescing (Cache Stampede Protection) and Cleanup', async () => {
    let fetchCount = 0;
    
    const fetcher = async () => {
      fetchCount++;
      await new Promise(r => setTimeout(r, 1000));
      return 'slow result';
    };

    // Fire 100 concurrent identical requests
    const promises = Array.from({ length: 100 }).map(() => 
      cache.getOrFetch('hello', 'en', 'vi', 'best', false, fetcher)
    );
    
    // Advance timer to resolve the single pending promise
    vi.advanceTimersByTime(1000);
    
    const results = await Promise.all(promises);
    
    // Assert exactly 1 call to provider
    expect(fetchCount).toBe(1);
    // All 100 requests got the same correct result
    results.forEach(res => expect(res).toBe('slow result'));
    
    // Assert pending map is strictly cleaned up to prevent memory leak
    // @ts-ignore (access private for test)
    expect(cache.pending.size).toBe(0);

    // Request 101 should hit the Cache directly and NOT call provider
    const nextResult = await cache.getOrFetch('hello', 'en', 'vi', 'best', false, fetcher);
    expect(nextResult).toBe('slow result');
    expect(fetchCount).toBe(1);
  });
});
