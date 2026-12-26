import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  ChevronRight,
  ChevronDown,
  ChevronsDownUp,
  Globe,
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
  Clock,
  GitBranch,
} from 'lucide-react';
import type { AdventureNote, CharacterSheet, NpcRecord } from '../types';
import {
  RELATION_PRESETS,
  extractWorldGraph,
  getEventsForNpc,
  getRelationsForNpc,
} from '../lib/worldGraph';
import { FamilyTreeQuickModal } from './FamilyTreePanel';

interface ObsidianNotesPanelProps {
  tableId: string;
  notes: AdventureNote[];
  characters: CharacterSheet[];
  npcs: NpcRecord[];
  onSaveNotes: (notes: AdventureNote[]) => void;
  scenarioFolderName?: string;
  initiallyCollapsedFolders?: string[];
  defaultNewNoteFolder?: string;
  initialSelectedNoteId?: string;
  jumpNoteNonce?: number;
}

interface FolderNode {
  name: string;
  path: string;
  children: FolderNode[];
  notes: AdventureNote[];
}

function normalizeFolderPath(raw: string): string {
  return raw
    .split('/')
    .map((seg) => seg.trim())
    .filter(Boolean)
    .join('/');
}

function extractWikiLinks(content: string): string[] {
  const matches = content.matchAll(/\[\[([^\]]+)\]\]/g);
  return Array.from(new Set(Array.from(matches, (m) => m[1].trim())));
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countNotesInFolder(node: FolderNode): number {
  return (
    node.notes.length +
    node.children.reduce((acc, child) => acc + countNotesInFolder(child), 0)
  );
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
  scenarioFolderName,
  initiallyCollapsedFolders,
  defaultNewNoteFolder = 'Campanha/Sessão 1',
  initialSelectedNoteId,
  jumpNoteNonce,
}) => {
  const [selectedNoteId, setSelectedNoteId] = useState<string>(
    initialSelectedNoteId || notes[0]?.id || ''
  );
  const [activeFolder, setActiveFolder] = useState<string>(defaultNewNoteFolder);
  const [customFolders, setCustomFolders] = useState<string[]>([]);
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newFolderDraft, setNewFolderDraft] = useState('');
  const [newFolderParent, setNewFolderParent] = useState('');

  // All folders start collapsed by default for a clean initial view
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [quickTreePersonName, setQuickTreePersonName] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<'preview' | 'edit'>('preview');
  const [previewModalNote, setPreviewModalNote] = useState<AdventureNote | null>(null);
  const [previewEntity, setPreviewEntity] = useState<TableEntityRef | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  // Autocomplete states: @Mentions and [[Wikilinks]]
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartPos, setMentionStartPos] = useState<number>(0);
  const [wikiQuery, setWikiQuery] = useState<string | null>(null);
  const [wikiStartPos, setWikiStartPos] = useState<number>(0);
  const [autocompleteIndex, setAutocompleteIndex] = useState<number>(0);

  // Local editing state prevents async WebSocket echoes from resetting textarea cursor position!
  const [draftTitle, setDraftTitle] = useState('');
  const [draftFolder, setDraftFolder] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const activeIdRef = useRef<string>('');

  // Inline helpers for ::evento[...] and ::rel[...]
  const [activeHelper, setActiveHelper] = useState<'none' | 'event' | 'relation'>('none');
  const [evDateDraft, setEvDateDraft] = useState('');
  const [evTitleDraft, setEvTitleDraft] = useState('');
  const [evDescDraft, setEvDescDraft] = useState('');
  const [relFromDraft, setRelFromDraft] = useState('');
  const [relLabelDraft, setRelLabelDraft] = useState('pai de');
  const [relToDraft, setRelToDraft] = useState('');

  const worldGraph = useMemo(() => extractWorldGraph(notes, npcs), [notes, npcs]);

  useEffect(() => {
    if (initialSelectedNoteId) {
      const target = notes.find((n) => n.id === initialSelectedNoteId);
      if (target) {
        setSelectedNoteId(target.id);
        expandPathAndAncestors(target.folder || 'Geral');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSelectedNoteId, jumpNoteNonce]);

  // Reset folders to collapsed when switching tables/scenarios
  useEffect(() => {
    setExpandedFolders({});
    setCustomFolders([]);
    setSelectedNoteId(notes[0]?.id || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableId]);

  // Only characters & NPCs belonging to THIS table/scenario!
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
      subtitle: `NPC`,
      npc: n,
    }));
    return [...pcs, ...npcRefs];
  }, [characters, npcs]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) || notes[0] || null,
    [notes, selectedNoteId]
  );

  const mentionMatches = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return tableEntities.filter((e) => e.name.toLowerCase().includes(q)).slice(0, 8);
  }, [mentionQuery, tableEntities]);

  const wikiMatches = useMemo(() => {
    if (wikiQuery === null) return [];
    const q = wikiQuery.trim().toLowerCase();
    return notes
      .filter((n) => n.id !== activeNote?.id)
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          (n.folder || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [wikiQuery, notes, activeNote?.id]);

  const wikiHasExactMatch = useMemo(() => {
    if (wikiQuery === null || !wikiQuery.trim()) return true;
    const q = wikiQuery.trim().toLowerCase();
    return notes.some((n) => n.title.toLowerCase() === q);
  }, [wikiQuery, notes]);

  const allFolderPaths = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => {
      const norm = normalizeFolderPath(n.folder || 'Geral');
      if (norm) set.add(norm);
    });
    customFolders.forEach((f) => {
      const norm = normalizeFolderPath(f);
      if (norm) set.add(norm);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [notes, customFolders]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        (n.folder || '').toLowerCase().includes(q)
    );
  }, [notes, search]);

  // Build hierarchical directory tree from folder paths
  const folderTree = useMemo<FolderNode[]>(() => {
    const rootMap = new Map<string, FolderNode>();

    function ensurePath(fullPath: string): FolderNode {
      const parts = normalizeFolderPath(fullPath || 'Geral').split('/').filter(Boolean);
      const safeParts = parts.length > 0 ? parts : ['Geral'];
      let currentLevel = rootMap;
      let currentPath = '';
      let node!: FolderNode;

      for (const part of safeParts) {
        currentPath = currentPath ? `${currentPath}/${part}` : part;
        let existing = currentLevel.get(part);
        if (!existing) {
          existing = {
            name: part,
            path: currentPath,
            children: [],
            notes: [],
          };
          currentLevel.set(part, existing);
        }
        node = existing;
        // Build a temporary map from children for next segment
        const childMap = new Map<string, FolderNode>();
        for (const ch of existing.children) childMap.set(ch.name, ch);
        currentLevel = new Proxy(childMap, {
          get(target, prop) {
            if (prop === 'set') {
              return (key: string, val: FolderNode) => {
                if (!target.has(key)) {
                  existing!.children.push(val);
                }
                return target.set(key, val);
              };
            }
            const value = Reflect.get(target, prop);
            return typeof value === 'function' ? value.bind(target) : value;
          },
        });
      }
      return node;
    }

    // Add custom folders when not searching
    if (!search.trim()) {
      for (const cf of customFolders) {
        if (normalizeFolderPath(cf)) {
          ensurePath(cf);
        }
      }
    }

    // Add filtered notes
    for (const note of filteredNotes) {
      const targetFolder = ensurePath(note.folder || 'Geral');
      targetFolder.notes.push(note);
    }

    const normScenarioRoot = scenarioFolderName ? normalizeFolderPath(scenarioFolderName) : '';

    function sortNodes(list: FolderNode[], isRoot: boolean): FolderNode[] {
      return list
        .map((n) => ({
          ...n,
          children: sortNodes(n.children, false),
          notes: [...n.notes].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')),
        }))
        .sort((a, b) => {
          if (isRoot && normScenarioRoot) {
            if (a.path === normScenarioRoot) return -1;
            if (b.path === normScenarioRoot) return 1;
          }
          return a.name.localeCompare(b.name, 'pt-BR');
        });
    }

    return sortNodes(Array.from(rootMap.values()), true);
  }, [filteredNotes, customFolders, search, scenarioFolderName]);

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

  function expandPathAndAncestors(folderPath: string) {
    const parts = normalizeFolderPath(folderPath).split('/').filter(Boolean);
    if (parts.length === 0) return;
    setExpandedFolders((prev) => {
      const next = { ...prev };
      let acc = '';
      for (const p of parts) {
        acc = acc ? `${acc}/${p}` : p;
        next[acc] = true;
      }
      return next;
    });
  }

  function createNote(title = 'Nova Nota', folder?: string) {
    const now = new Date().toISOString();
    const targetFolder = normalizeFolderPath(folder || activeFolder || defaultNewNoteFolder) || 'Geral';
    const newNote: AdventureNote = {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      tableId,
      title,
      folder: targetFolder,
      content: `# ${title}\n\nEscreva em **Markdown completo**.\n\n- [ ] Tarefa clicável no modo leitura\n- Use \`[[\` para buscar e linkar notas e \`@\` para citar personagens.`,
      tags: [],
      updatedAt: now,
    };
    const next = [newNote, ...notes];
    onSaveNotes(next);
    setSelectedNoteId(newNote.id);
    setActiveFolder(targetFolder);
    expandPathAndAncestors(targetFolder);
    setMode('edit');
    return newNote;
  }

  function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = normalizeFolderPath(newFolderDraft);
    if (!cleanName) return;
    const fullPath = newFolderParent ? normalizeFolderPath(`${newFolderParent}/${cleanName}`) : cleanName;
    if (!customFolders.includes(fullPath)) {
      setCustomFolders((prev) => [...prev, fullPath]);
    }
    setActiveFolder(fullPath);
    expandPathAndAncestors(fullPath);
    setNewFolderDraft('');
    setNewFolderParent('');
    setShowNewFolderInput(false);
  }

  function toggleFolder(path: string) {
    setExpandedFolders((prev) => ({
      ...prev,
      [path]: !prev[path],
    }));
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
        folder: patch.folder !== undefined ? normalizeFolderPath(patch.folder) || 'Geral' : normalizeFolderPath(draftFolder) || 'Geral',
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

    // 1) Check [[Wikilink]] autocomplete first
    const wikiMatch = before.match(/\[\[([^\]\n]*)$/);
    if (wikiMatch) {
      setWikiQuery(wikiMatch[1]);
      setWikiStartPos(cursorPos - wikiMatch[1].length - 2);
      setMentionQuery(null);
      setAutocompleteIndex(0);
      return;
    }

    // 2) Check @Mention autocomplete
    const mentionMatch = before.match(/(?:^|\s)@([^\s@\n]*)$/);
    if (mentionMatch) {
      setMentionQuery(mentionMatch[1]);
      setMentionStartPos(cursorPos - mentionMatch[1].length - 1);
      setWikiQuery(null);
      setAutocompleteIndex(0);
      return;
    }

    setWikiQuery(null);
    setMentionQuery(null);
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

  function insertWikiLink(noteTitle: string) {
    if (!activeNote) return;
    const el = textareaRef.current;
    const cursor = el ? el.selectionStart : draftContent.length;
    const before = draftContent.slice(0, wikiStartPos);
    let after = draftContent.slice(cursor);
    // Avoid duplicating closing brackets if already present right after cursor
    if (after.startsWith(']]')) {
      after = after.slice(2);
    }
    const token = `[[${noteTitle.trim()}]]`;
    const nextContent = `${before}${token}${after}`;
    updateActiveNote({ content: nextContent }, true);
    setWikiQuery(null);
    setTimeout(() => {
      if (el) {
        const pos = before.length + token.length;
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    }, 0);
  }

  function handleEditorKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Keyboard navigation for [[Wikilink]] dropdown
    if (wikiQuery !== null) {
      const canCreate = Boolean(wikiQuery.trim()) && !wikiHasExactMatch;
      const totalItems = wikiMatches.length + (canCreate ? 1 : 0);

      if (e.key === 'Escape') {
        e.preventDefault();
        setWikiQuery(null);
        return;
      }
      if (totalItems > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setAutocompleteIndex((prev) => (prev + 1) % totalItems);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setAutocompleteIndex((prev) => (prev - 1 + totalItems) % totalItems);
          return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          if (autocompleteIndex < wikiMatches.length) {
            insertWikiLink(wikiMatches[autocompleteIndex].title);
          } else if (canCreate) {
            insertWikiLink(wikiQuery.trim());
          }
          return;
        }
      }
    }

    // Keyboard navigation for @Mention dropdown
    if (mentionQuery !== null) {
      const totalItems = mentionMatches.length;
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionQuery(null);
        return;
      }
      if (totalItems > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setAutocompleteIndex((prev) => (prev + 1) % totalItems);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setAutocompleteIndex((prev) => (prev - 1 + totalItems) % totalItems);
          return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          const chosen = mentionMatches[autocompleteIndex] || mentionMatches[0];
          if (chosen) insertMention(chosen);
          return;
        }
      }
    }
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
      const created = createNote(linkTitle, activeFolder || defaultNewNoteFolder);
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
    const updatedContent = target.content.replace(
      /^(\s*[-*+]\s+)\[([ xX])\]/gm,
      (full, prefix: string, state: string) => {
        currentIdx += 1;
        if (currentIdx === checkboxIndex) {
          const nextMark = state.trim().toLowerCase() === 'x' ? ' ' : 'x';
          return `${prefix}[${nextMark}]`;
        }
        return full;
      }
    );
    updateNoteById(noteId, { content: updatedContent });
    if (activeNote?.id === noteId) {
      setDraftContent(updatedContent);
    }
    if (previewModalNote?.id === noteId) {
      setPreviewModalNote({ ...target, content: updatedContent });
    }
  }

  function formatMentionToken(name: string): string {
    const clean = name.trim().replace(/^@/, '').replace(/^["']|["']$/g, '').trim();
    if (!clean) return '';
    return clean.includes(' ') ? `@"${clean}"` : `@${clean}`;
  }

  function handleInsertEventHelper(e: React.FormEvent) {
    e.preventDefault();
    if (!evTitleDraft.trim()) return;
    const datePart = evDateDraft.trim() || 'Sem data';
    const descPart = evDescDraft.trim() ? ` | ${evDescDraft.trim()}` : '';
    insertSnippet(`\n::evento[${datePart} | ${evTitleDraft.trim()}${descPart}]\n`);
    setEvDateDraft('');
    setEvTitleDraft('');
    setEvDescDraft('');
    setActiveHelper('none');
  }

  function handleInsertRelationHelper(e: React.FormEvent) {
    e.preventDefault();
    if (!relFromDraft.trim() || !relLabelDraft.trim() || !relToDraft.trim()) return;
    const a = formatMentionToken(relFromDraft);
    const b = formatMentionToken(relToDraft);
    insertSnippet(`\n::rel[${a} | ${relLabelDraft.trim()} | ${b}]\n`);
    setRelFromDraft('');
    setRelToDraft('');
    setActiveHelper('none');
  }

  /**
   * Single-pass Markdown preprocessor:
   * - Converts ::evento[...] and ::rel[...] into rich Markdown callouts
   * - Converts [[Note]] -> [Note](wikilink://Note)
   * - Converts @"Name" or @Name -> [Name](mention://id) WITHOUT double-wrapping and WITHOUT displaying '@'
   */
  function preprocessMarkdown(raw: string): string {
    // Format ::evento[Date | Title | Desc] into readable callout preserving @mentions and [[links]]
    let out = raw.replace(/::event(?:o)?\[([^\]]+)\]/gi, (_m, inner: string) => {
      const parts = inner.split('|').map((p) => p.trim());
      const dateLabel = parts.length >= 2 ? parts[0] || 'Sem data' : 'Sem data';
      const title = parts.length >= 2 ? parts[1] || 'Evento' : parts[0] || 'Evento';
      const desc = parts.length >= 3 ? parts.slice(2).join(' | ') : '';
      return `> ⏳ **Evento • ${dateLabel}** — **${title}**${desc ? ` — ${desc}` : ''}`;
    });

    // Format ::rel[A | label | B | note] into readable callout preserving @mentions
    out = out.replace(/::rel(?:acao|ação)?\[([^\]]+)\]/gi, (_m, inner: string) => {
      const parts = inner.split('|').map((p) => p.trim());
      if (parts.length < 3) return _m;
      const from = parts[0];
      const label = parts[1];
      const to = parts[2];
      const note = parts[3] ? ` *(${parts.slice(3).join(' | ')})*` : '';
      return `> 🔗 ${from} — **${label}** — ${to}${note}`;
    });

    out = out.replace(/\[\[([^\]]+)\]\]/g, (_m, title: string) => {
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

    out = out.replace(combinedRegex, (matched) => {
      const stripped = matched.replace(/^@"?|"?$/g, '').toLowerCase();
      const ent = byLower.get(stripped);
      if (!ent) return matched;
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
                    title={ent?.subtitle || 'Personagem'}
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

  const normScenarioRoot = scenarioFolderName ? normalizeFolderPath(scenarioFolderName) : '';

  function renderFolderNode(node: FolderNode, depth = 0): React.ReactNode {
    const isSearching = Boolean(search.trim());
    const isCollapsed = !isSearching && !expandedFolders[node.path];
    const isScenarioRoot = Boolean(normScenarioRoot && node.path === normScenarioRoot);
    const totalNotes = countNotesInFolder(node);
    const isActiveFolder = normalizeFolderPath(activeFolder) === node.path;

    return (
      <div key={node.path} className="select-none">
        <div
          className={`group flex items-center justify-between gap-1 rounded-lg px-1.5 py-1 transition-colors cursor-pointer ${
            isScenarioRoot
              ? 'bg-indigo-500/10 border border-indigo-500/25 text-indigo-200 hover:bg-indigo-500/15 mb-0.5'
              : isActiveFolder
              ? 'bg-slate-800/80 text-amber-200'
              : 'hover:bg-slate-800/50 text-slate-300'
          }`}
          style={{ paddingLeft: `${depth * 12 + 6}px` }}
          onClick={() => {
            setActiveFolder(node.path);
            toggleFolder(node.path);
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {isCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-500" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-500" />
            )}
            {isScenarioRoot ? (
              <Globe className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
            ) : isCollapsed ? (
              <Folder className="w-3.5 h-3.5 shrink-0 text-amber-400/80" />
            ) : (
              <FolderOpen className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            )}
            <span className="text-xs font-semibold truncate">{node.name}</span>
            <span className="text-[10px] text-slate-500 font-mono shrink-0">{totalNotes}</span>
          </div>

          <div
            className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setNewFolderParent(node.path);
                setNewFolderDraft('');
                setShowNewFolderInput(true);
              }}
              className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-amber-300"
              title={`Nova subpasta em ${node.path}`}
            >
              <FolderPlus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => createNote('Nova Nota', node.path)}
              className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-amber-300"
              title={`Nova nota em ${node.path}`}
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>

        {!isCollapsed && (
          <div className="mt-0.5 space-y-0.5">
            {node.children.map((child) => renderFolderNode(child, depth + 1))}
            {node.notes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  setSelectedNoteId(n.id);
                  setActiveFolder(normalizeFolderPath(n.folder || 'Geral'));
                }}
                style={{ paddingLeft: `${(depth + 1) * 12 + 12}px` }}
                className={`w-full text-left rounded-lg pr-2 py-1.5 transition-colors flex items-center gap-1.5 ${
                  activeNote?.id === n.id
                    ? 'bg-amber-500/15 border border-amber-500/40 text-amber-200 font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 border border-transparent'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0 opacity-70" />
                <span className="text-xs truncate">{n.title}</span>
              </button>
            ))}
          </div>
        )}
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
              placeholder="Buscar nota, pasta, [[link]] ou @personagem..."
              className="w-full rounded-lg bg-[#0b0e14] border border-slate-700 pl-8 pr-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {Object.values(expandedFolders).some(Boolean) && (
            <button
              type="button"
              onClick={() => setExpandedFolders({})}
              className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs flex items-center gap-1"
              title="Recolher todas as pastas"
            >
              <ChevronsDownUp className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setNewFolderParent('');
              setNewFolderDraft('');
              setShowNewFolderInput((v) => !v);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center gap-1"
            title="Criar pasta ou subpasta (use / para subpastas)"
          >
            <FolderPlus className="w-3.5 h-3.5 text-amber-400" /> Pasta
          </button>
          <button
            type="button"
            onClick={() => createNote()}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Nova Nota
          </button>
        </div>
      </div>

      {/* Inline New Folder Creator */}
      {showNewFolderInput && (
        <form
          onSubmit={handleCreateFolder}
          className="flex flex-wrap items-center gap-2 rounded-xl bg-[#111620] border border-amber-500/35 px-3 py-2"
        >
          <FolderPlus className="w-4 h-4 text-amber-400 shrink-0" />
          {newFolderParent && (
            <span className="text-[11px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
              {newFolderParent}/
            </span>
          )}
          <input
            type="text"
            autoFocus
            value={newFolderDraft}
            onChange={(e) => setNewFolderDraft(e.target.value)}
            placeholder={newFolderParent ? 'Nome da subpasta...' : 'Ex: Campanha/Sessão 2 ou Locais/Tavernas'}
            className="flex-1 min-w-[160px] rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
          >
            Criar Pasta
          </button>
          <button
            type="button"
            onClick={() => setShowNewFolderInput(false)}
            className="p-1 text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      {/* Main Split */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0">
        {/* Sidebar Directory Tree */}
        <div className="lg:col-span-4 rounded-xl bg-[#0b0e14] border border-slate-800 p-2 overflow-y-auto max-h-56 lg:max-h-none space-y-1">
          {folderTree.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-500">Nenhuma nota encontrada.</div>
          ) : (
            folderTree.map((rootNode) => renderFolderNode(rootNode, 0))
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
                    list={`folders_${tableId}`}
                    value={draftFolder}
                    onChange={(e) => updateActiveNote({ folder: e.target.value })}
                    onBlur={() => updateActiveNote({}, true)}
                    placeholder="Pasta / Subpasta"
                    title="Caminho da pasta (use / para subpastas)"
                    className="w-36 sm:w-44 rounded bg-slate-900 border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 font-mono"
                  />
                  <datalist id={`folders_${tableId}`}>
                    {allFolderPaths.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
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
                    onClick={() => {
                      const el = textareaRef.current;
                      const pos = el ? el.selectionStart : draftContent.length;
                      insertSnippet('[[');
                      setWikiStartPos(pos);
                      setWikiQuery('');
                      setMentionQuery(null);
                      setAutocompleteIndex(0);
                    }}
                    className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-semibold flex items-center gap-1"
                    title="Mencionar e linkar outra nota ([[)"
                  >
                    <Link2 className="w-3 h-3" /> [[Nota]]
                  </button>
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
                      const el = textareaRef.current;
                      const pos = el ? el.selectionStart : draftContent.length;
                      insertSnippet('@');
                      setMentionStartPos(pos);
                      setMentionQuery('');
                      setWikiQuery(null);
                      setAutocompleteIndex(0);
                    }}
                    className="px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 font-semibold flex items-center gap-1"
                    title="Mencionar PJ ou NPC"
                  >
                    <AtSign className="w-3 h-3" /> Personagem
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveHelper((h) => (h === 'event' ? 'none' : 'event'))}
                    className={`px-2 py-0.5 rounded font-semibold flex items-center gap-1 ${
                      activeHelper === 'event'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300'
                    }`}
                    title="Registrar um evento importante na Linha do Tempo (::evento[...])"
                  >
                    <Clock className="w-3 h-3" /> + Evento
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveHelper((h) => (h === 'relation' ? 'none' : 'relation'))}
                    className={`px-2 py-0.5 rounded font-semibold flex items-center gap-1 ${
                      activeHelper === 'relation'
                        ? 'bg-purple-500 text-white'
                        : 'bg-purple-500/20 hover:bg-purple-500/30 text-purple-300'
                    }`}
                    title="Registrar relacionamento ou vínculo familiar entre NPCs (::rel[...])"
                  >
                    <GitBranch className="w-3 h-3" /> + Relação
                  </button>
                </div>
              )}

              {/* Quick Inline Helper for ::evento[...] */}
              {mode === 'edit' && activeHelper === 'event' && (
                <form
                  onSubmit={handleInsertEventHelper}
                  className="px-3 py-2 border-b border-emerald-500/30 bg-emerald-950/20 flex flex-wrap items-center gap-2 text-xs"
                >
                  <input
                    type="text"
                    value={evDateDraft}
                    onChange={(e) => setEvDateDraft(e.target.value)}
                    placeholder="Data / Época (ex: Era 2, Ano 40)"
                    className="w-40 rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    required
                    value={evTitleDraft}
                    onChange={(e) => setEvTitleDraft(e.target.value)}
                    placeholder="Título do Evento..."
                    className="flex-1 min-w-[140px] rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    value={evDescDraft}
                    onChange={(e) => setEvDescDraft(e.target.value)}
                    placeholder="Descrição / @NPCs (opcional)"
                    className="flex-1 min-w-[140px] rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                  >
                    Inserir
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveHelper('none')}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}

              {/* Quick Inline Helper for ::rel[...] */}
              {mode === 'edit' && activeHelper === 'relation' && (
                <form
                  onSubmit={handleInsertRelationHelper}
                  className="px-3 py-2 border-b border-purple-500/30 bg-purple-950/20 flex flex-wrap items-center gap-2 text-xs"
                >
                  <datalist id={`npcs_rel_${tableId}`}>
                    {npcs.map((n) => (
                      <option key={n.id} value={n.name} />
                    ))}
                  </datalist>
                  <input
                    type="text"
                    required
                    list={`npcs_rel_${tableId}`}
                    value={relFromDraft}
                    onChange={(e) => setRelFromDraft(e.target.value)}
                    placeholder="Personagem A"
                    className="w-36 rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1 text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                  <input
                    type="text"
                    required
                    list={`rel_presets_${tableId}`}
                    value={relLabelDraft}
                    onChange={(e) => setRelLabelDraft(e.target.value)}
                    placeholder="Relação (ex: pai de)"
                    className="w-36 rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1 text-xs text-purple-200 focus:outline-none focus:border-purple-500"
                  />
                  <datalist id={`rel_presets_${tableId}`}>
                    {RELATION_PRESETS.map((p) => (
                      <option key={p.label} value={p.label} />
                    ))}
                  </datalist>
                  <input
                    type="text"
                    required
                    list={`npcs_rel_${tableId}`}
                    value={relToDraft}
                    onChange={(e) => setRelToDraft(e.target.value)}
                    placeholder="Personagem B"
                    className="w-36 rounded-lg bg-[#0b0e14] border border-slate-700 px-2 py-1 text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-lg bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs"
                  >
                    Inserir
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveHelper('none')}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}

              <div className="flex-1 overflow-y-auto p-3.5 relative">
                {mode === 'edit' ? (
                  <>
                    <textarea
                      ref={textareaRef}
                      value={draftContent}
                      onChange={(e) => handleEditorChange(e.target.value, e.target.selectionStart)}
                      onKeyDown={handleEditorKeyDown}
                      onBlur={() => updateActiveNote({}, true)}
                      onPaste={handlePaste}
                      placeholder="Markdown completo suportado! Digite [[ para linkar outra nota, @ para mencionar personagens ou cole imagens com Ctrl+V..."
                      className="w-full h-full min-h-[220px] bg-transparent text-xs font-mono text-slate-200 focus:outline-none resize-none leading-relaxed"
                    />

                    {/* [[Wikilink]] Autocomplete Dropdown */}
                    {wikiQuery !== null && (
                      <div className="absolute bottom-4 left-4 right-4 max-w-sm rounded-xl bg-[#151a26] border border-amber-500/50 shadow-2xl p-1.5 z-20 space-y-0.5">
                        <div className="px-2 py-1 text-[10px] font-bold uppercase text-amber-400 flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <Link2 className="w-3 h-3" /> Mencionar Nota (↑↓ Enter)
                          </span>
                          <button type="button" onClick={() => setWikiQuery(null)}>
                            <X className="w-3 h-3" />
                          </button>
                        </div>

                        {wikiMatches.length === 0 && !wikiQuery.trim() ? (
                          <div className="px-2 py-2 text-[11px] text-slate-500">
                            Nenhuma outra nota disponível. Digite um nome para criar um link.
                          </div>
                        ) : (
                          <>
                            {wikiMatches.map((noteItem, idx) => (
                              <button
                                key={noteItem.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  insertWikiLink(noteItem.title);
                                }}
                                onMouseEnter={() => setAutocompleteIndex(idx)}
                                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-xs transition-colors ${
                                  autocompleteIndex === idx
                                    ? 'bg-amber-500/20 text-amber-200'
                                    : 'hover:bg-amber-500/10 text-slate-200'
                                }`}
                              >
                                <span className="font-semibold truncate flex items-center gap-1.5">
                                  <FileText className="w-3 h-3 shrink-0 text-amber-400/80" />
                                  {noteItem.title}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono truncate max-w-[140px] shrink-0">
                                  {noteItem.folder || 'Geral'}
                                </span>
                              </button>
                            ))}

                            {wikiQuery.trim() && !wikiHasExactMatch && (
                              <button
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  insertWikiLink(wikiQuery.trim());
                                }}
                                onMouseEnter={() => setAutocompleteIndex(wikiMatches.length)}
                                className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 text-xs border-t border-slate-800 mt-1 pt-1.5 ${
                                  autocompleteIndex === wikiMatches.length
                                    ? 'bg-amber-500/20 text-amber-200'
                                    : 'hover:bg-amber-500/10 text-slate-300'
                                }`}
                              >
                                <Plus className="w-3 h-3 text-amber-400 shrink-0" />
                                <span className="truncate">
                                  Criar link <strong className="text-amber-300">[[{wikiQuery.trim()}]]</strong>
                                </span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}

                    {/* @Mention Autocomplete Dropdown (only table/scenario PCs & NPCs) */}
                    {mentionQuery !== null && (
                      <div className="absolute bottom-4 left-4 right-4 max-w-xs rounded-xl bg-[#151a26] border border-sky-500/50 shadow-2xl p-1.5 z-20 space-y-0.5">
                        <div className="px-2 py-1 text-[10px] font-bold uppercase text-sky-400 flex items-center justify-between">
                          <span>Personagens & NPCs (↑↓ Enter)</span>
                          <button type="button" onClick={() => setMentionQuery(null)}>
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        {mentionMatches.length === 0 ? (
                          <div className="px-2 py-2 text-[11px] text-slate-500">
                            Nenhum PJ ou NPC encontrado.
                          </div>
                        ) : (
                          mentionMatches.map((ent, idx) => (
                            <button
                              key={ent.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                insertMention(ent);
                              }}
                              onMouseEnter={() => setAutocompleteIndex(idx)}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-xs transition-colors ${
                                autocompleteIndex === idx
                                  ? 'bg-sky-500/20 text-sky-200'
                                  : 'hover:bg-sky-500/10 text-slate-200'
                              }`}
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
              Crie sua primeira nota de preparação.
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
                    expandPathAndAncestors(previewModalNote.folder || 'Geral');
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
                  {previewEntity.kind === 'pc' ? 'Personagem Jogador' : 'NPC'}
                </span>
                <h3 className="text-sm font-bold text-white">{previewEntity.name}</h3>
                <p className="text-[11px] text-slate-400">{previewEntity.subtitle}</p>
              </div>
              <button onClick={() => setPreviewEntity(null)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-slate-300 max-h-[60vh] overflow-y-auto">
              {previewEntity.npc && (() => {
                const npcRels = getRelationsForNpc(worldGraph, previewEntity.npc);
                const npcEvents = getEventsForNpc(worldGraph, previewEntity.npc);
                const hasFamily = npcRels.some((r) => r.category !== 'other');
                return (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <p>{previewEntity.npc.description}</p>
                      {hasFamily && (
                        <button
                          type="button"
                          onClick={() => setQuickTreePersonName(previewEntity.npc!.name)}
                          className="px-2.5 py-1 rounded-lg bg-pink-500/15 hover:bg-pink-500/25 border border-pink-500/35 text-pink-200 font-bold text-[11px] flex items-center gap-1 shrink-0"
                        >
                          <GitBranch className="w-3 h-3" /> Árvore
                        </button>
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase text-slate-500">Clichês</div>
                      <div className="flex flex-wrap gap-1.5">
                        {previewEntity.npc.cliches.map((c) => (
                          <span key={c.id} className="px-2 py-1 rounded bg-[#0b0e14] border border-slate-800">
                            {c.name}{' '}
                            <strong className="text-emerald-300 font-mono">
                              ({c.currentDice}/{c.maxDice}d)
                            </strong>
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
                    {npcRels.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-800">
                        <div className="text-[10px] font-bold uppercase text-purple-400 flex items-center gap-1">
                          <GitBranch className="w-3 h-3" /> Relacionamentos ({npcRels.length})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {npcRels.map((r) => {
                            const targetEnt = r.otherNpcId
                              ? tableEntities.find((e) => e.id === r.otherNpcId)
                              : tableEntities.find(
                                  (e) => e.name.toLowerCase() === r.otherName.toLowerCase()
                                );
                            return (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => targetEnt && setPreviewEntity(targetEnt)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-purple-500/10 border border-purple-500/30 text-[11px] text-slate-200 hover:bg-purple-500/20"
                              >
                                <span className="text-purple-300">{r.label}</span>
                                <strong className="text-white">{r.otherName}</strong>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {npcEvents.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-800">
                        <div className="text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Eventos Importantes ({npcEvents.length})
                        </div>
                        <div className="space-y-1">
                          {npcEvents.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => {
                                const src = notes.find((n) => n.id === ev.sourceNoteId);
                                if (src) {
                                  setPreviewEntity(null);
                                  setPreviewModalNote(src);
                                }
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
              {previewEntity.pc && (
                <>
                  {previewEntity.pc.data.description && <p>{previewEntity.pc.data.description}</p>}
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Clichês</div>
                    <div className="flex flex-wrap gap-1.5">
                      {previewEntity.pc.data.cliches.map((c) => (
                        <span key={c.id} className="px-2 py-1 rounded bg-[#0b0e14] border border-slate-800">
                          {c.name}{' '}
                          <strong className="text-emerald-300 font-mono">
                            ({c.currentDice}/{c.maxDice}d)
                          </strong>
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
      {quickTreePersonName && (
        <FamilyTreeQuickModal
          personName={quickTreePersonName}
          notes={notes}
          npcs={npcs}
          onClose={() => setQuickTreePersonName(null)}
        />
      )}
    </div>
  );
};
