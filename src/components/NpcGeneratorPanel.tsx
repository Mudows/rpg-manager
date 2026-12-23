import React, { useState } from 'react';
import { Shuffle, Trash2, Users, Dices, Edit3 } from 'lucide-react';
import type { AdventureNote, CampaignSetting, NpcRecord } from '../types';
import { getSettingDef } from '../systems/risus';
import { generateSettingAwareNpc } from '../lib/risusGenerator';

interface NpcGeneratorPanelProps {
  tableId: string;
  setting: CampaignSetting;
  gmNotes: AdventureNote[];
  npcs: NpcRecord[];
  onSaveNpcs: (npcs: NpcRecord[]) => void;
  onRollForNpc?: (npc: NpcRecord) => void;
}

export const NpcGeneratorPanel: React.FC<NpcGeneratorPanelProps> = ({
  tableId,
  setting,
  gmNotes,
  npcs,
  onSaveNpcs,
  onRollForNpc,
}) => {
  const settingDef = getSettingDef(setting);
  const [mode, setMode] = useState<'random' | 'manual'>('random');
  const [customName, setCustomName] = useState('');
  const [totalDice, setTotalDice] = useState(8);
  const [description, setDescription] = useState('');
  const [manualCliches, setManualCliches] = useState('');
  const [manualTools, setManualTools] = useState('');

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'manual') {
      if (!customName.trim()) return;
      const parsedCliches = manualCliches
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((raw, idx) => {
          const m = raw.match(/^(.*?)\s*\(?(\d+)\s*d?\)?$/i);
          const name = m ? m[1].trim() : raw;
          const dice = m ? Math.max(1, Math.min(6, Number(m[2]))) : 3;
          return {
            id: `cl_${Date.now()}_${idx}`,
            name,
            maxDice: dice,
            currentDice: dice,
            primary: idx === 0,
          };
        });

      const parsedTools = manualTools
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((raw, idx) => {
          const m = raw.match(/^(.*?)\s*\+?(\d+)\s*d?\)?$/i);
          return {
            id: `tool_${Date.now()}_${idx}`,
            name: m ? m[1].replace(/\($/, '').trim() : raw,
            bonus: m ? Number(m[2]) : 0,
          };
        });

      const manualNpc: NpcRecord = {
        id: `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tableId,
        systemId: 'risus',
        name: customName.trim(),
        description: description.trim() || `NPC de ${settingDef.label}.`,
        cliches:
          parsedCliches.length > 0
            ? parsedCliches
            : [{ id: `cl_${Date.now()}`, name: 'Figurante', maxDice: 3, currentDice: 3, primary: true }],
        tools: parsedTools,
        quirk: '-',
        motivation: '-',
        notes: '',
        createdAt: new Date().toISOString(),
      };
      onSaveNpcs([manualNpc, ...npcs]);
      setCustomName('');
      setDescription('');
      setManualCliches('');
      setManualTools('');
      return;
    }

    const npc = generateSettingAwareNpc({
      tableId,
      setting,
      customName: customName.trim() || undefined,
      totalDice,
      gmNotes,
    });
    onSaveNpcs([npc, ...npcs]);
    setCustomName('');
  }

  function handleDelete(id: string) {
    onSaveNpcs(npcs.filter((n) => n.id !== id));
  }

  return (
    <div className="flex flex-col h-full gap-4">
      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-[#10141d] border border-slate-800 p-3.5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              NPCs Risus — {settingDef.label}
            </h3>
          </div>
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0b0e14] border border-slate-800">
            <button
              type="button"
              onClick={() => setMode('random')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                mode === 'random' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Shuffle className="w-3 h-3" /> Aleatório
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                mode === 'manual' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Edit3 className="w-3 h-3" /> Manual
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="sm:col-span-2">
            <input
              type="text"
              required={mode === 'manual'}
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={mode === 'manual' ? 'Nome do NPC (obrigatório)' : 'Nome (opcional — vazio = aleatório do cenário)'}
              className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
          {mode === 'random' && (
            <select
              value={totalDice}
              onChange={(e) => setTotalDice(Number(e.target.value))}
              className="rounded-xl bg-[#0b0e14] border border-slate-700 px-2.5 py-2 text-xs text-amber-300 font-semibold"
            >
              <option value={6}>Figurante (6d)</option>
              <option value={8}>Comum (8d)</option>
              <option value={10}>Protagonista (10d)</option>
              <option value={12}>Chefe / Rival (12d)</option>
            </select>
          )}
        </div>

        {mode === 'manual' && (
          <div className="space-y-2">
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrição breve do NPC..."
              className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-1.5 text-xs text-white"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={manualCliches}
                onChange={(e) => setManualCliches(e.target.value)}
                placeholder="Clichês (ex: Guarda 3, Apostador 2)"
                className="rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={manualTools}
                onChange={(e) => setManualTools(e.target.value)}
                placeholder="Ferramentas (ex: Espada +1, Lanterna 0)"
                className="rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-1.5 text-xs text-white"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5"
        >
          {mode === 'random' ? (
            <>
              <Shuffle className="w-3.5 h-3.5" /> Gerar NPC Coerente com {settingDef.label} ({totalDice}d)
            </>
          ) : (
            <>
              <Edit3 className="w-3.5 h-3.5" /> Salvar NPC Manual
            </>
          )}
        </button>
      </form>

      {/* Saved NPCs */}
      <div className="flex-1 overflow-y-auto space-y-3">
        {npcs.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-500">
            Nenhum NPC criado nesta mesa ainda. Cite NPCs nas suas notas digitando <code className="text-sky-300">@</code>!
          </div>
        ) : (
          npcs.map((npc) => (
            <div
              key={npc.id}
              className="rounded-xl bg-[#12161f] border border-slate-800 p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-white">{npc.name}</h4>
                  <p className="text-xs text-slate-300 mt-0.5">{npc.description}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {onRollForNpc && (
                    <button
                      type="button"
                      onClick={() => onRollForNpc(npc)}
                      className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300"
                      title="Rolar selecionando Clichê e Ferramenta deste NPC"
                    >
                      <Dices className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(npc.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {npc.cliches.map((c) => (
                  <span
                    key={c.id}
                    className="px-2 py-1 rounded-lg bg-[#0b0e14] border border-slate-800 text-[11px]"
                  >
                    <span className="text-slate-200 font-semibold">{c.name}</span>{' '}
                    <strong className="text-amber-300 font-mono">({c.currentDice}d)</strong>
                  </span>
                ))}
              </div>

              {npc.tools.length > 0 && (
                <div className="text-[11px] text-slate-300">
                  <span className="text-slate-500 font-semibold">Ferramentas:</span>{' '}
                  {npc.tools.map((t) => `${t.name} (+${t.bonus}d)`).join(', ')}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
