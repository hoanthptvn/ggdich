import { Copy, ClipboardPaste, PenLine } from 'lucide-react';
import LanguageSelect from '../../../components/LanguageSelect';

interface PopupFooterProps {
  isSplitMode: boolean;
  setIsSplitMode: (mode: boolean) => void;
  isImageTranslation: boolean;
  translatedText: string;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
}

export default function PopupFooter({
  isSplitMode,
  setIsSplitMode,
  isImageTranslation,
  translatedText,
  selectedModel,
  setSelectedModel
}: PopupFooterProps) {
  const w = window as any;

  return (
    <div className="c-translator__footer u-flex u-justify-end u-items-center" style={{ position: 'relative', zIndex: 9999 }}>
      {/* Actions */}
      <div className="u-flex u-items-center u-gap-1 u-shrink-0">
        {!isImageTranslation && (
          <>
            <button
              onClick={() => setIsSplitMode(!isSplitMode)}
              className={`c-btn ${isSplitMode ? 'is-active' : ''}`}
              title="Toggle Edit Mode (Split Screen)"
              style={isSplitMode ? { backgroundColor: 'var(--clr-blue-50)', color: 'var(--clr-blue-600)' } : {}}
            >
              <PenLine size={15} />
              <span>Edit</span>
            </button>

            <button
              onClick={() => {
                console.log('Replace button clicked! translatedText length:', translatedText?.length);
                if (translatedText && w.ipcRenderer) {
                  w.ipcRenderer.send('do-replace-text', translatedText);
                }
              }}
              className="c-btn"
              title="Replace original text"
            >
              <ClipboardPaste size={15} />
              <span>Replace</span>
            </button>
          </>
        )}

        <button
          onClick={() => {
            console.log('Copy button clicked! translatedText length:', translatedText?.length);
            if (translatedText && w.ipcRenderer) {
              w.ipcRenderer.send('copy-text', translatedText);
            }
          }}
          className="c-btn"
        >
          <Copy size={15} />
          <span>Copy</span>
        </button>

        <div style={{ width: '1px', height: '14px', backgroundColor: 'var(--clr-gray-300)', margin: '0 14px 0 0' }} />

        <LanguageSelect
          value={selectedModel}
          onChange={(val: any) => setSelectedModel(val)}
          options={[
            { code: 'google', name: 'Google' },
            { code: 'gemini-3.1-flash-lite', name: '3.1 Lite' },
            { code: 'gemini-2.5-flash', name: '2.5 Flash' }
          ]}
          align="right"
        />
        
        {/* Spacer for Resize Icon */}
        <div style={{ width: '14px', height: '14px' }} />
      </div>
    </div>
  );
}
