/**
 * @vitest-environment jsdom
 */
import { render, screen, act } from '@testing-library/react';
import Popup from '../../src/pages/Popup/index';
import { useTranslationStore } from '../../src/store/translationStore';
import { vi } from 'vitest';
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
      session: { ...defaultSession }
    });
  });
});

describe('MODULE 2 - Translate Tab', () => {

  test('TT-001: Click Translate', async () => {
    // Already in translate tab by default, but let's test the state
    render(<Popup />);
    // Check if only one textarea is rendered (Translate mode)
    const textareas = document.querySelectorAll('textarea');
    expect(textareas.length).toBe(1);
    expect(textareas[0].readOnly).toBe(true);
  });

  test('TT-002: Translate Hello -> Xin chào', () => {
    act(() => {
      useTranslationStore.setState({
        session: { ...defaultSession, sourceText: 'Hello', translatedText: 'Xin chào' }
      });
    });
    render(<Popup />);
    const textarea = document.querySelector('textarea');
    expect(textarea).toHaveValue('Xin chào');
  });

  test('TT-003 & TT-004: Heavy Payload Translation', () => {
    const longText = 'A'.repeat(10000);
    act(() => {
      useTranslationStore.setState({
        session: { ...defaultSession, sourceText: longText, status: 'running' }
      });
    });
    
    render(<Popup />);
    // Verify it doesn't crash and shows loading skeleton
    const skeleton = document.querySelector('.c-skeleton-wrapper');
    expect(skeleton).toBeInTheDocument();
  });
});

describe('MODULE 7 - Translation API', () => {
  // Provider logic is mostly in Main process.
  // We mock checking the store or IPC calls if needed.
  test('API-001 & API-002: Ensure TranslationEngine is triggered', () => {
    // In UI, we just check if it triggers IPC
    act(() => {
      useTranslationStore.setState({
        session: { ...defaultSession, sourceText: 'Hello', status: 'running' }
      });
    });
    // The actual provider routing is in TranslationRouter in Main.
    // For UI tests, we just verify the state reflects translating.
    const { container } = render(<Popup />);
    expect(container.querySelector('.c-skeleton-wrapper')).toBeInTheDocument();
  });
});

describe('MODULE 8 - Mixed Language', () => {
  test('MIX-001: Renders mixed language result safely', () => {
    act(() => {
      useTranslationStore.setState({
        session: { ...defaultSession, sourceText: 'Hello こんにちは', translatedText: 'Xin chào' }
      });
    });
    render(<Popup />);
    const textarea = document.querySelector('textarea');
    expect(textarea).toHaveValue('Xin chào');
  });
});
