import { clipboardManager } from './ClipboardManager';
import { triggerGate } from './TriggerGate';

export class ClipboardObserver {
  private isObserving = false;
  private intervalId: NodeJS.Timeout | null = null;
  private pollingIntervalMs = 400; // Adaptive polling could be implemented here

  private lastText = "";
  private stableTimer: NodeJS.Timeout | null = null;

  public start() {
    if (this.isObserving) return;
    this.isObserving = true;
    
    // FIX: Initialize lastText with current clipboard content to prevent ghost trigger on boot
    this.lastText = clipboardManager.readText() || "";
    
    this.intervalId = setInterval(() => {
      // Only read clipboard if Quick Translate is actually enabled to save CPU
      if (!triggerGate.getQuickTranslateEnabled()) return;
      
      const currentText = clipboardManager.readText();
      
      if (!currentText || currentText.trim().length === 0) return;
      if (currentText === this.lastText) return;
      
      this.lastText = currentText;
      console.log("[ClipboardObserver] Detected change:", currentText.substring(0, 20));
      
      if (this.stableTimer) clearTimeout(this.stableTimer);
      
      this.stableTimer = setTimeout(() => {
        console.log("[ClipboardObserver] EMIT COPY (stable):", currentText.substring(0, 20));
        triggerGate.processTrigger(currentText, 'polling');
      }, 250);
    }, this.pollingIntervalMs);
  }

  public stop() {
    this.isObserving = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.stableTimer) {
      clearTimeout(this.stableTimer);
      this.stableTimer = null;
    }
  }
}

export const clipboardObserver = new ClipboardObserver();
