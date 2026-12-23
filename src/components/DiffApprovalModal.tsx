import React, { useState } from 'react';
import { Check, Copy, FileDiff, Send, Upload, X, CheckCircle2, XCircle } from 'lucide-react';
import type { PendingSheetProposal, UserRole } from '../types';
import { decodeProposalCode, encodeProposalCode, formatDiffValue } from '../lib/diffEngine';

interface DiffApprovalModalProps {
  role: UserRole;
  proposals: PendingSheetProposal[];
  onResolveProposal?: (proposalId: string, decision: 'approved' | 'rejected') => void;
  onImportProposalCode?: (proposal: PendingSheetProposal) => void;
  onClose: () => void;
}

export const DiffApprovalModal: React.FC<DiffApprovalModalProps> = ({
  role,
  proposals,
  onResolveProposal,
  onImportProposalCode,
  onClose,
}) => {
  const [importCode, setImportCode] = useState('');
  const [importError, setImportError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const pending = proposals.filter((p) => p.status === 'pending');

  function handleCopyCode(prop: PendingSheetProposal) {
    navigator.clipboard.writeText(encodeProposalCode(prop));
    setCopiedId(prop.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function handleImport() {
    try {
      const decoded = decodeProposalCode(importCode);
      onImportProposalCode?.(decoded);
      setImportCode('');
      setImportError('');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Código inválido.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#141821] border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#10131b]">
          <div className="flex items-center gap-2">
            <FileDiff className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-white">
                {role === 'gm' ? 'Aprovação de Fichas (Fora de Sessão)' : 'Alterações Pendentes na Ficha'}
              </h2>
              <p className="text-[11px] text-slate-400">
                Sincronização local ou envio assíncrono via código (WhatsApp / Discord)
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* GM Import Code Box (Caminho B) */}
          {role === 'gm' && onImportProposalCode && (
            <div className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3.5 space-y-2">
              <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-amber-400" /> Importar Código de Alteração (Caminho B)
              </div>
              <p className="text-[11px] text-slate-400">
                Recebeu um código <code className="text-amber-300">MESADIFF1:...</code> de um jogador fora da sessão? Cole abaixo para revisar e aprovar.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={importCode}
                  onChange={(e) => setImportCode(e.target.value)}
                  placeholder="Cole o código MESADIFF1:..."
                  className="flex-1 rounded-lg bg-[#141821] border border-slate-700 px-3 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={handleImport}
                  disabled={!importCode.trim()}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs"
                >
                  Importar
                </button>
              </div>
              {importError && <p className="text-xs text-red-400">{importError}</p>}
            </div>
          )}

          {/* Pending Proposals List */}
          {pending.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              Nenhuma alteração pendente de aprovação no momento.
            </div>
          ) : (
            pending.map((prop) => (
              <div
                key={prop.id}
                className="rounded-xl bg-[#0e121a] border border-amber-500/35 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">{prop.characterName}</div>
                    <div className="text-[11px] text-slate-400">
                      Jogador: <strong className="text-slate-200">{prop.playerName}</strong> •{' '}
                      {new Date(prop.createdAt).toLocaleString('pt-BR')}
                    </div>
                  </div>
                  {role === 'player' && (
                    <button
                      type="button"
                      onClick={() => handleCopyCode(prop)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                    >
                      {copiedId === prop.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === prop.id ? 'Código Copiado!' : 'Copiar p/ WhatsApp'}
                    </button>
                  )}
                </div>

                {prop.note && (
                  <p className="text-xs text-amber-200 bg-amber-500/10 rounded-lg px-3 py-1.5">
                    Nota: {prop.note}
                  </p>
                )}

                <div className="space-y-1.5">
                  {prop.diffs.map((d, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-[#0b0e14] border border-slate-800 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="font-semibold text-slate-300">{d.label}</span>
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="text-red-400 line-through">{formatDiffValue(d.oldValue)}</span>
                        <span className="text-slate-500">→</span>
                        <span className="text-emerald-300 font-bold">{formatDiffValue(d.newValue)}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {role === 'gm' && onResolveProposal && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onResolveProposal(prop.id, 'approved')}
                      className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Aprovar Alterações
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveProposal(prop.id, 'rejected')}
                      className="flex-1 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" /> Recusar
                    </button>
                  </div>
                )}

                {role === 'player' && (
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Send className="w-3.5 h-3.5 text-amber-400" />
                    Envie o código ao Narrador agora ou aguarde a sincronização automática quando conectar na mesa.
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
