export class UnknownProviderError extends Error {
  constructor(providerId: string) {
    super(`Provider ${providerId} is not registered.`);
    this.name = 'UnknownProviderError';
  }
}

export class ProviderUnavailableError extends Error {
  constructor(providerId: string, state: string) {
    super(`Provider ${providerId} is currently ${state}.`);
    this.name = 'ProviderUnavailableError';
  }
}

export class NoProviderAvailableError extends Error {
  constructor(message: string = 'No healthy providers available in the fallback chain.') {
    super(message);
    this.name = 'NoProviderAvailableError';
  }
}
