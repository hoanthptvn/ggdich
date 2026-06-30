import { useState, useEffect, useRef, useCallback } from 'react';
import type { AIModel, LanguageCode } from '../../shared/types';

export function useTranslation() {
  const [sourceText, setSourceText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [isImageTranslation, setIsImageTranslation] = useState(false);
  const [currentImageBase64, setCurrentImageBase64] = useState<string | null>(null);
  const [detectedSourceLang, setDetectedSourceLang] = useState<LanguageCode | null>(null);
  const [translateTrigger, setTranslateTrigger] = useState(0);
  
  const [sourceLang, setSourceLang] = useState<LanguageCode>('auto');
  const [targetLang, setTargetLang] = useState<LanguageCode>('vi');
  const [activeSide, setActiveSide] = useState<'left' | 'right'>('left');
  const activeSideRef = useRef(activeSide);
  activeSideRef.current = activeSide;
  const skipNextTranslation = useRef(false);
  const [selectedModel, setSelectedModel] = useState<AIModel>(() => {
    const saved = localStorage.getItem('ai-model') as AIModel;
    const validModels = ['google', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'];
    return validModels.includes(saved) ? saved : 'gemini-3.1-flash-lite';
  });

  useEffect(() => {
    localStorage.setItem('ai-model', selectedModel);
  }, [selectedModel]);

  // Ép đổi state nếu React đang giữ state cũ từ trước HMR
  useEffect(() => {
    const validModels = ['google', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'];
    if (!validModels.includes(selectedModel)) {
      setSelectedModel('gemini-3.1-flash-lite');
    }
  }, [selectedModel]);

  useEffect(() => {
    const w = window as any;
    if (w.ipcRenderer) {
      let currentStreamText = '';
      
      const handleChunk = (_e: any, chunk: string) => {
        currentStreamText = chunk; // The chunk is actually the full text so far in TranslationService
      };
      
      const handleDone = () => {
        setIsTranslating(false);
        if (activeSideRef.current === 'right') {
          setSourceText(currentStreamText);
        } else {
          setTranslatedText(currentStreamText);
        }
      };

      const handleRequest = (_e: any, data: string) => {
        setIsImageTranslation(false);
        setCurrentImageBase64(null);
        setDetectedSourceLang(null);
        setActiveSide('left');
        setSourceText(data);
        currentStreamText = '';
        setTranslateTrigger(prev => prev + 1);
      };

      const handleDetectedLang = (_e: any, lang: string) => {
        setDetectedSourceLang(lang as LanguageCode);
      };

      const handleRequestImage = (_e: any, base64Img: string) => {
        setIsImageTranslation(true);
        setCurrentImageBase64(base64Img);
        setSourceText('[Đang phân tích hình ảnh...]');
        currentStreamText = '';
        setDetectedSourceLang(null);
        setTranslateTrigger(prev => prev + 1);
      };

      w.ipcRenderer.on('translation-chunk', handleChunk);
      w.ipcRenderer.on('translation-done', handleDone);
      w.ipcRenderer.on('translation-request', handleRequest);
      w.ipcRenderer.on('translation-request-image', handleRequestImage);
      w.ipcRenderer.on('translation-detected-lang', handleDetectedLang);

      return () => {
        w.ipcRenderer.off('translation-chunk', handleChunk);
        w.ipcRenderer.off('translation-done', handleDone);
        w.ipcRenderer.off('translation-request', handleRequest);
        w.ipcRenderer.off('translation-request-image', handleRequestImage);
        w.ipcRenderer.off('translation-detected-lang', handleDetectedLang);
      };
    }
  }, []);

  useEffect(() => {
    if (skipNextTranslation.current) {
      skipNextTranslation.current = false;
      return;
    }

    if (isImageTranslation) {
      if (!currentImageBase64) return;
      
      setIsTranslating(true);
      setTranslatedText('');
      
      const timer = setTimeout(() => {
        const w = window as any;
        if (w.api) {
          w.api.translateImage({
            base64Img: currentImageBase64,
            sourceLang,
            targetLang,
            model: selectedModel
          });
        }
      }, 0);

      return () => clearTimeout(timer);
    } else {
      const isReverse = activeSide === 'right';
      const textToTranslate = isReverse ? translatedText : sourceText;

      if (!textToTranslate.trim() || textToTranslate === '[Đang phân tích hình ảnh...]') {
        if (isReverse) setSourceText('');
        else setTranslatedText('');
        return;
      }

      setIsTranslating(true);
      // Clear the target text to show loader
      if (isReverse) setSourceText('');
      else setTranslatedText('');
      
      const timer = setTimeout(() => {
        const w = window as any;
        if (w.api) {
          w.api.translateText({
            text: textToTranslate,
            sourceLang: isReverse ? targetLang : sourceLang,
            targetLang: isReverse ? (sourceLang === 'auto' ? (detectedSourceLang || 'en') : sourceLang) : targetLang,
            model: selectedModel
          });
        }
      }, 0);

      return () => clearTimeout(timer);
    }
  }, [currentImageBase64, isImageTranslation, sourceLang, targetLang, selectedModel, translateTrigger]);

  const handleSwap = () => {
    skipNextTranslation.current = true;
    
    if (sourceLang === 'auto') {
      setSourceLang(targetLang);
      setTargetLang(detectedSourceLang || 'en');
    } else {
      const temp = sourceLang;
      setSourceLang(targetLang);
      setTargetLang(temp);
    }
    
    // Đảo ngược cả văn bản
    if (translatedText && !isImageTranslation) {
      const tempText = sourceText;
      setSourceText(translatedText);
      setTranslatedText(tempText);
    }
  };

  const handleSetSourceLang = (lang: LanguageCode) => {
    if (lang === targetLang && lang !== 'auto') {
      setTargetLang(sourceLang === 'auto' ? (lang === 'en' ? 'vi' : 'en') : sourceLang);
    }
    setSourceLang(lang);
  };

  const handleSetTargetLang = (lang: LanguageCode) => {
    if (lang === sourceLang) {
      setSourceLang(targetLang);
    }
    setTargetLang(lang);
    setActiveSide('left'); // Đồng bộ: Đổi bên phải -> Dịch từ trái sang phải
  };

  const triggerTranslation = useCallback(() => {
    setTranslateTrigger(prev => prev + 1);
  }, []);

  return {
    sourceText,
    setSourceText,
    translatedText,
    setTranslatedText,
    isTranslating,
    sourceLang,
    setSourceLang: handleSetSourceLang,
    targetLang,
    setTargetLang: handleSetTargetLang,
    selectedModel,
    setSelectedModel,
    handleSwap,
    isImageTranslation,
    detectedSourceLang,
    activeSide,
    setActiveSide,
    triggerTranslation
  };
}
