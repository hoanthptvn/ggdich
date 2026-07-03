import { windowManager } from '../managers/WindowManager';
import { TranslationRequestState } from '../../shared/types';

export enum TranslationEvent {
  STATE_CHANGED = 'translation-state-changed',
  STREAM_UPDATED = 'translation-stream-updated',
  ACTIVATED = 'translation:activated',
}

export interface StateChangePayload {
  request: TranslationRequestState;
}

export interface StreamUpdatePayload {
  requestId: string;
  chunk: string;
  translatedText: string;
  updatedAt: number;
}

class TranslationEventBus {
  /**
   * Emits a full state change to the frontend and updates any backend listeners if necessary.
   */
  public emitStateChange(request: TranslationRequestState) {
    // Send to Frontend via IPC
    windowManager.sendToMain(TranslationEvent.STATE_CHANGED, { request });
  }

  /**
   * Emits a streaming chunk update. 
   * This reduces overhead compared to sending the entire request object every chunk.
   */
  public emitStreamUpdate(requestId: string, chunk: string, translatedText: string) {
    const payload: StreamUpdatePayload = {
      requestId,
      chunk,
      translatedText,
      updatedAt: Date.now()
    };
    windowManager.sendToMain(TranslationEvent.STREAM_UPDATED, payload);
  }

  /**
   * Emits an activation signal to wake up and show the UI overlay
   */
  public emitActivated(requestId: string, text: string, isInternal: boolean = false) {
    if (!isInternal) {
      windowManager.showCenter(false); // Do not steal focus automatically!
    }
    windowManager.sendToMain(TranslationEvent.ACTIVATED, { requestId, text });
  }
}

export const translationEventBus = new TranslationEventBus();
