import type { LocalPassport, PublicIdentity } from '../types';

const PASSPORT_KEY = 'mesarpg.passport.v1';

export const AVATAR_COLORS = [
  '#f59e0b', // amber
  '#ef4444', // red
  '#10b981', // emerald
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#14b8a6', // teal
  '#f97316', // orange
];

async function deriveFingerprint(pubJwk: JsonWebKey): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify({ x: pubJwk.x, y: pubJwk.y, crv: pubJwk.crv }));
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hash = await crypto.subtle.digest('SHA-256', data);
    const bytes = Array.from(new Uint8Array(hash)).slice(0, 8);
    return 'ID-' + bytes.map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  return 'ID-' + Math.random().toString(36).slice(2, 10).toUpperCase();
}

export async function createLocalPassport(name: string, avatarColor: string): Promise<LocalPassport> {
  let publicKeyJwk: JsonWebKey;
  let privateKeyJwk: JsonWebKey;

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const keyPair = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign', 'verify']
    );
    publicKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
    privateKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);
  } else {
    // Fallback for non-HTTPS LAN IPs where Web Crypto subtle may be restricted in mobile browsers
    const rand = () =>
      Array.from({ length: 32 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0')).join('');
    publicKeyJwk = { kty: 'EC', crv: 'P-256', x: rand(), y: rand() };
    privateKeyJwk = { ...publicKeyJwk, d: rand() };
  }

  const id = await deriveFingerprint(publicKeyJwk);
  const passport: LocalPassport = {
    id,
    name: name.trim() || 'Aventureiro',
    avatarColor: avatarColor || AVATAR_COLORS[0],
    publicKeyJwk,
    privateKeyJwk,
    createdAt: new Date().toISOString(),
  };

  saveLocalPassport(passport);
  return passport;
}

export function loadLocalPassport(): LocalPassport | null {
  try {
    const raw = localStorage.getItem(PASSPORT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalPassport;
    if (!parsed?.id || !parsed?.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalPassport(passport: LocalPassport): void {
  localStorage.setItem(PASSPORT_KEY, JSON.stringify(passport));
}

export function toPublicIdentity(passport: LocalPassport): PublicIdentity {
  return {
    id: passport.id,
    name: passport.name,
    avatarColor: passport.avatarColor,
  };
}

export function exportPassportCode(passport: LocalPassport): string {
  const json = JSON.stringify(passport);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return 'RPGPASS1:' + btoa(bin);
}

export function importPassportCode(code: string): LocalPassport {
  const trimmed = code.trim();
  const payload = trimmed.startsWith('RPGPASS1:') ? trimmed.slice(9) : trimmed;
  const bin = atob(payload);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const json = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(json) as LocalPassport;
  if (!parsed?.id || !parsed?.name || !parsed?.publicKeyJwk) {
    throw new Error('Código de Passaporte inválido.');
  }
  saveLocalPassport(parsed);
  return parsed;
}
