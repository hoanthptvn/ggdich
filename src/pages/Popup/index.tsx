import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useTranslationIPC } from '../../hooks/useTranslationIPC';
import { useTranslationStore } from '../../store/translationStore';

// Encapsulated Components
import PopupHeader from './components/PopupHeader';
import TranslationArea from './components/TranslationArea';
import PopupFooter from './components/PopupFooter';

export default function Popup() {
  const [activeTab, setActiveTab] = useState('translate');
  const [localInput, setLocalInput] = useState('');
  const [localOutput, setLocalOutput] = useState('');
  const [isInteracting, setIsInteracting] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const translatorRef = useRef<HTMLDivElement>(null);
  const centerDivRef = useRef<HTMLDivElement>(null);
  const rightDivRef = useRef<HTMLDivElement>(null);
  const leftTextareaRef = useRef<HTMLTextAreaElement>(null);
  const rightTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [windowState, setWindowState] = useState('CENTER');
  
  const isMaximized = windowState === 'EXPANDED';
  const isSplitMode = activeTab === 'edit';


  // Attach IPC listeners to sync Main process events into Zustand
  useTranslationIPC();

  const {
    sourceText,
    setSourceText,
    translatedText,
    setTranslatedText,
    isTranslating,
    isImageTranslation,
    setIsImageTranslation,
    activeSide,
    setActiveSide,
    triggerTranslation,
    sourceLang,
    targetLang,
    detectedSourceLang,
    systemError
  } = useTranslationStore();

  const toggleMaximize = () => {
    const w = window as any;
    if (w.ipcRenderer) {
      w.ipcRenderer.send('maximize-window');
    }
  };

  const handleHide = () => {
    setIsFadingOut(true);
    setTimeout(() => {
      setIsFadingOut(false);
      const w = window as any;
      if (w.ipcRenderer) w.ipcRenderer.send('hide-window');
      setTimeout(() => setActiveTab('translate'), 250); 
    }, 350);
  };

  // Quản lý trạng thái Focusable của Window tùy theo Tab (Option B Architecture)
  useEffect(() => {
    const w = window as any;
    if (w.ipcRenderer) {
      if (activeTab === 'translate' && !isInteracting) {
        w.ipcRenderer.send('set-focusable', false);
      } else {
        w.ipcRenderer.send('set-focusable', true);
      }
    }
  }, [activeTab, isInteracting]);

  // GSAP animations for window state changes
  useEffect(() => {
    if (!translatorRef.current) return;

    if (windowState === 'EXPANDED') {
      gsap.fromTo(translatorRef.current, 
        { scale: 0.95, opacity: 0.5 }, 
        { scale: 1, opacity: 1, duration: 0.3, ease: 'power3.out' }
      );
    } else if (windowState === 'CENTER' || windowState === 'CURSOR') {
      gsap.fromTo(translatorRef.current, 
        { scale: 0.95, opacity: 0 }, 
        { scale: 1, opacity: 1, duration: 0.2, ease: 'power2.out' }
      );
    }
  }, [windowState]);

  // Sync sourceText to localInput when it changes
  useEffect(() => {
    if (activeSide !== 'left') {
      setLocalInput(sourceText);
    }
    setIsInteracting(false); // Reset interacting state on new translation
  }, [sourceText, activeSide]);

  // Sync translatedText to localOutput when it changes
  useEffect(() => {
    if (activeSide !== 'right') {
      setLocalOutput(translatedText);
    }
  }, [translatedText, activeSide]);

  // Handle image translation switch to edit mode
  useEffect(() => {
    if (activeTab === 'edit' && isImageTranslation && !isTranslating) {
      setSourceText(translatedText);
      setIsImageTranslation(false);
    }
  }, [activeTab, isImageTranslation, isTranslating, translatedText, setSourceText, setIsImageTranslation]);

  // Debounce typing from localInput -> sourceText (Left side)
  useEffect(() => {
    if (!isSplitMode || activeSide !== 'left') return;
    const timer = setTimeout(() => {
      if (localInput !== sourceText) {
        useTranslationStore.getState().setIsImageTranslation(false);
        setSourceText(localInput);
        triggerTranslation();
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [localInput, isSplitMode, activeSide, sourceText, triggerTranslation, setSourceText]);

  // Debounce typing from localOutput -> translatedText (Right side)
  useEffect(() => {
    if (!isSplitMode || activeSide !== 'right') return;
    const timer = setTimeout(() => {
      if (localOutput !== translatedText) {
        useTranslationStore.getState().setIsImageTranslation(false);
        setTranslatedText(localOutput);
        triggerTranslation();
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [localOutput, isSplitMode, activeSide, translatedText, triggerTranslation, setTranslatedText]);

  // Synchronized proportional scrolling handlers for Edit tab
  const handleLeftScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (!rightTextareaRef.current) return;
    const source = e.currentTarget;
    const target = rightTextareaRef.current;
    
    const sourceMaxScroll = source.scrollHeight - source.clientHeight;
    const targetMaxScroll = target.scrollHeight - target.clientHeight;
    
    if (sourceMaxScroll > 0) {
      const percentage = source.scrollTop / sourceMaxScroll;
      const targetScroll = percentage * targetMaxScroll;
      
      if (Math.abs(target.scrollTop - targetScroll) > 2) {
        target.scrollTop = targetScroll;
      }
    }
  };

  const handleRightScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (!leftTextareaRef.current) return;
    const source = e.currentTarget;
    const target = leftTextareaRef.current;
    
    const sourceMaxScroll = source.scrollHeight - source.clientHeight;
    const targetMaxScroll = target.scrollHeight - target.clientHeight;
    
    if (sourceMaxScroll > 0) {
      const percentage = source.scrollTop / sourceMaxScroll;
      const targetScroll = percentage * targetMaxScroll;
      
      if (Math.abs(target.scrollTop - targetScroll) > 2) {
        target.scrollTop = targetScroll;
      }
    }
  };

  useEffect(() => {
    const w = window as any;
    if (w.ipcRenderer) {
      w.ipcRenderer.send('sync-config', { sourceLang, targetLang });
      
      const handleRequest = () => {
        setActiveTab('translate');
      };
      const handlePrepareEdit = () => {
        setActiveTab('edit');
        setActiveSide('left');
        setTimeout(() => {
          w.ipcRenderer.send('edit-mode-ready');
        }, 30);
      };
      const handleFadeOut = () => {
        handleHide();
      };
      const handleShortcutFailed = (_: any, message: string) => {
        alert('CẢNH BÁO: ' + message);
      };
      const handleWindowStateChanged = (_: any, state: string) => {
        setWindowState(state);
      };

      w.ipcRenderer.on('translation-request', handleRequest);
      w.ipcRenderer.on('translation-request-image', handleRequest);
      w.ipcRenderer.on('prepare-edit-mode', handlePrepareEdit);
      w.ipcRenderer.on('do-fade-out', handleFadeOut);
      w.ipcRenderer.on('shortcut-failed', handleShortcutFailed);
      w.ipcRenderer.on('window-state-changed', handleWindowStateChanged);
      
      return () => {
        w.ipcRenderer.off('translation-request', handleRequest);
        w.ipcRenderer.off('translation-request-image', handleRequest);
        w.ipcRenderer.off('prepare-edit-mode', handlePrepareEdit);
        w.ipcRenderer.off('do-fade-out', handleFadeOut);
        w.ipcRenderer.off('shortcut-failed', handleShortcutFailed);
        w.ipcRenderer.off('window-state-changed', handleWindowStateChanged);
      };
    }
  }, [setActiveSide]);

  return (
    <div
      ref={containerRef}
      className="u-flex u-h-screen u-w-screen u-justify-center u-items-center"
      style={{ 
        padding: 0, position: 'fixed', top: 0, left: 0, pointerEvents: 'auto', background: 'transparent',
        opacity: isFadingOut ? 0 : 1, transition: 'opacity 0.3s ease-out'
      }}
      onClick={handleHide}
    >
      {/* System Error Toast */}
      {systemError && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'var(--clr-red-soft, #fee2e2)',
          color: 'var(--clr-red-dark, #b91c1c)',
          padding: '8px 16px',
          borderRadius: '20px',
          fontSize: '12px',
          fontWeight: 500,
          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
          zIndex: 100,
          whiteSpace: 'nowrap',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span style={{ fontSize: '14px' }}>⚠️</span>
          {systemError}
        </div>
      )}

      <div
        ref={translatorRef}
        className={`c-translator u-flex u-flex-row ${isMaximized ? 'c-translator--maximized' : ''}`}
        onClick={(e) => e.stopPropagation()}
        style={{ 
          pointerEvents: 'auto', 
          overflow: 'hidden', 
          width: '100%', 
          height: '100%', 
          maxWidth: isMaximized ? '980px' : '650px',
          maxHeight: isMaximized ? '550px' : '366px',
          position: 'relative',
          top: 'auto',
          left: 'auto',
          margin: 0,
          borderRadius: '12px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
          background: 'var(--clr-white)',
          display: 'flex',
          flexDirection: 'row'
        }}
      >
        <div className="u-flex-1 u-flex u-flex-col" style={{ overflow: 'hidden' }}>
          <PopupHeader
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            isMaximized={isMaximized}
            handleHide={handleHide}
            toggleMaximize={toggleMaximize}
            centerDivRef={centerDivRef}
            rightDivRef={rightDivRef}
          />
  
          <div className="c-translator__content u-flex-1 u-flex u-flex-col" style={{ padding: '0', pointerEvents: 'auto', overflow: 'hidden' }}>
          {activeTab === 'translate' && (
            <div 
              className="u-w-full u-flex-1 u-flex u-flex-col" 
              style={{ padding: '0 16px' }}
              onMouseDown={() => {
                if (!isInteracting) setIsInteracting(true);
              }}
            >
              <TranslationArea
                className="u-w-full u-flex-1"
                style={{ padding: '0' }}
                value={localOutput}
                onChange={(e) => setLocalOutput(e.target.value)}
                onFocus={() => {}}
                placeholder="Translation result will appear here..."
                isTranslating={isTranslating}
                showSkeleton={true}
                skeletonLines={Math.max(3, Math.min(15, Math.ceil(sourceText.length / 50)))}
                langCode={targetLang}
                variant="plain"
                readOnly={true}
              />
            </div>
          )}

          {activeTab === 'edit' && (
            <div className="u-flex u-flex-1 u-w-full" style={{ background: 'var(--clr-white)' }}>
              <TranslationArea
                textareaRef={leftTextareaRef as any}
                onScroll={handleLeftScroll}
                style={{ padding: '0 16px' }}
                value={localInput}
                onChange={(e) => setLocalInput(e.target.value)}
                onFocus={() => setActiveSide('left')}
                placeholder="Type text to translate..."
                isTranslating={isTranslating}
                showSkeleton={activeSide === 'right'}
                skeletonLines={Math.max(3, Math.min(15, Math.ceil(sourceText.length / 50)))}
                langCode={sourceLang === 'auto' ? detectedSourceLang || 'en' : sourceLang}
              />
              <TranslationArea
                textareaRef={rightTextareaRef as any}
                onScroll={handleRightScroll}
                style={{ padding: '0 5px 0 0' }}
                value={localOutput}
                onChange={(e) => setLocalOutput(e.target.value)}
                onFocus={() => setActiveSide('right')}
                placeholder="Translation result will appear here..."
                isTranslating={isTranslating}
                showSkeleton={activeSide === 'left'}
                skeletonLines={Math.max(3, Math.min(15, Math.ceil(sourceText.length / 50)))}
                langCode={targetLang}
                variant="plain"
              />
            </div>
          )}

        </div>

        <PopupFooter 
          hideReplace={activeTab === 'edit'}
          onReplace={() => {
            const w = window as any;
            const textToUse = activeTab === 'edit' ? localOutput : translatedText;
            if (textToUse && w.ipcRenderer) {
              w.ipcRenderer.send('do-replace-text', textToUse);
            }
          }}
          onCopy={() => {
            const w = window as any;
            const textToUse = activeTab === 'edit' ? localOutput : translatedText;
            if (textToUse && w.ipcRenderer) {
              w.ipcRenderer.send('copy-text', textToUse);
            }
          }}
        />
        </div>
      </div>
    </div>
  );
}
