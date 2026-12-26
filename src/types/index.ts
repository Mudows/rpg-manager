export type UserRole = 'player' | 'gm';

export type RollVisibility = 'public' | 'gm_secret' | 'player_blind';

export type RollInputMode = 'digital' | 'physical';

export type SystemId = 'risus';

export type CampaignSetting =
  | 'medieval'
  | 'contemporaneo'
  | 'terror_oculto'
  | 'scifi'
  | 'cyberpunk'
  | 'pulp';

export type AdvancementMode = 'none' | 'full' | 'long_haul';

export interface LocalPassport {
  id: string;
  name: string;
  avatarColor: string;
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
  createdAt: string;
}

export interface PublicIdentity {
  id: string;
  name: string;
  avatarColor: string;
}

// --- Risus Core Data Structures (Aligned with Risus - Ficha de Personagem.xlsx) ---

export interface RisusCliche {
  id: string;
  name: string;
  maxDice: number;     // 1..6 (max 4 at creation)
  currentDice: number; // 0..maxDice (reduced during combat/pumps)
  primary?: boolean;
}

export interface RisusTool {
  id: string;
  name: string;
  bonus: number; // 0 = standard tool of the trade; 1..3+ = Bonus-Dice Gear
}

export interface RisusSheetData extends Record<string, unknown> {
  name: string;
  description: string;
  cliches: RisusCliche[];
  tools: RisusTool[];
  circumstantialBonus: number;
  luckyShots?: number;
  hooksAndTales?: string;
}

export interface CatalogCliche {
  id: string;
  name: string;
  settings: CampaignSetting[];
  defaultDice: number;
  summary: string;
}

export interface CatalogTool {
  id: string;
  name: string;
  settings: CampaignSetting[];
  defaultBonus: number;
  summary: string;
}

export interface RulesCard {
  id: string;
  category: string;
  title: string;
  summary: string;
  bullets: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
  tags: string[];
}

export interface SettingDefinition {
  id: CampaignSetting;
  label: string;
  description: string;
  sampleNames: string[];
  quirks: string[];
  motivations: string[];
}

// --- Character Advancement (Risus v2.01 Advanced Option) ---

export interface PendingAdvancement {
  id: string;
  characterId: string;
  playerId: string;
  source: 'end_of_session' | 'midgame_leap';
  mode: 'full' | 'long_haul' | 'midgame_leap';
  sessionId?: string;
  eligibleClicheIds: string[]; // For 'full': challenged clichés; for 'long_haul'/'midgame_leap': any cliché < 6
  rolledClicheIds: string[];   // Already rolled in this advancement window
  remainingPicks: number;      // 1 for long_haul / midgame_leap; eligibleClicheIds.length for full
  createdAt: string;
  resolved: boolean;
}

// --- Character Sheet & Governance ---

export interface SheetDiffEntry {
  path: string;
  label: string;
  oldValue: unknown;
  newValue: unknown;
}

export interface PendingSheetProposal {
  id: string;
  characterId: string;
  characterName: string;
  playerId: string;
  playerName: string;
  createdAt: string;
  note?: string;
  proposedData: RisusSheetData;
  diffs: SheetDiffEntry[];
  status: 'pending' | 'approved' | 'rejected';
}

export interface CharacterSheet {
  id: string;
  tableId: string;
  systemId: SystemId;
  ownerId: string;
  ownerName: string;
  name: string;
  data: RisusSheetData;
  updatedAt: string;
  lastModifiedBy: 'player' | 'gm';
}

// --- Dice & Session Logs ---

export interface DiceRollPayload {
  id: string;
  tableId: string;
  sessionId: string;
  rollerId: string;
  rollerName: string;
  rollerRole: UserRole;
  characterId?: string;
  characterName?: string;
  systemId: SystemId;
  label: string;
  clicheIds?: string[]; // Tracked as challenged clichés for End-of-Session Advancement!
  toolNames?: string[];
  inappropriateCliche?: boolean;
  inputMode: RollInputMode;
  visibility: RollVisibility;
  revealedToTable?: boolean;
  formula: string;
  rawDice: number[];
  modifier: number;
  targetNumber?: number;
  total: number;
  outcomeLabel?: string;
  outcomeTone?: 'crit_success' | 'success' | 'partial' | 'fail' | 'crit_fail';
  timestamp: string;
  gmPrivateNote?: string;
}

export interface SessionEventEntry {
  id: string;
  sessionId: string;
  type: 'roll' | 'system' | 'advancement' | 'sheet_update' | 'item_transfer';
  timestamp: string;
  message: string;
  roll?: DiceRollPayload;
  privateParticipantIds?: string[];
  gmPrivateNote?: string;
}

export interface GameSession {
  id: string;
  tableId: string;
  number: number;
  title: string;
  status: 'active' | 'ended';
  startedAt: string;
  endedAt?: string;
  advancementMode?: AdvancementMode;
  challengedClichesByChar: Record<string, string[]>; // characterId -> clicheId[]
  events: SessionEventEntry[];
}

// --- Notes & Obsidian-Style Adventure Prep ---

export interface AdventureNote {
  id: string;
  tableId: string;
  title: string;
  folder: string;
  content: string; // Full Markdown + Images + Interactive Checkboxes + [[Wikilinks]] + @Mentions
  tags: string[];
  updatedAt: string;
}

export interface PlayerSessionNote {
  id: string;
  tableId: string;
  sessionId: string;
  sessionLabel: string;
  playerId: string;
  content: string;
  updatedAt: string;
}

// --- NPCs (Same Risus structure!) ---

