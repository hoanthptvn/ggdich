import { TranslationRouter } from './TranslationRouter';
import { providerExecutor } from './ProviderExecutor';
import { translationCache } from './TranslationCache';

import { QualityMode, TranslateRequest, TranslationState, JobPhase, TranslationRequestState, ExecutionResult } from '../../shared/types';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/Logger';
import { translationRequestStore } from '../managers/TranslationRequestStore';

export class TranslationPipeline {
  private abortControllers = new Map<string, AbortController>();

  constructor(
    private router = new TranslationRouter()
  ) {}

  public cancelRequest(requestId: string): void {
    const controller = this.abortControllers.get(requestId);
    if (controller) {
      logger.info(`[Pipeline] CANCELLING request: ${requestId}`);
      controller.abort(new Error('AbortError')); // Abort network requests
      this.abortControllers.delete(requestId);
    }
    
    // Optimistic backend state update regardless of controller existence
    translationRequestStore.update(requestId, {
      state: TranslationState.CANCELLED,
      phase: translationRequestStore.determinePhase(TranslationState.CANCELLED)
    });
  }

  public async execute(request: TranslateRequest): Promise<string> {
    const { text, sourceLang: sl, targetLang: tl, mode, metadata } = request;
    const isImprove = metadata?.isImprove || false;
    const isOCR = metadata?.isOCR || false;
    
    // We prioritize using provided sessionId to allow resuming/cancellation properly
    const sessionId = request.sessionId || uuidv4();
    
    // Initialize AbortController
    const controller = new AbortController();
    this.abortControllers.set(sessionId, controller);

    // Initialize Job in Store
    const jobState: TranslationRequestState = {
      id: sessionId,
      sourceText: text,
      sourceLang: sl,
      targetLang: tl,
      mode: mode,
      state: TranslationState.QUEUED,
      phase: translationRequestStore.determinePhase(TranslationState.QUEUED),
      translatedText: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isImageTranslation: isOCR,
      base64Img: metadata?.base64Img
    };
    
    translationRequestStore.set(jobState);
    
    // UI ACTIVATION LAYER: Emit signal to show overlay immediately
    import('../services/TranslationEventBus').then(({ translationEventBus }) => {
      translationEventBus.emitActivated(sessionId, text, metadata?.isInternalTrigger || false);
    });
    
    try {
      // Phase: ROUTING
      translationRequestStore.update(sessionId, { 
        state: TranslationState.ROUTING,
        phase: translationRequestStore.determinePhase(TranslationState.ROUTING)
      });
      logger.info("[Pipeline] ROUTING");
      
      const route = this.router.route(request);
      logger.info(`[Pipeline] Route chosen: ${route.provider}/${route.model}`);
      
      translationRequestStore.update(sessionId, {
        plannedRoute: { provider: route.provider, model: route.model }
      });

      // Phase: EXECUTING
      const fetcher = async () => {
        translationRequestStore.update(sessionId, {
          state: TranslationState.EXECUTING,
          phase: translationRequestStore.determinePhase(TranslationState.EXECUTING)
        });
        
        logger.info("[Pipeline] EXECUTOR");
        
        const signal = controller.signal; // Use the internal abort controller
        const executionResult = await providerExecutor.executeStream(
          route.provider, route.model, text, sl, tl, signal, isImprove, isOCR
        );
        
        translationRequestStore.update(sessionId, {
          execution: {
            provider: executionResult.provider,
            model: executionResult.model,
            fallbackDepth: executionResult.fallbackDepth || 0,
            startedAt: Date.now() - executionResult.duration,
            duration: executionResult.duration,
            fromCache: false
          }
        });

        // Phase: STREAMING
        if (executionResult.stream) {
          translationRequestStore.update(sessionId, {
            state: TranslationState.STREAMING,
            phase: translationRequestStore.determinePhase(TranslationState.STREAMING)
          });
          
          let fullText = '';
          for await (const chunk of executionResult.stream) {
            fullText += chunk;
            const currentState = translationRequestStore.get(sessionId);
            if (currentState) {
              translationRequestStore.update(sessionId, { translatedText: fullText });
            }
          }
          return fullText;
        } else {
          return executionResult.translatedText;
        }
      };

      // Check Cache
      logger.info("[Pipeline] CACHE");
      const finalResult = await translationCache.getOrFetch(text, sl, tl, mode, isImprove, fetcher);
      
      // Phase: SAVING
      translationRequestStore.update(sessionId, {
        translatedText: finalResult,
        state: TranslationState.SAVING,
        phase: translationRequestStore.determinePhase(TranslationState.SAVING)
      });
      
      const finalJob = translationRequestStore.get(sessionId);



      // Phase: SUCCESS
      translationRequestStore.update(sessionId, {
        state: TranslationState.SUCCESS,
        phase: translationRequestStore.determinePhase(TranslationState.SUCCESS)
      });
      
      logger.info("[Pipeline] COMPLETE");
      return finalResult;
      
    } catch (error: any) {
      if (error.message === 'AbortError' || error.name === 'AbortError') {
        translationRequestStore.update(sessionId, {
          state: TranslationState.CANCELLED,
          phase: translationRequestStore.determinePhase(TranslationState.CANCELLED)
        });
        throw error;
      }
      
      translationRequestStore.update(sessionId, {
        state: TranslationState.ERROR,
        phase: translationRequestStore.determinePhase(TranslationState.ERROR),
        error: error.message
      });
      throw error;
    } finally {
      this.abortControllers.delete(sessionId);
    }
  }
}

export const translationPipeline = new TranslationPipeline();
