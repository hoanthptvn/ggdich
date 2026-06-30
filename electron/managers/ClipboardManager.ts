import { clipboard } from 'electron';

export class ClipboardManager {
  private backupText: string = '';
  private backupHtml: string = '';
  private backupRtf: string = '';
  private backupImage: any = null;

  public backup(): void {
    this.backupText = clipboard.readText();
    this.backupHtml = clipboard.readHTML();
    this.backupRtf = clipboard.readRTF();
    this.backupImage = clipboard.readImage();
  }

  public restore(): void {
    const data: any = {};
    if (this.backupText) data.text = this.backupText;
    if (this.backupHtml) data.html = this.backupHtml;
    if (this.backupRtf) data.rtf = this.backupRtf;
    if (this.backupImage && !this.backupImage.isEmpty()) data.image = this.backupImage;
    
    if (Object.keys(data).length > 0) {
      clipboard.write(data);
    } else {
      clipboard.clear();
    }
  }

  public readText(): string {
    return clipboard.readText();
  }

  public writeText(text: string): void {
    clipboard.writeText(text);
  }

  public clear(): void {
    clipboard.clear();
  }
}

export const clipboardManager = new ClipboardManager();
