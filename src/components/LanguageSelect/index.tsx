import type { LanguageOption } from '../../../shared/types';

interface LanguageSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: LanguageOption[];
  align?: 'left' | 'right';
  disabled?: boolean;
}

export default function LanguageSelect({ value, onChange, options, disabled }: LanguageSelectProps) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="c-select-native custom-scrollbar"
      style={{ outline: 'none' }}
    >
      {options.map((opt) => (
        <option key={opt.code} value={opt.code}>
          {opt.name}
        </option>
      ))}
    </select>
  );
}
