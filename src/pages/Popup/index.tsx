import { useState, useEffect } from 'react';
import { MoveDiagonal } from 'lucide-react';
import gsap from 'gsap';
import { useTranslation } from '../../hooks/useTranslation';
import { usePopupWindow } from './hooks/usePopupWindow';

// Encapsulated Components
import PopupHeader from './components/PopupHeader';
import TranslationArea from './components/TranslationArea';
import PopupFooter from './components/PopupFooter';
import PopupSidebar from './components/PopupSidebar';
import DencodeArea from './components/DencodeArea';

export default function Popup() {
  const [activeTab, setActiveTab] = useState('translate');
  const [isSplitMode, setIsSplitMode] = useState(true);
  const [localInput, setLocalInput] = useState('');
  const [localOutput, setLocalOutput] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);

  // 1. Translation State & Logic
  const {
    sourceText,
    setSourceText,
    translatedText,
    setTranslatedText,
    isTranslating,
    sourceLang,
    setSourceLang,
    targetLang,
    setTargetLang,
    selectedModel,
    setSelectedModel,
    handleSwap,
    isImageTranslation,
    detectedSourceLang,
    activeSide,
    setActiveSide,
    triggerTranslation
  } = useTranslation();

  // 2. Window & Animation State (GSAP encapsulated)
  const {
    isMaximized,
    containerRef,
    translatorRef,
    centerDivRef,
    rightDivRef,
    handleHide: originalHandleHide,
    toggleMaximize
  } = usePopupWindow();

  const handleHide = () => {
    setIsFadingOut(true);
    setTimeout(() => {
      setIsFadingOut(false);
      originalHandleHide();
      setTimeout(() => setIsSplitMode(false), 250); // Bỏ edit sau khi animation tắt hẳn
    }, 350);
  };

  const togglePin = () => {
    const newPinned = !isPinned;
    setIsPinned(newPinned);
    const w = window as any;
    if (w.ipcRenderer) {
      w.ipcRenderer.send('toggle-pin', newPinned);
    }
  };

  // Bỏ edit sau khi cửa sổ bị ẩn (đợi animation)
  useEffect(() => {
    const onBlur = () => {
      if (!isPinned) {
        setTimeout(() => setIsSplitMode(false), 250);
      }
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [isPinned]);

  // Đảm bảo activeSide luôn là 'left' khi ở chế độ 1 màn hình
  useEffect(() => {
    if (!isSplitMode) {
      setActiveSide('left');
    }
    
    // Smooth GSAP animation for mode switching (Replaces CSS transition)
    if (translatorRef.current && !isMaximized) {
      gsap.to(translatorRef.current, {
        width: isSplitMode ? 800 : 600,
        marginLeft: isSplitMode ? -400 : -300,
        duration: 0.4,
        ease: 'power3.inOut'
      });
    }
  }, [isSplitMode, setActiveSide, isMaximized]);

  // Sync sourceText to localInput when it changes
  useEffect(() => {
    setLocalInput(sourceText);
  }, [sourceText]);

  // Sync translatedText to localOutput when it changes
  useEffect(() => {
    setLocalOutput(translatedText);
  }, [translatedText]);

  // Debounce typing from localInput -> sourceText (Left side)
  useEffect(() => {
    if (!isSplitMode || activeSide !== 'left') return;
    const timer = setTimeout(() => {
      if (localInput !== sourceText) {
        setSourceText(localInput);
        triggerTranslation();
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [localInput, isSplitMode, activeSide, sourceText, triggerTranslation]);

  // Turn off Edit mode when a translation is requested via highlight/image
  useEffect(() => {
    const w = window as any;
    if (w.ipcRenderer) {
      const handleRequest = () => setIsSplitMode(false);
      const handlePrepareEdit = () => {
        setIsSplitMode(true);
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

      w.ipcRenderer.on('translation-request', handleRequest);
      w.ipcRenderer.on('translation-request-image', handleRequest);
      w.ipcRenderer.on('prepare-edit-mode', handlePrepareEdit);
      w.ipcRenderer.on('do-fade-out', handleFadeOut);
      w.ipcRenderer.on('shortcut-failed', handleShortcutFailed);
      
      return () => {
        w.ipcRenderer.off('translation-request', handleRequest);
        w.ipcRenderer.off('translation-request-image', handleRequest);
        w.ipcRenderer.off('prepare-edit-mode', handlePrepareEdit);
        w.ipcRenderer.off('do-fade-out', handleFadeOut);
        w.ipcRenderer.off('shortcut-failed', handleShortcutFailed);
      };
    }
  }, []);

  // ResizeObserver to sync React popup size with Electron Window
  useEffect(() => {
    if (!translatorRef.current) return;
    const w = window as any;
    
    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        if (w.ipcRenderer && !isMaximized) {
          w.ipcRenderer.send('resize-window', entry.contentRect.width, entry.contentRect.height);
        }
      }
    });
    
    resizeObserver.observe(translatorRef.current);
    
    return () => {
      resizeObserver.disconnect();
    };
  }, [isMaximized]);

  // Debounce typing from localOutput -> translatedText (Right side)
  useEffect(() => {
    if (!isSplitMode || activeSide !== 'right') return;
    const timer = setTimeout(() => {
      if (localOutput !== translatedText) {
        setTranslatedText(localOutput);
        triggerTranslation();
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [localOutput, isSplitMode, activeSide, translatedText, triggerTranslation]);

  return (
    <div
      ref={containerRef}
      className="u-flex u-h-screen u-w-screen"
      style={{ 
        padding: 0, position: 'fixed', top: 0, left: 0, pointerEvents: 'auto', background: 'transparent',
        opacity: isFadingOut ? 0 : 1, transition: 'opacity 0.3s ease-out'
      }}
      onClick={handleHide}
    >
      <div
        ref={translatorRef}
        className={`c-translator u-flex u-flex-row ${isMaximized ? 'c-translator--maximized' : ''}`}
        onClick={(e) => e.stopPropagation()}
        style={{ pointerEvents: 'auto', resize: isMaximized ? 'none' : 'both', overflow: 'hidden' }}
      >
        <PopupSidebar activeTab={activeTab} setActiveTab={setActiveTab} />
        
        <div className="u-flex u-flex-col u-flex-1" style={{ minWidth: 0, position: 'relative' }}>
          
          {/* Header / Drag Handle & Window Controls (Shared across tabs) */}
          <PopupHeader
            activeTab={activeTab}
            isSplitMode={isSplitMode}
            isMaximized={isMaximized}
            isPinned={isPinned}
            sourceLang={sourceLang}
            targetLang={targetLang}
            detectedSourceLang={detectedSourceLang}
            setSourceLang={setSourceLang}
            setTargetLang={setTargetLang}
            handleSwap={handleSwap}
            handleHide={handleHide}
            toggleMaximize={toggleMaximize}
            togglePin={togglePin}
            centerDivRef={centerDivRef}
            rightDivRef={rightDivRef}
          />

          {activeTab === 'translate' && (
            <>
              <div className="c-translator__content u-flex-1 u-flex u-flex-col" style={{ paddingTop: '0', pointerEvents: 'auto', cursor: 'text' }}>
                <div className="u-flex u-flex-1 u-w-full" style={{ gap: '12px' }}>
                  {/* Left Side: Input (Only visible in Split Mode) */}
                  {isSplitMode && (
                    <TranslationArea
                      value={localInput}
                      onChange={(e) => setLocalInput(e.target.value)}
                      onFocus={() => setActiveSide('left')}
                      placeholder="Type text to translate..."
                      isTranslating={isTranslating}
                      showSkeleton={activeSide === 'right'}
                    />
                  )}

                  {/* Right Side: Translation Result */}
                  <TranslationArea
                    value={localOutput}
                    onChange={(e) => setLocalOutput(e.target.value)}
                    onFocus={() => {
                      if (isSplitMode) setActiveSide('right');
                    }}
                    placeholder="Translation result will appear here..."
                    isTranslating={isTranslating}
                    showSkeleton={activeSide === 'left'}
                  />
                </div>
              </div>

              {/* Footer Toolbar */}
              <PopupFooter
                isSplitMode={isSplitMode}
                setIsSplitMode={setIsSplitMode}
                isImageTranslation={isImageTranslation}
                translatedText={translatedText}
                selectedModel={selectedModel}
                setSelectedModel={setSelectedModel}
              />
            </>
          )}

          {activeTab === 'dencode' && (
            <DencodeArea value={localInput} onChange={setLocalInput} />
          )}

          {/* Custom Visual Resize Icon */}
        {!isMaximized && (
          <div className="c-translator__resize-icon">
            <MoveDiagonal size={14} strokeWidth={1.5} />
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
