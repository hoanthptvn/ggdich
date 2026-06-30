import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';

export class StorageService {
  private dataPath: string;

  constructor() {
    // Save to AppData/Roaming/ggdich/history.json or similar
    const userDataPath = app.getPath('userData');
    this.dataPath = path.join(userDataPath, 'history.json');
    this.init();
  }

  private init() {
    if (!fs.existsSync(this.dataPath)) {
      fs.writeFileSync(this.dataPath, JSON.stringify([]));
    }
  }

  public async saveTranslation(sourceText: string, translatedText: string, sl: string, tl: string) {
    try {
      const data = fs.readFileSync(this.dataPath, 'utf-8');
      const history = JSON.parse(data);
      
      history.unshift({
        id: Date.now().toString(),
        sourceText,
        translatedText,
        sl,
        tl,
        timestamp: new Date().toISOString()
      });

      // Keep only last 1000 items
      if (history.length > 1000) {
        history.pop();
      }

      fs.writeFileSync(this.dataPath, JSON.stringify(history, null, 2));
    } catch (e) {
      console.error('[StorageService] Error saving translation history:', e);
    }
  }

  public getHistory() {
    try {
      const data = fs.readFileSync(this.dataPath, 'utf-8');
      return JSON.parse(data);
    } catch (e) {
      return [];
    }
  }
}

export const storageService = new StorageService();
