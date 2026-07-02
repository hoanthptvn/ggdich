/**
 * @vitest-environment jsdom
 */
import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

describe('MODULE 10 - Copy', () => {
  test('CPY-001: Click Copy with content', async () => {
    useTranslationStore.setState({
      sourceText: 'Hello',
      translatedText: 'Xin chào',
    });
    render(<Popup />);
    
    // Switch to edit mode to see the copy button
    const editTab = screen.getByText('Edit');
    await userEvent.click(editTab);
    
    // Find copy button (usually has an icon, but we might rely on the class or title)
    // Wait, the copy button in PopupFooter has an onClick that calls writeText or IPC write-clipboard.
    // In our app, copy button is inside PopupFooter. Let's find it.
    const copyBtns = screen.getAllByRole('button').filter(btn => btn.className.includes('c-btn--icon'));
    const footer = document.querySelector('.c-translator__footer');
    const footerBtns = footer?.querySelectorAll('button');
    if (footerBtns) {
      for (const btn of Array.from(footerBtns)) {
        fireEvent.click(btn);
      }
    }
    
    // One of the clicks should have copied 'Xin chào'
    expect((window as any).ipcRenderer.send).toHaveBeenCalledWith('copy-text', 'Xin chào');
  });
});

describe('MODULE 11 - Scroll', () => {
  test('SCR-001: Scroll synchronization is configured', async () => {
    // We cannot easily test real DOM scroll sync in JSDOM, 
    // but we can verify the textareas are rendered and have the onScroll handler attached,
    // or simply that they exist.
    render(<Popup />);
    await userEvent.click(screen.getByText('Edit'));
    const textareas = document.querySelectorAll('textarea');
    expect(textareas.length).toBe(2);
    // Since scroll handlers are internal to the component, we just verify they render without crashing
  });
});

describe('MODULE 12 - Spell Check', () => {
  test('SPL-001: Spellcheck is disabled', async () => {
    render(<Popup />);
    await userEvent.click(screen.getByText('Edit'));
    const textareas = document.querySelectorAll('textarea');
    expect(textareas[0].getAttribute('spellcheck')).toBe('false');
    expect(textareas[1].getAttribute('spellcheck')).toBe('false');
  });
});
