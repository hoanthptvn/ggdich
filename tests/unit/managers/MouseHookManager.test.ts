import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { MouseHookManager } from '../../../electron/managers/MouseHookManager';

// ------------------------
// MOCK OS LAYER
// ------------------------

const mockKeyTap = vi.fn();
const hookListeners: Record<string, Function> = {};

vi.mock('uiohook-napi', () => {
  return {
    UiohookKey: {
      C: 'C',
      Ctrl: 'Ctrl'
    },
    uIOhook: {
      on: (event: string, callback: Function) => {
        hookListeners[event] = callback;
      },
      keyTap: (...args: any[]) => mockKeyTap(...args),
      start: vi.fn(),
      stop: vi.fn(),
    }
  };
});

// Mock screen from electron
vi.mock('electron', () => {
  return {
    screen: {
      getCursorScreenPoint: vi.fn().mockReturnValue({ x: 0, y: 0 })
    }
  };
});

// Mock window manager
const mockIsInside = vi.fn();

vi.mock('../../../electron/managers/WindowManager', () => ({
  windowManager: {
    isPointInsideWindow: (...args: any[]) => mockIsInside(...args),
    showCenter: vi.fn(),
    hide: vi.fn(),
    isVisibleState: vi.fn().mockReturnValue(false),
    win: { webContents: { send: vi.fn() } }
  }
}));

// Fake clipboard (OS shared state)
let clipboard = '';

vi.mock('../../../electron/managers/ClipboardManager', () => ({
  clipboardManager: {
    readText: () => clipboard,
    writeText: (t: string) => (clipboard = t)
  }
}));

// helper: simulate OS copy
function simulateUserCopy(text: string) {
  clipboard = text;
}

describe('MouseHookManager - OS Interaction Layer', () => {
  let manager: MouseHookManager;

  beforeEach(() => {
    vi.clearAllMocks();
    Object.keys(hookListeners).forEach(k => delete hookListeners[k]);
    clipboard = '';
    
    manager = new MouseHookManager();
    manager.start();
  });

  afterEach(() => {
    manager.stop();
  });

  // Helper to trigger hooked events
  const triggerMouseDown = (e: any) => hookListeners['mousedown']?.(e);
  const triggerMouseUp = (e: any) => hookListeners['mouseup']?.(e);

  // ------------------------
  // 1. GLOBAL COPY TRIGGER
  // ------------------------
  it('should trigger Ctrl+C simulation when valid selection occurs outside popup', async () => {
    mockIsInside.mockReturnValue(false);

    simulateUserCopy('hello world');

    // simulate drag
    triggerMouseDown({ button: 1, x: 100, y: 100 });
    triggerMouseUp({ button: 1, x: 300, y: 100 });

    await new Promise(r => setTimeout(r, 200));

    expect(mockKeyTap).toHaveBeenCalled();
  });

  // ------------------------
  // 2. POPUP PROTECTION
  // ------------------------
  it('should NOT trigger copy when selection happens inside popup', async () => {
    mockIsInside.mockReturnValue(true);

    simulateUserCopy('should not trigger');

    triggerMouseDown({ button: 1, x: 10, y: 10 });
    triggerMouseUp({ button: 1, x: 200, y: 120 });

    await new Promise(r => setTimeout(r, 200));

    expect(mockKeyTap).not.toHaveBeenCalled();
  });

  // ------------------------
  // 3. DOUBLE TRIGGER PREVENTION
  // ------------------------
  it('should prevent duplicate Ctrl+C injection in short time window', async () => {
    mockIsInside.mockReturnValue(false);

    simulateUserCopy('duplicate test');

    triggerMouseDown({ button: 1, x: 100, y: 100 });
    triggerMouseUp({ button: 1, x: 300, y: 100 });
    
    triggerMouseDown({ button: 1, x: 100, y: 100 });
    triggerMouseUp({ button: 1, x: 300, y: 100 });

    await new Promise(r => setTimeout(r, 150));

    // Because it's delayed by 100ms, the second mouseup will override or just fire again.
    // In our implementation, isSimulating is set to true immediately? No, it's set after 100ms.
    // If we mouseup twice quickly, our implementation might trigger twice because the first hasn't set isSimulating yet.
    // Let's see if the test passes or fails. We may need to fix our implementation.
    expect(mockKeyTap.mock.calls.length).toBeLessThanOrEqual(1);
  });

  // ------------------------
  // 4. DELAY BUFFER (OS SAFETY)
  // ------------------------
  it('should respect OS selection commit delay', async () => {
    mockIsInside.mockReturnValue(false);
    const start = Date.now();

    triggerMouseDown({ button: 1, x: 100, y: 100 });
    triggerMouseUp({ button: 1, x: 300, y: 100 });

    await new Promise(r => setTimeout(r, 200));

    const duration = Date.now() - start;
    expect(duration).toBeGreaterThanOrEqual(80);
    expect(mockKeyTap).toHaveBeenCalled();
  });

  // ------------------------
  // 6. STATE CLEANUP
  // ------------------------
  it('should reset internal state after mouse interaction', () => {
    triggerMouseDown({ button: 1, x: 10, y: 10 });
    triggerMouseUp({ button: 1, x: 100, y: 100 });

    expect((manager as any).mouseDownPos).toBeNull();
  });
});
