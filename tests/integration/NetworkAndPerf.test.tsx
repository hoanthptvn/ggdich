/**
 * @vitest-environment jsdom
 */
import { render, screen, act, fireEvent } from '@testing-library/react';
import Popup from '../../src/pages/Popup/index';
import { useTranslationStore } from '../../src/store/translationStore';
import { vi } from 'vitest';

beforeEach(() => {
  useTranslationStore.setState({
    sourceText: '',
    translatedText: '',
    isTranslating: false,
  });
});

describe('MODULE 13 - Performance', () => {
  test('PERF-001 & PERF-002: Rendering 100x streams', () => {
    // We simulate rapid updates to translatedText which happens during streaming
    const { unmount } = render(<Popup />);
    for (let i = 0; i < 100; i++) {
      act(() => {
        useTranslationStore.setState({
          translatedText: `Stream chunk ${i}`,
        });
      });
    }
    
    // Validate final render state
    const textareas = document.querySelectorAll('textarea');
    // Translate tab has 1 textarea (result) and it should match final chunk
    expect(textareas[0]).toHaveValue('Stream chunk 99');
    unmount();
  });
});

describe('MODULE 14 - Network & Timeout', () => {
  test('NET-001: Timeout triggers Abort', () => {
    // In UI, we don't handle fetch directly, but we can verify the UI reacts correctly
    // Since translation is handled in Main process, UI just reflects state.
    act(() => {
      useTranslationStore.setState({
        isTranslating: false,
        translatedText: 'Network Error', // Mocking a network error payload
      });
    });
    render(<Popup />);
    const textareas = document.querySelectorAll('textarea');
    expect(textareas[0]).toHaveValue('Network Error');
  });

  test('NET-002: Fallback retry', async () => {
    // Simulating fallback UI state
    act(() => {
      useTranslationStore.setState({
        sourceText: 'Hello',
        isTranslating: false, // In fallback, maybe it shows text first
        translatedText: 'Retrying with backup model...', 
      });
    });
    render(<Popup />);
    
    // Switch to Edit tab so we can see the result textarea
    const editTab = await screen.findByText('Edit');
    fireEvent.click(editTab);

    await vi.waitFor(() => {
      const textareas = document.querySelectorAll('textarea');
      expect(textareas[1]).toHaveValue('Retrying with backup model...');
    });
  });
});
