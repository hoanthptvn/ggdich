import { ITranslationProvider } from './ITranslationProvider';

export class GoogleTranslator implements ITranslationProvider {
  public async *translateStream(text: string, sl: string, tl: string, model: string, signal?: AbortSignal): AsyncGenerator<string, void, unknown> {
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t`;
      const res = await fetch(url, { 
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `q=${encodeURIComponent(text)}`,
        signal 
      });
      const json = await res.json();
      const result = json[0].map((item: any) => item[0]).join('');
      yield result; // Google Free API doesn't stream chunks natively, so yield once
    } catch (error: any) {
      if (error.name === 'AbortError') {
        throw error;
      }
      console.error('Google Translate Free Error:', error);
      throw new Error('Google Translate Free failed');
    }
  }
}

export const googleTranslator = new GoogleTranslator();
