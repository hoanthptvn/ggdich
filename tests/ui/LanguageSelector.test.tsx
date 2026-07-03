/**
 * @vitest-environment jsdom
 */
import { render, screen, act } from '@testing-library/react';
import Popup from '../../src/pages/Popup/index';
import { useTranslationStore } from '../../src/store/translationStore';
import { TranslationSession } from '../../shared/types';

const defaultSession: TranslationSession = {
  id: '',
  sourceText: '',
  translatedText: '',
  status: 'idle',
  provider: null,
  model: null,
  createdAt: 0,
  updatedAt: 0
};

beforeEach(() => {
  act(() => {
    useTranslationStore.setState({
      session: { ...defaultSession },
      targetLang: 'vi'
    });
  });
});

describe('MODULE 6 - Language Button', () => {
  test('LANG-001: Change to EN', () => {
    render(<Popup />);
    const store = useTranslationStore.getState();
    act(() => store.setTargetLang('en'));
    expect(useTranslationStore.getState().targetLang).toBe('en');
  });

  test('LANG-002: Change to JA', () => {
    const store = useTranslationStore.getState();
    act(() => store.setTargetLang('ja'));
    expect(useTranslationStore.getState().targetLang).toBe('ja');
  });

  test('LANG-003: Change to KO', () => {
    const store = useTranslationStore.getState();
    act(() => store.setTargetLang('ko'));
    expect(useTranslationStore.getState().targetLang).toBe('ko');
  });

  test('LANG-004: Spam Click 100 lần', () => {
    const store = useTranslationStore.getState();
    act(() => {
      for(let i=0; i<100; i++) {
        store.setTargetLang(i % 2 === 0 ? 'ja' : 'ko');
      }
    });
    // wait: 0->ja, 1->ko... 98->ja, 99->ko.
    expect(useTranslationStore.getState().targetLang).toBe('ko');
  });
});
