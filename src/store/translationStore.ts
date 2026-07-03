import { create } from 'zustand';
import type { LanguageCode, QualityMode, TranslationRequestState, TranslationState } from '../../shared/types';
import { v4 as uuidv4 } from 'uuid';

interface TranslationStateStore {
  // Job State Machine
  requests: Record<string, TranslationRequestState>;
  activeRequestId: string | null;
  focusedRequestId: string | null;

  // Other UI States
  isImageTranslation: boolean;
  currentImageBase64: string | null;
  detectedSourceLang: LanguageCode | null;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  qualityMode: QualityMode;
  skipNextTranslation: boolean;
  systemError: string | null;
  activeSide: 'left' | 'right';

  // Setters
  updateRequest: (id: string, payload: Partial<TranslationRequestState>) => void;
  setActiveRequest: (id: string | null) => void;
  setFocusedRequest: (id: string | null) => void;
  
  setSourceText: (text: string) => void;
  setIsImageTranslation: (status: boolean) => void;
  setCurrentImageBase64: (base64: string | null) => void;
  setDetectedSourceLang: (lang: LanguageCode | null) => void;
  setSourceLang: (lang: LanguageCode) => void;
  setTargetLang: (lang: LanguageCode) => void;
  setQualityMode: (mode: QualityMode) => void;
  setSkipNextTranslation: (skip: boolean) => void;
  setSystemError: (error: string | null) => void;
  setActiveSide: (side: 'left' | 'right') => void;


  

  handleSwap: () => void;
  triggerTranslation: (overrideText?: string, mode?: 'translate' | 'improve') => void;
  cancelTranslation: (requestId: string) => void;
  clearTranslation: () => void;
}

const getInitialMode = (): QualityMode => {
  const saved = localStorage.getItem('quality-mode') as QualityMode;
  const validModes = ['fast', 'smart', 'best'];
  return validModes.includes(saved) ? saved : 'smart';
};

