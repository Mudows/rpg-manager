import type { PendingSheetProposal, SheetDiffEntry } from '../types';

export function computeSheetDiffs(
  original: Record<string, unknown>,
  proposed: Record<string, unknown>,
  prefix = ''
): SheetDiffEntry[] {
  const diffs: SheetDiffEntry[] = [];
  const keys = new Set([...Object.keys(original || {}), ...Object.keys(proposed || {})]);

  for (const key of keys) {
    const path = prefix ? `${prefix}.${key}` : key;
    const a = original?.[key];
    const b = proposed?.[key];

    if (JSON.stringify(a) === JSON.stringify(b)) continue;

    const aIsObj = a && typeof a === 'object' && !Array.isArray(a);
    const bIsObj = b && typeof b === 'object' && !Array.isArray(b);

    if (aIsObj && bIsObj) {
      diffs.push(
        ...computeSheetDiffs(
          a as Record<string, unknown>,
          b as Record<string, unknown>,
          path
        )
      );
    } else {
      diffs.push({
        path,
        label: prettifyPath(path),
        oldValue: a,
        newValue: b,
      });
    }
  }

  return diffs;
}

function prettifyPath(path: string): string {
  return path
    .split('.')
    .map((part) => part.replace(/_/g, ' '))
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' › ');
}

export function formatDiffValue(val: unknown): string {
  if (val === undefined || val === null || val === '') return '(vazio)';
  if (typeof val === 'boolean') return val ? 'Sim' : 'Não';
  if (Array.isArray(val)) return `${val.length} item(ns)`;
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

/**
 * Caminho B: Compact shareable string for WhatsApp / Discord async approval
 */
export function encodeProposalCode(proposal: PendingSheetProposal): string {
  const json = JSON.stringify(proposal);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return 'MESADIFF1:' + btoa(bin);
}

export function decodeProposalCode(code: string): PendingSheetProposal {
  const cleaned = code.trim();
  const payload = cleaned.startsWith('MESADIFF1:') ? cleaned.slice(10) : cleaned;
  const bin = atob(payload);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const json = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(json) as PendingSheetProposal;
  if (!parsed?.id || !parsed?.characterId || !parsed?.proposedData) {
    throw new Error('Código de alteração de ficha inválido.');
  }
  return parsed;
}
