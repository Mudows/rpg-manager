import type { GameTable, PendingSheetProposal, PlayerSessionNote } from '../types';

const CACHE_TABLE_PREFIX = 'mesarpg.tableCache.v1.';
const PLAYER_NOTES_KEY = 'mesarpg.playerNotes.v1';
const OFFLINE_PROPOSALS_KEY = 'mesarpg.offlineProposals.v1';
const LAST_TABLE_CODE_KEY = 'mesarpg.lastTableCode.v1';

export function saveCachedTable(table: GameTable): void {
  try {
    localStorage.setItem(CACHE_TABLE_PREFIX + table.code.toUpperCase(), JSON.stringify(table));
    localStorage.setItem(LAST_TABLE_CODE_KEY, table.code.toUpperCase());
  } catch {
    // ignore quota issues
  }
}

export function loadCachedTable(code: string): GameTable | null {
  try {
    const raw = localStorage.getItem(CACHE_TABLE_PREFIX + code.trim().toUpperCase());
    return raw ? (JSON.parse(raw) as GameTable) : null;
  } catch {
    return null;
  }
}

export function listCachedTables(): GameTable[] {
  const out: GameTable[] = [];
  const toRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(CACHE_TABLE_PREFIX)) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as GameTable;
          if (parsed.systemId !== 'risus') {
            toRemove.push(key);
          } else {
            out.push(parsed);
          }
        }
      } catch {
        // skip
      }
    }
  }
  for (const k of toRemove) localStorage.removeItem(k);
  return out;
}

export function getLastTableCode(): string {
  return localStorage.getItem(LAST_TABLE_CODE_KEY) || '';
}

// --- Private Player Notes per Session ---

export function loadPlayerNotes(tableId: string, playerId: string): PlayerSessionNote[] {
  try {
    const raw = localStorage.getItem(PLAYER_NOTES_KEY);
    if (!raw) return [];
    const all = JSON.parse(raw) as PlayerSessionNote[];
    return all.filter((n) => n.tableId === tableId && n.playerId === playerId);
  } catch {
    return [];
  }
}

export function savePlayerNote(note: PlayerSessionNote): void {
  try {
    const raw = localStorage.getItem(PLAYER_NOTES_KEY);
    const all: PlayerSessionNote[] = raw ? JSON.parse(raw) : [];
    const idx = all.findIndex((n) => n.id === note.id);
    if (idx >= 0) all[idx] = note;
    else all.push(note);
    localStorage.setItem(PLAYER_NOTES_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

// --- Offline Pending Proposals Queue ---

export function loadOfflineProposals(playerId: string): PendingSheetProposal[] {
  try {
    const raw = localStorage.getItem(OFFLINE_PROPOSALS_KEY);
    if (!raw) return [];
    const all = JSON.parse(raw) as PendingSheetProposal[];
    return all.filter((p) => p.playerId === playerId);
  } catch {
    return [];
  }
}

export function saveOfflineProposal(proposal: PendingSheetProposal): void {
  try {
    const raw = localStorage.getItem(OFFLINE_PROPOSALS_KEY);
    const all: PendingSheetProposal[] = raw ? JSON.parse(raw) : [];
    const filtered = all.filter((p) => p.characterId !== proposal.characterId);
    filtered.push(proposal);
    localStorage.setItem(OFFLINE_PROPOSALS_KEY, JSON.stringify(filtered));
  } catch {
    // ignore
  }
}

export function removeOfflineProposal(characterId: string): void {
  try {
    const raw = localStorage.getItem(OFFLINE_PROPOSALS_KEY);
    if (!raw) return;
    const all = JSON.parse(raw) as PendingSheetProposal[];
    localStorage.setItem(
      OFFLINE_PROPOSALS_KEY,
      JSON.stringify(all.filter((p) => p.characterId !== characterId))
    );
  } catch {
    // ignore
  }
}
