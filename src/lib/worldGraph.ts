import type {
  AdventureNote,
  NpcRecord,
  RelationCategory,
  WorldEventEntry,
  WorldRelationEntry,
} from '../types';

export interface WorldGraph {
  events: WorldEventEntry[];
  relations: WorldRelationEntry[];
}

export interface ProjectedNpcRelation {
  id: string;
  otherName: string;
  otherNpcId?: string;
  label: string;
  category: RelationCategory;
  note?: string;
  source: 'note' | 'manual';
  sourceNoteId?: string;
  sourceNoteTitle?: string;
  manualOwnerNpcId?: string;
  manualRelationId?: string;
}

export const RELATION_PRESETS: Array<{
  label: string;
  category: RelationCategory;
  group: 'Família' | 'Social';
}> = [
  { label: 'pai de', category: 'parent', group: 'Família' },
  { label: 'mãe de', category: 'parent', group: 'Família' },
  { label: 'filho de', category: 'child', group: 'Família' },
  { label: 'filha de', category: 'child', group: 'Família' },
  { label: 'cônjuge de', category: 'spouse', group: 'Família' },
  { label: 'irmão de', category: 'sibling', group: 'Família' },
  { label: 'irmã de', category: 'sibling', group: 'Família' },
  { label: 'aliado de', category: 'other', group: 'Social' },
  { label: 'rival de', category: 'other', group: 'Social' },
  { label: 'inimigo de', category: 'other', group: 'Social' },
  { label: 'mentor de', category: 'other', group: 'Social' },
  { label: 'aprendiz de', category: 'other', group: 'Social' },
  { label: 'chefe de', category: 'other', group: 'Social' },
  { label: 'subordinado de', category: 'other', group: 'Social' },
  { label: 'amigo de', category: 'other', group: 'Social' },
  { label: 'amante de', category: 'other', group: 'Social' },
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cleanEntityToken(raw: string): string {
  return raw
    .trim()
    .replace(/^@/, '')
    .replace(/^["']|["']$/g, '')
    .trim();
}

export function classifyRelation(rawLabel: string): {
  category: RelationCategory;
  inverseLabel: string;
} {
  const norm = rawLabel.trim().toLowerCase();

  // Parent -> Child
  if (
    /^(pai|mãe|mae|pai\/mãe|genitor|genitora|padrasto|madrasta)(\s+de)?$/.test(norm)
  ) {
    return { category: 'parent', inverseLabel: 'filho(a) de' };
  }

  // Child -> Parent
  if (/^(filho|filha|filho\(a\)|enteado|enteada|herdeiro|herdeira)(\s+de)?$/.test(norm)) {
    return { category: 'child', inverseLabel: 'pai/mãe de' };
  }

  // Spouse / Partner
  if (
    /^(cônjuge|conjuge|esposo|esposa|marido|mulher|casado com|casada com|parceiro|parceira|noivo|noiva)(\s+de)?$/.test(
      norm
    )
  ) {
    return { category: 'spouse', inverseLabel: 'cônjuge de' };
  }

  // Sibling
  if (/^(irmão|irmao|irmã|irma|irmão\/irmã|gêmeo|gemeo|gêmea|gemea)(\s+de)?$/.test(norm)) {
    return { category: 'sibling', inverseLabel: 'irmão/irmã de' };
  }

  // Other directional social relations
  if (/^(avô|avo|avó)(\s+de)?$/.test(norm)) {
    return { category: 'other', inverseLabel: 'neto(a) de' };
  }
  if (/^(neto|neta|neto\(a\))(\s+de)?$/.test(norm)) {
    return { category: 'other', inverseLabel: 'avô/avó de' };
  }
  if (/^(tio|tia)(\s+de)?$/.test(norm)) {
    return { category: 'other', inverseLabel: 'sobrinho(a) de' };
  }
  if (/^(sobrinho|sobrinha)(\s+de)?$/.test(norm)) {
    return { category: 'other', inverseLabel: 'tio/tia de' };
  }
  if (/^(mentor|mentora|mestre|mestra|professor|professora)(\s+de)?$/.test(norm)) {
    return { category: 'other', inverseLabel: 'aprendiz de' };
  }
  if (/^(aprendiz|discípulo|discipulo|discípula|discipula|aluno|aluna)(\s+de)?$/.test(norm)) {
    return { category: 'other', inverseLabel: 'mentor de' };
  }
  if (/^(chefe|líder|lider|senhor|senhora|patrão|patrao|comandante)(\s+de)?$/.test(norm)) {
    return { category: 'other', inverseLabel: 'subordinado de' };
  }
  if (/^(subordinado|subordinada|servo|serva|lacaio|vassalo|vassala)(\s+de)?$/.test(norm)) {
    return { category: 'other', inverseLabel: 'chefe de' };
  }
  if (
    /^(aliado|aliada|amigo|amiga|rival|inimigo|inimiga|amante|sócio|socio|sócia|socia|colega)(\s+de)?$/.test(
      norm
    )
  ) {
    return { category: 'other', inverseLabel: rawLabel.trim() };
  }

  return { category: 'other', inverseLabel: `${rawLabel.trim()} (vínculo)` };
}

export function computeDateSortKey(dateLabel: string, fallbackIndex: number): number {
  const clean = dateLabel.trim();
  const isBefore = /\b(a\.?c\.?|antes|b\.?c\.?)\b/i.test(clean);
  const nums = clean.match(/-?\d+/g);
  if (!nums || nums.length === 0) {
    return 1_000_000_000 + fallbackIndex;
  }
  // Support "Era 2, Ano 340" or simple "1492" or "-300"
  if (nums.length === 1) {
    const val = Number(nums[0]);
    return isBefore && val > 0 ? -val : val;
  }
  const major = Number(nums[0]);
  const minor = Number(nums[1]);
  const combined = major * 100_000 + minor;
  return isBefore && combined > 0 ? -combined : combined;
}

function extractMentionedNpcsInText(
  text: string,
  npcs: NpcRecord[]
): { names: string[]; npcIds: string[] } {
  const namesSet = new Set<string>();
  const npcIdsSet = new Set<string>();

  if (npcs.length > 0) {
    const sorted = [...npcs].sort((a, b) => b.name.length - a.name.length);
    for (const npc of sorted) {
      const esc = escapeRegExp(npc.name);
      const rx = new RegExp(`(?:"${esc}"|@"${esc}"|@${esc}(?![\\wÀ-ÿ]))`, 'i');
      if (rx.test(text)) {
        namesSet.add(npc.name);
        npcIdsSet.add(npc.id);
      }
    }
  }

  // Also catch explicit @"Name" mentions even if NPC sheet isn't created yet
  for (const m of text.matchAll(/@"([^"]+)"/g)) {
    const nm = m[1].trim();
    if (nm) namesSet.add(nm);
  }

  return {
    names: Array.from(namesSet),
    npcIds: Array.from(npcIdsSet),
  };
}

export function extractWorldGraph(
  notes: AdventureNote[],
  npcs: NpcRecord[]
): WorldGraph {
  const npcByLower = new Map<string, NpcRecord>();
  for (const npc of npcs) {
    npcByLower.set(npc.name.trim().toLowerCase(), npc);
  }

  const events: WorldEventEntry[] = [];
  const relations: WorldRelationEntry[] = [];
  const seenRelKeys = new Set<string>();

  let eventCounter = 0;

  for (const note of notes) {
    const lines = note.content.split(/\r?\n/);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // 1) Parse ::evento[Data | Título | Descrição opcional]
      const evMatch = line.match(/::event(?:o)?\[([^\]]+)\]/i);
      if (evMatch) {
        const parts = evMatch[1].split('|').map((p) => p.trim());
        const dateLabel = parts.length >= 2 ? parts[0] || 'Sem data' : 'Sem data';
        const title = parts.length >= 2 ? parts[1] || 'Evento sem título' : parts[0] || 'Evento';
        const inlineDesc = parts.length >= 3 ? parts.slice(2).join(' | ') : '';

        // Collect following lines until next ::evento[ or markdown heading for participant detection
        const scopeLines = [line];
        for (let j = i + 1; j < lines.length; j++) {
          const nextLine = lines[j];
          if (/::event(?:o)?\[/i.test(nextLine) || /^#{1,6}\s+/.test(nextLine)) {
            break;
          }
          scopeLines.push(nextLine);
        }
        const scopeText = scopeLines.join('\n');
        const { names, npcIds } = extractMentionedNpcsInText(scopeText, npcs);

        events.push({
          id: `ev_${note.id}_${i}`,
          dateLabel,
          sortKey: computeDateSortKey(dateLabel, eventCounter++),
          title,
          description: inlineDesc,
          sourceNoteId: note.id,
          sourceNoteTitle: note.title,
          sourceNoteFolder: note.folder || 'Geral',
          participantNames: names,
          participantNpcIds: npcIds,
        });
      }

      // 2) Parse ::rel[@NPC A | tipo | @NPC B | nota opcional]
      const relMatches = line.matchAll(/::rel(?:acao|ação)?\[([^\]]+)\]/gi);
      for (const rm of relMatches) {
        const parts = rm[1].split('|').map((p) => p.trim());
        if (parts.length < 3) continue;
        const fromName = cleanEntityToken(parts[0]);
        const label = parts[1];
        const toName = cleanEntityToken(parts[2]);
        const extraNote = parts[3] ? parts.slice(3).join(' | ') : undefined;
        if (!fromName || !label || !toName) continue;

        const key = `${fromName.toLowerCase()}|${label.toLowerCase()}|${toName.toLowerCase()}`;
        if (seenRelKeys.has(key)) continue;
        seenRelKeys.add(key);

        const fromNpc = npcByLower.get(fromName.toLowerCase());
        const toNpc = npcByLower.get(toName.toLowerCase());
        const { category, inverseLabel } = classifyRelation(label);

        relations.push({
          id: `rel_${note.id}_${i}_${relations.length}`,
          fromName: fromNpc?.name || fromName,
          fromNpcId: fromNpc?.id,
          toName: toNpc?.name || toName,
          toNpcId: toNpc?.id,
          label,
          inverseLabel,
          category,
          note: extraNote,
          source: 'note',
          sourceNoteId: note.id,
          sourceNoteTitle: note.title,
        });
      }
    }
  }

  // 3) Merge manual relations stored directly on NPCs
  for (const npc of npcs) {
    for (const mr of npc.manualRelations || []) {
      const targetNpc =
        (mr.targetNpcId ? npcs.find((n) => n.id === mr.targetNpcId) : undefined) ||
        npcByLower.get(mr.targetName.trim().toLowerCase());
      const targetName = targetNpc?.name || mr.targetName.trim();
      if (!targetName || !mr.label.trim()) continue;

      const key = `${npc.name.toLowerCase()}|${mr.label.trim().toLowerCase()}|${targetName.toLowerCase()}`;
      if (seenRelKeys.has(key)) continue;
      seenRelKeys.add(key);

      const { category, inverseLabel } = classifyRelation(mr.label);
      relations.push({
        id: `mrel_${npc.id}_${mr.id}`,
        fromName: npc.name,
        fromNpcId: npc.id,
        toName: targetName,
        toNpcId: targetNpc?.id,
        label: mr.label.trim(),
        inverseLabel,
        category,
        note: mr.note,
        source: 'manual',
        manualOwnerNpcId: npc.id,
        manualRelationId: mr.id,
      });
    }
  }

  events.sort((a, b) => a.sortKey - b.sortKey);

  return { events, relations };
}

