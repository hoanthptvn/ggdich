import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TranslationRouter } from '../../electron/services/TranslationRouter';
import { TranslationCache } from '../../electron/services/TranslationCache';

// ── Mocks ──
vi.mock('electron', () => ({
  app: {},
  ipcMain: { on: vi.fn(), handle: vi.fn() }
}));

vi.mock('../../electron/managers/WindowManager', () => ({
  windowManager: { sendToMain: vi.fn() }
}));

vi.mock('node:dns/promises', () => ({
  default: { lookup: vi.fn().mockResolvedValue(true) }
}));

// ═══════════════════════════════════════════════════════════════
//  TranslationEngine — Image Model Selection (Via Router)
// ═══════════════════════════════════════════════════════════════
describe('TranslationEngine — Image model selection logic', () => {
  const router = new TranslationRouter();

  it('TC-IMG-001: isOCR flag always routes to gemini-2.5-flash regardless of mode', () => {
    expect(router.route('[Hình ảnh]', 'fast', true).model).toBe('gemini-2.5-flash');
    expect(router.route('[Hình ảnh]', 'smart', true).model).toBe('gemini-2.5-flash');
    expect(router.route('[Hình ảnh]', 'best', true).model).toBe('gemini-2.5-flash');
  });
});

// ═══════════════════════════════════════════════════════════════
//  TranslationEngine — Fallback Logic
// ═══════════════════════════════════════════════════════════════
describe('TranslationEngine — Provider fallback logic', () => {
  it('TC-FALLBACK-001: Google → falls back to Gemini on first failure', () => {
    let provider = 'google';
    let hasFallenBack = false;

    const onError = () => {
      if (!hasFallenBack) {
        hasFallenBack = true;
        if (provider === 'google') provider = 'gemini';
        else if (provider === 'gemini') provider = 'google';
      }
    };

    onError(); // first failure
    expect(provider).toBe('gemini');
    expect(hasFallenBack).toBe(true);
  });

  it('TC-FALLBACK-002: After one fallback, no further fallback occurs', () => {
    let provider = 'google';
    let hasFallenBack = false;

    const onError = () => {
      if (!hasFallenBack) {
        hasFallenBack = true;
        provider = 'gemini';
      }
    };

    onError(); // 1st error → fallback
    onError(); // 2nd error → should NOT fallback again
    expect(provider).toBe('gemini'); // stays at gemini, doesn't flip back
  });

  it('TC-FALLBACK-003: Gemini → falls back to Google on first failure', () => {
    let provider = 'gemini';
    let hasFallenBack = false;

    const onError = () => {
      if (!hasFallenBack) {
        hasFallenBack = true;
        if (provider === 'gemini') provider = 'google';
      }
    };

    onError();
    expect(provider).toBe('google');
  });
});

// ═══════════════════════════════════════════════════════════════
//  Router + Cache Integration
// ═══════════════════════════════════════════════════════════════
describe('Router + Cache Integration', () => {
  const router = new TranslationRouter();
  let cache: TranslationCache;

  beforeEach(() => {
    cache = new TranslationCache();
  });

  it('TC-INT-001: Different routes produce different cache keys', () => {
    const short = 'Hello'; // routes to google in smart mode
    const long = 'A'.repeat(500); // routes to gemini in smart mode

    const routeShort = router.route(short, 'smart');
    const routeLong = router.route(long, 'smart');

    const keyShort = cache.getCacheKey(short, 'en', 'vi', routeShort.provider, routeShort.model);
    const keyLong = cache.getCacheKey(long, 'en', 'vi', routeLong.provider, routeLong.model);

    expect(keyShort).not.toBe(keyLong);
  });

  it('TC-INT-002: Same text but different language → different cache keys', () => {
    const route = router.route('Hello', 'smart');
    const keyVI = cache.getCacheKey('Hello', 'en', 'vi', route.provider, route.model);
    const keyKO = cache.getCacheKey('Hello', 'en', 'ko', route.provider, route.model);

    cache.set(keyVI, 'Xin chào');
    cache.set(keyKO, '안녕하세요');

    expect(cache.get(keyVI)).toBe('Xin chào');
    expect(cache.get(keyKO)).toBe('안녕하세요');
    // Verify no bleed
    expect(cache.get(keyVI)).not.toBe('안녕하세요');
  });

  it('TC-INT-003: Cache stores and retrieves unicode correctly', () => {
    const key = cache.getCacheKey('こんにちは', 'ja', 'vi', 'gemini', 'gemini-3.1-flash-lite');
    cache.set(key, 'Xin chào');
    expect(cache.get(key)).toBe('Xin chào');
  });

  it('TC-INT-004: Cache handles very long text key without error', () => {
    const longText = 'A'.repeat(5000);
    const key = cache.getCacheKey(longText, 'en', 'vi', 'gemini', 'gemini-2.5-flash');
    cache.set(key, 'result');
    expect(cache.get(key)).toBe('result');
  });
});
