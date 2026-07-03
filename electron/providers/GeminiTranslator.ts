import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'node:fs';
import path from 'node:path';
import { ITranslationProvider } from './ITranslationProvider';

import { ProviderConfigurationError } from '../services/errors/ProviderConfigurationError';

export class GeminiTranslator implements ITranslationProvider {
  public capabilities = {
    streaming: true,
    supportsOCR: true,
    supportsGlossary: false,
    supportsMarkdown: true
  };

  private cachedApiKey: string | null = null;

  private getApiKey(): string {
    if (this.cachedApiKey) return this.cachedApiKey;

    // 1. Vite inject (nếu có)
    let key = (import.meta as any).env?.VITE_GEMINI_API_KEY;
    if (key) {
      this.cachedApiKey = key;
      return key;
    }

    // 2. Môi trường hệ thống
    key = process.env.VITE_GEMINI_API_KEY;
    if (key) {
      this.cachedApiKey = key;
      return key;
    }

    // 3. Đọc thủ công từ file .env (dành cho Node.js Main process)
    try {
      const envPath = path.join(process.cwd(), '.env');
      if (fs.existsSync(envPath)) {
        const envContent = fs.readFileSync(envPath, 'utf-8');
        const match = envContent.match(/VITE_GEMINI_API_KEY\s*=\s*(.+)/);
        if (match && match[1]) {
          this.cachedApiKey = match[1].trim();
          return this.cachedApiKey;
        }
      }
    } catch (e) {
      console.error('Không thể đọc file .env:', e);
    }
    
    return '';
  }

  public async *translateStream(text: string, sl: string, tl: string, modelType: string, signal?: AbortSignal): AsyncGenerator<string, void, unknown> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      this.cachedApiKey = null; // Clear to allow re-reading from .env
      throw new ProviderConfigurationError('Chưa cấu hình VITE_GEMINI_API_KEY trong file .env.');
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    
    try {
      const model = genAI.getGenerativeModel({ model: modelType });
      const prompt = `You are a highly accurate translation engine. Translate the following text from [${sl === 'auto' ? 'auto-detect' : sl}] to [${tl}].
CRITICAL RULES:
1. The input may contain MIXED LANGUAGES (e.g., Japanese, English, Vietnamese). You MUST translate EVERY SINGLE SENTENCE to [${tl}], regardless of its original language. Do not skip any line. Do not leave English or Japanese untranslated unless it is a name or code.
2. Preserve all formatting, including markdown, HTML tags, and line breaks.
3. DO NOT translate URLs, emails, code blocks, or numbers. Keep them exactly as they are.
4. Preserve all emojis and special characters (【】「」『』（）《》).
5. Preserve Half-width and Full-width variations.
6. Provide ONLY the final translated text. No conversational text, no explanations, no quotes around the output.

Text to translate:
${text}`;
      
      const result = await model.generateContentStream({
        contents: [{ role: 'user', parts: [{ text: prompt }] }]
      }, { signal });
      
      for await (const chunk of result.stream) {
        if (signal?.aborted) throw new Error('AbortError');
        yield chunk.text();
      }
    } catch (error: any) {
      console.error('Translation error:', error);
      throw error;
    }
  }

  public async *translateImageStream(base64Image: string, sl: string, tl: string, modelType: string, signal?: AbortSignal): AsyncGenerator<string, void, unknown> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('Chưa cấu hình VITE_GEMINI_API_KEY');
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    
    try {
      const model = genAI.getGenerativeModel({ model: modelType });
      const prompt = `You are an expert OCR and translation engine. Read the text in this image and translate it to [${tl}].
CRITICAL RULES:
1. If there is no text in the image, output EXACTLY "Không tìm thấy văn bản nào".
2. Preserve original formatting, numbers, emails, and URLs.
3. Provide ONLY the final translated text, absolutely no explanations or conversational text.`;
      
      const mimeTypeMatch = base64Image.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+).*,.*/);
      const mimeType = mimeTypeMatch ? mimeTypeMatch[1] : 'image/png';
      const dataPart = base64Image.split(',')[1];

      const imageParts = [
        {
          inlineData: {
            data: dataPart,
            mimeType
          }
        }
      ];

      const result = await model.generateContentStream({
        contents: [{ role: 'user', parts: [{ text: prompt }, ...imageParts] }]
      }, { signal });
      
      for await (const chunk of result.stream) {
        if (signal?.aborted) throw new Error('AbortError');
        yield chunk.text();
      }
    } catch (error: any) {
      console.error('Image Translation error:', error);
      throw error;
    }
  }
  public async *improveStream(text: string, tl: string, modelType: string, signal?: AbortSignal): AsyncGenerator<string, void, unknown> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      this.cachedApiKey = null; // Clear to allow re-reading from .env
      throw new ProviderConfigurationError('Chưa cấu hình VITE_GEMINI_API_KEY trong file .env.');
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    
    try {
      const model = genAI.getGenerativeModel({ model: modelType });
      const prompt = `You are a highly accurate translation engine and writing assistant. 
Please improve the following text, which is written in [${tl}].
CRITICAL RULES:
1. Fix any grammar or spelling mistakes.
2. Make the writing style more natural, fluent, and professional.
3. Preserve all formatting, including markdown, HTML tags, and line breaks.
4. DO NOT translate URLs, emails, code blocks, or numbers.
5. Provide ONLY the final improved text. No conversational text, no explanations.

Text to improve:
${text}`;
      
      const result = await model.generateContentStream({
        contents: [{ role: 'user', parts: [{ text: prompt }] }]
      }, { signal });
      
      for await (const chunk of result.stream) {
        if (signal?.aborted) throw new Error('AbortError');
        yield chunk.text();
      }
    } catch (error: any) {
      console.error('Improve error:', error);
      throw error;
    }
  }

  public async healthCheck(): Promise<import('../../shared/types').HealthCheckResult> {
    const startTime = Date.now();
    try {
      const apiKey = this.getApiKey();
      if (!apiKey) {
        return { status: 'dead', latency: 0, error: 'API Key not configured' };
      }

      // Fast, lightweight ping to models list
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash-8b' });
      
      // Just a tiny generation
      await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: 'Ping' }] }],
        generationConfig: { maxOutputTokens: 1 }
      });
      
      return { 
        status: 'healthy', 
        latency: Date.now() - startTime 
      };
    } catch (error: any) {
      let status: 'dead' | 'degraded' = 'degraded';
      if (error.message?.includes('403') || error.message?.includes('API_KEY')) {
        status = 'dead';
      }
      return { 
        status, 
        latency: Date.now() - startTime, 
        error: error.message 
      };
    }
  }
}

export const geminiTranslator = new GeminiTranslator();
