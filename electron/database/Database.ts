import { DatabaseSync } from 'node:sqlite';
import { app } from 'electron';
import path from 'node:path';
import fs from 'node:fs';

export class DatabaseManager {
  private db: DatabaseSync;

  constructor() {
    const userDataPath = app.getPath('userData');
    const dbDir = path.join(userDataPath, 'database');
    
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    
    const dbPath = path.join(dbDir, 'ggdich.sqlite');
    this.db = new DatabaseSync(dbPath);
    
    this.initialize();
  }

  private initialize() {




  }

  public getDb(): DatabaseSync {
    return this.db;
  }
}

export const dbManager = new DatabaseManager();
