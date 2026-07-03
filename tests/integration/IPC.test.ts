import { describe, it, expect, vi, beforeEach } from 'vitest';

// 1. Setup mock for ipcMain
const handlers: Record<string, Function> = {};
vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, callback: Function) => {
      handlers[channel] = callback;
    },
    on: (channel: string, callback: Function) => {
      handlers[channel] = callback;
    }
  }
}));

import { registerSafeHandler } from '../../electron/ipc/IPCUtils';
import { ProviderConfigurationError } from '../../electron/services/errors/ProviderConfigurationError';
import { IPCResponse } from '../../shared/errors/IPCError';

describe('IPC Integration & Error Boundaries', () => {
  beforeEach(() => {
    // Clear handlers
    for (const key in handlers) delete handlers[key];
  });

  const mockEvent = { sender: { isDestroyed: () => false, send: vi.fn() } };

  it('should return success response for successful handler', async () => {
    registerSafeHandler('test-success', async () => {
      return 'Data';
    });

    const response = await handlers['test-success'](mockEvent);
    expect(response).toEqual({ success: true, data: 'Data' });
  });

  it('should catch ProviderConfigurationError and return standardized IPCError', async () => {
    registerSafeHandler('test-config-error', async () => {
      const err: any = new ProviderConfigurationError('Missing key');
      err.provider = 'gemini';
      throw err;
    }, { logger: false });

    const response: IPCResponse = await handlers['test-config-error'](mockEvent);
    expect(response.success).toBe(false);
    expect(response.error).toBeDefined();
    expect(response.error?.code).toBe('CONFIG_ERROR');
    expect(response.error?.provider).toBe('gemini');
    expect(response.error?.retryable).toBe(false);
  });

  it('should handle AbortError correctly (Renderer cancel)', async () => {
    registerSafeHandler('test-abort', async () => {
      const err: any = new Error('AbortError');
      err.name = 'AbortError';
      throw err;
    }, { logger: false });

    const response: IPCResponse = await handlers['test-abort'](mockEvent);
    expect(response.success).toBe(false);
    expect(response.error?.code).toBe('ABORT');
    expect(response.error?.retryable).toBe(false);
  });
  
  it('should timeout if execution takes too long', async () => {
    registerSafeHandler('test-timeout', async () => {
      await new Promise(r => setTimeout(r, 100)); // Simulating long task
      return 'Done';
    }, { timeoutMs: 10, logger: false }); // extremely short timeout

    const response: IPCResponse = await handlers['test-timeout'](mockEvent);
    expect(response.success).toBe(false);
    expect(response.error?.code).toBe('UNKNOWN_ERROR');
    expect(response.error?.message).toBe('IPC Handler Timeout');
  });
});
