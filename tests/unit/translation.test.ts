import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TranslationRouter } from '../../electron/services/TranslationRouter';
import { TranslationCache } from '../../electron/services/TranslationCache';
import { TranslationQueue } from '../../electron/services/TranslationQueue';

// ── Mock electron & WindowManager ──
vi.mock('electron', () => ({
  app: {},
  ipcMain: { on: vi.fn(), handle: vi.fn() }
}));

vi.mock('../../electron/managers/WindowManager', () => ({
  windowManager: { sendToMain: vi.fn() }
}));

// ═══════════════════════════════════════════════════════════════
//  TEST SUITE 01 — TranslationRouter
// ═══════════════════════════════════════════════════════════════
describe('TranslationRouter', () => {
  let router: TranslationRouter;

  beforeEach(() => {
    router = new TranslationRouter();
  });

  describe('Text-length routing', () => {
    it('TC-ROUTER-001: Empty text → Gemini Flash Lite', () => {
      const r = router.route('');
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-3.1-flash-lite');
    });

    it('TC-ROUTER-002: Short text (<300 chars) → Gemini Flash Lite', () => {
      const r = router.route('Hello world');
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-3.1-flash-lite');
    });

    it('TC-ROUTER-003: Exactly 299 chars → Gemini Flash Lite', () => {
      const r = router.route('A'.repeat(299));
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-3.1-flash-lite');
    });

    it('TC-ROUTER-004: Exactly 300 chars → Gemini Flash Lite', () => {
      const r = router.route('A'.repeat(300));
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-3.1-flash-lite');
    });

    it('TC-ROUTER-005: Medium text (300-1500) → Gemini Flash Lite', () => {
      const r = router.route('A'.repeat(800));
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-3.1-flash-lite');
    });

    it('TC-ROUTER-006: Exactly 1500 chars → Gemini Flash Lite', () => {
      const r = router.route('A'.repeat(1500));
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-3.1-flash-lite');
    });

    it('TC-ROUTER-007: Long text (>1500) → Gemini 2.5 Flash', () => {
      const r = router.route('A'.repeat(2000));
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-2.5-flash');
    });
  });

  describe('Preferred model override', () => {
    it('TC-ROUTER-008: preferredModel=gemini-1.5-flash (OCR) overrides length rule', () => {
      const r = router.route('Hi', 'gemini-1.5-flash');
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-1.5-flash');
    });

    it('TC-ROUTER-009: Whitespace-only text treated as 0 chars → Gemini', () => {
      const r = router.route('   ');
      expect(r.provider).toBe('gemini');
    });
  });
});

// ═══════════════════════════════════════════════════════════════
//  TEST SUITE 02 — TranslationCache
// ═══════════════════════════════════════════════════════════════
describe('TranslationCache', () => {
  let cache: TranslationCache;

  beforeEach(() => {
    cache = new TranslationCache();
  });

  describe('Cache Key Generation', () => {
    it('TC-CACHE-001: Cache key encodes all 5 parameters', () => {
      const key = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      expect(key).toContain('Hello');
      expect(key).toContain('en');
      expect(key).toContain('vi');
      expect(key).toContain('google');
    });

    it('TC-CACHE-002: Different target languages produce different keys', () => {
      const keyVI = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      const keyJA = cache.getCacheKey('Hello', 'en', 'ja', 'google', 'google');
      expect(keyVI).not.toBe(keyJA);
    });

    it('TC-CACHE-003: Different providers produce different keys', () => {
      const keyGoogle = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      const keyGemini = cache.getCacheKey('Hello', 'en', 'vi', 'gemini', 'gemini-3.1-flash-lite');
      expect(keyGoogle).not.toBe(keyGemini);
    });

    it('TC-CACHE-004: Different text produce different keys', () => {
      const key1 = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      const key2 = cache.getCacheKey('Goodbye', 'en', 'vi', 'google', 'google');
      expect(key1).not.toBe(key2);
    });
  });

  describe('Cache Read/Write', () => {
    it('TC-CACHE-005: Set and get returns correct value', () => {
      const key = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      cache.set(key, 'Xin chào');
      expect(cache.get(key)).toBe('Xin chào');
    });

    it('TC-CACHE-006: Missing key returns null', () => {
      expect(cache.get('non-existent-key')).toBeNull();
    });

    it('TC-CACHE-007: Cache isolation — vi does not bleed into ja', () => {
      const keyVI = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      const keyJA = cache.getCacheKey('Hello', 'en', 'ja', 'google', 'google');
      cache.set(keyVI, 'Xin chào');
      expect(cache.get(keyVI)).toBe('Xin chào');
      expect(cache.get(keyJA)).toBeNull();
    });

    it('TC-CACHE-008: clear() removes all entries', () => {
      const key = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      cache.set(key, 'Xin chào');
      cache.clear();
      expect(cache.get(key)).toBeNull();
    });

    it('TC-CACHE-009: LRU eviction when exceeding max size (1000)', () => {
      for (let i = 0; i <= 1000; i++) {
        cache.set(`key-${i}`, `value-${i}`);
      }
      expect(cache.get('key-0')).toBeNull();
      expect(cache.get('key-1000')).toBe('value-1000');
    });
  });

  describe('TTL Expiration', () => {
    it('TC-CACHE-010: Item returns null after TTL has expired', () => {
      vi.useFakeTimers();
      const key = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      cache.set(key, 'Xin chào');

      vi.advanceTimersByTime(60 * 60 * 1000 + 1); // 1 hour + 1ms
      expect(cache.get(key)).toBeNull();
      vi.useRealTimers();
    });

    it('TC-CACHE-011: Item still valid before TTL', () => {
      vi.useFakeTimers();
      const key = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      cache.set(key, 'Xin chào');

      vi.advanceTimersByTime(30 * 60 * 1000); // 30 min
      expect(cache.get(key)).toBe('Xin chào');
      vi.useRealTimers();
    });
  });
});

