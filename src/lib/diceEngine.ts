import type {
  DiceRollPayload,
  RollInputMode,
  RollVisibility,
  UserRole,
} from '../types';

export interface RisusRollRequest {
  tableId: string;
  sessionId: string;
  rollerId: string;
  rollerName: string;
  rollerRole: UserRole;
  characterId?: string;
  characterName?: string;
  label: string;
  clicheIds: string[];
  toolNames: string[];
  diceCount: number; // Sum of selected clichés + selected tool bonuses + circumstantial bonus
  modifier: number;  // Optional flat numeric modifier (usually 0 in pure Risus)
  targetNumber?: number; // 0 or undefined = Opposed Contest / Combat
  inputMode: RollInputMode;
  visibility: RollVisibility;
  physicalDice?: number[];
  inappropriateCliche?: boolean;
}

function rollD6(): number {
  return Math.floor(Math.random() * 6) + 1;
}

export function executeRisusRoll(req: RisusRollRequest): DiceRollPayload {
  const id = `roll_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const timestamp = new Date().toISOString();

  const count = Math.max(1, req.diceCount);
  const rawDice =
    req.inputMode === 'physical' && req.physicalDice && req.physicalDice.length > 0
      ? [...req.physicalDice]
      : Array.from({ length: count }, () => rollD6());

  const sum = rawDice.reduce((a, b) => a + b, 0);
  const total = sum + req.modifier;
  const target = req.targetNumber;

  let outcomeLabel = `Total ${total}`;
  let outcomeTone: DiceRollPayload['outcomeTone'] = 'success';

  if (target !== undefined && target > 0) {
    if (total >= target) {
      outcomeLabel = req.inappropriateCliche
        ? `Sucesso Inadequado (Alvo ${target} — Dano Triplo!)`
        : `Sucesso (Alvo ${target})`;
      outcomeTone = req.inappropriateCliche ? 'crit_success' : 'success';
    } else {
      outcomeLabel = `Falha (Alvo ${target})`;
      outcomeTone = 'fail';
    }
  } else if (req.inappropriateCliche) {
    outcomeLabel = `Disputa: ${total} (Clichê Inadequado — 3 dados se vencer!)`;
    outcomeTone = 'partial';
  } else {
    outcomeLabel = `Disputa: Total ${total}`;
    outcomeTone = 'success';
  }

  const modSign = req.modifier > 0 ? ` +${req.modifier}` : req.modifier < 0 ? ` ${req.modifier}` : '';
  const targetSuffix = target && target > 0 ? ` vs Alvo ${target}` : '';

  return {
    id,
    tableId: req.tableId,
    sessionId: req.sessionId,
    rollerId: req.rollerId,
    rollerName: req.rollerName,
    rollerRole: req.rollerRole,
    characterId: req.characterId,
    characterName: req.characterName,
    systemId: 'risus',
    label: req.label,
    clicheIds: req.clicheIds,
    toolNames: req.toolNames,
    inappropriateCliche: req.inappropriateCliche,
    inputMode: req.inputMode,
    visibility: req.visibility,
    formula: `${rawDice.length}d6${modSign}${targetSuffix}`,
    rawDice,
    modifier: req.modifier,
    targetNumber: target && target > 0 ? target : undefined,
    total,
    outcomeLabel,
    outcomeTone,
    timestamp,
  };
}
