export interface IPCError {
  code: string;
  message: string;
  retryable: boolean;
  provider?: string;
  status?: number;
  details?: unknown;
}

export interface IPCResponse<T = any> {
  success: boolean;
  data?: T;
  error?: IPCError;
}
