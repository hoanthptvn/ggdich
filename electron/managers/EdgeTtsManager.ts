import { EdgeTTS } from 'edge-tts-universal';

class EdgeTtsManager {
  public async getAudioBase64(text: string, isVietnamese: boolean): Promise<string> {
    const voice = isVietnamese ? 'vi-VN-HoaiMyNeural' : 'en-US-AriaNeural';
    try {
      const tts = new EdgeTTS(text, voice);
      const result = await tts.synthesize();
      const arrayBuffer = await result.audio.arrayBuffer();
      return Buffer.from(arrayBuffer).toString('base64');
    } catch (e: any) {
      console.error('[EdgeTtsManager] Error generating TTS:', e);
      throw e;
    }
  }
}

export const edgeTtsManager = new EdgeTtsManager();
