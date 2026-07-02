import { create } from 'zustand';
import type { AIModel, LanguageCode } from '../../shared/types';

interface TranslationState {
  // State
  sourceText: string;
  translatedText: string;
  isTranslating: boolean;
  isImageTranslation: boolean;
  currentImageBase64: string | null;
  detectedSourceLang: LanguageCode | null;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  activeSide: 'left' | 'right';
  selectedModel: AIModel;
  skipNextTranslation: boolean;

  // Basic Setters
  setSourceText: (text: string) => void;
  setTranslatedText: (text: string) => void;
  setIsTranslating: (status: boolean) => void;
  setIsImageTranslation: (status: boolean) => void;
  setCurrentImageBase64: (base64: string | null) => void;
  setDetectedSourceLang: (lang: LanguageCode | null) => void;
  setSourceLang: (lang: LanguageCode) => void;
  setTargetLang: (lang: LanguageCode) => void;
  setActiveSide: (side: 'left' | 'right') => void;
  setSelectedModel: (model: AIModel) => void;
  setSkipNextTranslation: (skip: boolean) => void;
  systemError: string | null;
  setSystemError: (error: string | null) => void;

  // Complex Actions
  handleSwap: () => void;
  triggerTranslation: () => void;
}

const getInitialModel = (): AIModel => {
  const saved = localStorage.getItem('ai-model') as AIModel;
  const validModels = ['google', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'];
  return validModels.includes(saved) ? saved : 'gemini-3.1-flash-lite';
};

export const useTranslationStore = create<TranslationState>((set, get) => ({
  sourceText: '',
  translatedText: '',
  isTranslating: false,
  isImageTranslation: false,
  currentImageBase64: null,
  detectedSourceLang: null,
  sourceLang: (localStorage.getItem('source-lang') as LanguageCode) || 'auto',
  targetLang: (localStorage.getItem('target-lang') as LanguageCode) || 'vi',
  activeSide: 'left',
  selectedModel: getInitialModel(),
  skipNextTranslation: false,
  systemError: null,

  setSourceText: (text) => set({ sourceText: text }),
  setTranslatedText: (text) => set({ translatedText: text }),
  setIsTranslating: (status) => set({ isTranslating: status }),
  setIsImageTranslation: (status) => set({ isImageTranslation: status }),
  setCurrentImageBase64: (base64) => set({ currentImageBase64: base64 }),
  setDetectedSourceLang: (lang) => set({ detectedSourceLang: lang }),
  
  setSourceLang: (lang) => {
    localStorage.setItem('source-lang', lang);
    const { targetLang, sourceLang } = get();
    let newTargetLang = targetLang;
    if (lang === targetLang && lang !== 'auto') {
      newTargetLang = sourceLang === 'auto' ? (lang === 'en' ? 'vi' : 'en') : sourceLang;
      localStorage.setItem('target-lang', newTargetLang);
    }
    set({ sourceLang: lang, targetLang: newTargetLang });
    const w = window as any;
    if (w.ipcRenderer) w.ipcRenderer.send('sync-config', { sourceLang: lang, targetLang: newTargetLang });
    get().triggerTranslation();
  },
  
  setTargetLang: (lang) => {
    localStorage.setItem('target-lang', lang);
    set({ targetLang: lang });
    const w = window as any;
    if (w.ipcRenderer) w.ipcRenderer.send('sync-config', { sourceLang: get().sourceLang, targetLang: lang });
    get().triggerTranslation();
  },

  setActiveSide: (side) => set({ activeSide: side }),

  setSelectedModel: (model) => {
    localStorage.setItem('ai-model', model);
    set({ selectedModel: model });
  },

  setSkipNextTranslation: (skip) => set({ skipNextTranslation: skip }),
  setSystemError: (error) => set({ systemError: error }),

  handleSwap: () => {
    const { sourceLang, targetLang, sourceText, translatedText } = get();
    if (sourceLang === 'auto') return;

    const newSourceLang = targetLang;
    const newTargetLang = sourceLang;
    const newSourceText = translatedText;
    const newTranslatedText = sourceText;

    set({
      skipNextTranslation: true,
      sourceLang: newSourceLang,
      targetLang: newTargetLang,
      sourceText: newSourceText,
      translatedText: newTranslatedText
    });
    
    const w = window as any;
    if (w.ipcRenderer) w.ipcRenderer.send('sync-config', { sourceLang: newSourceLang, targetLang: newTargetLang });
  },

  triggerTranslation: () => {
    const state = get();
    const w = window as any;
    if (!w.api) return;

    if (state.skipNextTranslation) {
      set({ skipNextTranslation: false });
      return;
    }

    if (state.isImageTranslation) {
      if (!state.currentImageBase64) return;
      
      w.api.translateImage({
        base64Img: state.currentImageBase64,
        sourceLang: state.sourceLang,
        targetLang: state.targetLang,
        model: state.selectedModel
      });
    } else {
      const isReverse = state.activeSide === 'right';
      const textToTranslate = isReverse ? state.translatedText : state.sourceText;

      if (!textToTranslate.trim() || textToTranslate === '[Đang phân tích hình ảnh...]') {
        if (isReverse) set({ sourceText: '' });
        else set({ translatedText: '' });
        return;
      }

      if (isReverse) set({ sourceText: '' });
      else set({ translatedText: '' });
      
      const effectiveTargetLang = isReverse 
        ? (state.sourceLang === 'auto' ? (state.detectedSourceLang || 'en') : state.sourceLang) 
        : state.targetLang;

      w.api.translateText({
        text: textToTranslate,
        sourceLang: isReverse ? state.targetLang : state.sourceLang,
        targetLang: effectiveTargetLang,
        model: state.selectedModel
      });
    }
  }
}));
