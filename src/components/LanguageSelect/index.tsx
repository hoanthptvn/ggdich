import type { LanguageOption } from '../../../shared/types';

interface LanguageSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: LanguageOption[];
  align?: 'left' | 'right';
  disabled?: boolean;
}

const FLAG_MAP: Record<string, string> = {
  'vi': 'https://flagcdn.com/w40/vn.png',
  'en': 'https://flagcdn.com/w40/us.png',
  'zh-CN': 'https://flagcdn.com/w40/cn.png',
  'ja': 'https://flagcdn.com/w40/jp.png',
  'ko': 'https://flagcdn.com/w40/kr.png',
  'auto': '✨'
};

export default function LanguageSelect({ value, onChange, options, disabled, align }: LanguageSelectProps) {
  return (
    <div className={`u-flex u-items-center u-gap-2 ${align === 'right' ? 'u-justify-end' : 'u-justify-start'}`}>
      {options.map((opt) => {
        const isSelected = value === opt.code;
        return (
          <button
            key={opt.code}
            onClick={() => onChange(opt.code)}
            disabled={disabled}
            title={opt.name}
            style={{
              background: isSelected ? 'var(--clr-blue-100)' : 'transparent',
              outline: 'none',
              border: isSelected ? '1px solid rgba(0, 0, 0, 0.08)' : '1px solid transparent',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              padding: '0',
              fontSize: '18px',
              cursor: disabled ? 'not-allowed' : 'pointer',
              opacity: disabled ? 0.5 : 1,
              boxShadow: isSelected ? '0 3px 8px rgba(0, 0, 0, 0.12), 0 1px 3px rgba(0, 0, 0, 0.08)' : 'none',
              transform: isSelected ? 'translateY(-1px)' : 'none',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1
            }}
            onMouseEnter={(e) => {
              if (!disabled && !isSelected) {
                e.currentTarget.style.background = 'var(--clr-gray-100)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
              }
            }}
            onMouseLeave={(e) => {
              if (!disabled && !isSelected) {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.boxShadow = 'none';
              }
            }}
          >
            {FLAG_MAP[opt.code] ? (
              FLAG_MAP[opt.code].startsWith('http') ? (
                <img src={FLAG_MAP[opt.code]} alt={opt.name} style={{ width: '20px', height: 'auto', borderRadius: '2px' }} />
              ) : (
                FLAG_MAP[opt.code]
              )
            ) : (
              opt.code.toUpperCase()
            )}
          </button>
        );
      })}
    </div>
  );
}
