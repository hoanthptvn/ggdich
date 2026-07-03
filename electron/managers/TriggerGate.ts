import { createHash } from 'node:crypto';

export class TriggerGate {
  private lastHash: string = '';
  private lastTriggerTime: number = 0;
  private isQuickTranslateEnabled = true; // CHANGED FOR DEBUGGING

  private onValidTriggerCallback: ((text: string, showUi: boolean) => void) | null = null;

  public setOnValidTrigger(callback: (text: string, showUi: boolean) => void) {
    this.onValidTriggerCallback = callback;
  }

  public setQuickTranslateEnabled(enabled: boolean) {
    this.isQuickTranslateEnabled = enabled;
  }

  public getQuickTranslateEnabled(): boolean {
    return this.isQuickTranslateEnabled;
  }

  /**
   * Processes an incoming trigger event (from Fast Path or Safe Path).
   * Ensures deduplication, rate limiting, and hash comparison.
   * 
   * @param text The raw text from the clipboard
   * @param source Which trigger generated this ('shortcut' or 'polling')
   */
  public processTrigger(text: string, source: 'shortcut' | 'polling') {
    if (!this.isQuickTranslateEnabled) return;
    if (!text || text.trim().length === 0) return;

    const cleanText = this.sanitizeText(text);
    if (!cleanText) return;

    const newHash = this.computeHash(cleanText);
    const now = Date.now();

    // Spam cooldown (500ms global cooldown)
    if (now - this.lastTriggerTime < 500) {
      return;
    }

    // Is repeated copy check (double copying the same text rapidly might mean intent to show UI)
    const isRepeated = (newHash === this.lastHash);

    // If it's a completely identical copy via polling and a long time has passed, 
    // it's likely just the clipboard resting. Ignore it.
    if (source === 'polling' && isRepeated && (now - this.lastTriggerTime > 2000)) {
      return;
    }

    this.lastHash = newHash;
    this.lastTriggerTime = now;

    const shouldShowUi = this.evaluateIntent(cleanText, isRepeated, source);

    if (this.onValidTriggerCallback) {
      this.onValidTriggerCallback(cleanText, shouldShowUi);
    }
  }

  // Intent evaluation logic (Soft Intent Scoring)
  private evaluateIntent(text: string, isRepeated: boolean, source: 'shortcut' | 'polling'): boolean {
    if (!text) return false;
    if (text.length < 2) return false; // Ignore 1 character

    // Lặp lại thao tác copy (Ctrl+C 2 lần) -> Cố ý mở App
    if (isRepeated) return true;

    // Lọc rác (Noise filter)
    if (text.startsWith("http://") || text.startsWith("https://")) return false;
    
    // Lọc code blocks cơ bản
    if (text.trim().startsWith("npm ") || text.trim().startsWith("yarn ")) return false;
    if (text.trim().startsWith("<") && text.trim().endsWith(">")) return false; // Simple HTML tag

    // DEFAULT TRUE: Mở app cho hầu hết các trường hợp copy văn bản bình thường!
    return true;
  }

  // Allow explicit hotkeys (Alt+Z) to bypass deduplication intentionally
  public processExplicitBypass(text: string) {
    const cleanText = this.sanitizeText(text);
    if (!cleanText) return;

    this.lastHash = this.computeHash(cleanText);
    this.lastTriggerTime = Date.now();

    if (this.onValidTriggerCallback) {
      // Explicit bypass ALWAYS shows UI
      this.onValidTriggerCallback(cleanText, true);
    }
  }

  private sanitizeText(text: string): string {
    return text.replace(/\s+/g, ' ').trim();
  }

  private computeHash(text: string): string {
    return createHash('md5').update(text).digest('hex');
  }
}

export const triggerGate = new TriggerGate();
