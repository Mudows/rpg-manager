import React, { useState } from 'react';
import { Award, Dices, Hand, PlusCircle, Sparkles, Trash2, X } from 'lucide-react';
import type { CharacterSheet, PendingAdvancement, RollInputMode } from '../types';

interface AdvancementModalProps {
  character: CharacterSheet;
  advancements: PendingAdvancement[];
  onPerformRoll: (params: {
    advancementId: string;
    clicheId: string;
    newClicheName?: string;
    inputMode: RollInputMode;
    physicalDice?: number[];
  }) => void;
  onClose: () => void;
}

export const AdvancementModal: React.FC<AdvancementModalProps> = ({
  character,
  advancements,
  onPerformRoll,
  onClose,
}) => {
  const activeAdvs = advancements.filter((a) => !a.resolved && a.characterId === character.id);
  const [inputMode, setInputMode] = useState<RollInputMode>('digital');
  const [selectedClicheByAdv, setSelectedClicheByAdv] = useState<Record<string, string>>({});
  const [learnNewByAdv, setLearnNewByAdv] = useState<Record<string, boolean>>({});
  const [newClicheNameByAdv, setNewClicheNameByAdv] = useState<Record<string, string>>({});
  const [physicalDiceByAdv, setPhysicalDiceByAdv] = useState<Record<string, number[]>>({});

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#141821] border border-emerald-500/40 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#10131b]">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="text-sm font-bold text-white">Evolução de Personagem — Risus</h2>
              <p className="text-[11px] text-slate-400">
                Role o valor inteiro do Clichê: se TODOS os dados caírem pares (2, 4, 6), ganha +1d permanente (máx. 6)!
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Physical vs Digital toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0b0e14] border border-slate-800">
            <button
              type="button"
              onClick={() => setInputMode('digital')}
              className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                inputMode === 'digital' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
              }`}
            >
              <Dices className="w-3.5 h-3.5" /> Rolar no App
            </button>
            <button
              type="button"
              onClick={() => setInputMode('physical')}
              className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                inputMode === 'physical' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
              }`}
            >
              <Hand className="w-3.5 h-3.5" /> Informar Dados Físicos
            </button>
          </div>

          {activeAdvs.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              Nenhuma evolução pendente no momento. O Narrador libera evoluções ao encerrar a sessão ou via Mid-Game Leap!
            </div>
          ) : (
            activeAdvs.map((adv) => {
              const remainingCliches = character.data.cliches.filter(
                (c) => adv.eligibleClicheIds.includes(c.id) && !adv.rolledClicheIds.includes(c.id)
              );
              const chosenId = selectedClicheByAdv[adv.id] || remainingCliches[0]?.id || '';
              const chosenCliche = remainingCliches.find((c) => c.id === chosenId) || remainingCliches[0];
              const wantsNew = Boolean(learnNewByAdv[adv.id]);
              const newName = newClicheNameByAdv[adv.id] || '';
              const physDice = physicalDiceByAdv[adv.id] || [];

              const modeBadge =
                adv.mode === 'midgame_leap'
                  ? 'Mid-Game Leap (Salto em Jogo!)'
                  : adv.mode === 'long_haul'
                  ? 'Evolução Parcial (Long-Haul Variant — 1 Clichê)'
                  : `Evolução Completa (${adv.remainingPicks} rolagem(ns) restante(s))`;

              return (
                <div
                  key={adv.id}
                  className="rounded-2xl bg-[#0e121a] border border-emerald-500/35 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" /> {modeBadge}
                    </span>
                  </div>

                  {/* Eligible Clichés Picker */}
                  <div className="space-y-1.5">
                    <label className="block text-[11px] text-slate-400">
                      Escolha o Clichê para testar evolução:
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {remainingCliches.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedClicheByAdv((p) => ({ ...p, [adv.id]: c.id }));
                            setPhysicalDiceByAdv((p) => ({ ...p, [adv.id]: [] }));
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                            chosenCliche?.id === c.id
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-[#0b0e14] border-slate-700 text-slate-300'
                          }`}
                        >
                          {c.name} <span className="font-mono text-amber-300">({c.maxDice}d6)</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Adding New Clichés option */}
                  <div className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3 space-y-2">
                    <label className="flex items-center gap-2 text-xs text-amber-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wantsNew}
                        onChange={(e) =>
                          setLearnNewByAdv((p) => ({ ...p, [adv.id]: e.target.checked }))
                        }
                        className="accent-amber-500"
                      />
                      <PlusCircle className="w-3.5 h-3.5" /> Desistir de evoluir este Clichê para aprender um Novo Clichê
                    </label>
                    {wantsNew && (
                      <input
                        type="text"
                        value={newName}
                        onChange={(e) =>
                          setNewClicheNameByAdv((p) => ({ ...p, [adv.id]: e.target.value }))
                        }
                        placeholder="Nome do Novo Clichê a aprender (ex: Navegador de Dirigíveis)..."
                        className="w-full rounded-lg bg-[#141821] border border-amber-500/40 px-3 py-1.5 text-xs text-white"
                      />
                    )}
                  </div>

                  {/* Physical dice entry for advancement */}
                  {inputMode === 'physical' && chosenCliche && (
                    <div className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-300">
                        <span>
                          Informe os <strong>{chosenCliche.maxDice}d6</strong> físicos ({physDice.length}/{chosenCliche.maxDice}):
                        </span>
                        {physDice.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setPhysicalDiceByAdv((p) => ({ ...p, [adv.id]: [] }))}
                            className="text-[11px] text-red-400 flex items-center gap-1"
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
                            disabled={physDice.length >= chosenCliche.maxDice}
                            onClick={() =>
                              setPhysicalDiceByAdv((p) => ({
                                ...p,
                                [adv.id]: [...(p[adv.id] || []), face],
                              }))
                            }
                            className={`py-2 rounded-lg text-sm font-mono font-bold disabled:opacity-40 ${
                              face % 2 === 0
                                ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {face}
                          </button>
                        ))}
                      </div>
                      {physDice.length > 0 && (
                        <div className="flex gap-1.5">
                          {physDice.map((d, i) => (
                            <span
                              key={i}
                              className={`px-2 py-0.5 rounded font-mono text-xs font-bold ${
                                d % 2 === 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                              }`}
                            >
                              {d}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={
                      !chosenCliche ||
                      (wantsNew && !newName.trim()) ||
                      (inputMode === 'physical' && physDice.length !== chosenCliche.maxDice)
                    }
                    onClick={() => {
                      if (!chosenCliche) return;
                      onPerformRoll({
                        advancementId: adv.id,
                        clicheId: chosenCliche.id,
                        newClicheName: wantsNew ? newName.trim() : undefined,
                        inputMode,
                        physicalDice: inputMode === 'physical' ? physDice : undefined,
                      });
                      setPhysicalDiceByAdv((p) => ({ ...p, [adv.id]: [] }));
                      setNewClicheNameByAdv((p) => ({ ...p, [adv.id]: '' }));
                      setLearnNewByAdv((p) => ({ ...p, [adv.id]: false }));
                    }}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Dices className="w-4 h-4" />
                    {chosenCliche
                      ? `Testar Evolução de "${chosenCliche.name}" (${chosenCliche.maxDice}d6)`
                      : 'Selecione um Clichê'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
