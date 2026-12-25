import fs from 'node:fs';
import path from 'node:path';
import type { GameTable, WorldScenario } from '../src/types/index.js';

interface HostDatabase {
  tables: Record<string, GameTable>;
  scenarios: Record<string, WorldScenario>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'mesa-host.json');

export class HostStore {
  private db: HostDatabase = { tables: {}, scenarios: {} };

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
        const parsed = JSON.parse(raw) as Partial<HostDatabase>;
        const kept: Record<string, GameTable> = {};
        let purged = false;
        if (parsed && typeof parsed.tables === 'object' && parsed.tables) {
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
        }
        const keptScenarios: Record<string, WorldScenario> = {};
        if (parsed && typeof parsed.scenarios === 'object' && parsed.scenarios) {
          for (const [id, sc] of Object.entries(parsed.scenarios)) {
            keptScenarios[id] = {
              ...sc,
              setting: sc.setting || 'medieval',
              notes: sc.notes || [],
              npcs: sc.npcs || [],
            };
          }
        }
        this.db = { tables: kept, scenarios: keptScenarios };
        if (purged) {
          this.save();
        }
      }
    } catch (err) {
      console.error('[HostStore] Failed to load DB, starting fresh:', err);
      this.db = { tables: {}, scenarios: {} };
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

  // --- World Scenarios ---

  public listScenarios(): WorldScenario[] {
    return Object.values(this.db.scenarios).sort(
      (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
    );
  }

  public getScenarioById(id: string): WorldScenario | undefined {
    return this.db.scenarios[id];
  }

  public upsertScenario(scenario: WorldScenario): WorldScenario {
    this.db.scenarios[scenario.id] = scenario;
    this.save();
    return scenario;
  }

  public deleteScenario(id: string): boolean {
    if (!this.db.scenarios[id]) return false;
    delete this.db.scenarios[id];
    this.save();
    return true;
  }
}