export type RelationCategory = 'parent' | 'child' | 'spouse' | 'sibling' | 'other';

export interface NpcManualRelation {
  id: string;
  targetNpcId?: string;
  targetName: string;
  label: string;
  note?: string;
}

export interface NpcRecord {
  id: string;
  tableId: string;
  systemId: SystemId;
  name: string;
  description: string;
  cliches: RisusCliche[];
  tools: RisusTool[];
  quirk: string;
  motivation: string;
  notes: string;
  manualRelations?: NpcManualRelation[];
  createdAt: string;
}

export interface WorldEventEntry {
  id: string;
  dateLabel: string;
  sortKey: number;
  title: string;
  description: string;
  sourceNoteId: string;
  sourceNoteTitle: string;
  sourceNoteFolder: string;
  participantNames: string[];
  participantNpcIds: string[];
}

export interface WorldRelationEntry {
  id: string;
  fromName: string;
  fromNpcId?: string;
  toName: string;
  toNpcId?: string;
  label: string;
  inverseLabel: string;
  category: RelationCategory;
  note?: string;
  source: 'note' | 'manual';
  sourceNoteId?: string;
  sourceNoteTitle?: string;
  manualOwnerNpcId?: string;
  manualRelationId?: string;
}

// --- GM Conflict Resolution State ---

export interface ConflictNpcInstance {
  instanceId: string;
  templateNpcId: string;
  label: string; // e.g., "Goblin #1", "Goblin #2"
  cliches: RisusCliche[];
  tools: RisusTool[];
  notes?: string;
}

export interface ConflictState {
  title: string;
  round: number;
  pcIds: string[]; // References live table.characters by ID
  npcInstances: ConflictNpcInstance[];
}

// --- World Scenarios (Standalone Worldbuilding Studio) ---

export interface WorldScenario {
  id: string;
  name: string;
  description: string;
  setting: CampaignSetting;
  gmId: string;
  gmName: string;
  createdAt: string;
  updatedAt: string;
  notes: AdventureNote[];
  npcs: NpcRecord[];
}

// --- Table & Room State ---

export interface TableMember {
  id: string;
  name: string;
  avatarColor: string;
  role: UserRole;
  status: 'pending' | 'accepted' | 'rejected';
  online: boolean;
  joinedAt: string;
}

export interface GameTable {
  id: string;
  code: string;
  name: string;
  systemId: SystemId;
  setting: CampaignSetting;
  maxPlayers: number;
  adventureName?: string;
  sourceScenarioId?: string;
  sourceScenarioName?: string;
  scenarioFolderName?: string;
  gmId: string;
  gmName: string;
  createdAt: string;
  members: TableMember[];
  characters: CharacterSheet[];
  pendingProposals: PendingSheetProposal[];
  pendingAdvancements: PendingAdvancement[];
  sessions: GameSession[];
  activeSessionId: string | null;
  gmNotes: AdventureNote[];
  npcs: NpcRecord[];
  conflict?: ConflictState;
}

// --- WebSocket Protocol ---

export type WsClientMessage =
  | { type: 'auth'; identity: PublicIdentity; role: UserRole; tableCode?: string }
  | { type: 'join_request'; tableCode: string; identity: PublicIdentity }
  | { type: 'member_decision'; tableId: string; memberId: string; decision: 'accepted' | 'rejected' }
  | { type: 'start_session'; tableId: string; title: string }
  | { type: 'end_session'; tableId: string; advancementMode: AdvancementMode }
  | { type: 'trigger_midgame_leap'; tableId: string; characterId: string; clicheId?: string; reason?: string }
  | {
      type: 'perform_advancement_roll';
      tableId: string;
      advancementId: string;
      clicheId: string;
      newClicheName?: string; // If player opts to forego upgrading cliché to learn a New Cliché!
      inputMode: RollInputMode;
      physicalDice?: number[];
    }
  | { type: 'submit_roll'; tableId: string; roll: DiceRollPayload }
  | { type: 'reveal_roll'; tableId: string; sessionId: string; rollId: string }
  | { type: 'set_roll_gm_note'; tableId: string; sessionId: string; eventId: string; note: string }
  | { type: 'upsert_character'; tableId: string; character: CharacterSheet; silent?: boolean }
  | {
      type: 'player_play_update';
      tableId: string;
      characterId: string;
      cliches?: RisusCliche[];
      tools?: RisusTool[];
      circumstantialBonus?: number;
      auditSummary?: string; // Logged silently and privately to GM!
    }
  | { type: 'submit_proposal'; tableId: string; proposal: PendingSheetProposal }
  | { type: 'resolve_proposal'; tableId: string; proposalId: string; decision: 'approved' | 'rejected' }
  | {
      type: 'transfer_tool';
      tableId: string;
      fromCharacterId: string;
      toCharacterId: string;
      toolId: string;
      note?: string;
    }
  | { type: 'save_gm_notes'; tableId: string; notes: AdventureNote[] }
  | { type: 'save_npcs'; tableId: string; npcs: NpcRecord[] }
  | { type: 'save_conflict'; tableId: string; conflict: ConflictState }
  | { type: 'ping' };

export type WsServerMessage =
  | { type: 'connected'; hostInfo: { lanUrls: string[]; port: number } }
  | { type: 'table_state'; table: GameTable }
  | { type: 'join_pending'; tableCode: string; tableName: string }
  | { type: 'join_rejected'; tableCode: string; reason: string }
  | { type: 'notification'; message: string; tone?: 'info' | 'success' | 'warning' }
  | { type: 'error'; message: string }
  | { type: 'pong' };
