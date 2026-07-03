import { ITranslationProvider, ProviderCapabilities } from '../../electron/providers/ITranslationProvider';
import { ProviderConfigurationError } from '../../electron/services/errors/ProviderConfigurationError';

export const mockCapabilities: ProviderCapabilities = {
  streaming: false,
  supportsOCR: false,
  supportsGlossary: false,
  supportsMarkdown: false
};

export class SuccessProvider implements ITranslationProvider {
  public capabilities = mockCapabilities;
  constructor(private result: string = 'Success') {}
  public async *translateStream(): AsyncGenerator<string, void, unknown> {
    yield this.result;
  }
}

export class FailProvider implements ITranslationProvider {
  public capabilities = mockCapabilities;
  constructor(private status: number, private message: string = 'Failed') {}
  public async *translateStream(): AsyncGenerator<string, void, unknown> {
    const error: any = new Error(this.message);
    error.status = this.status;
    throw error;
  }
}

export class TimeoutProvider implements ITranslationProvider {
  public capabilities = mockCapabilities;
  public async *translateStream(): AsyncGenerator<string, void, unknown> {
    const error: any = new Error('Timeout');
    error.status = 504;
    throw error;
  }
}

export class ConfigProvider implements ITranslationProvider {
  public capabilities = mockCapabilities;
  public async *translateStream(): AsyncGenerator<string, void, unknown> {
    throw new ProviderConfigurationError('Missing config');
  }
}

export class AbortProvider implements ITranslationProvider {
  public capabilities = mockCapabilities;
  public async *translateStream(): AsyncGenerator<string, void, unknown> {
    const error: any = new Error('AbortError');
    error.name = 'AbortError';
    throw error;
  }
}

export class SlowProvider implements ITranslationProvider {
  public capabilities = mockCapabilities;
  constructor(private delayMs: number, private result: string = 'Slow Success') {}
  public async *translateStream(): AsyncGenerator<string, void, unknown> {
    await new Promise(r => setTimeout(r, this.delayMs));
    yield this.result;
  }
}
