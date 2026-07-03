import { describe, it, expect, vi } from 'vitest';

vi.mock('electron', () => ({
  app: {
    getPath: vi.fn().mockReturnValue('/mock/path')
  }
}));

import { translationEngine } from '../../electron/services/TranslationEngine';
import { ITranslationEngine } from '../../electron/services/ITranslationEngine';

describe('TranslationEngine API Compatibility', () => {
  it('should expose translateText with correct signature', () => {
    expect(translationEngine.translateText).toBeTypeOf('function');
    expect(translationEngine.translateText.length).toBe(1); // Takes exactly 1 request object
  });

  it('should expose improveTranslation with correct signature', () => {
    expect(translationEngine.improveTranslation).toBeTypeOf('function');
    expect(translationEngine.improveTranslation.length).toBe(1);
  });

  it('should expose translateImage with correct signature', () => {
    expect(translationEngine.translateImage).toBeTypeOf('function');
    expect(translationEngine.translateImage.length).toBe(1);
  });

  it('should expose clearCache', () => {
    expect(translationEngine.clearCache).toBeTypeOf('function');
  });

  it('should expose updateConfig', () => {
    expect(translationEngine.updateConfig).toBeTypeOf('function');
  });
  
  it('should expose stopTranslation', () => {
    expect(translationEngine.stopTranslation).toBeTypeOf('function');
  });
});