export function getRelationsForNpc(
  graph: WorldGraph,
  npc: NpcRecord
): ProjectedNpcRelation[] {
  const normName = npc.name.trim().toLowerCase();
  const out: ProjectedNpcRelation[] = [];
  const seen = new Set<string>();

  for (const r of graph.relations) {
    const isFrom = r.fromNpcId === npc.id || r.fromName.toLowerCase() === normName;
    const isTo = r.toNpcId === npc.id || r.toName.toLowerCase() === normName;

    if (isFrom && !isTo) {
      const dedup = `${r.toName.toLowerCase()}|${r.label.toLowerCase()}`;
      if (seen.has(dedup)) continue;
      seen.add(dedup);
      out.push({
        id: `${r.id}_fwd`,
        otherName: r.toName,
        otherNpcId: r.toNpcId,
        label: r.label,
        category: r.category,
        note: r.note,
        source: r.source,
        sourceNoteId: r.sourceNoteId,
        sourceNoteTitle: r.sourceNoteTitle,
        manualOwnerNpcId: r.manualOwnerNpcId,
        manualRelationId: r.manualRelationId,
      });
    } else if (isTo && !isFrom) {
      const invCategory: RelationCategory =
        r.category === 'parent'
          ? 'child'
          : r.category === 'child'
          ? 'parent'
          : r.category;
      const dedup = `${r.fromName.toLowerCase()}|${r.inverseLabel.toLowerCase()}`;
      if (seen.has(dedup)) continue;
      seen.add(dedup);
      out.push({
        id: `${r.id}_inv`,
        otherName: r.fromName,
        otherNpcId: r.fromNpcId,
        label: r.inverseLabel,
        category: invCategory,
        note: r.note,
        source: r.source,
        sourceNoteId: r.sourceNoteId,
        sourceNoteTitle: r.sourceNoteTitle,
        manualOwnerNpcId: r.manualOwnerNpcId,
        manualRelationId: r.manualRelationId,
      });
    }
  }

  return out;
}

