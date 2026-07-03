import { TranslationRequestState, TranslationState, JobPhase } from '../../shared/types';
import { translationEventBus } from '../services/TranslationEventBus';

class TranslationRequestStore {
  private requests: Map<string, TranslationRequestState> = new Map();

  public get(id: string): TranslationRequestState | undefined {
    return this.requests.get(id);
  }

  public set(request: TranslationRequestState): void {
    this.requests.set(request.id, request);
    translationEventBus.emitStateChange(request);
  }

  public update(id: string, updates: Partial<TranslationRequestState>): void {
    const existing = this.requests.get(id);
    if (!existing) return;
    
    const updated = { ...existing, ...updates, updatedAt: Date.now() };
    this.requests.set(id, updated);
    translationEventBus.emitStateChange(updated);
  }

  public delete(id: string): void {
    this.requests.delete(id);
  }

  public determinePhase(state: TranslationState): JobPhase {
    switch (state) {
      case TranslationState.IDLE:
      case TranslationState.QUEUED:
      case TranslationState.ROUTING:
        return 'PreExecution';
      case TranslationState.EXECUTING:
      case TranslationState.STREAMING:
        return 'Execution';
      case TranslationState.SAVING:
      case TranslationState.SUCCESS:
      case TranslationState.ERROR:
      case TranslationState.CANCELLED:
        return 'Completed';
      default:
        return 'PreExecution';
    }
  }
}

export const translationRequestStore = new TranslationRequestStore();
