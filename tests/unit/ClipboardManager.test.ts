import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ClipboardManager } from '../../electron/managers/ClipboardManager';

import { clipboard } from 'electron';

vi.mock('electron', () => ({
  clipboard: {
    readText: vi.fn(),
    readHTML: vi.fn(),
    readRTF: vi.fn(),
    readImage: vi.fn(),
    writeText: vi.fn(),
    writeHTML: vi.fn(),
    writeRTF: vi.fn(),
    writeImage: vi.fn(),
  }
}));

describe('ClipboardManager', () => {
  let manager: ClipboardManager;

  beforeEach(() => {
    vi.clearAllMocks();
    manager = new ClipboardManager();
  });

  it('should backup and restore text correctly', () => {
    vi.mocked(clipboard.readText).mockReturnValue('test text');
    
    manager.backup();
    expect(clipboard.readText).toHaveBeenCalled();
    
    manager.restore();
    expect(clipboard.writeText).toHaveBeenCalledWith('test text');
  });

  it('should clear clipboard', () => {
    manager.clear();
    expect(clipboard.writeText).toHaveBeenCalledWith('');
  });
});
