import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ClipboardManager } from '../../electron/managers/ClipboardManager';

import { clipboard } from 'electron';

vi.mock('electron', () => ({
  clipboard: {
    readText: vi.fn().mockReturnValue(''),
    readHTML: vi.fn().mockReturnValue(''),
    readRTF: vi.fn().mockReturnValue(''),
    readImage: vi.fn().mockReturnValue({ isEmpty: () => true }),
    writeText: vi.fn(),
    writeHTML: vi.fn(),
    writeRTF: vi.fn(),
    writeImage: vi.fn(),
    write: vi.fn(),
    clear: vi.fn(),
  }
}));

describe('ClipboardManager', () => {
  let manager: ClipboardManager;

  beforeEach(() => {
    vi.clearAllMocks();
    manager = new ClipboardManager();
  });

  it('TC-CLIP-001: backup reads all clipboard formats', () => {
    manager.backup();
    expect(clipboard.readText).toHaveBeenCalled();
    expect(clipboard.readHTML).toHaveBeenCalled();
    expect(clipboard.readRTF).toHaveBeenCalled();
    expect(clipboard.readImage).toHaveBeenCalled();
  });

  it('TC-CLIP-002: restore calls clipboard.write when backup has text', () => {
    vi.mocked(clipboard.readText).mockReturnValue('test text');
    vi.mocked(clipboard.readHTML).mockReturnValue('');
    vi.mocked(clipboard.readRTF).mockReturnValue('');
    vi.mocked(clipboard.readImage).mockReturnValue({ isEmpty: () => true } as any);

    manager.backup();
    manager.restore();

    // Should write (not clear) because backupText is non-empty
    expect(clipboard.write).toHaveBeenCalledWith(expect.objectContaining({ text: 'test text' }));
  });

  it('TC-CLIP-003: restore calls clipboard.clear when backup is empty', () => {
    // All return empty
    vi.mocked(clipboard.readText).mockReturnValue('');
    vi.mocked(clipboard.readHTML).mockReturnValue('');
    vi.mocked(clipboard.readRTF).mockReturnValue('');
    vi.mocked(clipboard.readImage).mockReturnValue({ isEmpty: () => true } as any);

    manager.backup();
    manager.restore();

    expect(clipboard.clear).toHaveBeenCalled();
  });

  it('TC-CLIP-004: writeText delegates to clipboard.writeText', () => {
    manager.writeText('Hello World');
    expect(clipboard.writeText).toHaveBeenCalledWith('Hello World');
  });

  it('TC-CLIP-005: readText returns clipboard text', () => {
    vi.mocked(clipboard.readText).mockReturnValue('Clipboard content');
    expect(manager.readText()).toBe('Clipboard content');
  });

  it('TC-CLIP-006: clear calls clipboard.clear', () => {
    manager.clear();
    expect(clipboard.clear).toHaveBeenCalled();
  });
});
