import React, { useMemo, useState } from 'react';
import {
  Shuffle,
  Trash2,
  Users,
  Dices,
  Edit3,
  Plus,
  Minus,
  Check,
  X,
  Wrench,
  Clock,
  GitBranch,
  ExternalLink,
} from 'lucide-react';
import type {
  AdventureNote,
  CampaignSetting,
  NpcManualRelation,
  NpcRecord,
  RisusCliche,
  RisusTool,
} from '../types';
import { getSettingDef } from '../systems/risus';
import { generateSettingAwareNpc } from '../lib/risusGenerator';
import {
  RELATION_PRESETS,
  extractWorldGraph,
  getEventsForNpc,
  getRelationsForNpc,
} from '../lib/worldGraph';
import { FamilyTreeQuickModal } from './FamilyTreePanel';

interface NpcGeneratorPanelProps {
  tableId: string;
  setting: CampaignSetting;
  gmNotes: AdventureNote[];
  npcs: NpcRecord[];
  onSaveNpcs: (npcs: NpcRecord[]) => void;
  onRollForNpc?: (npc: NpcRecord) => void;
  onOpenNote?: (noteId: string) => void;
  gridColumns?: 'full' | 'split';
}

export const NpcGeneratorPanel: React.FC<NpcGeneratorPanelProps> = ({
  tableId,
  setting,
  gmNotes,
  npcs,
  onSaveNpcs,
  onRollForNpc,
  onOpenNote,
  gridColumns = 'split',
}) => {
  const settingDef = getSettingDef(setting);
  const worldGraph = useMemo(() => extractWorldGraph(gmNotes, npcs), [gmNotes, npcs]);
  const [quickTreePersonName, setQuickTreePersonName] = useState<string | null>(null);
  const [mode, setMode] = useState<'random' | 'manual'>('random');
  const [customName, setCustomName] = useState('');
  const [totalDice, setTotalDice] = useState(8);
  const [description, setDescription] = useState('');
  const [manualCliches, setManualCliches] = useState('');
  const [manualTools, setManualTools] = useState('');

  // Quick add manual relation directly from an NPC card (hybrid workflow)
  const [addingRelForNpcId, setAddingRelForNpcId] = useState<string | null>(null);
  const [quickRelLabel, setQuickRelLabel] = useState('aliado de');
  const [quickRelTarget, setQuickRelTarget] = useState('');

  function handleAddManualRelation(npcId: string, e: React.FormEvent) {
    e.preventDefault();
    if (!quickRelLabel.trim() || !quickRelTarget.trim()) return;
    const matched = npcs.find(
      (n) => n.name.trim().toLowerCase() === quickRelTarget.trim().toLowerCase()
    );
    const newRel: NpcManualRelation = {
      id: `mrel_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      targetNpcId: matched?.id,
      targetName: matched?.name || quickRelTarget.trim(),
      label: quickRelLabel.trim(),
    };
    onSaveNpcs(
      npcs.map((n) =>
        n.id === npcId
          ? { ...n, manualRelations: [...(n.manualRelations || []), newRel] }
          : n
      )
    );
    setQuickRelTarget('');
    setAddingRelForNpcId(null);
  }

  function handleRemoveManualRelation(ownerNpcId: string, manualRelationId: string) {
    onSaveNpcs(
      npcs.map((n) =>
        n.id === ownerNpcId
          ? {
              ...n,
              manualRelations: (n.manualRelations || []).filter((r) => r.id !== manualRelationId),
            }
          : n
      )
    );
  }

  // Inline NPC Template Editor state
  const [editingNpcId, setEditingNpcId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<NpcRecord | null>(null);
  const [newEditClicheName, setNewEditClicheName] = useState('');
  const [newEditClicheDice, setNewEditClicheDice] = useState(3);
  const [newEditToolName, setNewEditToolName] = useState('');
  const [newEditToolBonus, setNewEditToolBonus] = useState(1);

  function startEditing(npc: NpcRecord) {
    setEditingNpcId(npc.id);
    setEditDraft(JSON.parse(JSON.stringify(npc)) as NpcRecord);
    setNewEditClicheName('');
    setNewEditToolName('');
  }

  function saveEdit() {
    if (!editDraft) return;
    onSaveNpcs(npcs.map((n) => (n.id === editDraft.id ? editDraft : n)));
    setEditingNpcId(null);
    setEditDraft(null);
  }

  function adjustTemplateCliche(npcId: string, clicheId: string, delta: number) {
    onSaveNpcs(
      npcs.map((n) => {
        if (n.id !== npcId) return n;
        return {
          ...n,
          cliches: n.cliches.map((c) => {
            if (c.id !== clicheId) return c;
            const nextMax = Math.max(1, Math.min(6, c.maxDice + delta));
            return { ...c, maxDice: nextMax, currentDice: nextMax };
          }),
        };
      })
    );
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'manual') {
      if (!customName.trim()) return;
      const parsedCliches: RisusCliche[] = manualCliches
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

      const parsedTools: RisusTool[] = manualTools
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
    if (editingNpcId === id) {
      setEditingNpcId(null);
      setEditDraft(null);
    }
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
              Templates de NPCs Risus — {settingDef.label}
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
                placeholder="Clichês (ex: Goblin 3, Arqueiro 2)"
                className="rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={manualTools}
                onChange={(e) => setManualTools(e.target.value)}
                placeholder="Ferramentas (ex: Arco Curto +1, Adaga 0)"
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

      {/* Saved NPCs (Responsive 3-column grid on PC/laptop) */}
      <div className="flex-1 overflow-y-auto">
        {npcs.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-500">
            Nenhum NPC criado nesta mesa ainda. Crie templates aqui para reutilizá-los na aba <strong>Conflitos</strong>!
          </div>
        ) : (
          <div
            className={`grid gap-3 items-start ${
              gridColumns === 'full'
                ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
            }`}
          >
            {npcs.map((npc) => {
              const isEditing = editingNpcId === npc.id && editDraft;

              if (isEditing && editDraft) {
                return (
                  <div
                    key={npc.id}
                    className="md:col-span-2 rounded-xl bg-[#12161f] border border-amber-500/50 p-4 space-y-3"
                  >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase text-amber-400">Editando Template de NPC</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNpcId(null);
                          setEditDraft(null);
                        }}
                        className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editDraft.name}
                      onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                      placeholder="Nome do NPC"
                      className="w-full rounded-lg bg-[#0b0e14] border border-slate-700 px-3 py-1.5 text-sm font-bold text-white"
                    />
                    <textarea
                      rows={2}
                      value={editDraft.description}
                      onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })}
                      placeholder="Descrição..."
                      className="w-full rounded-lg bg-[#0b0e14] border border-slate-700 px-3 py-1.5 text-xs text-slate-200"
                    />
                  </div>

                  {/* Edit Clichés */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase text-slate-400">Clichês</div>
                    {editDraft.cliches.map((c) => (
                      <div key={c.id} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={c.name}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              cliches: editDraft.cliches.map((x) =>
                                x.id === c.id ? { ...x, name: e.target.value } : x
                              ),
                            })
                          }
                          className="flex-1 rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditDraft({
                              ...editDraft,
                              cliches: editDraft.cliches.map((x) =>
                                x.id === c.id
                                  ? {
                                      ...x,
                                      maxDice: Math.max(1, x.maxDice - 1),
                                      currentDice: Math.max(1, x.maxDice - 1),
                                    }
                                  : x
                              ),
                            })
                          }
                          className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-red-300 flex items-center justify-center"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs font-bold text-amber-300">
                          {c.maxDice}d
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditDraft({
                              ...editDraft,
                              cliches: editDraft.cliches.map((x) =>
                                x.id === c.id
                                  ? {
                                      ...x,
                                      maxDice: Math.min(6, x.maxDice + 1),
                                      currentDice: Math.min(6, x.maxDice + 1),
                                    }
                                  : x
                              ),
                            })
                          }
                          className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 flex items-center justify-center"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditDraft({
                              ...editDraft,
                              cliches: editDraft.cliches.filter((x) => x.id !== c.id),
                            })
                          }
                          className="p-1 text-slate-500 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        value={newEditClicheName}
                        onChange={(e) => setNewEditClicheName(e.target.value)}
                        placeholder="Novo Clichê..."
                        className="flex-1 rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1 text-xs text-white"
                      />
                      <select
                        value={newEditClicheDice}
                        onChange={(e) => setNewEditClicheDice(Number(e.target.value))}
                        className="rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1 text-xs font-mono text-amber-300"
                      >
                        {[1, 2, 3, 4, 5, 6].map((d) => (
                          <option key={d} value={d}>
                            {d}d
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newEditClicheName.trim()) return;
                          setEditDraft({
                            ...editDraft,
                            cliches: [
                              ...editDraft.cliches,
                              {
                                id: `cl_${Date.now()}`,
                                name: newEditClicheName.trim(),
                                maxDice: newEditClicheDice,
                                currentDice: newEditClicheDice,
                                primary: editDraft.cliches.length === 0,
                              },
                            ],
                          });
                          setNewEditClicheName('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold"
                      >
                        + Clichê
                      </button>
                    </div>
                  </div>

                  {/* Edit Tools */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1">
                      <Wrench className="w-3 h-3 text-amber-400" /> Ferramentas
                    </div>
                    {editDraft.tools.map((t) => (
                      <div key={t.id} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={t.name}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              tools: editDraft.tools.map((x) =>
                                x.id === t.id ? { ...x, name: e.target.value } : x
                              ),
                            })
                          }
                          className="flex-1 rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1 text-xs text-white"
                        />
                        <select
                          value={t.bonus}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              tools: editDraft.tools.map((x) =>
                                x.id === t.id ? { ...x, bonus: Number(e.target.value) } : x
                              ),
                            })
                          }
                          className="rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1 text-xs font-mono text-amber-300"
                        >
                          {[0, 1, 2, 3, 4].map((b) => (
                            <option key={b} value={b}>
                              +{b}d
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setEditDraft({
                              ...editDraft,
                              tools: editDraft.tools.filter((x) => x.id !== t.id),
                            })
                          }
                          className="p-1 text-slate-500 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        value={newEditToolName}
                        onChange={(e) => setNewEditToolName(e.target.value)}
                        placeholder="Nova Ferramenta..."
                        className="flex-1 rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1 text-xs text-white"
                      />
                      <select
                        value={newEditToolBonus}
                        onChange={(e) => setNewEditToolBonus(Number(e.target.value))}
                        className="rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1 text-xs font-mono text-amber-300"
                      >
                        {[0, 1, 2, 3, 4].map((b) => (
                          <option key={b} value={b}>
                            +{b}d
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newEditToolName.trim()) return;
                          setEditDraft({
                            ...editDraft,
                            tools: [
                              ...editDraft.tools,
                              {
                                id: `tool_${Date.now()}`,
                                name: newEditToolName.trim(),
                                bonus: newEditToolBonus,
                              },
                            ],
                          });
                          setNewEditToolName('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold"
                      >
                        + Item
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

              const rels = getRelationsForNpc(worldGraph, npc);
              const evs = getEventsForNpc(worldGraph, npc);
              const hasFamilyRelations = rels.some((r) => r.category !== 'other');

              return (
                <div
                  key={npc.id}
                  className="rounded-xl bg-[#12161f] border border-slate-800 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-white truncate">{npc.name}</h4>
                      <p className="text-xs text-slate-300 mt-0.5 line-clamp-3">{npc.description}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {hasFamilyRelations && (
                        <button
                          type="button"
                          onClick={() => setQuickTreePersonName(npc.name)}
                          className="p-1.5 rounded-lg bg-pink-500/15 hover:bg-pink-500/25 text-pink-300"
                          title="Consulta rápida da Árvore Genealógica deste personagem"
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                        </button>
                      )}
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
                        onClick={() => startEditing(npc)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300"
                        title="Editar NPC"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(npc.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800"
                        title="Excluir NPC"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                {/* Clichés with quick +/- adjustment right on the card */}
                <div className="flex flex-wrap gap-1.5">
                  {npc.cliches.map((c) => (
                    <div
                      key={c.id}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0b0e14] border border-slate-800 text-[11px]"
                    >
                      <span className="text-slate-200 font-semibold">{c.name}</span>
                      <button
                        type="button"
                        onClick={() => adjustTemplateCliche(npc.id, c.id, -1)}
                        className="w-4 h-4 rounded bg-slate-800 hover:bg-slate-700 text-red-300 flex items-center justify-center"
                        title="Diminuir Clichê do template"
                      >
                        <Minus className="w-2.5 h-2.5" />
                      </button>
                      <strong className="text-amber-300 font-mono">{c.maxDice}d</strong>
                      <button
                        type="button"
                        onClick={() => adjustTemplateCliche(npc.id, c.id, 1)}
                        className="w-4 h-4 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 flex items-center justify-center"
                        title="Aumentar Clichê do template"
                      >
                        <Plus className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {npc.tools.length > 0 && (
                  <div className="text-[11px] text-slate-300">
                    <span className="text-slate-500 font-semibold">Ferramentas:</span>{' '}
                    {npc.tools.map((t) => `${t.name} (+${t.bonus}d)`).join(', ')}
                  </div>
                )}

                {/* Bidirectional Relationships (extracted from Notes + manual) */}
                <>
                  <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase text-purple-400 flex items-center gap-1">
                            <GitBranch className="w-3 h-3" /> Relacionamentos ({rels.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setAddingRelForNpcId((cur) => (cur === npc.id ? null : npc.id));
                              setQuickRelTarget('');
                            }}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded bg-purple-500/15 hover:bg-purple-500/25 text-purple-300"
                          >
                            + Relação
                          </button>
                        </div>

                        {rels.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {rels.map((r) => (
                              <span
                                key={r.id}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] border ${
                                  r.category === 'other'
                                    ? 'bg-purple-500/10 border-purple-500/25 text-slate-200'
                                    : 'bg-pink-500/10 border-pink-500/30 text-pink-100'
                                }`}
                                title={
                                  r.source === 'note' && r.sourceNoteTitle
                                    ? `Extraído da nota: ${r.sourceNoteTitle}`
                                    : 'Adicionado manualmente na ficha'
                                }
                              >
                                <span className="opacity-80">{r.label}</span>
                                <strong className="text-white">{r.otherName}</strong>
                                {r.source === 'note' && r.sourceNoteId && onOpenNote && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenNote(r.sourceNoteId!)}
                                    className="text-slate-400 hover:text-amber-300 ml-0.5"
                                    title={`Abrir nota: ${r.sourceNoteTitle}`}
                                  >
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </button>
                                )}
                                {r.source === 'manual' && r.manualOwnerNpcId && r.manualRelationId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveManualRelation(r.manualOwnerNpcId!, r.manualRelationId!)
                                    }
                                    className="text-slate-500 hover:text-red-400 ml-0.5"
                                    title="Remover relação manual"
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        )}

                        {addingRelForNpcId === npc.id && (
                          <form
                            onSubmit={(e) => handleAddManualRelation(npc.id, e)}
                            className="flex flex-wrap items-center gap-1.5 pt-1"
                          >
                            <datalist id={`quick_rel_presets_${npc.id}`}>
                              {RELATION_PRESETS.map((p) => (
                                <option key={p.label} value={p.label} />
                              ))}
                            </datalist>
                            <datalist id={`quick_rel_targets_${npc.id}`}>
                              {npcs
                                .filter((other) => other.id !== npc.id)
                                .map((other) => (
                                  <option key={other.id} value={other.name} />
                                ))}
                            </datalist>
                            <input
                              type="text"
                              required
                              list={`quick_rel_presets_${npc.id}`}
                              value={quickRelLabel}
                              onChange={(e) => setQuickRelLabel(e.target.value)}
                              placeholder="Relação (ex: pai de)"
                              className="w-32 rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1 text-[11px] text-purple-200"
                            />
                            <input
                              type="text"
                              required
                              list={`quick_rel_targets_${npc.id}`}
                              value={quickRelTarget}
                              onChange={(e) => setQuickRelTarget(e.target.value)}
                              placeholder="Nome do outro NPC..."
                              className="flex-1 min-w-[120px] rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1 text-[11px] text-white"
                            />
                            <button
                              type="submit"
                              className="px-2.5 py-1 rounded-lg bg-purple-500 hover:bg-purple-400 text-white font-bold text-[11px]"
                            >
                              Salvar
                            </button>
                          </form>
                        )}
                      </div>

                      {/* Participated Important Events */}
                      {evs.length > 0 && (
                        <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                          <div className="text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Participou de Eventos ({evs.length})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {evs.map((ev) => (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => onOpenNote && onOpenNote(ev.sourceNoteId)}
                                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 hover:bg-emerald-500/20 text-[11px] text-left transition-colors"
                                title={`Ver na nota: ${ev.sourceNoteTitle}`}
                              >
                                <span className="font-mono text-[10px] text-emerald-300 font-bold">
                                  {ev.dateLabel}
                                </span>
                                <span className="text-slate-200 font-semibold">{ev.title}</span>
                                {onOpenNote && <ExternalLink className="w-2.5 h-2.5 text-emerald-400" />}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                </>
              </div>
              );
            })}
          </div>
        )}
      </div>

      {quickTreePersonName && (
        <FamilyTreeQuickModal
          personName={quickTreePersonName}
          notes={gmNotes}
          npcs={npcs}
          onClose={() => setQuickTreePersonName(null)}
        />
      )}
    </div>
  );
};
