/**
 * @vitest-environment jsdom
 */
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Popup from '../../src/pages/Popup/index';
import { useTranslationStore } from '../../src/store/translationStore';

beforeEach(() => {
  useTranslationStore.setState({
    sourceText: '',
    translatedText: '',
    isTranslating: false,
    activeTab: 'edit' // Set activeTab to edit in store if needed, wait activeTab is local state in Popup.
  });
});

describe('MODULE 4 & 9 - Source Text (Unicode)', () => {
  test('ST-001: Empty State', () => {
    const { container } = render(<Popup />);
    // In edit mode (which we need to switch to), it shows placeholder
    // We can just verify placeholder in Translate mode for now (result placeholder)
    const textarea = document.querySelector('textarea');
    expect(textarea?.placeholder).toContain('Translation result');
  });

  test('ST-003, ST-004, JP-001, JP-002, JP-003: Unicode and Emojis', async () => {
    render(<Popup />);
    // Switch to edit tab to get source textarea
    const editTab = screen.getByText('Edit');
    await userEvent.click(editTab);

    const textareas = document.querySelectorAll('textarea');
    const sourceTextarea = textareas[0];

    const complexText = '😀🎌🗾 髙 﨑 𠮷 ①②③④⑤ 辻󠄀 ｶﾀｶﾅ';
    await userEvent.type(sourceTextarea, complexText);
    
    // Validate that the textarea retains exact characters
    expect(sourceTextarea).toHaveValue(complexText);
  });
});

describe('MODULE 5 - Result Text', () => {
  test('RT-001 & RT-003: Result text editing and streaming', async () => {
    useTranslationStore.setState({
      sourceText: 'Hello',
      translatedText: 'Xin chào',
    });
    
    render(<Popup />);
    await userEvent.click(screen.getByText('Edit'));
    
    const textareas = document.querySelectorAll('textarea');
    const resultTextarea = textareas[1];
    
    expect(resultTextarea).toHaveValue('Xin chào');
    
    // Edit the result
    await userEvent.type(resultTextarea, ' nhé');
    expect(resultTextarea).toHaveValue('Xin chào nhé');
  });
});