// ═══════════════════════════════════════════════════════════════
//  TEST SUITE 03 — TranslationQueue
// ═══════════════════════════════════════════════════════════════
describe('TranslationQueue', () => {
  let queue: TranslationQueue;
  let sendToMain: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    queue = new TranslationQueue();
    const { windowManager } = await import('../../electron/managers/WindowManager');
    sendToMain = windowManager.sendToMain as ReturnType<typeof vi.fn>;
    sendToMain.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Race Condition Protection', () => {
    it('TC-RACE-001: New request immediately aborts previous request', async () => {
      const req1 = await queue.createRequest(0);
      expect(req1?.signal.aborted).toBe(false);

      const req2Promise = queue.createRequest(300);
      // req1 aborted IMMEDIATELY, before the 300ms debounce fires
      expect(req1?.signal.aborted).toBe(true);

      const req2 = await req2Promise;
      expect(req2?.signal.aborted).toBe(false);
    });

    it('TC-RACE-002: Only the latest requestId is valid', async () => {
      const req1 = await queue.createRequest(0);
      expect(queue.validateRequest(req1!.requestId)).toBe(true);

      const req2 = await queue.createRequest(0);
      expect(queue.validateRequest(req1!.requestId)).toBe(false);
      expect(queue.validateRequest(req2!.requestId)).toBe(true);
    });

    it('TC-RACE-003: sendChunk from stale request is silently dropped', async () => {
      const req1 = await queue.createRequest(0);
      await queue.createRequest(0); // makes req1 stale
      sendToMain.mockClear();

      queue.sendChunk('Stale data', req1!.requestId, true);
      expect(sendToMain).not.toHaveBeenCalledWith('translation-chunk', 'Stale data');
    });

    it('TC-RACE-004: sendChunk from valid request reaches UI', async () => {
      const req = await queue.createRequest(0);
      sendToMain.mockClear();
      queue.sendChunk('Valid result', req!.requestId, true);
      expect(sendToMain).toHaveBeenCalledWith('translation-chunk', 'Valid result');
    });
  });

  describe('Debounce Behavior', () => {
    it('TC-DEBOUNCE-001: createRequest with debounce=0 always resolves (baseline)', async () => {
      // Verify the core contract: request resolves and returns signal + requestId
      const req = await queue.createRequest(0);
      expect(req).not.toBeNull();
      expect(req?.signal).toBeDefined();
      expect(req?.requestId).toBeDefined();
    });

    it('TC-DEBOUNCE-002: Rapid calls abort the previous signal immediately', async () => {
      const req1 = await queue.createRequest(0);
      const req2Promise = queue.createRequest(300); // starts debounce
      // req1 is aborted before debounce fires
      expect(req1?.signal.aborted).toBe(true);
      const req2 = await req2Promise;
      expect(req2?.signal.aborted).toBe(false);
    });
  });

  describe('UI Notifications', () => {
    it('TC-QUEUE-001: finishRequest sends translation-done to UI', async () => {
      const req = await queue.createRequest(0);
      sendToMain.mockClear();
      queue.finishRequest(req!.requestId);
      expect(sendToMain).toHaveBeenCalledWith('translation-done');
    });

    it('TC-QUEUE-002: sendSystemError always reaches UI', () => {
      sendToMain.mockClear();
      queue.sendSystemError('Google is slow, switching to Gemini...');
      expect(sendToMain).toHaveBeenCalledWith(
        'translation-system-error',
        'Google is slow, switching to Gemini...'
      );
    });

    it('TC-QUEUE-003: finishRequest from stale request does NOT send done', async () => {
      const req1 = await queue.createRequest(0);
      await queue.createRequest(0); // makes req1 stale
      sendToMain.mockClear();
      queue.finishRequest(req1!.requestId);
      expect(sendToMain).not.toHaveBeenCalledWith('translation-done');
    });
  });
});
