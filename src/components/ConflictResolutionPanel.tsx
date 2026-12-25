import React from 'react';
import {
  Dices,
  Minus,
  Plus,
  RotateCcw,
  Swords,
  Trash2,
  UserPlus,
  Users,
  Wrench,
  CopyPlus,
} from 'lucide-react';
import type {
  CharacterSheet,
  ConflictNpcInstance,
  ConflictState,
  NpcRecord,
  RisusCliche,
  RisusTool,
} from '../types';

interface ConflictResolutionPanelProps {
  conflict: ConflictState;
  characters: CharacterSheet[];
  npcs: NpcRecord[];
  onSaveConflict: (next: ConflictState) => void;
  onUpdateCharacterCliche: (character: CharacterSheet, clicheId: string, delta: number) => void;
  onRestoreCharacterCliches: (character: CharacterSheet) => void;
  onOpenRoll: (ctx: {
    characterId?: string;
    characterName: string;
    cliches: RisusCliche[];
    tools: RisusTool[];
    initialClicheId?: string;
  }) => void;
}

export const ConflictResolutionPanel: React.FC<ConflictResolutionPanelProps> = ({
  conflict,
  characters,
  npcs,
  onSaveConflict,
  onUpdateCharacterCliche,
  onRestoreCharacterCliches,
  onOpenRoll,
}) => {
  const activePcs = conflict.pcIds
    .map((id) => characters.find((c) => c.id === id))
    .filter((c): c is CharacterSheet => Boolean(c));

  const availablePcs = characters.filter((c) => !conflict.pcIds.includes(c.id));

  function addPc(charId: string) {
    if (conflict.pcIds.includes(charId)) return;
    onSaveConflict({ ...conflict, pcIds: [...conflict.pcIds, charId] });
  }

  function addAllPcs() {
    onSaveConflict({ ...conflict, pcIds: characters.map((c) => c.id) });
  }

  function removePc(charId: string) {
    onSaveConflict({ ...conflict, pcIds: conflict.pcIds.filter((id) => id !== charId) });
  }

  function spawnNpcInstance(template: NpcRecord) {
    const existingCount = conflict.npcInstances.filter(
      (inst) => inst.templateNpcId === template.id
    ).length;
    const newInst: ConflictNpcInstance = {
      instanceId: `inst_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      templateNpcId: template.id,
      label: `${template.name} #${existingCount + 1}`,
      // Deep copy clichés & tools so mutating this instance NEVER affects the NPC template!
      cliches: template.cliches.map((c) => ({ ...c, currentDice: c.maxDice })),
      tools: template.tools.map((t) => ({ ...t })),
    };
    onSaveConflict({
      ...conflict,
      npcInstances: [...conflict.npcInstances, newInst],
    });
  }

  function adjustInstanceCliche(instanceId: string, clicheId: string, delta: number) {
    onSaveConflict({
      ...conflict,
      npcInstances: conflict.npcInstances.map((inst) => {
        if (inst.instanceId !== instanceId) return inst;
        return {
          ...inst,
          cliches: inst.cliches.map((c) =>
            c.id === clicheId
              ? { ...c, currentDice: Math.max(0, Math.min(c.maxDice, c.currentDice + delta)) }
              : c
          ),
        };
      }),
    });
  }

  function restoreInstance(instanceId: string) {
    onSaveConflict({
      ...conflict,
      npcInstances: conflict.npcInstances.map((inst) =>
        inst.instanceId === instanceId
          ? { ...inst, cliches: inst.cliches.map((c) => ({ ...c, currentDice: c.maxDice })) }
          : inst
      ),
    });
  }

  function renameInstance(instanceId: string, label: string) {
    onSaveConflict({
      ...conflict,
      npcInstances: conflict.npcInstances.map((inst) =>
        inst.instanceId === instanceId ? { ...inst, label } : inst
      ),
    });
  }

  function removeInstance(instanceId: string) {
    onSaveConflict({
      ...conflict,
      npcInstances: conflict.npcInstances.filter((i) => i.instanceId !== instanceId),
    });
  }

  function resetConflict() {
    onSaveConflict({
      title: 'Conflito Atual',
      round: 1,
      pcIds: [],
      npcInstances: [],
    });
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Header & Round Controls */}
      <div className="rounded-2xl bg-[#10141d] border border-amber-500/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
          <Swords className="w-5 h-5 text-amber-400 shrink-0" />
          <input
            type="text"
            value={conflict.title}
            onChange={(e) => onSaveConflict({ ...conflict, title: e.target.value })}
            placeholder="Nome do Conflito (ex: Emboscada na Ponte)"
            className="bg-transparent text-sm font-bold text-white focus:outline-none border-b border-transparent focus:border-amber-500 flex-1 min-w-0"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 rounded-xl bg-[#0b0e14] border border-slate-700 px-2.5 py-1">
            <span className="text-[11px] text-slate-400">Rodada</span>
            <button
              type="button"
              onClick={() => onSaveConflict({ ...conflict, round: Math.max(1, conflict.round - 1) })}
              className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="font-mono text-sm font-black text-amber-400 w-6 text-center">
              {conflict.round}
            </span>
            <button
              type="button"
              onClick={() => onSaveConflict({ ...conflict, round: conflict.round + 1 })}
              className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 flex items-center justify-center"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={resetConflict}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-red-600/20 border border-slate-700 hover:border-red-500/40 text-slate-300 hover:text-red-300 text-xs font-semibold"
          >
            Limpar Cena
          </button>
        </div>
      </div>

      {/* Quick Pull Bar: Players & Reusable NPC Templates */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-sky-400 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> Puxar Jogadores (Tempo Real)
            </span>
            {availablePcs.length > 0 && (
              <button
                type="button"
                onClick={addAllPcs}
                className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold"
              >
                + Todos ({availablePcs.length})
              </button>
            )}
          </div>
          {availablePcs.length === 0 ? (
            <p className="text-[11px] text-slate-500">
              {characters.length === 0
                ? 'Nenhum jogador criou ficha ainda.'
                : 'Todos os jogadores já estão no conflito.'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {availablePcs.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => addPc(ch.id)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-sky-500/20 border border-slate-700 hover:border-sky-500/40 text-xs text-slate-200 flex items-center gap-1"
                >
                  <UserPlus className="w-3 h-3 text-sky-400" /> {ch.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3 space-y-2">
          <span className="text-[11px] font-bold uppercase text-amber-400 flex items-center gap-1">
            <CopyPlus className="w-3.5 h-3.5" /> Instanciar NPCs (Reutilizáveis)
          </span>
          {npcs.length === 0 ? (
            <p className="text-[11px] text-slate-500">
              Crie templates na aba <strong>NPCs</strong> para puxar múltiplas instâncias aqui.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {npcs.map((npc) => (
                <button
                  key={npc.id}
                  type="button"
                  onClick={() => spawnNpcInstance(npc)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-500/40 text-xs text-slate-200 flex items-center gap-1"
                  title="Clique quantas vezes quiser para criar várias instâncias independentes"
                >
                  <Plus className="w-3 h-3 text-amber-400" /> {npc.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Combatants Board: Live PCs & Independent NPC Instances */}
      <div className="flex-1 overflow-y-auto grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Column 1: Player Characters (Live Linked!) */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-sky-400">
            Jogadores no Conflito ({activePcs.length})
          </h4>
          {activePcs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
              Puxe jogadores acima para acompanhar e alterar seus Clichês ao vivo.
            </div>
          ) : (
            activePcs.map((ch) => {
              const isDefeated = ch.data.cliches.some((c) => c.currentDice === 0);
              const hasDamaged = ch.data.cliches.some((c) => c.currentDice < c.maxDice);
              return (
                <div
                  key={ch.id}
                  className={`rounded-xl border p-3.5 space-y-2.5 ${
                    isDefeated
                      ? 'bg-red-950/20 border-red-500/50'
                      : 'bg-[#12161f] border-sky-500/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-bold text-white truncate">{ch.name}</span>
                      <span className="text-[10px] text-slate-400">({ch.ownerName})</span>
                      {isDefeated && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 font-bold">
                          Derrotado!
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {hasDamaged && (
                        <button
                          type="button"
                          onClick={() => onRestoreCharacterCliches(ch)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300"
                          title="Recuperar todos os Clichês deste PJ"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removePc(ch.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800"
                        title="Remover do conflito"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Clichés (Live sync with Player Sheet!) */}
                  <div className="space-y-1.5">
                    {ch.data.cliches.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#0b0e14] border border-slate-800 px-2.5 py-1.5"
                      >
                        <span className="text-xs font-semibold text-slate-200 truncate">{c.name}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateCharacterCliche(ch, c.id, -1)}
                            className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-red-300 flex items-center justify-center"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span
                            className={`font-mono text-xs font-bold w-10 text-center ${
                              c.currentDice === 0 ? 'text-red-400' : 'text-amber-300'
                            }`}
                          >
                            {c.currentDice}/{c.maxDice}d
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateCharacterCliche(ch, c.id, 1)}
                            className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 flex items-center justify-center"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={c.currentDice <= 0}
                            onClick={() =>
                              onOpenRoll({
                                characterId: ch.id,
                                characterName: ch.name,
                                cliches: ch.data.cliches,
                                tools: ch.data.tools,
                                initialClicheId: c.id,
                              })
                            }
                            className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 text-amber-300 text-[11px] font-bold flex items-center gap-1"
                          >
                            <Dices className="w-3 h-3" /> Rolar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Tools summary */}
                  {ch.data.tools.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5 text-[11px]">
                      <Wrench className="w-3 h-3 text-slate-500 shrink-0" />
                      {ch.data.tools.map((t) => (
                        <span
                          key={t.id}
                          className="px-2 py-0.5 rounded bg-[#0b0e14] border border-slate-800 text-slate-300"
                        >
                          {t.name}{' '}
                          {t.bonus > 0 && <strong className="text-amber-300 font-mono">+{t.bonus}d</strong>}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Column 2: Independent NPC Instances */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Instâncias de NPCs ({conflict.npcInstances.length})
          </h4>
          {conflict.npcInstances.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
              Clique em um template de NPC acima para criar quantas instâncias independentes precisar (ex: Goblin #1, #2, #3).
            </div>
          ) : (
            conflict.npcInstances.map((inst) => {
              const isDefeated = inst.cliches.some((c) => c.currentDice === 0);
              const hasDamaged = inst.cliches.some((c) => c.currentDice < c.maxDice);
              return (
                <div
                  key={inst.instanceId}
                  className={`rounded-xl border p-3.5 space-y-2.5 ${
                    isDefeated
                      ? 'bg-red-950/20 border-red-500/50'
                      : 'bg-[#12161f] border-amber-500/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <input
                        type="text"
                        value={inst.label}
                        onChange={(e) => renameInstance(inst.instanceId, e.target.value)}
                        className="bg-transparent text-sm font-bold text-white focus:outline-none border-b border-transparent focus:border-amber-500 truncate flex-1"
                      />
                      {isDefeated && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 font-bold shrink-0">
                          Derrotado!
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {hasDamaged && (
                        <button
                          type="button"
                          onClick={() => restoreInstance(inst.instanceId)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300"
                          title="Restaurar dados desta instância"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeInstance(inst.instanceId)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800"
                        title="Remover instância"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Independent Clichés */}
                  <div className="space-y-1.5">
                    {inst.cliches.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#0b0e14] border border-slate-800 px-2.5 py-1.5"
                      >
                        <span className="text-xs font-semibold text-slate-200 truncate">{c.name}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => adjustInstanceCliche(inst.instanceId, c.id, -1)}
                            className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-red-300 flex items-center justify-center"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span
                            className={`font-mono text-xs font-bold w-10 text-center ${
                              c.currentDice === 0 ? 'text-red-400' : 'text-amber-300'
                            }`}
                          >
                            {c.currentDice}/{c.maxDice}d
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustInstanceCliche(inst.instanceId, c.id, 1)}
                            className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 flex items-center justify-center"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={c.currentDice <= 0}
                            onClick={() =>
                              onOpenRoll({
                                characterName: inst.label,
                                cliches: inst.cliches,
                                tools: inst.tools,
                                initialClicheId: c.id,
                              })
                            }
                            className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 text-amber-300 text-[11px] font-bold flex items-center gap-1"
                          >
                            <Dices className="w-3 h-3" /> Rolar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Tools summary */}
                  {inst.tools.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5 text-[11px]">
                      <Wrench className="w-3 h-3 text-slate-500 shrink-0" />
                      {inst.tools.map((t) => (
                        <span
                          key={t.id}
                          className="px-2 py-0.5 rounded bg-[#0b0e14] border border-slate-800 text-slate-300"
                        >
                          {t.name}{' '}
                          {t.bonus > 0 && <strong className="text-amber-300 font-mono">+{t.bonus}d</strong>}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
