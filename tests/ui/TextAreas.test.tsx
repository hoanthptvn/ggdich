/**
 * @vitest-environment jsdom
 */
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
      session: { ...defaultSession }
    });
  });
});

describe('MODULE 4 & 9 - Source Text (Unicode)', () => {
  test('ST-001: Empty State', () => {
    const { container } = render(<Popup />);
    const textarea = document.querySelector('textarea');
    expect(textarea?.placeholder).toContain('Translation result');
  });

  test('ST-003, ST-004, JP-001, JP-002, JP-003: Unicode and Emojis', async () => {
    render(<Popup />);
    const editTab = screen.getByText('Edit');
    await userEvent.click(editTab);

    const textareas = document.querySelectorAll('textarea');
    const sourceTextarea = textareas[0];

    const complexText = '😀🎌🗾 髙 﨑 𠮷 ①②③④⑤ 辻󠄀 ｶﾀｶﾅ';
    await userEvent.type(sourceTextarea, complexText);
    
    expect(sourceTextarea).toHaveValue(complexText);
  });
});

describe('MODULE 5 - Result Text', () => {
  test('RT-001 & RT-003: Result text editing and streaming', async () => {
    act(() => {
      useTranslationStore.setState({
        session: { ...defaultSession, sourceText: 'Hello', translatedText: 'Xin chào' }
      });
    });
    
    render(<Popup />);
    await userEvent.click(screen.getByText('Edit'));
    
    const textareas = document.querySelectorAll('textarea');
    const resultTextarea = textareas[1];
    
    expect(resultTextarea).toHaveValue('Xin chào');
    
    await userEvent.type(resultTextarea, ' nhé');
    expect(resultTextarea).toHaveValue('Xin chào nhé');
  });
});
