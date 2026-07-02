import { useEffect, useRef } from 'react';
import { useTranslationStore } from '../store/translationStore';
import type { LanguageCode } from '../../shared/types';

export function useTranslationIPC() {
  const store = useTranslationStore();
  // We use refs to grab the latest store state without adding it to the dependency array
  const storeRef = useRef(store);
  
  useEffect(() => {
    storeRef.current = store;
  }, [store]);

  useEffect(() => {
    const w = window as any;
    if (w.ipcRenderer) {
      
      const handleChunk = (_e: any, chunk: string) => {
        const { activeSide, setSourceText, setTranslatedText } = storeRef.current;
        if (activeSide === 'right') {
          setSourceText(chunk);
        } else {
          setTranslatedText(chunk);
        }
      };
      
      const handleDone = () => {
        storeRef.current.setIsTranslating(false);
      };
      
      const handleStarted = () => {
        const { setIsTranslating, activeSide, setSourceText, setTranslatedText } = storeRef.current;
        setIsTranslating(true);
        if (activeSide === 'right') {
          setSourceText('');
        } else {
          setTranslatedText('');
        }
      };

      const handleRequest = (_e: any, data: string) => {
        const { setIsImageTranslation, setCurrentImageBase64, setDetectedSourceLang, setActiveSide, setSourceText, triggerTranslation } = storeRef.current;
        setIsImageTranslation(false);
        setCurrentImageBase64(null);
        setDetectedSourceLang(null);
        setActiveSide('left');
        setSourceText(data);
        triggerTranslation();
      };

      const handleDetectedLang = (_e: any, lang: string) => {
        storeRef.current.setDetectedSourceLang(lang as LanguageCode);
      };

      const handleRequestImage = (_e: any, base64Img: string) => {
        const { setIsImageTranslation, setCurrentImageBase64, setSourceText, setDetectedSourceLang, triggerTranslation } = storeRef.current;
        setIsImageTranslation(true);
        setCurrentImageBase64(base64Img);
        setSourceText('[Đang phân tích hình ảnh...]');
        setDetectedSourceLang(null);
        triggerTranslation();
      };

      const handleSystemError = (_e: any, error: string) => {
        storeRef.current.setSystemError(error);
        // Auto clear after 5s
        setTimeout(() => {
          storeRef.current.setSystemError(null);
        }, 5000);
      };

      w.ipcRenderer.on('translation-chunk', handleChunk);
      w.ipcRenderer.on('translation-done', handleDone);
      w.ipcRenderer.on('translation-started', handleStarted);
      w.ipcRenderer.on('translation-request', handleRequest);
      w.ipcRenderer.on('translation-request-image', handleRequestImage);
      w.ipcRenderer.on('translation-detected-lang', handleDetectedLang);
      w.ipcRenderer.on('translation-system-error', handleSystemError);

      return () => {
        w.ipcRenderer.off('translation-chunk', handleChunk);
        w.ipcRenderer.off('translation-done', handleDone);
        w.ipcRenderer.off('translation-started', handleStarted);
        w.ipcRenderer.off('translation-request', handleRequest);
        w.ipcRenderer.off('translation-request-image', handleRequestImage);
        w.ipcRenderer.off('translation-detected-lang', handleDetectedLang);
        w.ipcRenderer.off('translation-system-error', handleSystemError);
      };
    }
  }, []); // Run once
}
