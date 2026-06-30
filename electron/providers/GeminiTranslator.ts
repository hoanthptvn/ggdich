import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'node:fs';
import path from 'node:path';
import { ITranslationProvider } from './ITranslationProvider';

export class GeminiTranslator implements ITranslationProvider {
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
      yield 'Lỗi: Chưa cấu hình VITE_GEMINI_API_KEY trong file .env.';
      return;
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    
    try {
      const model = genAI.getGenerativeModel({ model: modelType });
      const prompt = `Bạn là một chuyên gia dịch thuật. Dịch văn bản sau từ ngôn ngữ [${sl === 'auto' ? 'bất kỳ' : sl}] sang ngôn ngữ [${tl}]. Chỉ trả về kết quả dịch chính xác, không giải thích gì thêm:\n\n${text}`;
      
      const result = await Promise.race([
        model.generateContentStream(prompt),
        new Promise<any>((_, reject) => {
          if (signal?.aborted) return reject(new Error('AbortError'));
          signal?.addEventListener('abort', () => reject(new Error('AbortError')));
        })
      ]);
      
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
      const prompt = `Bạn là một chuyên gia nhận diện hình ảnh (OCR) và dịch thuật. Hãy đọc chữ xuất hiện trong hình ảnh này và dịch toàn bộ nội dung sang ngôn ngữ [${tl}]. Nếu ảnh không có chữ, trả lời "Không tìm thấy văn bản nào". Chỉ xuất kết quả đã dịch hoặc chữ gốc nếu đã cùng ngôn ngữ, tuyệt đối không giải thích dài dòng.`;
      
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

      const result = await Promise.race([
        model.generateContentStream([prompt, ...imageParts]),
        new Promise<any>((_, reject) => {
          if (signal?.aborted) return reject(new Error('AbortError'));
          signal?.addEventListener('abort', () => reject(new Error('AbortError')));
        })
      ]);
      
      for await (const chunk of result.stream) {
        if (signal?.aborted) throw new Error('AbortError');
        yield chunk.text();
      }
    } catch (error: any) {
      console.error('Image Translation error:', error);
      throw error;
    }
  }
}

export const geminiTranslator = new GeminiTranslator();
