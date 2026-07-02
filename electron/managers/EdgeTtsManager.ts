import { EdgeTTS } from 'edge-tts-universal';

class EdgeTtsManager {
  private getVoiceForLanguage(langCode: string): string {
    // Mapping phổ biến cho các ngôn ngữ chính trong ứng dụng
    switch (langCode) {
      case 'vi': return 'vi-VN-HoaiMyNeural';
      case 'ja': return 'ja-JP-NanamiNeural';
      case 'ko': return 'ko-KR-SunHiNeural';
      case 'zh-CN': return 'zh-CN-XiaoxiaoNeural';
      case 'zh-TW': return 'zh-TW-HsiaoChenNeural';
      case 'th': return 'th-TH-PremwadeeNeural';
      case 'fr': return 'fr-FR-DeniseNeural';
      case 'de': return 'de-DE-KatjaNeural';
      case 'ru': return 'ru-RU-SvetlanaNeural';
      case 'es': return 'es-ES-ElviraNeural';
      case 'it': return 'it-IT-ElsaNeural';
      case 'en': return 'en-US-AriaNeural';
      default: return 'en-US-AriaNeural';
    }
  }

  public async getAudioBase64(text: string, langCode: string): Promise<string> {
    const voice = this.getVoiceForLanguage(langCode);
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
