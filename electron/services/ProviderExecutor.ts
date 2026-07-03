import { providerRegistry } from './ProviderRegistry';
import { RetryPolicy } from './RetryPolicy';
import { metricsCollector } from './MetricsCollector';
import { eventBus, AppEvent } from './EventBus';
import { fallbackPolicy } from './FallbackPolicy';
import { logger } from '../utils/Logger';
import { NoProviderAvailableError, ProviderUnavailableError } from './errors/ProviderErrors';
import { ITranslationProvider } from '../providers/ITranslationProvider';
import { ExecutionResult } from '../../shared/types';

export class ProviderExecutor {
  constructor(private retryPolicy = new RetryPolicy()) {}

  public async executeStream(
    initialProviderId: string,
    model: string,
    text: string,
    sl: string,
    tl: string,
    signal?: AbortSignal,
    isImprove: boolean = false,
    isOCR: boolean = false
  ): Promise<ExecutionResult & { fallbackHistory: string[] }> {
    
    let currentProviderId = initialProviderId;
    let fallbackDepth = 0;
    const fallbackHistory: string[] = [];
    
    logger.info("[ProviderExecutor] EXECUTOR BEGIN");
    
    while (true) {
      try {
        logger.info(`[ProviderExecutor] Trying provider: ${currentProviderId}`);
        const { providerId, provider } = providerRegistry.resolve(currentProviderId);
        currentProviderId = providerId;
        
        const startTime = Date.now();
        
        const operation = async () => {
          let stream: AsyncGenerator<string, void, unknown>;
          if (isOCR && provider.translateImageStream) {
            stream = provider.translateStream(text, sl, tl, model, signal);
          } else if (isImprove && provider.improveStream) {
            stream = provider.improveStream(text, tl, model, signal);
          } else {
            stream = provider.translateStream(text, sl, tl, model, signal);
          }
          
          const iterator = stream[Symbol.asyncIterator]();
          const firstChunk = await iterator.next();
          
          async function* reconstructedStream() {
            if (!firstChunk.done) yield firstChunk.value;
            yield* stream;
          }
          
          return reconstructedStream();
        };

        const stream = await this.retryPolicy.execute(operation, (error: any) => {
          const status = error.status || error.statusCode;
          const errMessage = (error.message || '').toLowerCase();
          
          if (status >= 500 && status <= 599) return true;
          if (errMessage.includes('timeout') || errMessage.includes('econnreset') || errMessage.includes('econnrefused')) return true;
          
          return false;
        });

        metricsCollector.record({
          providerId: currentProviderId,
          success: true,
          latency: Date.now() - startTime,
          isFallback: fallbackDepth > 0,
          isRetry: false 
        });
        eventBus.publish(AppEvent.PROVIDER_SUCCESS, { providerId: currentProviderId });

        logger.info(`[ProviderExecutor] Provider returned stream successfully (Provider: ${currentProviderId})`);
        logger.info("[ProviderExecutor] Executor returning result");
        
        return { 
          provider: currentProviderId, 
          model: fallbackDepth > 0 ? currentProviderId : model, 
          stream, 
          fallbackHistory,
          duration: Date.now() - startTime,
          fallbackDepth,
          fromCache: false, // We check cache before executor, so this is false
          translatedText: '' // Will be populated by the caller by consuming stream
        };
        
      } catch (error: any) {
        if (error.name === 'AbortError') throw error;
        
        let retryDelayMs: number | undefined;
        if (error.errorDetails) {
          const retryInfo = error.errorDetails.find((d: any) => d['@type'] === 'type.googleapis.com/google.rpc.RetryInfo');
          if (retryInfo && retryInfo.retryDelay) {
            const seconds = parseInt(retryInfo.retryDelay.replace('s', ''));
            if (!isNaN(seconds)) retryDelayMs = seconds * 1000;
          }
        }

        if (!(error instanceof ProviderUnavailableError)) {
          metricsCollector.record({
            providerId: currentProviderId,
            success: false,
            latency: 0, // latency would ideally be tracked inside operation, but 0 is fine for failed fast
            isFallback: fallbackDepth > 0,
            isRetry: false
          });
          eventBus.publish(AppEvent.PROVIDER_FAILED, { providerId: currentProviderId, error, retryDelayMs });
          
          const errMessage = error.message || error.toString();
          fallbackHistory.push(`${currentProviderId}:${errMessage.split('\n')[0]}`);
          this.logFallbackEvent(currentProviderId, error, retryDelayMs);
        }

        const nextProviderId = fallbackPolicy.getNextProviderId(currentProviderId, fallbackDepth);
        if (!nextProviderId) {
          throw new NoProviderAvailableError(`Exhausted fallback chain. Original error: ${error.message}`);
        }
        
        logger.info(`[ProviderExecutor] Fallback to: ${nextProviderId}`);
        currentProviderId = nextProviderId;
        fallbackDepth++;
      }
    }
  }

  private logFallbackEvent(providerId: string, error: any, retryDelayMs?: number) {
    const status = error.status || error.statusCode || 'N/A';
    const errMessage = error.message || error.toString();
    const originalErrorMsg = error.originalError?.message || error.originalError || 'None';
    
    let actionStr = 'RETRY/UNKNOWN';
    let errorCategory = 'UNKNOWN_ERROR';
    let httpStr = status.toString();

    if (error.name === 'ProviderConfigurationError') {
       errorCategory = 'CONFIGURATION_ERROR';
       actionStr = 'MARK_DEAD';
       httpStr = 'N/A';
    } else if (status === 429 || errMessage.includes('429') || errMessage.includes('quota')) {
       errorCategory = 'RATE_LIMIT';
       actionStr = 'BLOCK';
       httpStr = '429';
    } else if (status === 401 || status === 403 || errMessage.includes('401') || errMessage.includes('403')) {
       errorCategory = 'AUTH_ERROR';
       actionStr = 'MARK_DEAD';
    } else if (error.name === 'AbortError') {
       errorCategory = 'USER_ABORT';
       actionStr = 'CANCEL';
       httpStr = 'N/A';
    }

    const logLines = [
      `\n[Provider Failure]`,
      `  Provider      : ${providerId}`,
      `  Category      : ${errorCategory}`,
      ...(httpStr !== 'N/A' ? [`  HTTP          : ${httpStr}`] : []),
      `  Message       : ${errMessage.split('\n')[0]}`,
      `  OriginalError : ${originalErrorMsg}`,
      `  Action        : ${actionStr}`,
      ...(retryDelayMs ? [`  RetryIn       : ${retryDelayMs / 1000}s`] : []),
      `----------------------------------------`
    ];
    
    logger.error(logLines.join('\\n'));
  }
}

export const providerExecutor = new ProviderExecutor();
