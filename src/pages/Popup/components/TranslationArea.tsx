interface TranslationAreaProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onFocus: () => void;
  placeholder: string;
  isTranslating: boolean;
  showSkeleton: boolean; // True if it's currently translating AND it's the active side for loading
}

export default function TranslationArea({
  value,
  onChange,
  onFocus,
  placeholder,
  isTranslating,
  showSkeleton
}: TranslationAreaProps) {
  return (
    <div className="u-flex u-flex-col u-flex-1">
      <div className="c-translator__textarea-wrapper u-flex-1">
        {isTranslating && showSkeleton ? (
          <div className="u-flex u-h-full u-w-full" style={{ padding: '0.5rem' }}>
            <div className="c-skeleton-wrapper">
              <div className="c-skeleton c-skeleton--title"></div>
              <div className="c-skeleton c-skeleton--line"></div>
              <div className="c-skeleton c-skeleton--line"></div>
              <div className="c-skeleton c-skeleton--line-short"></div>
            </div>
          </div>
        ) : (
          <textarea
            value={value}
            onChange={onChange}
            onFocus={onFocus}
            className="c-translator__textarea custom-scrollbar"
            placeholder={placeholder}
            style={{ fontSize: '0.9375rem', color: 'var(--clr-gray-800)' }}
          />
        )}
      </div>
    </div>
  );
}
