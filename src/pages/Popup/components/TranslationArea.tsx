import { useState, useEffect, useRef } from 'react';
import { Volume2 } from 'lucide-react';

interface TranslationAreaProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onFocus: () => void;
  placeholder: string;
  requestState?: string;
  showSkeleton: boolean;
  className?: string;
  style?: React.CSSProperties;
  langCode?: string;
  readOnly?: boolean;
  variant?: 'default' | 'plain';
  skeletonLines?: number;
  textareaRef?: React.RefObject<HTMLTextAreaElement>;
  onScroll?: (e: React.UIEvent<HTMLTextAreaElement>) => void;
}

export default function TranslationArea({
  value,
  onChange,
  onFocus,
  placeholder,
  showSkeleton,
  className = '',
  style,
  langCode,
  readOnly = false,
  variant = 'default',
  skeletonLines = 3,
  textareaRef,
  onScroll
}: TranslationAreaProps) {
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const handleStop = () => setIsPlaying(false);
    window.addEventListener('stop-all-audio', handleStop);
    return () => window.removeEventListener('stop-all-audio', handleStop);
  }, []);

  const localRef = useRef<HTMLTextAreaElement>(null);
  const actualRef = textareaRef || localRef;

  // Safe Uncontrolled DOM Sync
  useEffect(() => {
    if (actualRef.current && actualRef.current.value !== value) {
      // Only sync if the prop is strictly different from the DOM
      actualRef.current.value = value || '';
    }
  }, [value, actualRef]);

  const handlePlayTTS = async () => {
    const w = window as any;

    if (isPlaying) {
      if (w.currentAudio) {
        w.currentAudio.pause();
        w.currentAudio = null;
      }
      setIsPlaying(false);
      return;
    }

    if (!value || !value.trim() || !langCode) return;
    
    if (w.currentAudio) {
      w.currentAudio.pause();
      w.currentAudio = null;
    }
    window.dispatchEvent(new Event('stop-all-audio'));

    setIsPlaying(true);
    const fetchId = Date.now();
    w.__currentTtsId = fetchId;

    try {
      if (w.ipcRenderer) {
        const base64Audio = await w.ipcRenderer.invoke('get-edge-tts', value, langCode);
        
        if (w.__currentTtsId !== fetchId) return;

        const audio = new Audio(`data:audio/mp3;base64,${base64Audio}`);
        w.currentAudio = audio;
        
        audio.onended = () => {
          setIsPlaying(false);
          if (w.currentAudio === audio) w.currentAudio = null;
        };
        audio.onerror = () => {
          setIsPlaying(false);
          if (w.currentAudio === audio) w.currentAudio = null;
        };
        audio.play();
      } else {
        setIsPlaying(false);
      }
    } catch (e) {
      console.error('Failed to play TTS:', e);
      if (w.__currentTtsId === fetchId) {
        setIsPlaying(false);
      }
    }
  };

  return (
    <div className={`u-flex u-flex-col u-flex-1 ${className}`} style={{ position: 'relative', ...style }}>
      <div 
        className="c-translator__textarea-wrapper u-flex-1" 
        style={{ 
          position: 'relative', display: 'flex', flexDirection: 'column',
          ...(variant === 'plain' ? { background: 'transparent', boxShadow: 'none', border: 'none', borderRadius: 0, paddingLeft: 0, paddingRight: 0 } : {})
        }}
      >
        {showSkeleton && (
          <div className="u-flex u-h-full u-w-full" style={{ position: 'absolute', top: 0, left: 0, padding: '0.5rem', background: 'var(--clr-white)', zIndex: 10 }}>
            <div className="c-skeleton-wrapper" style={{ width: '100%', gap: '12px', display: 'flex', flexDirection: 'column' }}>
              {Array.from({ length: Math.max(3, skeletonLines) }).map((_, i) => (
                <div key={i} className="c-skeleton c-skeleton--line" style={{ height: '14px', borderRadius: '4px', width: '100%' }}></div>
              ))}
            </div>
          </div>
        )}
        <textarea
          ref={actualRef}
          defaultValue={value}
          onChange={onChange}
          onFocus={onFocus}
          onScroll={onScroll}
          readOnly={readOnly}
          spellCheck={false}
          className="c-translator__textarea custom-scrollbar"
          placeholder={placeholder}
          style={{ 
            fontSize: '0.9375rem', 
            color: 'var(--clr-gray-800)', 
            flex: 1, 
            paddingBottom: '30px',
            opacity: showSkeleton ? 0 : 1,
            pointerEvents: showSkeleton ? 'none' : 'auto'
          }}
        />
        
        {/* TTS Button */}
        {!showSkeleton && value && value.trim().length > 0 && (
          <button
            className="c-btn c-btn--icon c-btn--round"
            onClick={handlePlayTTS}
            style={{ 
              position: 'absolute', 
              bottom: '8px', 
              right: '8px', 
              backgroundColor: isPlaying ? 'var(--clr-blue-50)' : 'transparent',
              color: isPlaying ? 'var(--clr-blue-600)' : 'var(--clr-gray-400)',
              border: 'none',
              cursor: 'pointer',
              padding: '6px'
            }}
            title="Listen to translation"
          >
            {isPlaying ? <Volume2 size={16} className="u-pulse" /> : <Volume2 size={16} />}
          </button>
        )}
      </div>
    </div>
  );
}
