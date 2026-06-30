import type { LanguageOption } from './types';

export const LANGUAGES: LanguageOption[] = [
  { code: 'auto', name: 'Auto' },
  { code: 'vi', name: 'Vietnamese' },
  { code: 'en', name: 'English' },
  { code: 'zh-CN', name: 'Chinese' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' }
];

export const TARGET_LANGUAGES = LANGUAGES.filter(l => l.code !== 'auto');
