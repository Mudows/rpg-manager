import React, { useState, useEffect } from 'react';
import { Shield, KeyRound, Copy, Check, Download, Upload, X } from 'lucide-react';
import QRCode from 'qrcode';
import type { LocalPassport } from '../types';
import {
  AVATAR_COLORS,
  createLocalPassport,
  exportPassportCode,
  importPassportCode,
  saveLocalPassport,
} from '../lib/identity';

interface PassportModalProps {
  passport: LocalPassport | null;
  onSave: (passport: LocalPassport) => void;
  onClose?: () => void;
  required?: boolean;
}

export const PassportModal: React.FC<PassportModalProps> = ({
  passport,
  onSave,
  onClose,
  required = false,
}) => {
  const [name, setName] = useState(passport?.name || '');
  const [color, setColor] = useState(passport?.avatarColor || AVATAR_COLORS[0]);
  const [tab, setTab] = useState<'profile' | 'backup'>('profile');
  const [importText, setImportText] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [qrUrl, setQrUrl] = useState('');

  const exportedCode = passport ? exportPassportCode(passport) : '';

  useEffect(() => {
    if (tab === 'backup' && exportedCode) {
      QRCode.toDataURL(exportedCode, { width: 220, margin: 1 })
        .then(setQrUrl)
        .catch(() => setQrUrl(''));
    }
  }, [tab, exportedCode]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Digite como você quer ser chamado na mesa.');
      return;
    }
    setError('');
    if (passport) {
      const updated: LocalPassport = { ...passport, name: name.trim(), avatarColor: color };
      saveLocalPassport(updated);
      onSave(updated);
    } else {
      const created = await createLocalPassport(name.trim(), color);
      onSave(created);
    }
    onClose?.();
  }

  function handleImport() {
    try {
      const imported = importPassportCode(importText);
      onSave(imported);
      setImportText('');
      setError('');
      onClose?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao importar passaporte.');
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(exportedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#151923] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#11141c]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                {passport ? 'Seu Passaporte Local' : 'Criar Passaporte Local'}
              </h2>
              <p className="text-xs text-slate-400">Identidade offline sem cadastro em nuvem</p>
            </div>
          </div>
          {!required && onClose && (
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="flex border-b border-slate-800 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`flex-1 py-2.5 transition-colors ${
              tab === 'profile' ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-500/5' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Perfil Local
          </button>
          <button
            type="button"
            onClick={() => setTab('backup')}
            className={`flex-1 py-2.5 transition-colors ${
              tab === 'backup' ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-500/5' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Exportar / Importar
          </button>
        </div>

        <div className="p-5">
          {tab === 'profile' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Nome na Mesa</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Rafael, Ana, Mestre..."
                  autoFocus
                  className="w-full rounded-xl bg-[#0d1017] border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">Cor do Avatar</label>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-8 h-8 rounded-full transition-transform ${
                        color === c ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              {passport && (
                <div className="rounded-xl bg-[#0d1017] border border-slate-800 p-3 flex items-center gap-2.5">
                  <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-400">ID Criptográfico (Chave Pública)</div>
                    <div className="text-xs font-mono text-emerald-300 truncate">{passport.id}</div>
                  </div>
                </div>
              )}

              {error && <p className="text-xs text-red-400">{error}</p>}

              <button
                type="submit"
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 text-sm transition-colors shadow-lg shadow-amber-500/20"
              >
                {passport ? 'Salvar Alterações' : 'Gerar Chave Local e Entrar'}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {passport && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5 text-amber-400" /> Exportar Passaporte
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 flex items-center gap-1"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copiado!' : 'Copiar Código'}
                    </button>
                  </div>
                  {qrUrl && (
                    <div className="flex justify-center p-3 bg-white rounded-xl">
                      <img src={qrUrl} alt="QR Code Passaporte" className="w-44 h-44" />
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400">
                    Guarde este código para restaurar sua identidade e vínculos de mesa em outro celular ou notebook.
                  </p>
                </div>
              )}

              <div className="border-t border-slate-800 pt-4 space-y-2">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-emerald-400" /> Importar Passaporte Existente
                </label>
                <textarea
                  rows={3}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Cole aqui seu código RPGPASS1:..."
                  className="w-full rounded-xl bg-[#0d1017] border border-slate-700 p-2.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-emerald-500"
                />
                {error && <p className="text-xs text-red-400">{error}</p>}
                <button
                  type="button"
                  onClick={handleImport}
                  disabled={!importText.trim()}
                  className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold py-2 text-xs transition-colors"
                >
                  Restaurar Passaporte
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
