import React, { useEffect, useMemo, useState } from 'react';
import {
  Dices,
  Eye,
  EyeOff,
  Hand,
  Lock,
  MessageSquarePlus,
  ScrollText,
  Sparkles,
  Award,
  Check,
  Calendar,
  Clock,
  Timer,
  ArrowRightLeft,
} from 'lucide-react';
import type { GameSession, UserRole } from '../types';
import { InlineDice3DRow } from './InlineDice3DRow';

interface SessionLogPanelProps {
  sessions: GameSession[];
  activeSessionId: string | null;
  role: UserRole;
  onRevealRoll?: (sessionId: string, rollId: string) => void;
  onSaveGmNote?: (sessionId: string, eventId: string, note: string) => void;
  onOpenRoller?: () => void;
}

function formatDuration(startedAt: string, endedAt?: string, nowMs = Date.now()): string {
  const start = new Date(startedAt).getTime();
  const end = endedAt ? new Date(endedAt).getTime() : nowMs;
  const diffMin = Math.max(0, Math.floor((end - start) / 60000));
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours === 0) return `${mins}min`;
  return `${hours}h ${mins.toString().padStart(2, '0')}min`;
}

export const SessionLogPanel: React.FC<SessionLogPanelProps> = ({
  sessions,
  activeSessionId,
  role,
  onRevealRoll,
  onSaveGmNote,
  onOpenRoller,
}) => {
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    activeSessionId || sessions[sessions.length - 1]?.id || ''
  );
  const [editingNoteEventId, setEditingNoteEventId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Tick every 30s so active session duration updates live
  useEffect(() => {
    if (!activeSessionId) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, [activeSessionId]);

  const currentSession = useMemo(() => {
    if (sessions.length === 0) return null;
    const found = sessions.find((s) => s.id === selectedSessionId);
    if (found) return found;
    if (activeSessionId) {
      const act = sessions.find((s) => s.id === activeSessionId);
      if (act) return act;
    }
    return sessions[sessions.length - 1];
  }, [sessions, selectedSessionId, activeSessionId]);

  const toneBadge = (tone?: string) => {
    switch (tone) {
      case 'crit_success':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case 'success':
        return 'bg-sky-500/15 text-sky-300 border-sky-500/35';
      case 'partial':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
      case 'fail':
        return 'bg-orange-500/15 text-orange-300 border-orange-500/35';
      case 'crit_fail':
        return 'bg-red-500/20 text-red-300 border-red-500/40';
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header / Session Picker */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <ScrollText className="w-4 h-4 text-amber-400 shrink-0" />
          {sessions.length > 0 ? (
            <select
              value={currentSession?.id || ''}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-white max-w-[200px] truncate"
            >
              {[...sessions].reverse().map((s) => (
                <option key={s.id} value={s.id}>
                  #{s.number} — {s.title} {s.status === 'active' ? '(AO VIVO)' : '(Encerrada)'}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs font-semibold text-slate-400">Log de Sessão</span>
          )}
        </div>
        {onOpenRoller && (
          <button
            type="button"
            onClick={onOpenRoller}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0"
          >
            <Dices className="w-3.5 h-3.5" /> Rolar
          </button>
        )}
      </div>

      {/* Session Date, Start, End & Total Duration Metadata Bar */}
      {currentSession && (
        <div className="mt-2.5 rounded-xl bg-[#0b0e14] border border-slate-800 px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3 h-3 text-amber-400" />
            {new Date(currentSession.startedAt).toLocaleDateString('pt-BR')}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3 text-emerald-400" />
            Início:{' '}
            <strong className="font-mono text-white">
              {new Date(currentSession.startedAt).toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3 text-slate-400" />
            Fim:{' '}
            <strong className="font-mono text-white">
              {currentSession.endedAt
                ? new Date(currentSession.endedAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Em andamento'}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
            <Timer className="w-3 h-3" />
            Duração: {formatDuration(currentSession.startedAt, currentSession.endedAt, nowMs)}
          </span>
        </div>
      )}

      {/* Events List */}
      <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
        {!currentSession ? (
          <div className="text-center py-10 text-slate-500 text-xs space-y-1">
            <p className="font-semibold text-slate-400">Nenhuma sessão registrada ainda.</p>
            <p>Quando o Narrador abrir uma sessão, todas as rolagens e marcos aparecerão aqui.</p>
          </div>
        ) : currentSession.events.length === 0 ? (
          <div className="text-center py-10 text-slate-500 text-xs">
            Sessão aberta. Aguardando a primeira rolagem...
          </div>
        ) : (
          [...currentSession.events].reverse().map((ev) => {
            const time = new Date(ev.timestamp).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            });

            if (ev.type === 'roll' && ev.roll) {
              const r = ev.roll;
              const isSecret = r.visibility === 'gm_secret';
              const isBlind = r.visibility === 'player_blind';
              return (
                <div
                  key={ev.id}
                  className={`rounded-xl border p-3 space-y-2 ${
                    isSecret
                      ? 'bg-purple-950/20 border-purple-500/35'
                      : isBlind
                      ? 'bg-indigo-950/20 border-indigo-500/35'
                      : 'bg-[#12161f] border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-white">
                          {r.characterName || r.rollerName}
                        </span>
                        <span className="text-[11px] text-slate-400">• {r.label}</span>
                        {r.inputMode === 'physical' ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                            <Hand className="w-2.5 h-2.5" /> Físico
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                            <Dices className="w-2.5 h-2.5" /> Digital
                          </span>
                        )}
                        {isSecret && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
                            <EyeOff className="w-2.5 h-2.5" /> {r.revealedToTable ? 'Revelada' : 'Secreta GM'}
                          </span>
                        )}
                        {isBlind && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                            <Lock className="w-2.5 h-2.5" /> {r.revealedToTable ? 'Cega (Revelada)' : 'Cega'}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {r.formula}
                        {r.rawDice.length > 0 && ` → [${r.rawDice.join(', ')}]`}
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono shrink-0">{time}</span>
                  </div>

                  {/* Inline 3D Ordered Dice Row (or Blind Roll placeholder) */}
                  {r.rawDice.length > 0 ? (
                    <InlineDice3DRow roll={r} outcomeBadgeClass={toneBadge(r.outcomeTone)} />
                  ) : (
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-bold ${toneBadge(
                        r.outcomeTone
                      )}`}
                    >
                      {r.outcomeLabel}
                    </span>
                  )}

                  {role === 'gm' && (
                    <div className="flex items-center justify-end gap-1.5">
                      {(isSecret || isBlind) && !r.revealedToTable && onRevealRoll && (
                        <button
                          type="button"
                          onClick={() => onRevealRoll(currentSession.id, r.id)}
                          className="px-2 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 text-[11px] font-semibold flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" /> Revelar
                        </button>
                      )}
                      {onSaveGmNote && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteEventId(ev.id);
                            setNoteDraft(ev.gmPrivateNote || '');
                          }}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-amber-300"
                          title="Adicionar nota privada do Narrador nesta rolagem"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  {role === 'gm' && ev.gmPrivateNote && editingNoteEventId !== ev.id && (
                    <div className="rounded-lg bg-amber-500/10 border border-amber-500/25 px-2.5 py-1.5 text-[11px] text-amber-200">
                      <span className="font-bold text-amber-400 mr-1">Nota GM:</span>
                      {ev.gmPrivateNote}
                    </div>
                  )}

                  {role === 'gm' && editingNoteEventId === ev.id && (
                    <div className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Anotação privada sobre esta rolagem..."
                        autoFocus
                        className="flex-1 rounded-lg bg-[#0b0e14] border border-amber-500/50 px-2.5 py-1 text-xs text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onSaveGmNote?.(currentSession.id, ev.id, noteDraft.trim());
                          setEditingNoteEventId(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            }

            // Item Transfer (Private to involved players + silent GM log)
            if (ev.type === 'item_transfer') {
              return (
                <div
                  key={ev.id}
                  className="rounded-xl border px-3 py-2 text-xs flex items-center justify-between gap-2 bg-sky-500/10 border-sky-500/35 text-sky-200"
                >
                  <div className="flex items-center gap-2">
                    <ArrowRightLeft className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <div>
                      <span>{ev.message}</span>
                      <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-semibold">
                        {role === 'gm' ? 'Silencioso GM' : 'Privado'}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono opacity-60 shrink-0">{time}</span>
                </div>
              );
            }

            // System / Advancement Events
            return (
              <div
                key={ev.id}
                className={`rounded-xl border px-3 py-2 text-xs flex items-center justify-between gap-2 ${
                  ev.type === 'advancement'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-[#10131b] border-slate-800 text-slate-400'
                }`}
              >
                <div className="flex items-center gap-2">
                  {ev.type === 'advancement' && <Award className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  <span>{ev.message}</span>
                </div>
                <span className="text-[10px] font-mono opacity-60 shrink-0">{time}</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
