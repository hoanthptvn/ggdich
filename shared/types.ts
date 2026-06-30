export type AIModel = string;
export type LanguageCode = string;

export interface TranslationRequest {
  text: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  model: AIModel;
}

export interface TranslationImageRequest {
  base64Img: string;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  model: AIModel;
}

export interface LanguageOption {
  code: string;
  name: string;
}
