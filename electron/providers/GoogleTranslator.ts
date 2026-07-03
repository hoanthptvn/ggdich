import { ITranslationProvider } from './ITranslationProvider';

export class GoogleTranslator implements ITranslationProvider {
  public capabilities = {
    streaming: false,
    supportsOCR: false,
    supportsGlossary: false,
    supportsMarkdown: false
  };

  public async *translateStream(text: string, sl: string, tl: string, model: string, signal?: AbortSignal): AsyncGenerator<string, void, unknown> {
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t`;
      const res = await fetch(url, { 
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `q=${encodeURIComponent(text)}`,
        signal 
      });
      const textResponse = await res.text();
      
      if (textResponse.trim().startsWith('<') || textResponse.toLowerCase().includes('doctype html')) {
        throw new Error('Google Translate Free blocked (HTML response received)');
      }
      
      const json = JSON.parse(textResponse);
      const result = json[0].map((item: any) => item[0]).join('');
      yield result; // Google Free API doesn't stream chunks natively, so yield once
    } catch (error: any) {
      if (error.name === 'AbortError' || error === 'New request') {
        throw error;
      }
      console.error('Google Translate Free Error:', error);
      const msg = error?.message || (typeof error === 'string' ? error : 'Unknown error');
      const e = new Error(`Google Translate Free failed: ${msg}`);
      (e as any).originalError = error;
      throw e;
    }
  }

  public async healthCheck(): Promise<import('../../shared/types').HealthCheckResult> {
    const startTime = Date.now();
    try {
      // Just fetch the main page to see if we're not IP blocked
      const res = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=Ping');
      const text = await res.text();
      
      if (text.includes('Ping')) {
        return { status: 'healthy', latency: Date.now() - startTime };
      }
      return { status: 'degraded', latency: Date.now() - startTime, error: 'Unexpected response' };
    } catch (e: any) {
      return { status: 'degraded', latency: Date.now() - startTime, error: e.message };
    }
  }
}

export const googleTranslator = new GoogleTranslator();
