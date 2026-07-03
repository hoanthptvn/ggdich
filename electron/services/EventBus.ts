type EventHandler = (payload?: any) => void;

export enum AppEvent {
  PROVIDER_FAILED = 'PROVIDER_FAILED',
  PROVIDER_SUCCESS = 'PROVIDER_SUCCESS',
  PROVIDER_RECOVERED = 'PROVIDER_RECOVERED',
  TRANSLATION_COMPLETED = 'TRANSLATION_COMPLETED',
  TRANSLATION_FAILED = 'TRANSLATION_FAILED',
}

class EventBus {
  private listeners: Map<string, EventHandler[]> = new Map();

  public subscribe(event: AppEvent | string, handler: EventHandler): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(handler);

    // Return unsubscribe function
    return () => {
      const handlers = this.listeners.get(event);
      if (handlers) {
        this.listeners.set(event, handlers.filter(h => h !== handler));
      }
    };
  }

  public publish(event: AppEvent | string, payload?: any): void {
    const handlers = this.listeners.get(event);
    if (handlers) {
      // Execute asynchronously to decouple publisher from subscriber execution time
      handlers.forEach(handler => {
        setImmediate(() => {
          try {
            handler(payload);
          } catch (e) {
            console.error(`[EventBus] Error in handler for event ${event}:`, e);
          }
        });
      });
    }
  }
}

export const eventBus = new EventBus();
