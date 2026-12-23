import fs from 'node:fs';
import path from 'node:path';
import type { GameTable } from '../src/types/index.js';

interface HostDatabase {
  tables: Record<string, GameTable>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'mesa-host.json');

export class HostStore {
  private db: HostDatabase = { tables: {} };

  constructor() {
    this.load();
  }

  private load() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as HostDatabase;
        if (parsed && typeof parsed.tables === 'object') {
          let purged = false;
          const kept: Record<string, GameTable> = {};
          for (const [id, table] of Object.entries(parsed.tables)) {
            // Purge non-Risus tables and their sessions as requested
            if (table.systemId !== 'risus') {
              purged = true;
              continue;
            }
            kept[id] = {
              ...table,
              setting: table.setting || 'medieval',
              pendingAdvancements: table.pendingAdvancements || [],
              members: (table.members || []).map((m) => ({ ...m, online: false })),
              sessions: (table.sessions || []).map((s) => ({
                ...s,
                challengedClichesByChar: s.challengedClichesByChar || {},
              })),
            };
          }
          this.db = { tables: kept };
          if (purged) {
            this.save();
          }
        }
      }
    } catch (err) {
      console.error('[HostStore] Failed to load DB, starting fresh:', err);
      this.db = { tables: {} };
    }
  }

  public save() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), 'utf-8');
      fs.renameSync(tmp, DB_FILE);
    } catch (err) {
      console.error('[HostStore] Failed to save DB:', err);
    }
  }

  public listTables(): GameTable[] {
    return Object.values(this.db.tables).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public getTableById(id: string): GameTable | undefined {
    return this.db.tables[id];
  }

  public getTableByCode(code: string): GameTable | undefined {
    const norm = code.trim().toUpperCase();
    return Object.values(this.db.tables).find((t) => t.code.toUpperCase() === norm);
  }

  public upsertTable(table: GameTable): GameTable {
    this.db.tables[table.id] = table;
    this.save();
    return table;
  }

  public deleteTable(id: string): boolean {
    if (!this.db.tables[id]) return false;
    delete this.db.tables[id];
    this.save();
    return true;
  }
}
