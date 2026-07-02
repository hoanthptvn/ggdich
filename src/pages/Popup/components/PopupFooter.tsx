import { Copy, ClipboardPaste, Sparkles } from 'lucide-react';
import LanguageSelect from '../../../components/LanguageSelect';
import { TARGET_LANGUAGES } from '../../../../shared/constants';
import { useTranslationStore } from '../../../store/translationStore';

interface PopupFooterProps {
  onReplace?: () => void;
  onCopy?: () => void;
  hideReplace?: boolean;
}

export default function PopupFooter({ onReplace, onCopy, hideReplace }: PopupFooterProps = {}) {
  const w = window as any;
  const { 
    targetLang, 
    setTargetLang, 
    translatedText,
    triggerTranslation,
    isTranslating
  } = useTranslationStore();

  return (
    <div className="c-translator__footer u-flex u-justify-between u-items-center" style={{ position: 'relative', zIndex: 9999, padding: '12px', background: 'var(--clr-white)', borderBottomLeftRadius: '12px', borderBottomRightRadius: '12px' }}>
      {/* Left: Branding or empty */}
      <div className="u-flex u-items-center u-gap-1" style={{ flex: 1 }}>
        <LanguageSelect
          value={targetLang}
          onChange={setTargetLang}
          options={TARGET_LANGUAGES}
          align="left"
        />
      </div>

      {/* Center: AI Translate Button */}
      <div style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center'
      }}>
        <button
          onClick={() => triggerTranslation()}
          disabled={isTranslating}
          className="c-btn c-btn--icon c-btn--round"
          style={{
            width: '100px',
            height: '30px',
            borderRadius: '15px',
            backgroundColor: 'var(--clr-blue-600)',
            color: 'white',
            border: 'none',
            cursor: isTranslating ? 'wait' : 'pointer',
            boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            transition: 'all 0.2s ease',
            opacity: isTranslating ? 0.7 : 1,
            transform: isTranslating ? 'scale(0.95)' : 'scale(1)',
            position: 'relative',
            overflow: 'hidden'
          }}
          title="Dịch lại (Re-translate)"
        >
          {/* Multiple random stars background effect - No overlap */}
          <Sparkles size={10} style={{ position: 'absolute', top: '10px', left: '12px', opacity: 0.9 }} className={isTranslating ? "u-pulse" : ""} />
          <Sparkles size={8}  style={{ position: 'absolute', top: '6px', left: '30px', opacity: 0.6 }} className={isTranslating ? "u-pulse" : ""} />
          <Sparkles size={16} style={{ position: 'absolute', top: '7px', left: '42px', opacity: 1 }} className={isTranslating ? "u-pulse" : ""} />
          <Sparkles size={7}  style={{ position: 'absolute', top: '14px', left: '68px', opacity: 0.8 }} className={isTranslating ? "u-pulse" : ""} />
          <Sparkles size={10} style={{ position: 'absolute', top: '10px', left: '82px', opacity: 0.5 }} className={isTranslating ? "u-pulse" : ""} />
        </button>
      </div>

      {/* Right: Language and Actions */}
      <div className="u-flex u-items-center u-gap-2 u-shrink-0">
        
        <div className="u-flex u-items-center u-gap-1">
          {!hideReplace && (
            <button
              onClick={() => {
                if (onReplace) {
                  onReplace();
                } else if (translatedText && w.ipcRenderer) {
                  w.ipcRenderer.send('do-replace-text', translatedText);
                }
              }}
              className="c-btn"
              title="Replace original text"
              style={{ color: 'var(--clr-gray-600)' }}
            >
              <ClipboardPaste size={15} />
              <span style={{ marginLeft: '4px' }}>Replace</span>
            </button>
          )}



        <button
          onClick={() => {
            if (onCopy) {
              onCopy();
            } else if (translatedText && w.ipcRenderer) {
              w.ipcRenderer.send('copy-text', translatedText);
            }
          }}
          className="c-btn"
          style={{ color: 'var(--clr-gray-600)' }}
        >
          <Copy size={15} />
          <span style={{ marginLeft: '4px' }}>Copy</span>
        </button>

        </div>
      </div>
    </div>
  );
}
