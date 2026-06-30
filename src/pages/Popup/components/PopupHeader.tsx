import { ArrowRightLeft, Copy, X, Minus, Square, Pin, PinOff } from 'lucide-react';
import LanguageSelect from '../../../components/LanguageSelect';
import { LANGUAGES, TARGET_LANGUAGES } from '../../../../shared/constants';

interface PopupHeaderProps {
  activeTab: string;
  isSplitMode: boolean;
  isMaximized: boolean;
  isPinned: boolean;
  sourceLang: string;
  targetLang: string;
  detectedSourceLang: string | null;
  setSourceLang: (lang: any) => void;
  setTargetLang: (lang: any) => void;
  handleSwap: () => void;
  handleHide: () => void;
  toggleMaximize: () => void;
  togglePin: () => void;
  centerDivRef: React.RefObject<HTMLDivElement | null>;
  rightDivRef: React.RefObject<HTMLDivElement | null>;
}

export default function PopupHeader({
  activeTab,
  isSplitMode,
  isMaximized,
  isPinned,
  sourceLang,
  targetLang,
  detectedSourceLang,
  setSourceLang,
  setTargetLang,
  handleSwap,
  handleHide,
  toggleMaximize,
  togglePin,
  centerDivRef,
  rightDivRef
}: PopupHeaderProps) {
  return (
    <div
      className="c-translator__drag-handle u-flex u-justify-between u-items-center"
      style={{ height: 50, padding: '0 12px', cursor: 'grab', position: 'relative' }}
    >
      {/* Left: Drag Indicator */}
      <div className="u-flex-1 u-flex u-justify-start"></div>

      {/* Center/Full: Language Selectors (Only in translate tab) */}
      {activeTab === 'translate' && (
        <div
        ref={centerDivRef}
        className="u-flex u-items-center u-justify-center"
      >
        {!isSplitMode ? (
          <div style={{ WebkitAppRegion: 'no-drag' } as any}>
            <LanguageSelect
              value={targetLang}
              onChange={setTargetLang}
              options={TARGET_LANGUAGES}
              align="right"
            />
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* Source Select */}
            <div style={{ WebkitAppRegion: 'no-drag' } as any}>
              <LanguageSelect
                value={sourceLang}
                onChange={setSourceLang}
                options={LANGUAGES.map(opt => {
                  if (opt.code === 'auto' && detectedSourceLang && sourceLang === 'auto') {
                    const detectedName = LANGUAGES.find(l => l.code === detectedSourceLang)?.name || '...';
                    return { ...opt, name: `${detectedName} (Detected)` };
                  }
                  return opt;
                })}
                align="left"
              />
            </div>

            {/* Swap Button */}
            <button
              onClick={handleSwap}
              className="c-btn c-btn--icon c-btn--round u-shrink-0"
              style={{
                background: '#fff',
                border: '1px solid #e2e8f0',
                boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
                width: '32px',
                height: '32px',
                WebkitAppRegion: 'no-drag'
              } as any}
              title="Swap languages"
            >
              <ArrowRightLeft size={16} />
            </button>

            {/* Target Select */}
            <div style={{ WebkitAppRegion: 'no-drag' } as any}>
              <LanguageSelect
                value={targetLang}
                onChange={setTargetLang}
                options={TARGET_LANGUAGES}
                align="right"
              />
            </div>
          </div>
        )}
      </div>
      )}

      {/* Right: Window Controls */}
      <div
        ref={rightDivRef}
        data-clickable="true"
        className="u-flex-1 u-flex u-justify-end"
        style={{ pointerEvents: 'auto', cursor: 'default', gap: '8px' }}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          onClick={togglePin}
          className={`c-btn c-btn--icon c-btn--round ${isPinned ? 'is-active' : ''}`}
          style={{ padding: '0.4rem', color: isPinned ? '#3b82f6' : 'inherit' } as any}
          title={isPinned ? "Unpin window" : "Pin window (Always on top)"}
        >
          {isPinned ? <Pin size={16} fill="currentColor" /> : <PinOff size={16} />}
        </button>
        <button
          onClick={handleHide}
          className="c-btn c-btn--icon c-btn--round"
          style={{ padding: '0.4rem' } as any}
          title="Minimize"
        >
          <Minus size={16} />
        </button>
        <button
          onClick={toggleMaximize}
          className="c-btn c-btn--icon c-btn--round"
          style={{ padding: '0.4rem', borderRadius: '4px' } as any}
          title={isMaximized ? "Restore" : "Maximize"}
        >
          {isMaximized ? <Copy size={14} /> : <Square size={14} />}
        </button>
        <button
          onClick={handleHide}
          className="c-btn c-btn--icon c-btn--round"
          style={{ padding: '0.4rem' } as any}
          title="Close"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
