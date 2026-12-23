import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  FileText,
  FolderOpen,
  Link2,
  Plus,
  Search,
  Trash2,
  Edit3,
  Eye,
  X,
  AtSign,
  User,
  Sparkles,
  ImagePlus,
} from 'lucide-react';
import type { AdventureNote, CharacterSheet, NpcRecord } from '../types';

interface ObsidianNotesPanelProps {
  tableId: string;
  notes: AdventureNote[];
  characters: CharacterSheet[];
  npcs: NpcRecord[];
  onSaveNotes: (notes: AdventureNote[]) => void;
}

const DEFAULT_FOLDERS = ['Sessão 1', 'Sessão 2', 'NPCs', 'Locais', 'Facções', 'Pistas'];

function extractWikiLinks(content: string): string[] {
  const matches = content.matchAll(/\[\[([^\]]+)\]\]/g);
  return Array.from(new Set(Array.from(matches, (m) => m[1].trim())));
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagem inválida.'));
      img.onload = () => {
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/webp', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface TableEntityRef {
  kind: 'pc' | 'npc';
  id: string;
  name: string;
  subtitle: string;
  pc?: CharacterSheet;
  npc?: NpcRecord;
}

export const ObsidianNotesPanel: React.FC<ObsidianNotesPanelProps> = ({
  tableId,
  notes,
  characters,
  npcs,
  onSaveNotes,
}) => {
  const [selectedNoteId, setSelectedNoteId] = useState<string>(notes[0]?.id || '');
  const [folderFilter, setFolderFilter] = useState<string>('Todas');
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<'preview' | 'edit'>('preview');
  const [previewModalNote, setPreviewModalNote] = useState<AdventureNote | null>(null);
  const [previewEntity, setPreviewEntity] = useState<TableEntityRef | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartPos, setMentionStartPos] = useState<number>(0);

  // Local editing state prevents async WebSocket echoes from resetting textarea cursor position!
  const [draftTitle, setDraftTitle] = useState('');
  const [draftFolder, setDraftFolder] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const activeIdRef = useRef<string>('');

  // Only characters & NPCs belonging to THIS table/campaign!
  const tableEntities = useMemo<TableEntityRef[]>(() => {
    const pcs: TableEntityRef[] = characters.map((c) => ({
      kind: 'pc',
      id: c.id,
      name: c.name,
      subtitle: `PJ (${c.ownerName})`,
      pc: c,
    }));
    const npcRefs: TableEntityRef[] = npcs.map((n) => ({
      kind: 'npc',
      id: n.id,
      name: n.name,
      subtitle: `NPC da Campanha`,
      npc: n,
    }));
    return [...pcs, ...npcRefs];
  }, [characters, npcs]);

  const mentionMatches = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return tableEntities.filter((e) => e.name.toLowerCase().includes(q));
  }, [mentionQuery, tableEntities]);

  const folders = useMemo(() => {
    const set = new Set<string>(DEFAULT_FOLDERS);
    notes.forEach((n) => set.add(n.folder || 'Geral'));
    return ['Todas', ...Array.from(set)];
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (folderFilter !== 'Todas' && n.folder !== folderFilter) return false;
      if (!q) return true;
      return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
    });
  }, [notes, folderFilter, search]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) || notes[0] || null,
    [notes, selectedNoteId]
  );

  // Sync local draft ONLY when switching to a different note (never on own WS echo!)
  useEffect(() => {
    if (!activeNote) {
      activeIdRef.current = '';
      setDraftTitle('');
      setDraftFolder('');
      setDraftContent('');
      return;
    }
    if (activeIdRef.current !== activeNote.id) {
      activeIdRef.current = activeNote.id;
      setDraftTitle(activeNote.title);
      setDraftFolder(activeNote.folder);
      setDraftContent(activeNote.content);
    }
  }, [activeNote]);

  // Clear pending debounce timer on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  function flushDraftSave(
    noteId: string,
    patch: { title?: string; folder?: string; content?: string },
    immediate = false
  ) {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const commit = () => {
      const next = notes.map((n) =>
        n.id === noteId ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
      );
      onSaveNotes(next);
    };
    if (immediate) {
      commit();
    } else {
      saveTimerRef.current = window.setTimeout(commit, 400);
    }
  }

  const backlinks = useMemo(() => {
    if (!activeNote) return [];
    const target = activeNote.title.toLowerCase();
    return notes.filter(
      (n) =>
        n.id !== activeNote.id &&
        extractWikiLinks(n.content).some((l) => l.toLowerCase() === target)
    );
  }, [notes, activeNote]);

  function createNote(title = 'Nova Nota', folder?: string) {
    const now = new Date().toISOString();
    const newNote: AdventureNote = {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      tableId,
      title,
      folder: folder || (folderFilter !== 'Todas' ? folderFilter : 'Sessão 1'),
      content: `# ${title}\n\nEscreva em **Markdown completo**.\n\n- [ ] Tarefa clicável no modo leitura\n- Use \`[[Outra Nota]]\` para linkar notas e \`@\` para citar personagens da mesa.`,
      tags: [],
      updatedAt: now,
    };
    const next = [newNote, ...notes];
    onSaveNotes(next);
    setSelectedNoteId(newNote.id);
    setMode('edit');
    return newNote;
  }

  function updateNoteById(noteId: string, patch: Partial<AdventureNote>) {
    const next = notes.map((n) =>
      n.id === noteId ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
    );
    onSaveNotes(next);
  }

  function updateActiveNote(patch: Partial<AdventureNote>, immediate = false) {
    if (!activeNote) return;
    if (patch.title !== undefined) setDraftTitle(patch.title);
    if (patch.folder !== undefined) setDraftFolder(patch.folder);
    if (patch.content !== undefined) setDraftContent(patch.content);
    flushDraftSave(
      activeNote.id,
      {
        title: patch.title ?? draftTitle,
        folder: patch.folder ?? draftFolder,
        content: patch.content ?? draftContent,
      },
      immediate
    );
  }

  function deleteNote(id: string) {
    const next = notes.filter((n) => n.id !== id);
    onSaveNotes(next);
    if (selectedNoteId === id) {
      setSelectedNoteId(next[0]?.id || '');
    }
  }

  function handleEditorChange(val: string, cursorPos: number) {
    updateActiveNote({ content: val });
    const before = val.slice(0, cursorPos);
    const match = before.match(/(?:^|\s)@([^\s@\n]*)$/);
    if (match) {
      setMentionQuery(match[1]);
      setMentionStartPos(cursorPos - match[1].length - 1);
    } else {
      setMentionQuery(null);
    }
  }

  function insertMention(entity: TableEntityRef) {
    if (!activeNote) return;
    const el = textareaRef.current;
    const cursor = el ? el.selectionStart : draftContent.length;
    const token = entity.name.includes(' ') ? `@"${entity.name}"` : `@${entity.name}`;
    const before = draftContent.slice(0, mentionStartPos);
    const after = draftContent.slice(cursor);
    const nextContent = `${before}${token} ${after}`;
    updateActiveNote({ content: nextContent }, true);
    setMentionQuery(null);
    setTimeout(() => {
      if (el) {
        const pos = before.length + token.length + 1;
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    }, 0);
  }

  function insertSnippet(snippet: string) {
    if (!activeNote) return;
    const el = textareaRef.current;
    if (!el) {
      updateActiveNote({ content: draftContent + snippet }, true);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = draftContent.slice(0, start) + snippet + draftContent.slice(end);
    updateActiveNote({ content: next }, true);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  }

  async function handleImageUpload(file: File) {
    try {
      const dataUrl = await compressImageFile(file);
      const alt = file.name.replace(/\.[^.]+$/, '') || 'imagem';
      insertSnippet(`\n![${alt}](${dataUrl})\n`);
    } catch {
      // ignore invalid image
    }
  }

  async function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          await handleImageUpload(file);
          return;
        }
      }
    }
  }

  function handleClickWikilink(linkTitle: string) {
    const target = notes.find((n) => n.title.toLowerCase() === linkTitle.toLowerCase());
    if (target) {
      setPreviewModalNote(target);
    } else {
      const created = createNote(linkTitle, 'Geral');
      setPreviewModalNote(null);
      setSelectedNoteId(created.id);
    }
  }

  /**
   * Toggle the Nth GFM task checkbox (`- [ ]` <-> `- [x]`) directly in Preview mode!
   */
  function toggleCheckboxInNote(noteId: string, checkboxIndex: number) {
    const target = notes.find((n) => n.id === noteId);
    if (!target) return;
    let currentIdx = -1;
    const updatedContent = target.content.replace(/^(\s*[-*+]\s+)\[([ xX])\]/gm, (full, prefix: string, state: string) => {
      currentIdx += 1;
      if (currentIdx === checkboxIndex) {
        const nextMark = state.trim().toLowerCase() === 'x' ? ' ' : 'x';
        return `${prefix}[${nextMark}]`;
      }
      return full;
    });
    updateNoteById(noteId, { content: updatedContent });
    if (activeNote?.id === noteId) {
      setDraftContent(updatedContent);
    }
    if (previewModalNote?.id === noteId) {
      setPreviewModalNote({ ...target, content: updatedContent });
    }
  }

  /**
   * Single-pass Markdown preprocessor:
   * - Converts [[Note]] -> [Note](wikilink://Note)
   * - Converts @"Name" or @Name -> [Name](mention://id) WITHOUT double-wrapping and WITHOUT displaying '@'
   */
  function preprocessMarkdown(raw: string): string {
    let out = raw.replace(/\[\[([^\]]+)\]\]/g, (_m, title: string) => {
      const clean = title.trim();
      return `[${clean}](wikilink://${encodeURIComponent(clean)})`;
    });

    if (tableEntities.length === 0) return out;

    const sorted = [...tableEntities].sort((a, b) => b.name.length - a.name.length);
    const byLower = new Map<string, TableEntityRef>();
    const patterns: string[] = [];

    for (const ent of sorted) {
      const key = ent.name.toLowerCase();
      if (!byLower.has(key)) {
        byLower.set(key, ent);
        const esc = escapeRegExp(ent.name);
        patterns.push(`@"${esc}"`);
        patterns.push(`@${esc}(?![\\wÀ-ÿ])`);
      }
    }

    if (patterns.length === 0) return out;
    const combinedRegex = new RegExp(`(${patterns.join('|')})`, 'gi');

    // Single pass: never re-processes already-inserted markdown links!
    out = out.replace(combinedRegex, (matched) => {
      const stripped = matched.replace(/^@"?|"?$/g, '').toLowerCase();
      const ent = byLower.get(stripped);
      if (!ent) return matched;
      // Display ONLY the clean character name (no @ symbol, no raw markdown artifacts!)
      return `[${ent.name}](mention://${encodeURIComponent(ent.id)})`;
    });

    return out;
  }

  function renderRichMarkdown(note: AdventureNote) {
    const processed = preprocessMarkdown(note.content);
    let checkboxCounter = 0;

    return (
      <div className="prose prose-invert prose-sm max-w-none space-y-2 text-slate-200 leading-relaxed [&_h1]:text-lg [&_h1]:font-bold [&_h1]:text-amber-300 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-slate-100 [&_h3]:text-sm [&_h3]:font-bold [&_h3]:text-slate-200 [&_ul]:list-disc [&_ul]:pl-5 [&_ul.contains-task-list]:list-none [&_ul.contains-task-list]:pl-0 [&_li.task-list-item]:list-none [&_li.task-list-item]:flex [&_li.task-list-item]:items-start [&_li.task-list-item]:gap-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-amber-500/60 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-slate-300 [&_code]:bg-slate-800 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-amber-200 [&_pre]:bg-[#080a0f] [&_pre]:p-3 [&_pre]:rounded-xl [&_pre]:overflow-x-auto [&_table]:w-full [&_table]:border-collapse [&_th]:border-b [&_th]:border-slate-700 [&_th]:py-1.5 [&_th]:text-left [&_th]:text-amber-300 [&_td]:border-b [&_td]:border-slate-800/80 [&_td]:py-1.5 [&_hr]:border-slate-800">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          urlTransform={(url) => url}
          components={{
            input: ({ type, checked }) => {
              if (type === 'checkbox') {
                const idx = checkboxCounter++;
                return (
                  <input
                    type="checkbox"
                    checked={Boolean(checked)}
                    onChange={() => toggleCheckboxInNote(note.id, idx)}
                    className="mt-1 w-4 h-4 accent-amber-500 rounded cursor-pointer shrink-0"
                  />
                );
              }
              return <input type={type} defaultChecked={checked} />;
            },
            img: ({ src, alt }) => (
              <img
                src={src}
                alt={alt || 'Imagem da nota'}
                className="rounded-xl max-h-80 w-auto object-contain border border-slate-800 my-2 shadow-lg"
              />
            ),
            a: ({ href, children }) => {
              if (href?.startsWith('wikilink://')) {
                const title = decodeURIComponent(href.slice('wikilink://'.length));
                const exists = notes.some((n) => n.title.toLowerCase() === title.toLowerCase());
                return (
                  <button
                    type="button"
                    onClick={() => handleClickWikilink(title)}
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 mx-0.5 text-xs font-medium border transition-colors align-baseline ${
                      exists
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                        : 'bg-slate-800 border-dashed border-slate-600 text-slate-400 hover:text-amber-300'
                    }`}
                  >
                    <Link2 className="w-3 h-3" />
                    {children}
                  </button>
                );
              }
              if (href?.startsWith('mention://')) {
                const entityId = decodeURIComponent(href.slice('mention://'.length));
                const ent = tableEntities.find((e) => e.id === entityId);
                return (
                  <button
                    type="button"
                    onClick={() => ent && setPreviewEntity(ent)}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 mx-0.5 text-xs font-bold border transition-colors align-baseline ${
                      ent?.kind === 'pc'
                        ? 'bg-sky-500/15 border-sky-500/40 text-sky-300 hover:bg-sky-500/25'
                        : 'bg-purple-500/15 border-purple-500/40 text-purple-300 hover:bg-purple-500/25'
                    }`}
                    title={ent?.subtitle || 'Personagem da mesa'}
                  >
                    {ent?.kind === 'pc' ? <User className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                    {children}
                  </button>
                );
              }
              return (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 underline hover:text-sky-300"
                >
                  {children}
                </a>
              );
            },
          }}
        >
          {processed}
        </ReactMarkdown>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Hidden file input for note images */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImageUpload(f);
          e.target.value = '';
        }}
      />

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-[180px]">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nota, [[link]] ou @personagem..."
              className="w-full rounded-lg bg-[#0b0e14] border border-slate-700 pl-8 pr-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>
          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1.5 text-xs text-slate-200"
          >
            {folders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => createNote()}
          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" /> Nova Nota
        </button>
      </div>

      {/* Main Split */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0">
        {/* Sidebar list */}
        <div className="lg:col-span-4 rounded-xl bg-[#0b0e14] border border-slate-800 p-2 overflow-y-auto max-h-48 lg:max-h-none space-y-1">
          {filteredNotes.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-500">Nenhuma nota encontrada.</div>
          ) : (
            filteredNotes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setSelectedNoteId(n.id)}
                className={`w-full text-left rounded-lg px-2.5 py-2 transition-colors flex items-start justify-between gap-2 ${
                  activeNote?.id === n.id
                    ? 'bg-amber-500/15 border border-amber-500/40 text-amber-200'
                    : 'hover:bg-slate-800/70 text-slate-300 border border-transparent'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    {n.title}
                  </div>
                  <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                    <FolderOpen className="w-2.5 h-2.5" /> {n.folder}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Active Note Workspace */}
        <div className="lg:col-span-8 rounded-xl bg-[#0e121a] border border-slate-800 flex flex-col min-h-[280px] overflow-hidden relative">
          {activeNote ? (
            <>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800 bg-[#111620]">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => updateActiveNote({ title: e.target.value })}
                    onBlur={() => updateActiveNote({}, true)}
                    className="bg-transparent text-sm font-bold text-white focus:outline-none truncate flex-1"
                  />
                  <input
                    type="text"
                    value={draftFolder}
                    onChange={(e) => updateActiveNote({ folder: e.target.value })}
                    onBlur={() => updateActiveNote({}, true)}
                    placeholder="Pasta / Sessão"
                    className="w-24 rounded bg-slate-900 border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300"
                  />
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      updateActiveNote({}, true);
                      setMode(mode === 'edit' ? 'preview' : 'edit');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-300 font-medium flex items-center gap-1"
                  >
                    {mode === 'edit' ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                    {mode === 'edit' ? 'Leitura' : 'Editar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNote(activeNote.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800"
                    title="Excluir nota"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Markdown Toolbar in Edit Mode */}
              {mode === 'edit' && (
                <div className="px-3 py-1.5 border-b border-slate-800/80 bg-[#0c1017] flex items-center gap-1 flex-wrap text-[11px]">
                  {[
                    { label: 'B', title: 'Negrito', snip: '**texto**' },
                    { label: 'I', title: 'Itálico', snip: '*texto*' },
                    { label: 'H2', title: 'Subtítulo', snip: '\n## Título\n' },
                    { label: 'Lista', title: 'Lista', snip: '\n- Item 1\n- Item 2\n' },
                    { label: 'Check', title: 'Checklist clicável', snip: '\n- [ ] Tarefa\n' },
                    { label: 'Tabela', title: 'Tabela Markdown', snip: '\n| Coluna 1 | Coluna 2 |\n| --- | --- |\n| Valor | Valor |\n' },
                    { label: '[[Nota]]', title: 'Link para Nota', snip: '[[Nome da Nota]]' },
                  ].map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={() => insertSnippet(b.snip)}
                      title={b.title}
                      className="px-2 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 font-mono"
                    >
                      {b.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-semibold flex items-center gap-1"
                    title="Inserir imagem do dispositivo (ou cole com Ctrl+V)"
                  >
                    <ImagePlus className="w-3 h-3" /> Imagem
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      insertSnippet('@');
                      setMentionQuery('');
                      setMentionStartPos(textareaRef.current?.selectionStart || draftContent.length);
                    }}
                    className="px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 font-semibold flex items-center gap-1"
                    title="Mencionar PJ ou NPC da mesa"
                  >
                    <AtSign className="w-3 h-3" /> Personagem
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-3.5 relative">
                {mode === 'edit' ? (
                  <>
                    <textarea
                      ref={textareaRef}
                      value={draftContent}
                      onChange={(e) => handleEditorChange(e.target.value, e.target.selectionStart)}
                      onBlur={() => updateActiveNote({}, true)}
                      onPaste={handlePaste}
                      placeholder="Markdown completo suportado! Cole imagens com Ctrl+V, use [[Outra Nota]] ou @Personagem..."
                      className="w-full h-full min-h-[220px] bg-transparent text-xs font-mono text-slate-200 focus:outline-none resize-none leading-relaxed"
                    />

                    {/* @Mention Autocomplete Dropdown (only table PCs & NPCs) */}
                    {mentionQuery !== null && (
                      <div className="absolute bottom-4 left-4 right-4 max-w-xs rounded-xl bg-[#151a26] border border-sky-500/50 shadow-2xl p-1.5 z-20 space-y-0.5">
                        <div className="px-2 py-1 text-[10px] font-bold uppercase text-sky-400 flex items-center justify-between">
                          <span>Personagens & NPCs da Mesa</span>
                          <button type="button" onClick={() => setMentionQuery(null)}>
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        {mentionMatches.length === 0 ? (
                          <div className="px-2 py-2 text-[11px] text-slate-500">
                            Nenhum PJ ou NPC encontrado nesta mesa.
                          </div>
                        ) : (
                          mentionMatches.slice(0, 6).map((ent) => (
                            <button
                              key={ent.id}
                              type="button"
                              onClick={() => insertMention(ent)}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-sky-500/15 flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="font-bold text-white truncate">{ent.name}</span>
                              <span className="text-[10px] text-slate-400 shrink-0">
                                {ent.kind === 'pc' ? 'PJ' : 'NPC'}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  renderRichMarkdown({ ...activeNote, content: draftContent })
                )}
              </div>

              {backlinks.length > 0 && (
                <div className="px-3.5 py-2 border-t border-slate-800 bg-[#0b0e14] flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold uppercase text-slate-500 mr-1">
                    Citada em ({backlinks.length}):
                  </span>
                  {backlinks.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedNoteId(b.id)}
                      className="text-[11px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300"
                    >
                      {b.title}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
              Crie sua primeira nota de preparação de aventura.
            </div>
          )}
        </div>
      </div>

      {/* Quick Preview Modal for [[Wikilinks]] */}
      {previewModalNote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setPreviewModalNote(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#141821] border border-amber-500/40 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#10131b]">
              <div>
                <div className="text-[10px] uppercase font-bold text-amber-400">{previewModalNote.folder}</div>
                <h3 className="text-sm font-bold text-white">{previewModalNote.title}</h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNoteId(previewModalNote.id);
                    setPreviewModalNote(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-300"
                >
                  Abrir no Editor
                </button>
                <button onClick={() => setPreviewModalNote(null)} className="p-1 text-slate-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 max-h-[60vh] overflow-y-auto">
              {renderRichMarkdown(previewModalNote)}
            </div>
          </div>
        </div>
      )}

      {/* Quick Preview Modal for @CharacterMentions (PJ or NPC) */}
      {previewEntity && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setPreviewEntity(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#141821] border border-sky-500/40 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#10131b]">
              <div>
                <span className="text-[10px] font-bold uppercase text-sky-400">
                  {previewEntity.kind === 'pc' ? 'Personagem Jogador' : 'NPC da Campanha'}
                </span>
                <h3 className="text-sm font-bold text-white">{previewEntity.name}</h3>
                <p className="text-[11px] text-slate-400">{previewEntity.subtitle}</p>
              </div>
              <button onClick={() => setPreviewEntity(null)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-slate-300 max-h-[60vh] overflow-y-auto">
              {previewEntity.npc && (
                <>
                  <p>{previewEntity.npc.description}</p>
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Clichês</div>
                    <div className="flex flex-wrap gap-1.5">
                      {previewEntity.npc.cliches.map((c) => (
                        <span key={c.id} className="px-2 py-1 rounded bg-[#0b0e14] border border-slate-800">
                          {c.name} <strong className="text-emerald-300 font-mono">({c.currentDice}/{c.maxDice}d)</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                  {previewEntity.npc.tools.length > 0 && (
                    <div>
                      <strong className="text-slate-200">Ferramentas:</strong>{' '}
                      {previewEntity.npc.tools.map((t) => `${t.name} (+${t.bonus}d)`).join(', ')}
                    </div>
                  )}
                </>
              )}
              {previewEntity.pc && (
                <>
                  {previewEntity.pc.data.description && <p>{previewEntity.pc.data.description}</p>}
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Clichês</div>
                    <div className="flex flex-wrap gap-1.5">
                      {previewEntity.pc.data.cliches.map((c) => (
                        <span key={c.id} className="px-2 py-1 rounded bg-[#0b0e14] border border-slate-800">
                          {c.name} <strong className="text-emerald-300 font-mono">({c.currentDice}/{c.maxDice}d)</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                  {previewEntity.pc.data.tools.length > 0 && (
                    <div>
                      <strong className="text-slate-200">Ferramentas:</strong>{' '}
                      {previewEntity.pc.data.tools.map((t) => `${t.name} (+${t.bonus}d)`).join(', ')}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
