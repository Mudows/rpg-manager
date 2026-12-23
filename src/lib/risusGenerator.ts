import type {
  AdventureNote,
  CampaignSetting,
  CharacterSheet,
  NpcRecord,
  RisusCliche,
  RisusSheetData,
  RisusTool,
} from '../types';
import {
  RISUS_CATALOG_CLICHES,
  RISUS_CATALOG_TOOLS,
  getSettingDef,
} from '../systems/risus';

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Generates a 100% consistent RisusSheetData (same structure as manual creation!):
 * - Exactly 10 starting dice distributed as [4, 3, 2, 1] (or [4, 4, 2] / [4, 3, 3])
 * - Clichés, Tools, and Name strictly filtered by the Campaign Setting!
 * - Optionally boosts clichés/tools whose keywords appear in GM adventure notes!
 */
export function generateSettingAwareRisusData(options: {
  setting: CampaignSetting;
  customName?: string;
  gmNotes?: AdventureNote[];
  totalDice?: number; // Default 10 for PCs; can vary for NPCs
}): RisusSheetData {
  const settingDef = getSettingDef(options.setting);
  const name = options.customName?.trim() || pick(settingDef.sampleNames);
  const budget = options.totalDice ?? 10;

  // Build normalized corpus from GM notes (if available) to gently bias setting-relevant clichés
  const notesCorpus = norm((options.gmNotes || []).map((n) => `${n.title} ${n.content}`).join(' '));

  const settingCliches = RISUS_CATALOG_CLICHES.filter((c) => c.settings.includes(options.setting));
  const scoredCliches = shuffle(settingCliches).sort((a, b) => {
    if (!notesCorpus) return 0;
    const scoreOf = (c: typeof a) =>
      norm(`${c.name} ${c.summary}`)
        .split(/\s+/)
        .filter((w) => w.length > 4 && notesCorpus.includes(w)).length;
    return scoreOf(b) - scoreOf(a);
  });

  // Standard 10-dice distributions (never exceeding 4 dice on creation)
  const distributions: Record<number, number[][]> = {
    10: [
      [4, 3, 2, 1],
      [4, 3, 3],
      [4, 2, 2, 2],
      [3, 3, 2, 2],
    ],
    6: [[3, 2, 1], [4, 2]],
    8: [[4, 2, 2], [3, 3, 2]],
    12: [[5, 4, 3], [5, 3, 2, 2]],
  };
  const chosenDist = pick(distributions[budget] || [[4, 3, 2, 1]]);

  const cliches: RisusCliche[] = chosenDist.map((dice, idx) => {
    const picked = scoredCliches[idx % scoredCliches.length];
    return {
      id: `cl_${Date.now()}_${idx}`,
      name: picked?.name || `Clichê ${idx + 1}`,
      maxDice: dice,
      currentDice: dice,
      primary: idx === 0,
    };
  });

  const settingTools = shuffle(
    RISUS_CATALOG_TOOLS.filter((t) => t.settings.includes(options.setting))
  );
  const tools: RisusTool[] = settingTools.slice(0, 2).map((t, idx) => ({
    id: `tool_${Date.now()}_${idx}`,
    name: t.name,
    bonus: t.defaultBonus,
  }));

  const primaryName = cliches[0]?.name || 'Aventureiro';
  const quirk = pick(settingDef.quirks);
  const motivation = pick(settingDef.motivations);

  return {
    name,
    description: `${primaryName} (${settingDef.label}). ${quirk}. Motivação: ${motivation}.`,
    cliches,
    tools,
    circumstantialBonus: 0,
    luckyShots: 0,
    hooksAndTales: '',
  };
}

export function buildRisusCharacterSheet(
  tableId: string,
  ownerId: string,
  ownerName: string,
  data: RisusSheetData
): CharacterSheet {
  return {
    id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    tableId,
    systemId: 'risus',
    ownerId,
    ownerName,
    name: data.name.trim() || ownerName,
    data,
    updatedAt: new Date().toISOString(),
    lastModifiedBy: 'player',
  };
}

export function generateSettingAwareNpc(options: {
  tableId: string;
  setting: CampaignSetting;
  customName?: string;
  totalDice?: number;
  gmNotes?: AdventureNote[];
}): NpcRecord {
  const settingDef = getSettingDef(options.setting);
  const data = generateSettingAwareRisusData({
    setting: options.setting,
    customName: options.customName,
    totalDice: options.totalDice ?? 8,
    gmNotes: options.gmNotes,
  });

  return {
    id: `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    tableId: options.tableId,
    systemId: 'risus',
    name: data.name,
    description: data.description,
    cliches: data.cliches,
    tools: data.tools,
    quirk: pick(settingDef.quirks),
    motivation: pick(settingDef.motivations),
    notes: '',
    createdAt: new Date().toISOString(),
  };
}
