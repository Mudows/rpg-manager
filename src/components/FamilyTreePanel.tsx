import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  ExternalLink,
  GitBranch,
  Heart,
  Network,
  Plus,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  AdventureNote,
  NpcManualRelation,
  NpcRecord,
} from '../types';
import {
  RELATION_PRESETS,
  buildFamilyLineages,
  extractWorldGraph,
  getEventsForNpc,
  getRelationsForNpc,
  type FamilyLineage,
} from '../lib/worldGraph';

interface FamilyTreePanelProps {
  tableId: string;
  notes: AdventureNote[];
  npcs: NpcRecord[];
  onOpenNote: (noteId: string) => void;
  onSaveNpcs: (npcs: NpcRecord[]) => void;
}

const NODE_W = 164;
const NODE_H = 62;
const H_GAP = 32;
const V_GAP = 72;
const PAD_X = 28;
const PAD_Y = 28;

export interface LineageDiagramProps {
  lineage: FamilyLineage;
  npcs: NpcRecord[];
  highlightedName?: string | null;
  onSelectPerson?: (name: string) => void;
}

export const LineageDiagram: React.FC<LineageDiagramProps> = ({
  lineage,
  npcs,
  highlightedName,
  onSelectPerson,
}) => {
  const maxCols = Math.max(
    1,
    ...lineage.generations.map((g) => g.people.length)
  );
  const canvasW = Math.max(
    420,
    maxCols * NODE_W + (maxCols - 1) * H_GAP + PAD_X * 2
  );
  const canvasH =
    lineage.generations.length * NODE_H +
    Math.max(0, lineage.generations.length - 1) * V_GAP +
    PAD_Y * 2;

  const coords = new Map<string, { x: number; y: number; cx: number; cy: number }>();

  lineage.generations.forEach((gen, rowIdx) => {
    const count = gen.people.length;
    const rowW = count * NODE_W + (count - 1) * H_GAP;
    const startX = (canvasW - rowW) / 2;
    const y = PAD_Y + rowIdx * (NODE_H + V_GAP);

    gen.people.forEach((p, colIdx) => {
      const x = startX + colIdx * (NODE_W + H_GAP);
      coords.set(p.key, {
        x,
        y,
        cx: x + NODE_W / 2,
        cy: y + NODE_H / 2,
      });
    });
  });

  return (
    <div className="overflow-x-auto p-2">
      <div
        className="relative mx-auto"
        style={{ width: `${canvasW}px`, height: `${canvasH}px` }}
      >
        {/* SVG Edges Layer */}
        <svg
          width={canvasW}
          height={canvasH}
          className="absolute inset-0 pointer-events-none"
        >
          {lineage.edges.map((edge, idx) => {
            const a = coords.get(edge.fromKey);
            const b = coords.get(edge.toKey);
            if (!a || !b) return null;

            if (edge.type === 'spouse') {
              const midX = (a.cx + b.cx) / 2;
              const midY = (a.cy + b.cy) / 2;
              return (
                <g key={`sp_${idx}`}>
                  <line
                    x1={a.cx}
                    y1={a.cy}
                    x2={b.cx}
                    y2={b.cy}
                    stroke="#ec4899"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                  />
                  <circle
                    cx={midX}
                    cy={midY}
                    r={8}
                    fill="#141924"
                    stroke="#ec4899"
                    strokeWidth={1.5}
                  />
                  <text
                    x={midX}
                    y={midY + 3.5}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#f472b6"
                  >
                    ♥
                  </text>
                </g>
              );
            }

            if (edge.type === 'sibling') {
              return (
                <path
                  key={`sb_${idx}`}
                  d={`M ${a.cx} ${a.y} Q ${(a.cx + b.cx) / 2} ${Math.min(a.y, b.y) - 18} ${b.cx} ${b.y}`}
                  fill="none"
                  stroke="#818cf8"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                />
              );
            }

            // Parent -> Child smooth elbow curve
            const x1 = a.cx;
            const y1 = a.y + NODE_H;
            const x2 = b.cx;
            const y2 = b.y;
            const midY = (y1 + y2) / 2;
            return (
              <path
                key={`pc_${idx}`}
                d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                fill="none"
                stroke="#64748b"
                strokeWidth={2}
              />
            );
          })}
        </svg>

        {/* Person Nodes Layer */}
        {lineage.generations.flatMap((gen) =>
          gen.people.map((person) => {
            const pos = coords.get(person.key);
            if (!pos) return null;
            const npc = person.npcId
              ? npcs.find((n) => n.id === person.npcId)
              : npcs.find((n) => n.name.toLowerCase() === person.key);
            const isHighlighted =
              highlightedName?.toLowerCase() === person.key;

            return (
              <button
                key={person.key}
                type="button"
                onClick={() => onSelectPerson?.(person.name)}
                style={{
                  left: `${pos.x}px`,
                  top: `${pos.y}px`,
                  width: `${NODE_W}px`,
                  height: `${NODE_H}px`,
                }}
                className={`absolute rounded-xl px-2.5 py-2 text-left transition-all border shadow-lg flex flex-col justify-center ${
                  isHighlighted
                    ? 'bg-pink-500/20 border-pink-400 ring-2 ring-pink-500/35'
                    : npc
                    ? 'bg-[#161c28] border-slate-700 hover:border-amber-400/60'
                    : 'bg-[#11151e] border-dashed border-slate-700 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-white truncate">
                    {person.name}
                  </span>
                  {person.spouseKeys.length > 0 && (
                    <Heart className="w-3 h-3 text-pink-400 shrink-0" />
                  )}
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                  {npc
                    ? npc.cliches[0]
                      ? `${npc.cliches[0].name} (${npc.cliches[0].maxDice}d)`
                      : 'NPC com ficha'
                    : 'Sem ficha de NPC'}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export interface FamilyTreeQuickModalProps {
  personName: string;
  notes: AdventureNote[];
  npcs: NpcRecord[];
  onClose: () => void;
}

export const FamilyTreeQuickModal: React.FC<FamilyTreeQuickModalProps> = ({
  personName,
  notes,
  npcs,
  onClose,
}) => {
  const [focusedName, setFocusedName] = useState(personName);
  const worldGraph = useMemo(() => extractWorldGraph(notes, npcs), [notes, npcs]);
  const lineages = useMemo(
    () => buildFamilyLineages(worldGraph, npcs),
    [worldGraph, npcs]
  );

  const matchingLineage = useMemo(() => {
    const key = personName.trim().toLowerCase();
    return lineages.find((lin) =>
      lin.generations.some((g) => g.people.some((p) => p.key === key))
    );
  }, [lineages, personName]);

  const focusedNpc = useMemo(
    () => npcs.find((n) => n.name.toLowerCase() === focusedName.toLowerCase()) || null,
    [npcs, focusedName]
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl bg-[#12161f] border border-pink-500/40 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#10131b] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-lg bg-pink-500/15 text-pink-300">
              <GitBranch className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase text-pink-400">
                Consulta Rápida • Árvore Genealógica
              </div>
              <h3 className="text-sm font-bold text-white truncate">
                {matchingLineage ? matchingLineage.title : personName}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {matchingLineage ? (
            <div className="rounded-xl bg-[#0b0e14] border border-slate-800">
              <LineageDiagram
                lineage={matchingLineage}
                npcs={npcs}
                highlightedName={focusedName}
                onSelectPerson={(nm) => setFocusedName(nm)}
              />
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-slate-400">
              Nenhum vínculo familiar encontrado para <strong>{personName}</strong>.
            </div>
          )}

          {/* Compact summary bar for currently clicked node in the quick tree */}
          {focusedName && (
            <div className="rounded-xl bg-[#161c28] border border-slate-800 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase text-pink-400 mr-2">
                  Em foco:
                </span>
                <strong className="text-white">{focusedName}</strong>
                {focusedNpc?.description && (
                  <span className="text-slate-400 ml-2">— {focusedNpc.description}</span>
                )}
              </div>
              {focusedNpc && focusedNpc.cliches.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {focusedNpc.cliches.slice(0, 3).map((c) => (
                    <span
                      key={c.id}
                      className="px-2 py-0.5 rounded bg-[#0b0e14] border border-slate-800 text-[10px] text-slate-200"
                    >
                      {c.name} <strong className="text-amber-300 font-mono">{c.maxDice}d</strong>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const FamilyTreePanel: React.FC<FamilyTreePanelProps> = ({
  tableId,
  notes,
  npcs,
  onOpenNote,
  onSaveNpcs,
}) => {
  const worldGraph = useMemo(() => extractWorldGraph(notes, npcs), [notes, npcs]);
  const lineages = useMemo(
    () => buildFamilyLineages(worldGraph, npcs),
    [worldGraph, npcs]
  );

  const [subView, setSubView] = useState<'tree' | 'all_relations'>('tree');
  const [selectedPersonName, setSelectedPersonName] = useState<string | null>(null);
  const [showAddRel, setShowAddRel] = useState(false);

  // Collapsible state per lineage: if 1 lineage -> expanded by default; if 2+ -> collapsed by default
  const [lineageOpenMap, setLineageOpenMap] = useState<Record<string, boolean>>({});

  function isLineageExpanded(lineageId: string): boolean {
    if (lineageId in lineageOpenMap) return lineageOpenMap[lineageId];
    return lineages.length <= 1;
  }

  function toggleLineage(lineageId: string) {
    setLineageOpenMap((prev) => ({
      ...prev,
      [lineageId]: !isLineageExpanded(lineageId),
    }));
  }

  function setAllLineagesExpanded(expanded: boolean) {
    const next: Record<string, boolean> = {};
    for (const lin of lineages) next[lin.id] = expanded;
    setLineageOpenMap(next);
  }

  const anyLineageExpanded = lineages.some((lin) => isLineageExpanded(lin.id));

  // Hybrid quick-add relation form
  const [fromName, setFromName] = useState('');
  const [relLabel, setRelLabel] = useState('pai de');
  const [toName, setToName] = useState('');

  const selectedNpc = useMemo(() => {
    if (!selectedPersonName) return null;
    return (
      npcs.find((n) => n.name.toLowerCase() === selectedPersonName.toLowerCase()) ||
      null
    );
  }, [selectedPersonName, npcs]);

  function handleQuickCreateNpcStub(name: string) {
    const clean = name.trim();
    if (!clean) return;
    if (npcs.some((n) => n.name.toLowerCase() === clean.toLowerCase())) return;
    const stub: NpcRecord = {
      id: `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tableId,
      systemId: 'risus',
      name: clean,
      description: 'NPC criado a partir da Árvore Genealógica.',
      cliches: [
        {
          id: `cl_${Date.now()}`,
          name: 'Personagem do Cenário',
          maxDice: 3,
          currentDice: 3,
          primary: true,
        },
      ],
      tools: [],
      quirk: '-',
      motivation: '-',
      notes: '',
      createdAt: new Date().toISOString(),
    };
    onSaveNpcs([stub, ...npcs]);
  }

  function handleQuickAddRelation(e: React.FormEvent) {
    e.preventDefault();
    const a = fromName.trim();
    const b = toName.trim();
    const lbl = relLabel.trim();
    if (!a || !b || !lbl || a.toLowerCase() === b.toLowerCase()) return;

    const existingA = npcs.find((n) => n.name.toLowerCase() === a.toLowerCase());
    const existingB = npcs.find((n) => n.name.toLowerCase() === b.toLowerCase());

    const newRel: NpcManualRelation = {
      id: `mrel_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      targetNpcId: existingB?.id,
      targetName: existingB?.name || b,
      label: lbl,
    };

    if (existingA) {
      onSaveNpcs(
        npcs.map((n) =>
          n.id === existingA.id
            ? { ...n, manualRelations: [...(n.manualRelations || []), newRel] }
            : n
        )
      );
    } else {
      const stubA: NpcRecord = {
        id: `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tableId,
        systemId: 'risus',
        name: a,
        description: 'NPC criado a partir da Árvore Genealógica.',
        cliches: [
          {
            id: `cl_${Date.now()}`,
            name: 'Personagem do Cenário',
            maxDice: 3,
            currentDice: 3,
            primary: true,
          },
        ],
        tools: [],
        quirk: '-',
        motivation: '-',
        notes: '',
        manualRelations: [newRel],
        createdAt: new Date().toISOString(),
      };
      onSaveNpcs([stubA, ...npcs]);
    }

    setFromName('');
    setToName('');
    setShowAddRel(false);
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setSubView('tree')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              subView === 'tree'
                ? 'bg-pink-500/20 border border-pink-500/40 text-pink-200'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" /> Árvore Genealógica ({lineages.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('all_relations')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              subView === 'all_relations'
                ? 'bg-purple-500/20 border border-purple-500/40 text-purple-200'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Network className="w-3.5 h-3.5" /> Todas as Relações ({worldGraph.relations.length})
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {subView === 'tree' && lineages.length > 1 && (
            <button
              type="button"
              onClick={() => setAllLineagesExpanded(!anyLineageExpanded)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs flex items-center gap-1"
            >
              {anyLineageExpanded ? (
                <>
                  <ChevronsDownUp className="w-3.5 h-3.5" /> Recolher todas
                </>
              ) : (
                <>
                  <ChevronsUpDown className="w-3.5 h-3.5" /> Expandir todas
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddRel((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Novo Vínculo
          </button>
        </div>
      </div>

      {/* Hybrid Quick Add Relation Form */}
      {showAddRel && (
        <form
          onSubmit={handleQuickAddRelation}
          className="rounded-xl bg-[#12161f] border border-purple-500/40 p-3.5 flex flex-wrap items-center gap-2"
        >
          <datalist id={`tree_npcs_${tableId}`}>
            {npcs.map((n) => (
              <option key={n.id} value={n.name} />
            ))}
          </datalist>
          <datalist id={`tree_presets_${tableId}`}>
            {RELATION_PRESETS.map((p) => (
              <option key={p.label} value={p.label} />
            ))}
          </datalist>
          <input
            type="text"
            required
            list={`tree_npcs_${tableId}`}
            value={fromName}
            onChange={(e) => setFromName(e.target.value)}
            placeholder="Personagem A (ex: Rei Borin)"
            className="flex-1 min-w-[140px] rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
          />
          <input
            type="text"
            required
            list={`tree_presets_${tableId}`}
            value={relLabel}
            onChange={(e) => setRelLabel(e.target.value)}
            placeholder="Relação (ex: pai de)"
            className="w-36 rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1.5 text-xs text-purple-200"
          />
          <input
            type="text"
            required
            list={`tree_npcs_${tableId}`}
            value={toName}
            onChange={(e) => setToName(e.target.value)}
            placeholder="Personagem B (ex: Lyra)"
            className="flex-1 min-w-[140px] rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs"
          >
            Salvar Vínculo
          </button>
          <button
            type="button"
            onClick={() => setShowAddRel(false)}
            className="p-1 text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto space-y-3">
        {subView === 'tree' ? (
          lineages.length === 0 ? (
            <div className="rounded-2xl bg-[#11151e] border border-dashed border-slate-800 p-8 text-center space-y-2.5">
              <GitBranch className="w-8 h-8 text-pink-400/50 mx-auto" />
              <p className="text-sm font-bold text-slate-200">
                Nenhuma árvore genealógica formada ainda
              </p>
              <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
                Cite vínculos familiares nas suas notas usando o botão{' '}
                <strong className="text-purple-300">+ Relação</strong> ou a sintaxe{' '}
                <code className="bg-slate-800 px-1.5 py-0.5 rounded text-pink-200">
                  ::rel[@Rei Borin | pai de | @Lyra]
                </code>{' '}
                (suporta <em>pai/mãe de</em>, <em>filho(a) de</em>, <em>cônjuge de</em> e{' '}
                <em>irmão/irmã de</em>), ou adicione direto pelo botão <strong>+ Novo Vínculo</strong>.
              </p>
            </div>
          ) : (
            lineages.map((lin) => {
              const expanded = isLineageExpanded(lin.id);
              const memberCount = lin.generations.reduce(
                (acc, g) => acc + g.people.length,
                0
              );
              return (
                <div
                  key={lin.id}
                  className="rounded-2xl bg-[#10141d] border border-slate-800 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleLineage(lin.id)}
                    className="w-full px-4 py-3 bg-[#141924] hover:bg-[#181f2d] transition-colors flex items-center justify-between gap-2 text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {expanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <GitBranch className="w-4 h-4 text-pink-400 shrink-0" />
                      <h4 className="text-xs font-bold text-white truncate">{lin.title}</h4>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {memberCount} personagem(ns) • {lin.generations.length} geração(ões)
                    </span>
                  </button>

                  {expanded && (
                    <div className="border-t border-slate-800">
                      <LineageDiagram
                        lineage={lin}
                        npcs={npcs}
                        highlightedName={selectedPersonName}
                        onSelectPerson={(nm) => setSelectedPersonName(nm)}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )
        ) : worldGraph.relations.length === 0 ? (
          <div className="rounded-2xl bg-[#11151e] border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
            Nenhum relacionamento registrado ainda. Use <code>::rel[@A | relação | @B]</code> nas notas ou adicione na ficha de um NPC.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {worldGraph.relations.map((r) => (
              <div
                key={r.id}
                className="rounded-xl bg-[#12161f] border border-slate-800 p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedPersonName(r.fromName)}
                      className="font-bold text-white hover:text-amber-300"
                    >
                      {r.fromName}
                    </button>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        r.category === 'other'
                          ? 'bg-purple-500/15 text-purple-300'
                          : 'bg-pink-500/15 text-pink-300'
                      }`}
                    >
                      {r.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedPersonName(r.toName)}
                      className="font-bold text-white hover:text-amber-300"
                    >
                      {r.toName}
                    </button>
                  </div>
                  {r.note && (
                    <p className="text-[11px] text-slate-400 mt-1">{r.note}</p>
                  )}
                </div>

                {r.source === 'note' && r.sourceNoteId ? (
                  <button
                    type="button"
                    onClick={() => onOpenNote(r.sourceNoteId!)}
                    className="text-[10px] text-amber-300 hover:underline flex items-center gap-1 shrink-0"
                    title={`Abrir nota: ${r.sourceNoteTitle}`}
                  >
                    {r.sourceNoteTitle} <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                ) : (
                  <span className="text-[10px] text-slate-500 shrink-0">Ficha</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Character Quick Inspector Modal */}
      {selectedPersonName && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setSelectedPersonName(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#141821] border border-pink-500/40 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#10131b]">
              <div>
                <span className="text-[10px] font-bold uppercase text-pink-400">
                  {selectedNpc ? 'NPC do Cenário / Campanha' : 'Personagem Citado (Sem Ficha)'}
                </span>
                <h3 className="text-sm font-bold text-white">{selectedPersonName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPersonName(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs text-slate-300 max-h-[65vh] overflow-y-auto">
              {selectedNpc ? (
                <>
                  <p>{selectedNpc.description}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNpc.cliches.map((c) => (
                      <span
                        key={c.id}
                        className="px-2 py-1 rounded bg-[#0b0e14] border border-slate-800"
                      >
                        {c.name} <strong className="text-amber-300 font-mono">{c.maxDice}d</strong>
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3 flex items-center justify-between gap-2">
                  <span className="text-slate-400">
                    Este personagem aparece nas relações, mas ainda não tem ficha Risus.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleQuickCreateNpcStub(selectedPersonName)}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 shrink-0"
                  >
                    <UserPlus className="w-3 h-3" /> Criar Ficha
                  </button>
                </div>
              )}

              {/* Relationships for this person */}
              {(() => {
                const dummyNpc: NpcRecord = selectedNpc || {
                  id: '',
                  tableId,
                  systemId: 'risus',
                  name: selectedPersonName,
                  description: '',
                  cliches: [],
                  tools: [],
                  quirk: '',
                  motivation: '',
                  notes: '',
                  createdAt: '',
                };
                const rels = getRelationsForNpc(worldGraph, dummyNpc);
                const evs = getEventsForNpc(worldGraph, dummyNpc);

                return (
                  <>
                    {rels.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-800">
                        <div className="text-[10px] font-bold uppercase text-purple-400 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> Relacionamentos ({rels.length})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {rels.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => setSelectedPersonName(r.otherName)}
                              className="px-2 py-1 rounded-lg bg-purple-500/10 border border-purple-500/30 text-[11px] hover:bg-purple-500/20"
                            >
                              <span className="text-purple-300">{r.label}</span>{' '}
                              <strong className="text-white">{r.otherName}</strong>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {evs.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-800">
                        <div className="text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Eventos Importantes ({evs.length})
                        </div>
                        <div className="space-y-1">
                          {evs.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => {
                                setSelectedPersonName(null);
                                onOpenNote(ev.sourceNoteId);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 hover:bg-emerald-500/20 flex items-center justify-between gap-2"
                            >
                              <span className="font-semibold text-white truncate">{ev.title}</span>
                              <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                                {ev.dateLabel}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
