import React, { useMemo, useState } from 'react';
import { Dices, Eye, EyeOff, Hand, ShieldAlert, X, Trash2, Flame, Wrench, AlertTriangle } from 'lucide-react';
import type {
  DiceRollPayload,
  RisusCliche,
  RisusTool,
  RollInputMode,
  RollVisibility,
  UserRole,
} from '../types';
import { executeRisusRoll } from '../lib/diceEngine';

interface HybridDiceModalProps {
  tableId: string;
  sessionId: string | null;
  rollerId: string;
  rollerName: string;
  rollerRole: UserRole;
  characterId?: string;
  characterName?: string;
  cliches?: RisusCliche[];
  tools?: RisusTool[];
  defaultCircumstantial?: number;
  initialClicheId?: string;
  onRollSubmitted: (roll: DiceRollPayload) => void;
  onClose: () => void;
}

export const HybridDiceModal: React.FC<HybridDiceModalProps> = ({
  tableId,
  sessionId,
  rollerId,
  rollerName,
  rollerRole,
  characterId,
  characterName,
  cliches = [],
  tools = [],
  defaultCircumstantial = 0,
  initialClicheId,
  onRollSubmitted,
  onClose,
}) => {
  const [inputMode, setInputMode] = useState<RollInputMode>('physical');
  const [selectedClicheIds, setSelectedClicheIds] = useState<string[]>(() => {
    if (initialClicheId) return [initialClicheId];
    return cliches[0] ? [cliches[0].id] : [];
  });
  const [selectedToolIds, setSelectedToolIds] = useState<string[]>([]);
  const [withoutToolPenalty, setWithoutToolPenalty] = useState(false);
  const [circumstantial, setCircumstantial] = useState(defaultCircumstantial);
  const [freeDiceCount, setFreeDiceCount] = useState(3);
  const [customLabel, setCustomLabel] = useState('');
  const [targetNumber, setTargetNumber] = useState<number>(0); // 0 = Disputa/Combate
  const [inappropriateCliche, setInappropriateCliche] = useState(false);
  const [visibility, setVisibility] = useState<RollVisibility>('public');
  const [physicalDice, setPhysicalDice] = useState<number[]>([]);
  const [lastPreview, setLastPreview] = useState<DiceRollPayload | null>(null);

  const hasSheetCliches = cliches.length > 0;

  const selectedCliches = useMemo(
    () => cliches.filter((c) => selectedClicheIds.includes(c.id)),
    [cliches, selectedClicheIds]
  );

  const selectedTools = useMemo(
    () => tools.filter((t) => selectedToolIds.includes(t.id)),
    [tools, selectedToolIds]
  );

  const computedDiceCount = useMemo(() => {
    if (!hasSheetCliches) return Math.max(1, freeDiceCount + circumstantial);
    let base = selectedCliches.reduce((acc, c) => acc + c.currentDice, 0);
    if (withoutToolPenalty && base > 0) {
      base = Math.ceil(base / 2);
    }
    const toolBonus = selectedTools.reduce((acc, t) => acc + (Number(t.bonus) || 0), 0);
    return Math.max(1, base + toolBonus + circumstantial);
  }, [hasSheetCliches, selectedCliches, selectedTools, withoutToolPenalty, circumstantial, freeDiceCount]);

  const computedLabel = useMemo(() => {
    if (customLabel.trim()) return customLabel.trim();
    if (!hasSheetCliches) return 'Teste Livre';
    const cNames = selectedCliches.map((c) => c.name).join(' + ');
    const tNames = selectedTools.map((t) => t.name).join(', ');
    if (!cNames) return 'Teste Risus';
    return tNames ? `${cNames} [${tNames}]` : cNames;
  }, [customLabel, hasSheetCliches, selectedCliches, selectedTools]);

  function toggleCliche(id: string) {
    setSelectedClicheIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setPhysicalDice([]);
  }

  function toggleTool(id: string) {
    setSelectedToolIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setPhysicalDice([]);
  }

  function handleExecute() {
    if (inputMode === 'physical' && physicalDice.length === 0) return;

    const payload = executeRisusRoll({
      tableId,
      sessionId: sessionId || 'offline-practice',
      rollerId,
      rollerName,
      rollerRole,
      characterId,
      characterName,
      label: computedLabel,
      clicheIds: selectedClicheIds,
      toolNames: selectedTools.map((t) => t.name),
      diceCount: computedDiceCount,
      modifier: 0,
      targetNumber: targetNumber > 0 ? targetNumber : undefined,
      inputMode,
      visibility,
      physicalDice: inputMode === 'physical' ? physicalDice : undefined,
      inappropriateCliche,
    });

    setLastPreview(payload);
    onRollSubmitted(payload);
    if (inputMode === 'digital') {
      onClose();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#141821] border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#10131b]">
          <div className="flex items-center gap-2">
            <Dices className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-white">Rolador Risus (d6)</h2>
              <p className="text-[11px] text-slate-400">
                {characterName ? `Ficha: ${characterName}` : 'Rolagem do Narrador'} •{' '}
                {sessionId ? 'Sessão Ativa' : 'Modo Treino'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0b0e14] border border-slate-800">
            <button
              type="button"
              onClick={() => setInputMode('physical')}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all ${
                inputMode === 'physical'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Hand className="w-4 h-4" /> Dado Físico na Mesa
            </button>
            <button
              type="button"
              onClick={() => setInputMode('digital')}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold transition-all ${
                inputMode === 'digital'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Dices className="w-4 h-4" /> Rolar no App
            </button>
          </div>

          {/* 1. Select Cliché(s) directly from Sheet! */}
          {hasSheetCliches ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  1. Selecione o(s) Clichê(s)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {cliches.map((c) => {
                    const active = selectedClicheIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={c.currentDice <= 0}
                        onClick={() => toggleCliche(c.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all disabled:opacity-40 ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200 ring-1 ring-amber-400/50'
                            : 'bg-[#0b0e14] border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {c.name}{' '}
                        <span className="font-mono font-bold text-amber-300 ml-1">({c.currentDice}d)</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Select Tool(s) directly from Sheet! */}
              {tools.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Wrench className="w-3 h-3 text-amber-400" /> 2. Selecione Ferramenta(s) (Opcional)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {tools.map((t) => {
                      const active = selectedToolIds.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleTool(t.id)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-[#0b0e14] border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {t.name}{' '}
                          <span className="font-mono font-bold text-amber-400">
                            {t.bonus > 0 ? `+${t.bonus}d` : '+0'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Modifiers Row: Without Tool Penalty + Circumstantial + Computed Total */}
              <div className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <label className="flex items-center gap-1.5 text-xs text-orange-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={withoutToolPenalty}
                      onChange={(e) => setWithoutToolPenalty(e.target.checked)}
                      className="accent-orange-500"
                    />
                    <AlertTriangle className="w-3.5 h-3.5" /> Sem Ferramenta do Ofício (½ dados)
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-amber-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inappropriateCliche}
                      onChange={(e) => setInappropriateCliche(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <Flame className="w-3.5 h-3.5" /> Clichê Inadequado (dano triplo se vencer!)
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">Circunstancial</div>
                    <input
                      type="number"
                      value={circumstantial}
                      onChange={(e) => setCircumstantial(Number(e.target.value))}
                      className="w-14 rounded-lg bg-slate-900 border border-slate-700 py-1 text-center font-mono text-xs font-bold text-white"
                    />
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-center">
                    <div className="text-[10px] text-amber-300 font-bold uppercase">Parada</div>
                    <div className="text-lg font-black font-mono text-amber-300">{computedDiceCount}d6</div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Ação / Teste</label>
                <input
                  type="text"
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder="Ex: Horda de Goblins"
                  className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Dados (d6)</label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={freeDiceCount}
                  onChange={(e) => setFreeDiceCount(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-2 text-sm font-mono font-bold text-emerald-300 text-center"
                />
              </div>
            </div>
          )}

          {/* Target Number Presets */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-slate-400 mr-1">Alvo:</span>
            {[
              { label: 'Disputa', v: 0 },
              { label: 'Moleza 5', v: 5 },
              { label: 'Pro 10', v: 10 },
              { label: 'Heroico 15', v: 15 },
              { label: 'Mestre 20', v: 20 },
              { label: 'Épico 30', v: 30 },
            ].map((p) => (
              <button
                key={p.v}
                type="button"
                onClick={() => setTargetNumber(p.v)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                  targetNumber === p.v
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Physical d6 Tap Pad */}
          {inputMode === 'physical' && (
            <div className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  Toque nos resultados físicos dos d6 ({physicalDice.length} / {computedDiceCount} dado(s)):
                </span>
                {physicalDice.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPhysicalDice([])}
                    className="text-[11px] text-red-400 hover:text-red-300 flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Limpar
                  </button>
                )}
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {[1, 2, 3, 4, 5, 6].map((face) => (
                  <button
                    key={face}
                    type="button"
                    onClick={() => setPhysicalDice((prev) => [...prev, face])}
                    className="py-2.5 rounded-lg text-sm font-mono font-bold bg-slate-800/90 text-slate-100 hover:bg-amber-500 hover:text-slate-950 transition-all active:scale-95"
                  >
                    {face}
                  </button>
                ))}
              </div>

              {physicalDice.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {physicalDice.map((d, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 text-xs font-mono font-bold"
                    >
                      {d}
                    </span>
                  ))}
                  <span className="text-xs text-slate-400 ml-auto font-mono">
                    Soma: <strong className="text-emerald-300">{physicalDice.reduce((a, b) => a + b, 0)}</strong>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Visibility Controls */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setVisibility('public')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium border transition-colors ${
                visibility === 'public'
                  ? 'bg-slate-800 border-amber-500/60 text-amber-300'
                  : 'bg-[#0b0e14] border-slate-800 text-slate-400'
              }`}
            >
              <Eye className="w-3.5 h-3.5" /> Pública
            </button>

            {rollerRole === 'gm' ? (
              <button
                type="button"
                onClick={() => setVisibility('gm_secret')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium border transition-colors ${
                  visibility === 'gm_secret'
                    ? 'bg-purple-500/15 border-purple-500/60 text-purple-300'
                    : 'bg-[#0b0e14] border-slate-800 text-slate-400'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" /> Secreta do Narrador
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setVisibility('player_blind')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium border transition-colors ${
                  visibility === 'player_blind'
                    ? 'bg-indigo-500/15 border-indigo-500/60 text-indigo-300'
                    : 'bg-[#0b0e14] border-slate-800 text-slate-400'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" /> Cega (Só Narrador)
              </button>
            )}
          </div>

          {lastPreview && (
            <div className="rounded-xl bg-[#0d111a] border border-emerald-500/40 p-3.5 text-center space-y-1">
              <div className="text-[11px] text-slate-400">
                {lastPreview.visibility === 'player_blind' && rollerRole === 'player'
                  ? 'Rolagem Cega enviada com sucesso ao Narrador!'
                  : `${lastPreview.formula} • Dados: [${lastPreview.rawDice.join(', ')}]`}
              </div>
              {!(lastPreview.visibility === 'player_blind' && rollerRole === 'player') && (
                <>
                  <div className="text-2xl font-black text-emerald-400 font-mono">{lastPreview.total}</div>
                  <div className="text-xs font-semibold text-slate-200">{lastPreview.outcomeLabel}</div>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleExecute}
            disabled={(hasSheetCliches && selectedClicheIds.length === 0) || (inputMode === 'physical' && physicalDice.length === 0)}
            className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold py-3 text-sm transition-colors shadow-lg shadow-amber-500/20"
          >
            {inputMode === 'physical'
              ? `Registrar ${physicalDice.length || computedDiceCount}d6 Físico no Log`
              : `Rolar ${computedDiceCount}d6 e Transmitir`}
          </button>
        </div>
      </div>
    </div>
  );
};
