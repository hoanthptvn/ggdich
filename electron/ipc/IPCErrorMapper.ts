import { IPCError } from '../../shared/errors/IPCError';

export function serializeIPCError(error: any): IPCError {
  if (error?.name === 'ProviderConfigurationError') {
    return {
      code: 'CONFIG_ERROR',
      message: error.message,
      retryable: false,
      provider: error.provider,
    };
  }

  if (error?.name === 'NoProviderAvailableError') {
    return {
      code: 'NO_PROVIDER_AVAILABLE',
      message: error.message,
      retryable: false,
    };
  }

  if (error?.message?.includes('Rate limit') || error?.status === 429) {
    return {
      code: 'RATE_LIMIT',
      message: error.message || 'Rate limit exceeded',
      retryable: true,
      status: 429,
    };
  }
  
  if (error?.name === 'AbortError') {
    return {
      code: 'ABORT',
      message: 'Operation cancelled',
      retryable: false,
    };
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: error?.message || 'An unknown error occurred',
    retryable: true, // Optimistically retryable for unknown network errors
    details: {
      stack: error?.stack,
      originalError: error?.originalError ? error.originalError.message : undefined,
    }
  };
}
