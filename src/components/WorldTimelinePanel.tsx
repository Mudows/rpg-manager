import React, { useMemo, useState } from 'react';
import {
  Clock,
  ExternalLink,
  FileText,
  Filter,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { AdventureNote, NpcRecord } from '../types';
import { extractWorldGraph } from '../lib/worldGraph';

interface WorldTimelinePanelProps {
  tableId: string;
  notes: AdventureNote[];
  npcs: NpcRecord[];
  onOpenNote: (noteId: string) => void;
  onSaveNotes: (notes: AdventureNote[]) => void;
}

export const WorldTimelinePanel: React.FC<WorldTimelinePanelProps> = ({
  tableId,
  notes,
  npcs,
  onOpenNote,
  onSaveNotes,
}) => {
  const worldGraph = useMemo(() => extractWorldGraph(notes, npcs), [notes, npcs]);
  const [search, setSearch] = useState('');
  const [npcFilter, setNpcFilter] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const [evDate, setEvDate] = useState('');
  const [evTitle, setEvTitle] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [targetNoteId, setTargetNoteId] = useState<string>('');

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return worldGraph.events.filter((ev) => {
      if (npcFilter) {
        const hasNpc =
          ev.participantNpcIds.includes(npcFilter) ||
          ev.participantNames.some(
            (n) =>
              n.toLowerCase() ===
              (npcs.find((x) => x.id === npcFilter)?.name.toLowerCase() || '')
          );
        if (!hasNpc) return false;
      }
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.dateLabel.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        ev.sourceNoteTitle.toLowerCase().includes(q) ||
        ev.participantNames.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [worldGraph.events, search, npcFilter, npcs]);

  function handleQuickAddEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!evTitle.trim()) return;
    const datePart = evDate.trim() || 'Sem data';
    const descPart = evDesc.trim() ? ` | ${evDesc.trim()}` : '';
    const line = `::evento[${datePart} | ${evTitle.trim()}${descPart}]`;
    const now = new Date().toISOString();

    const chosenNote = notes.find((n) => n.id === targetNoteId);
    if (chosenNote) {
      const next = notes.map((n) =>
        n.id === chosenNote.id
          ? { ...n, content: `${n.content.trimEnd()}\n\n${line}\n`, updatedAt: now }
          : n
      );
      onSaveNotes(next);
    } else {
      const existingTimelineNote = notes.find(
        (n) => n.title.toLowerCase() === 'linha do tempo'
      );
      if (existingTimelineNote) {
        const next = notes.map((n) =>
          n.id === existingTimelineNote.id
            ? { ...n, content: `${n.content.trimEnd()}\n\n${line}\n`, updatedAt: now }
            : n
        );
        onSaveNotes(next);
      } else {
        const newNote: AdventureNote = {
          id: `note_${Date.now()}_timeline`,
          tableId,
          title: 'Linha do Tempo',
          folder: 'História',
          content: `# Linha do Tempo\n\n${line}\n`,
          tags: ['historia', 'eventos'],
          updatedAt: now,
        };
        onSaveNotes([newNote, ...notes]);
      }
    }

    setEvDate('');
    setEvTitle('');
    setEvDesc('');
    setShowAddForm(false);
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar eventos por data, título ou participante..."
              className="w-full rounded-lg bg-[#0b0e14] border border-slate-700 pl-8 pr-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          {npcs.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <select
                value={npcFilter}
                onChange={(e) => setNpcFilter(e.target.value)}
                className="rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="">Todos os NPCs</option>
                {npcs.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" /> Novo Evento
        </button>
      </div>

      {/* Quick Add Event Form */}
      {showAddForm && (
        <form
          onSubmit={handleQuickAddEvent}
          className="rounded-xl bg-[#12161f] border border-emerald-500/40 p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Registrar Evento na Linha do Tempo
            </span>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={evDate}
              onChange={(e) => setEvDate(e.target.value)}
              placeholder="Data / Época (ex: Era 2, Ano 40)"
              className="rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              required
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="Título do Evento..."
              className="sm:col-span-2 rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              placeholder="Descrição (cite @NPCs para vincular às fichas deles!)"
              className="sm:col-span-2 rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <select
              value={targetNoteId}
              onChange={(e) => setTargetNoteId(e.target.value)}
              className="rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="">Salvar na nota "Linha do Tempo"</option>
              {notes.map((n) => (
                <option key={n.id} value={n.id}>
                  Anexar em: {n.title}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
            >
              Adicionar Evento
            </button>
          </div>
        </form>
      )}

      {/* Timeline Content */}
      <div className="flex-1 overflow-y-auto pr-1">
        {filteredEvents.length === 0 ? (
          <div className="rounded-2xl bg-[#11151e] border border-dashed border-slate-800 p-8 text-center space-y-2.5">
            <Clock className="w-8 h-8 text-emerald-400/50 mx-auto" />
            <p className="text-sm font-bold text-slate-200">
              {worldGraph.events.length === 0
                ? 'Nenhum evento registrado na Linha do Tempo ainda'
                : 'Nenhum evento corresponde aos filtros atuais'}
            </p>
            <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
              Escreva organicamente nas suas notas usando o botão{' '}
              <strong className="text-emerald-300">+ Evento</strong> ou a sintaxe{' '}
              <code className="bg-slate-800 px-1.5 py-0.5 rounded text-emerald-200">
                ::evento[Ano 342 | Queda de Valória | @Aldric defendeu o portão]
              </code>
              . Todos os <code className="text-sky-300">@NPCs</code> citados serão vinculados automaticamente!
            </p>
          </div>
        ) : (
          <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-gradient-to-b before:from-emerald-500/60 before:via-amber-500/40 before:to-slate-800">
            {filteredEvents.map((ev) => (
              <div
                key={ev.id}
                className="relative rounded-xl bg-[#12161f] border border-slate-800 hover:border-emerald-500/40 p-3.5 transition-colors"
              >
                {/* Timeline Dot */}
                <span className="absolute -left-[22px] top-4 w-3 h-3 rounded-full bg-emerald-400 ring-4 ring-[#0d0f14]" />

                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                        {ev.dateLabel}
                      </span>
                      <h4 className="text-sm font-bold text-white">{ev.title}</h4>
                    </div>
                    {ev.description && (
                      <p className="text-xs text-slate-300 leading-relaxed">{ev.description}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenNote(ev.sourceNoteId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-[11px] text-amber-300 font-medium shrink-0"
                    title={`Abrir nota: ${ev.sourceNoteFolder}/${ev.sourceNoteTitle}`}
                  >
                    <FileText className="w-3 h-3" />
                    <span className="max-w-[140px] truncate">{ev.sourceNoteTitle}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                </div>

                {ev.participantNames.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold uppercase text-slate-500 mr-1">
                      Participantes:
                    </span>
                    {ev.participantNames.map((name) => {
                      const matchedNpc = npcs.find(
                        (n) => n.name.toLowerCase() === name.toLowerCase()
                      );
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => matchedNpc && setNpcFilter(matchedNpc.id)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            matchedNpc
                              ? 'bg-purple-500/15 border-purple-500/35 text-purple-200 hover:bg-purple-500/25'
                              : 'bg-slate-800 border-slate-700 text-slate-300'
                          }`}
                        >
                          <Sparkles className="w-2.5 h-2.5" /> {name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
