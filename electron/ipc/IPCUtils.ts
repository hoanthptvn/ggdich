import { ipcMain, IpcMainEvent, IpcMainInvokeEvent } from 'electron';
import { logger } from '../utils/Logger';
import { serializeIPCError } from './IPCErrorMapper';
import { IPCResponse } from '../../shared/errors/IPCError';

export interface SafeHandlerOptions {
  timeoutMs?: number;
  audit?: boolean;
  logger?: boolean;
}

export function registerSafeHandler<T = any>(
  channel: string,
  handler: (event: IpcMainInvokeEvent, ...args: any[]) => Promise<T> | T,
  options?: SafeHandlerOptions
) {
  ipcMain.handle(channel, async (event, ...args): Promise<IPCResponse<T>> => {
    try {
      if (options?.audit) {
        logger.info(`[IPC Audit] Received ${channel}`, { args });
      }

      let result: T;
      
      if (options?.timeoutMs) {
        const timeoutPromise = new Promise<never>((_, reject) => 
          setTimeout(() => reject(new Error('IPC Handler Timeout')), options.timeoutMs!)
        );
        result = await Promise.race([handler(event, ...args), timeoutPromise]);
      } else {
        result = await handler(event, ...args);
      }

      return { success: true, data: result };
    } catch (error: any) {
      if (options?.logger !== false) {
        logger.error(`[IPC Error] Channel ${channel} failed: ${error.message}`);
      }
      return {
        success: false,
        error: serializeIPCError(error),
      };
    }
  });
}

export function registerSafeListener(
  channel: string,
  listener: (event: IpcMainEvent, ...args: any[]) => void | Promise<void>,
  options?: SafeHandlerOptions
) {
  ipcMain.on(channel, async (event, ...args) => {
    try {
      if (options?.audit) {
        logger.info(`[IPC Audit] Received ${channel}`, { args });
      }
      await listener(event, ...args);
    } catch (error: any) {
      if (options?.logger !== false) {
        logger.error(`[IPC Error] Channel ${channel} failed: ${error.message}`);
      }
      // Cannot return response for 'on', but can optionally send a system error event back
      if (!event.sender.isDestroyed()) {
        event.sender.send('translation-system-error', serializeIPCError(error));
      }
    }
  });
}
