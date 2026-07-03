export type AIModel = string;
export type LanguageCode = string;
export type QualityMode = 'fast' | 'smart' | 'best';

export const TranslationState = {
  IDLE: 'IDLE',
  QUEUED: 'QUEUED',
  ROUTING: 'ROUTING',
  EXECUTING: 'EXECUTING',
  STREAMING: 'STREAMING',
  SAVING: 'SAVING',
  SUCCESS: 'SUCCESS',
  ERROR: 'ERROR',
  CANCELLED: 'CANCELLED'
} as const;

export type TranslationState = typeof TranslationState[keyof typeof TranslationState];

export type JobPhase = 'PreExecution' | 'Execution' | 'Completed';

export interface TranslationRequestState {
  id: string;
  sourceText: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  mode: QualityMode;
  plannedRoute?: {
    provider: string;
    model: string;
  };
  execution?: {
    provider: string;
    model: string;
    fallbackDepth: number;
    startedAt: number;
    finishedAt?: number;
    duration?: number;
    fromCache?: boolean;
    usage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    };
  };
  state: TranslationState;
  phase: JobPhase;
  translatedText: string;
  error?: string;
  fallbackHistory?: string[]; // E.g., ['gemini:429', 'google:timeout']
  createdAt: number;
  updatedAt: number;
  isImageTranslation?: boolean;
  base64Img?: string | null;
}

export type HealthScore = number; // 0 to 100

export interface HealthCheckResult {
  status: 'healthy' | 'degraded' | 'dead';
  latency: number;
  error?: string;
  providerVersion?: string;
  quotaRemaining?: number;
}

export type ProviderState = 'UNKNOWN' | 'HEALTHY' | 'DEGRADED' | 'BLOCKED' | 'DEAD';

export interface ProviderHealth {
  providerId: string;
  state: ProviderState;
  healthScore: HealthScore;
  lastSuccess?: number;
  lastFailure?: number;
  disabledUntil?: number;
  errorRate: number;
  averageLatency: number;
}

export interface TranslateRequest {
  text: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  mode: QualityMode;
  sessionId?: string;
  signal?: AbortSignal;
  metadata?: {
    isOCR?: boolean;
    isImprove?: boolean;
    providerHint?: string;
    base64Img?: string;
    isInternalTrigger?: boolean;
  };
}

export interface LanguageOption {
  code: string;
  name: string;
}

export interface ExecutionResult {
  provider: string;
  model: string;
  translatedText: string;
  stream?: AsyncGenerator<string, void, unknown>;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  fromCache: boolean;
  duration: number;
}

