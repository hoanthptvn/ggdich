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
      
      const handleStateChanged = (_e: any, payload: { request: any }) => {
        storeRef.current.updateRequest(payload.request.id, payload.request);
      };

      const handleStreamUpdated = (_e: any, payload: { requestId: string; chunk: string; translatedText: string; updatedAt: number }) => {
        storeRef.current.updateRequest(payload.requestId, { 
          translatedText: payload.translatedText,
          updatedAt: payload.updatedAt
        });
      };

      const handleRequest = (_e: any, data: string) => {
        console.log('[useTranslationIPC] Nhận yêu cầu dịch:', data.substring(0, 30));
        const { setIsImageTranslation, setCurrentImageBase64, setDetectedSourceLang, triggerTranslation } = storeRef.current;
        setIsImageTranslation(false);
        setCurrentImageBase64(null);
        setDetectedSourceLang(null);
        triggerTranslation(data);
      };

      const handleDetectedLang = (_e: any, lang: string) => {
        storeRef.current.setDetectedSourceLang(lang as LanguageCode);
      };

      const handleRequestImage = (_e: any, base64Img: string) => {
        const { setIsImageTranslation, setCurrentImageBase64, setDetectedSourceLang, triggerTranslation } = storeRef.current;
        setIsImageTranslation(true);
        setCurrentImageBase64(base64Img);
        setDetectedSourceLang(null);
        triggerTranslation('[Đang phân tích hình ảnh...]');
      };

      const handleSystemError = (_e: any, error: any) => {
        const message = typeof error === 'string' ? error : (error?.message || 'Lỗi hệ thống');
        storeRef.current.setSystemError(message);
        // Auto clear after 5s
        setTimeout(() => {
          storeRef.current.setSystemError(null);
        }, 5000);
      };

      const handleTranslationActivated = (_e: any, payload: { requestId: string, text: string }) => {
        const { activeRequestId, focusedRequestId } = storeRef.current;
        if (activeRequestId !== payload.requestId || focusedRequestId !== payload.requestId) {
          useTranslationStore.setState({ 
            activeRequestId: payload.requestId,
            focusedRequestId: payload.requestId
          });
        }
      };

      const handleClear = () => {
        storeRef.current.clearTranslation();
      };

      const unsub1 = w.ipcRenderer.on('translation-state-changed', handleStateChanged);
      const unsub1b = w.ipcRenderer.on('translation-stream-updated', handleStreamUpdated);
      const unsub1c = w.ipcRenderer.on('translation:activated', handleTranslationActivated);
      const unsub2 = w.ipcRenderer.on('translation-request', handleRequest);
      const unsub3 = w.ipcRenderer.on('translation-request-image', handleRequestImage);
      const unsub4 = w.ipcRenderer.on('translation-detected-lang', handleDetectedLang);
      const unsub5 = w.ipcRenderer.on('translation-system-error', handleSystemError);
      const unsub6 = w.ipcRenderer.on('clear-translation', handleClear);

      return () => {
        if (typeof unsub1 === 'function') unsub1();
        if (typeof unsub1b === 'function') unsub1b();
        if (typeof unsub1c === 'function') unsub1c();
        if (typeof unsub2 === 'function') unsub2();
        if (typeof unsub3 === 'function') unsub3();
        if (typeof unsub4 === 'function') unsub4();
        if (typeof unsub5 === 'function') unsub5();
        if (typeof unsub6 === 'function') unsub6();
      };
    }
  }, []); // Run once
}
