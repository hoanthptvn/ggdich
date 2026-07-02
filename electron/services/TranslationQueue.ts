import { windowManager } from '../managers/WindowManager';

export class TranslationQueue {
  private currentAbortController: AbortController | null = null;
  private debounceTimer: NodeJS.Timeout | null = null;
  
  // Batch UI updates to avoid React re-render overload
  private uiFlushTimer: NodeJS.Timeout | null = null;
  private pendingChunk = '';
  private currentRequestId = '';

  public createRequest(debounceMs = 0): Promise<{ signal: AbortSignal; requestId: string } | null> {
    return new Promise((resolve) => {
      // Clear any pending debounced requests
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
      }

      // 1. NGAY LẬP TỨC abort request cũ đang chạy (trước khi chờ debounce)
      if (this.currentAbortController) {
        this.currentAbortController.abort('New request');
        this.currentAbortController = null;
      }

      this.debounceTimer = setTimeout(() => {
        const controller = new AbortController();
        this.currentAbortController = controller;
        this.currentRequestId = Date.now().toString();

        // Clear any pending UI flushes
        this.flushPendingChunk();

        resolve({ signal: controller.signal, requestId: this.currentRequestId });
      }, debounceMs);
    });
  }

  public validateRequest(requestId: string): boolean {
    return this.currentRequestId === requestId;
  }

  public sendChunk(text: string, requestId: string, force = false) {
    if (!this.validateRequest(requestId)) return;

    this.pendingChunk = text;

    if (force) {
      this.flushPendingChunk();
      return;
    }

    if (!this.uiFlushTimer) {
      this.uiFlushTimer = setTimeout(() => {
        this.flushPendingChunk();
      }, 50); // Flush UI every 50ms (Priority 7)
    }
  }

  private flushPendingChunk() {
    if (this.uiFlushTimer) {
      clearTimeout(this.uiFlushTimer);
      this.uiFlushTimer = null;
    }

    if (this.pendingChunk !== '') {
      windowManager.sendToMain('translation-chunk', this.pendingChunk);
    }
  }

  public finishRequest(requestId: string) {
    if (!this.validateRequest(requestId)) return;
    this.flushPendingChunk();
    windowManager.sendToMain('translation-done');
    this.currentAbortController = null;
  }
  
  public sendError(error: string, requestId: string) {
    if (!this.validateRequest(requestId)) return;
    windowManager.sendToMain('translation-chunk', error);
  }

  public sendSystemError(error: string) {
    windowManager.sendToMain('translation-system-error', error);
  }
}

export const translationQueue = new TranslationQueue();