export const useTranslationStore = create<TranslationStateStore>((set, get) => ({
  requests: {},
  activeRequestId: null,
  focusedRequestId: null,
  
  isImageTranslation: false,
  currentImageBase64: null,
  detectedSourceLang: null,
  sourceLang: (localStorage.getItem('source-lang') as LanguageCode) || 'auto',
  targetLang: (localStorage.getItem('target-lang') as LanguageCode) || 'vi',
  qualityMode: getInitialMode(),
  skipNextTranslation: false,
  activeSide: 'left',
  systemError: null,





  updateRequest: (id, payload) => set((state) => {
    const existing = state.requests[id] || {};
    return { 
      requests: { 
        ...state.requests, 
        [id]: { ...existing, ...payload } 
      } 
    };
  }),

  setActiveRequest: (id) => set({ activeRequestId: id }),
  setFocusedRequest: (id) => set({ focusedRequestId: id }),

  setSourceText: (text) => set((state) => {
    if (!state.focusedRequestId) return {};
    const req = state.requests[state.focusedRequestId];
    if (!req) return {};
    return {
      requests: {
        ...state.requests,
        [state.focusedRequestId]: { ...req, sourceText: text }
      }
    };
  }),
  
  setActiveSide: (side) => set({ activeSide: side }),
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

  setQualityMode: (mode) => {
    localStorage.setItem('quality-mode', mode);
    set({ qualityMode: mode });
    get().triggerTranslation();
  },

  setSkipNextTranslation: (skip) => set({ skipNextTranslation: skip }),
  setSystemError: (error) => set({ systemError: error }),

  handleSwap: () => {
    const state = get();
    if (state.sourceLang === 'auto' || !state.focusedRequestId) return;
    const req = state.requests[state.focusedRequestId];
    if (!req) return;

    const newSourceLang = state.targetLang;
    const newTargetLang = state.sourceLang;
    const newSourceText = req.translatedText;
    const newTranslatedText = req.sourceText;

    set((s) => ({
      skipNextTranslation: true,
      sourceLang: newSourceLang,
      targetLang: newTargetLang,
      requests: {
        ...s.requests,
        [s.focusedRequestId!]: {
          ...req,
          sourceText: newSourceText,
          translatedText: newTranslatedText
        }
      }
    }));
    
    const w = window as any;
    if (w.ipcRenderer) w.ipcRenderer.send('sync-config', { sourceLang: newSourceLang, targetLang: newTargetLang });
  },

  triggerTranslation: (overrideText?: string, mode: 'translate' | 'improve' = 'translate') => {
    const state = get();
    const w = window as any;
    if (!w.api) return;

    if (state.skipNextTranslation) {
      set({ skipNextTranslation: false });
      return;
    }

    const sessionId = uuidv4();
    set({ activeRequestId: sessionId, focusedRequestId: sessionId });

    if (state.isImageTranslation) {
      if (!state.currentImageBase64) return;
      
      // We don't create the full robust state here because Backend is the Single Source of Truth,
      // but we create a stub so UI can show skeleton immediately
      const initialReq: TranslationRequestState = {
        id: sessionId,
        sourceText: '[Đang phân tích hình ảnh...]',
        sourceLang: state.sourceLang,
        targetLang: state.targetLang,
        mode: state.qualityMode,
        state: 'QUEUED' as TranslationState,
        phase: 'PreExecution',
        translatedText: '',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isImageTranslation: true,
        base64Img: state.currentImageBase64
      };
      
      set((s) => ({ requests: { ...s.requests, [sessionId]: initialReq } }));
      
      w.api.translateImage({
        sessionId,
        base64Img: state.currentImageBase64,
        sourceLang: state.sourceLang,
        targetLang: state.targetLang,
        mode: state.qualityMode
      });
    } else {
      let textToTranslate = '';
      if (overrideText !== undefined) {
        textToTranslate = overrideText;
      } else if (state.focusedRequestId && state.requests[state.focusedRequestId]) {
        textToTranslate = state.requests[state.focusedRequestId].sourceText;
      }

      if (!textToTranslate.trim() || textToTranslate === '[Đang phân tích hình ảnh...]') {
        return;
      }

      const initialReq: TranslationRequestState = {
        id: sessionId,
        sourceText: textToTranslate,
        sourceLang: state.sourceLang,
        targetLang: state.targetLang,
        mode: state.qualityMode,
        state: 'QUEUED' as TranslationState,
        phase: 'PreExecution',
        translatedText: '',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      
      set((s) => ({ requests: { ...s.requests, [sessionId]: initialReq } }));
      
      const payload = {
        sessionId,
        text: textToTranslate,
        sourceLang: state.sourceLang,
        targetLang: state.targetLang,
        mode: state.qualityMode,
        metadata: {
          isInternalTrigger: true
        }
      };
      
      if (mode === 'improve') {
        w.api.improveTranslation(payload);
      } else {
        w.api.translateText(payload);
      }
    }
  },

  cancelTranslation: (requestId: string) => {
    const w = window as any;
    if (w.api && w.api.cancelTranslation) {
      // Optimistic UI update
      set((s) => {
        const existing = s.requests[requestId];
        if (!existing) return {};
        return {
          requests: {
            ...s.requests,
            [requestId]: {
              ...existing,
              state: 'CANCELLED' as TranslationState
            }
          }
        };
      });
      w.api.cancelTranslation(requestId);
    }
  },

  clearTranslation: () => {
    const sessionId = uuidv4();
    const emptyReq: TranslationRequestState = {
      id: sessionId,
      sourceText: '',
      sourceLang: get().sourceLang,
      targetLang: get().targetLang,
      mode: get().qualityMode,
      state: 'IDLE' as TranslationState,
      phase: 'PreExecution',
      translatedText: '',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    set((s) => ({
      activeRequestId: sessionId,
      focusedRequestId: sessionId,
      requests: { ...s.requests, [sessionId]: emptyReq }
    }));
  }
}));
