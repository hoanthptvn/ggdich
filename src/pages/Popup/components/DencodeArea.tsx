import { FoldHorizontal, UnfoldHorizontal } from 'lucide-react';

interface DencodeAreaProps {
  value: string;
  onChange: (value: string) => void;
}

export default function DencodeArea({ value, onChange }: DencodeAreaProps) {
  const toFullWidth = () => {
    const full = value.replace(/[!-~]/g, (char) => {
      return String.fromCharCode(char.charCodeAt(0) + 0xFEE0);
    }).replace(/ /g, '\u3000');
    onChange(full);
  };

  const toHalfWidth = () => {
    const half = value.replace(/[！-～]/g, (char) => {
      return String.fromCharCode(char.charCodeAt(0) - 0xFEE0);
    }).replace(/\u3000/g, ' ');
    onChange(half);
  };

  return (
    <div className="u-flex u-flex-col u-flex-1 u-w-full">
      <div className="c-translator__content u-flex-1 u-flex u-flex-col" style={{ paddingTop: '0', pointerEvents: 'auto', cursor: 'text' }}>
        <div className="c-translator__textarea-wrapper u-flex-1">
          <textarea
            className="c-translator__textarea custom-scrollbar"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Paste or highlight text to convert..."
            style={{ fontSize: '0.9375rem', color: 'var(--clr-gray-800)' }}
          />
        </div>
      </div>
      
      {/* Footer Toolbar for Dencode */}
      <div className="c-translator__footer u-flex u-justify-between u-items-center">
        <div className="u-text-sm u-font-medium u-text-gray-500">
          Character Converter
        </div>
        <div className="u-flex u-items-center u-gap-1">
          <button
            onClick={toHalfWidth}
            className="c-btn"
            title="Convert to Half-width (Hankaku)"
          >
            <FoldHorizontal size={15} />
            <span>Half Width</span>
          </button>
          
          <button
            onClick={toFullWidth}
            className="c-btn"
            title="Convert to Full-width (Zenkaku)"
          >
            <UnfoldHorizontal size={15} />
            <span>Full Width</span>
          </button>
          
          {/* Spacer for Resize Icon */}
          <div style={{ width: '14px', height: '14px' }} />
        </div>
      </div>
    </div>
  );
}
