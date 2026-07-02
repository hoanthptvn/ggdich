import { Copy, ClipboardPaste } from 'lucide-react';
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
    translatedText
  } = useTranslationStore();

  return (
    <div className="c-translator__footer u-flex u-justify-between u-items-center" style={{ position: 'relative', zIndex: 9999, padding: '12px', background: 'var(--clr-white)', borderBottomLeftRadius: '12px', borderBottomRightRadius: '12px' }}>
      {/* Left: Branding or empty */}
      <div className="u-flex u-items-center u-gap-1">
        <LanguageSelect
          value={targetLang}
          onChange={setTargetLang}
          options={TARGET_LANGUAGES}
          align="left"
        />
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
