import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TranslationRouter } from '../../electron/services/TranslationRouter';
import { TranslationCache } from '../../electron/services/TranslationCache';
import { TranslationRequestManager } from '../../electron/managers/TranslationRequestManager';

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

  describe('Mode override routing', () => {
    it('TC-ROUTER-001: isOCR=true always routes to Gemini Flash', () => {
      const r = router.route('Hello', 'smart', true);
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-2.5-flash');
    });

    it('TC-ROUTER-002: mode=fast always routes to Google', () => {
      const r = router.route('A'.repeat(2000), 'fast');
      expect(r.provider).toBe('google');
      expect(r.model).toBe('google');
    });

    it('TC-ROUTER-003: mode=best always routes to Gemini Flash', () => {
      const r = router.route('Hi', 'best');
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-2.5-flash');
    });
  });

  describe('Smart Mode - Difficulty Score', () => {
    it('TC-ROUTER-004: Very short text (<20) -> Score 0 -> Google', () => {
      const r = router.route('Hello', 'smart');
      expect(r.provider).toBe('google');
    });

    it('TC-ROUTER-005: Text with rare Kanji -> Score +2 -> Google or Flash Lite (depending on length)', () => {
      // Short but has Kanji
      const r = router.route('髙﨑', 'smart');
      expect(r.provider).toBe('google'); // Score 2 -> google
    });

    it('TC-ROUTER-006: Mixed language (Latin + CJK) -> Score +3 -> Flash Lite', () => {
      const r = router.route('This is a test. こんにちは', 'smart');
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-3.1-flash-lite');
    });

    it('TC-ROUTER-007: Contains HTML/Markdown -> Score +3 -> Flash Lite', () => {
      const r = router.route('<div>Hello</div>', 'smart');
      expect(r.provider).toBe('gemini');
      expect(r.model).toBe('gemini-3.1-flash-lite');
    });

    it('TC-ROUTER-008: Very long text (>1000) -> Score +3 -> Flash Lite or Flash', () => {
      const text = 'A'.repeat(1200); // length > 1000 (+3)
      const r = router.route(text, 'smart');
      expect(r.provider).toBe('gemini');
      // score is at least 3. If no other rules match, it's 3 -> Flash Lite
      expect(r.model).toBe('gemini-3.1-flash-lite');
    });

    it('TC-ROUTER-009: Multiple rules triggering Flash (>6)', () => {
      // length > 1000 (+3), Mixed Lang (+3), Markdown (+3) = 9 -> Flash
      const text = 'A'.repeat(1200) + ' \n\n# Header\nこんにちは';
      const r = router.route(text, 'smart');
      expect(r.model).toBe('gemini-2.5-flash');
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
  });

  describe('Cache Read/Write', () => {
    it('TC-CACHE-002: Set and get returns correct result', () => {
      const key = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      cache.set(key, 'Xin chào');
      expect(cache.get(key)).toBe('Xin chào');
    });

    it('TC-CACHE-003: LRU eviction when exceeding max size (1000)', () => {
      for (let i = 0; i <= 1000; i++) {
        cache.set(`key-${i}`, `value-${i}`);
      }
      expect(cache.get('key-0')).toBeNull();
      expect(cache.get('key-1000')).toBe('value-1000');
    });
  });

  describe('TTL Expiration (24h)', () => {
    it('TC-CACHE-004: Item returns null after TTL has expired', () => {
      vi.useFakeTimers();
      const key = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      cache.set(key, 'Xin chào');

      vi.advanceTimersByTime(24 * 60 * 60 * 1000 + 1); // 24h + 1ms
      expect(cache.get(key)).toBeNull();
      vi.useRealTimers();
    });

    it('TC-CACHE-005: Item still valid before TTL', () => {
      vi.useFakeTimers();
      const key = cache.getCacheKey('Hello', 'en', 'vi', 'google', 'google');
      cache.set(key, 'Xin chào');

      vi.advanceTimersByTime(12 * 60 * 60 * 1000); // 12h
      expect(cache.get(key)).toBe('Xin chào');
      vi.useRealTimers();
    });
  });
});

// ═══════════════════════════════════════════════════════════════
//  TEST SUITE 03 — TranslationRequestManager
// ═══════════════════════════════════════════════════════════════
describe('TranslationRequestManager', () => {
  let manager: TranslationRequestManager;
  let sendToMain: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    manager = new TranslationRequestManager();
    const { windowManager } = await import('../../electron/managers/WindowManager');
    sendToMain = windowManager.sendToMain as ReturnType<typeof vi.fn>;
    sendToMain.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Deduplicate & Race Condition', () => {
    it('TC-MANAGER-001: Deduplicate identical request right after completion', async () => {
      const req1 = await manager.createRequest('Hello', 0);
      manager.finishRequest(req1!.sessionId);
      
      const req2 = await manager.createRequest('Hello', 0);
      expect(req2).toBeNull(); // Should be deduplicated
    });

    it('TC-MANAGER-002: Rapid calls abort the previous signal immediately', async () => {
      const req1 = await manager.createRequest('Test1', 0);
      const req2Promise = manager.createRequest('Test2', 300);
      // req1 is aborted before debounce fires
      expect(req1?.signal.aborted).toBe(true);
      const req2 = await req2Promise;
      expect(req2?.signal.aborted).toBe(false);
    });
  });

  describe('UI Notifications (Session Update)', () => {
    it('TC-MANAGER-003: createRequest fires translation-update with pending status', async () => {
      await manager.createRequest('Hello', 0);
      // createRequest calls flushSessionUpdate immediately when debounce resolves
      expect(sendToMain).toHaveBeenCalledWith('translation-update', expect.objectContaining({
        sourceText: 'Hello',
        status: 'pending'
      }));
    });

    it('TC-MANAGER-004: updateSession buffers UI flush by 50ms', () => {
      vi.useFakeTimers();
      manager.createRequest('Hello', 0).then((req) => {
        sendToMain.mockClear();
        manager.updateSession(req!.sessionId, { translatedText: 'X', status: 'running' });
        // shouldn't fire immediately
        expect(sendToMain).not.toHaveBeenCalled();
        vi.advanceTimersByTime(50);
        expect(sendToMain).toHaveBeenCalledWith('translation-update', expect.objectContaining({
          translatedText: 'X',
          status: 'running'
        }));
      });
      vi.runAllTimers();
    });

    it('TC-MANAGER-005: force flush sends update immediately', async () => {
      const req = await manager.createRequest('Hello', 0);
      sendToMain.mockClear();
      manager.updateSession(req!.sessionId, { status: 'success' }, true); // force = true
      expect(sendToMain).toHaveBeenCalledWith('translation-update', expect.objectContaining({
        status: 'success'
      }));
    });
  });
});