export function getEventsForNpc(
  graph: WorldGraph,
  npc: NpcRecord
): WorldEventEntry[] {
  const normName = npc.name.trim().toLowerCase();
  return graph.events.filter(
    (ev) =>
      ev.participantNpcIds.includes(npc.id) ||
      ev.participantNames.some((n) => n.toLowerCase() === normName)
  );
}

// --- Family Tree Graph Builder ---

export interface FamilyPersonNode {
  key: string; // lowercase canonical name
  name: string;
  npcId?: string;
  generation: number;
  parentKeys: string[];
  childKeys: string[];
  spouseKeys: string[];
  siblingKeys: string[];
}

export interface FamilyLineage {
  id: string;
  title: string;
  generations: Array<{
    level: number;
    people: FamilyPersonNode[];
  }>;
  edges: Array<{
    type: 'parent_child' | 'spouse' | 'sibling';
    fromKey: string;
    toKey: string;
  }>;
}

export function buildFamilyLineages(
  graph: WorldGraph,
  npcs: NpcRecord[]
): FamilyLineage[] {
  const familyRels = graph.relations.filter(
    (r) =>
      r.category === 'parent' ||
      r.category === 'child' ||
      r.category === 'spouse' ||
      r.category === 'sibling'
  );

  if (familyRels.length === 0) return [];

  const npcByLower = new Map<string, NpcRecord>();
  for (const n of npcs) npcByLower.set(n.name.trim().toLowerCase(), n);

  const peopleMap = new Map<string, FamilyPersonNode>();

  function ensurePerson(name: string, npcId?: string): FamilyPersonNode {
    const key = name.trim().toLowerCase();
    let existing = peopleMap.get(key);
    if (!existing) {
      const matchedNpc = npcByLower.get(key);
      existing = {
        key,
        name: matchedNpc?.name || name.trim(),
        npcId: npcId || matchedNpc?.id,
        generation: 0,
        parentKeys: [],
        childKeys: [],
        spouseKeys: [],
        siblingKeys: [],
      };
      peopleMap.set(key, existing);
    }
    return existing;
  }

  const allEdges: FamilyLineage['edges'] = [];
  const edgeSet = new Set<string>();

  function addUnique(arr: string[], val: string) {
    if (!arr.includes(val)) arr.push(val);
  }

  for (const r of familyRels) {
    const a = ensurePerson(r.fromName, r.fromNpcId);
    const b = ensurePerson(r.toName, r.toNpcId);
    if (a.key === b.key) continue;

    if (r.category === 'parent') {
      addUnique(a.childKeys, b.key);
      addUnique(b.parentKeys, a.key);
      const ek = `pc:${a.key}->${b.key}`;
      if (!edgeSet.has(ek)) {
        edgeSet.add(ek);
        allEdges.push({ type: 'parent_child', fromKey: a.key, toKey: b.key });
      }
    } else if (r.category === 'child') {
      addUnique(b.childKeys, a.key);
      addUnique(a.parentKeys, b.key);
      const ek = `pc:${b.key}->${a.key}`;
      if (!edgeSet.has(ek)) {
        edgeSet.add(ek);
        allEdges.push({ type: 'parent_child', fromKey: b.key, toKey: a.key });
      }
    } else if (r.category === 'spouse') {
      addUnique(a.spouseKeys, b.key);
      addUnique(b.spouseKeys, a.key);
      const pair = [a.key, b.key].sort().join('<->');
      const ek = `sp:${pair}`;
      if (!edgeSet.has(ek)) {
        edgeSet.add(ek);
        allEdges.push({ type: 'spouse', fromKey: a.key, toKey: b.key });
      }
    } else if (r.category === 'sibling') {
      addUnique(a.siblingKeys, b.key);
      addUnique(b.siblingKeys, a.key);
      const pair = [a.key, b.key].sort().join('<->');
      const ek = `sb:${pair}`;
      if (!edgeSet.has(ek)) {
        edgeSet.add(ek);
        allEdges.push({ type: 'sibling', fromKey: a.key, toKey: b.key });
      }
    }
  }

  // Find connected components (separate families / houses)
  const visited = new Set<string>();
  const lineages: FamilyLineage[] = [];

  for (const person of peopleMap.values()) {
    if (visited.has(person.key)) continue;

    const compKeys: string[] = [];
    const queue = [person.key];
    visited.add(person.key);

    while (queue.length > 0) {
      const cur = queue.shift()!;
      compKeys.push(cur);
      const node = peopleMap.get(cur)!;
      const neighbors = [
        ...node.parentKeys,
        ...node.childKeys,
        ...node.spouseKeys,
        ...node.siblingKeys,
      ];
      for (const nb of neighbors) {
        if (!visited.has(nb)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }

    // Assign generation levels via Bellman-Ford style relaxation (handles spouses & siblings cleanly)
    const gen = new Map<string, number>();
    for (const k of compKeys) gen.set(k, 0);

    for (let iter = 0; iter < compKeys.length * 2; iter++) {
      let changed = false;
      for (const k of compKeys) {
        const node = peopleMap.get(k)!;
        const g = gen.get(k)!;
        for (const child of node.childKeys) {
          if ((gen.get(child) ?? 0) < g + 1) {
            gen.set(child, g + 1);
            changed = true;
          }
        }
        for (const sp of node.spouseKeys) {
          const spG = gen.get(sp) ?? 0;
          if (spG < g) {
            gen.set(sp, g);
            changed = true;
          }
        }
        for (const sb of node.siblingKeys) {
          const sbG = gen.get(sb) ?? 0;
          if (sbG < g) {
            gen.set(sb, g);
            changed = true;
          }
        }
      }
      if (!changed) break;
    }

    // Normalize min generation to 0
    const minGen = Math.min(...compKeys.map((k) => gen.get(k) ?? 0));
    const byGen = new Map<number, FamilyPersonNode[]>();

    for (const k of compKeys) {
      const node = peopleMap.get(k)!;
      const level = (gen.get(k) ?? 0) - minGen;
      node.generation = level;
      if (!byGen.has(level)) byGen.set(level, []);
      byGen.get(level)!.push(node);
    }

    const sortedLevels = Array.from(byGen.keys()).sort((a, b) => a - b);
    const generations = sortedLevels.map((level) => ({
      level,
      people: byGen.get(level)!.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    }));

    const compSet = new Set(compKeys);
    const compEdges = allEdges.filter((e) => compSet.has(e.fromKey) && compSet.has(e.toKey));
    const rootNames = generations[0]?.people.map((p) => p.name).slice(0, 2).join(' & ') || 'Linhagem';

    lineages.push({
      id: `lin_${lineages.length + 1}`,
      title: `Linhagem de ${rootNames}`,
      generations,
      edges: compEdges,
    });
  }

  return lineages;
}
