import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Dices,
  FileDiff,
  NotebookPen,
  ScrollText,
  User,
  Sparkles,
  Award,
  Save,
  Wifi,
  WifiOff,
  ArrowLeft,
  ShieldCheck,
  Edit3,
  Crown,
} from 'lucide-react';
import type {
  CharacterSheet,
  DiceRollPayload,
  GameTable,
  LocalPassport,
  PendingSheetProposal,
  PlayerSessionNote,
  RisusCliche,
  RisusSheetData,
  RisusTool,
  RollInputMode,
} from '../types';
import { getSettingDef } from '../systems/risus';
import { RisusSheet } from './RisusSheet';
import { SessionLogPanel } from './SessionLogPanel';
import { HybridDiceModal } from './HybridDiceModal';
import { RulesModal } from './RulesModal';
import { DiffApprovalModal } from './DiffApprovalModal';
import { CharacterCreatorCard } from './CharacterCreatorCard';
import { AdvancementModal } from './AdvancementModal';
import { computeSheetDiffs } from '../lib/diffEngine';
import {
  loadOfflineProposals,
  loadPlayerNotes,
  removeOfflineProposal,
  saveOfflineProposal,
  savePlayerNote,
} from '../lib/storage';

interface PlayerWorkspaceProps {
  passport: LocalPassport;
  table: GameTable;
  wsStatus: 'connecting' | 'connected' | 'disconnected';
  onExitTable: () => void;
  onReturnToGmMode?: () => void;
  onUpsertCharacter: (character: CharacterSheet) => void;
  onPlayerPlayUpdate: (
    characterId: string,
    patch: { cliches?: RisusCliche[]; tools?: RisusTool[]; circumstantialBonus?: number },
    auditSummary?: string
  ) => void;
  onSubmitProposal: (proposal: PendingSheetProposal) => void;
  onSubmitRoll: (roll: DiceRollPayload) => void;
  onTransferTool: (fromCharId: string, toCharId: string, toolId: string, note: string) => void;
  onPerformAdvancementRoll: (params: {
    advancementId: string;
    clicheId: string;
    newClicheName?: string;
    inputMode: RollInputMode;
    physicalDice?: number[];
  }) => void;
}

export const PlayerWorkspace: React.FC<PlayerWorkspaceProps> = ({
  passport,
  table,
  wsStatus,
  onExitTable,
  onReturnToGmMode,
  onUpsertCharacter,
  onPlayerPlayUpdate,
  onSubmitProposal,
  onSubmitRoll,
  onTransferTool,
  onPerformAdvancementRoll,
}) => {
  const settingDef = getSettingDef(table.setting);
  const [activeTab, setActiveTab] = useState<'sheet' | 'log' | 'notes'>('sheet');
  const [sheetMode, setSheetMode] = useState<'play' | 'edit'>('play');
  const [showRules, setShowRules] = useState(false);
  const [initialRollClicheId, setInitialRollClicheId] = useState<string | undefined>(undefined);
  const [showDiceModal, setShowDiceModal] = useState(false);
  const [showDiffModal, setShowDiffModal] = useState(false);
  const [showAdvModal, setShowAdvModal] = useState(false);

  const officialChar = useMemo(
    () => table.characters.find((c) => c.ownerId === passport.id) || null,
    [table.characters, passport.id]
  );

  const [draftData, setDraftData] = useState<RisusSheetData | null>(null);
  const [proposalNote, setProposalNote] = useState('');
  const [offlineProposals, setOfflineProposals] = useState<PendingSheetProposal[]>(() =>
    loadOfflineProposals(passport.id)
  );

  useEffect(() => {
    if (officialChar && !draftData) {
      setDraftData(officialChar.data);
    }
  }, [officialChar, draftData]);

  const isSessionActive = Boolean(table.activeSessionId) && wsStatus === 'connected';
  const displayedData: RisusSheetData | null =
    sheetMode === 'play' || isSessionActive
      ? officialChar?.data || null
      : draftData || officialChar?.data || null;

  const offSessionDiffs = useMemo(() => {
    if (!officialChar || !draftData || isSessionActive || sheetMode === 'play') return [];
    return computeSheetDiffs(officialChar.data, draftData);
  }, [officialChar, draftData, isSessionActive, sheetMode]);

  const myPendingAdvancements = useMemo(
    () =>
      (table.pendingAdvancements || []).filter(
        (a) => !a.resolved && a.playerId === passport.id && officialChar && a.characterId === officialChar.id
      ),
    [table.pendingAdvancements, passport.id, officialChar]
  );

  // Private player notes per session
  const [playerNotes, setPlayerNotes] = useState<PlayerSessionNote[]>(() =>
    loadPlayerNotes(table.id, passport.id)
  );
  const [selectedNoteSessionId, setSelectedNoteSessionId] = useState<string>(
    table.activeSessionId || table.sessions[table.sessions.length - 1]?.id || 'geral'
  );

  const currentNote = useMemo(
    () => playerNotes.find((n) => n.sessionId === selectedNoteSessionId),
    [playerNotes, selectedNoteSessionId]
  );

  const [noteText, setNoteText] = useState(currentNote?.content || '');
  useEffect(() => {
    setNoteText(currentNote?.content || '');
  }, [selectedNoteSessionId, currentNote?.id]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowRules((v) => !v);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  function handleCharacterCreated(char: CharacterSheet) {
    onUpsertCharacter(char);
    setDraftData(char.data);
  }

  function handleSheetChange(nextData: RisusSheetData) {
    if (!officialChar) return;
    if (isSessionActive) {
      const nextName = nextData.name?.trim() || officialChar.name;
      onUpsertCharacter({
        ...officialChar,
        name: nextName,
        data: nextData,
      });
      setDraftData(nextData);
    } else {
      setDraftData(nextData);
    }
  }

  function handleSaveOffSessionProposal() {
    if (!officialChar || !draftData || offSessionDiffs.length === 0) return;
    const proposal: PendingSheetProposal = {
      id: `prop_${Date.now()}`,
      characterId: officialChar.id,
      characterName: officialChar.name,
      playerId: passport.id,
      playerName: passport.name,
      createdAt: new Date().toISOString(),
      note: proposalNote.trim() || undefined,
      proposedData: draftData,
      diffs: offSessionDiffs,
      status: 'pending',
    };
    saveOfflineProposal(proposal);
    setOfflineProposals(loadOfflineProposals(passport.id));
    if (wsStatus === 'connected') {
      onSubmitProposal(proposal);
      removeOfflineProposal(officialChar.id);
    }
    setProposalNote('');
    setShowDiffModal(true);
  }

  function handleSavePlayerNote(content: string) {
    setNoteText(content);
    const sess = table.sessions.find((s) => s.id === selectedNoteSessionId);
    const noteObj: PlayerSessionNote = {
      id: currentNote?.id || `pnote_${table.id}_${selectedNoteSessionId}_${passport.id}`,
      tableId: table.id,
      sessionId: selectedNoteSessionId,
      sessionLabel: sess ? `Sessão #${sess.number} — ${sess.title}` : 'Anotações Gerais',
      playerId: passport.id,
      content,
      updatedAt: new Date().toISOString(),
    };
    savePlayerNote(noteObj);
    setPlayerNotes(loadPlayerNotes(table.id, passport.id));
  }

  const allPlayerProposals = useMemo(() => {
    const serverOnes = table.pendingProposals.filter((p) => p.playerId === passport.id);
    const merged = [...serverOnes];
    for (const off of offlineProposals) {
      if (!merged.some((m) => m.id === off.id)) merged.push(off);
    }
    return merged;
  }, [table.pendingProposals, offlineProposals, passport.id]);

  const pendingCount = allPlayerProposals.filter((p) => p.status === 'pending').length;

  return (
    <div className="min-h-screen flex flex-col bg-[#0d0f14] pb-20 sm:pb-6">
      {/* Sticky Mobile-First Top Bar */}
      <header className="sticky top-0 z-30 bg-[#10131b]/95 backdrop-blur-md border-b border-slate-800 px-3 sm:px-5 py-2.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onExitTable}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              title="Voltar às mesas"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-bold text-white truncate">{table.name}</h1>
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                    table.activeSessionId
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {wsStatus === 'connected' ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
                  {table.activeSessionId ? 'AO VIVO' : 'Fora de Sessão'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Risus ({settingDef.label}) • Narrador: {table.gmName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onReturnToGmMode && (
              <button
                type="button"
                onClick={onReturnToGmMode}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-bold flex items-center gap-1.5"
                title="Voltar ao Estúdio do Narrador"
              >
                <Crown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Modo Narrador</span>
              </button>
            )}
            {myPendingAdvancements.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAdvModal(true)}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 text-xs font-bold flex items-center gap-1 animate-pulse"
              >
                <Award className="w-3.5 h-3.5" /> Evoluir!
              </button>
            )}
            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => setShowDiffModal(true)}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1"
              >
                <FileDiff className="w-3.5 h-3.5" /> {pendingCount}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold flex items-center gap-1.5"
              title="Regras Rápidas (Ctrl+K)"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Regras</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setInitialRollClicheId(undefined);
                setShowDiceModal(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              <Dices className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Dados</span>
            </button>
          </div>
        </div>
      </header>

      {/* Desktop Top Sub-Tabs */}
      <div className="hidden sm:block border-b border-slate-800/80 bg-[#0f1219]">
        <div className="max-w-4xl mx-auto px-5 flex items-center gap-2">
          {[
            { id: 'sheet' as const, label: 'Minha Ficha', icon: User },
            { id: 'log' as const, label: 'Log da Mesa', icon: ScrollText },
            { id: 'notes' as const, label: 'Bloco de Notas Particular', icon: NotebookPen },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2.5 text-xs font-semibold flex items-center gap-2 border-b-2 transition-colors ${
                  activeTab === t.id
                    ? 'border-amber-400 text-amber-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-5 py-4">
        {activeTab === 'sheet' && (
          <div className="space-y-4">
            {!officialChar || !displayedData ? (
              <CharacterCreatorCard
                tableId={table.id}
                setting={table.setting}
                gmNotes={table.gmNotes}
                ownerId={passport.id}
                ownerName={passport.name}
                onCreated={handleCharacterCreated}
              />
            ) : (
              <>
                {/* Pending Advancement Banner */}
                {myPendingAdvancements.length > 0 && (
                  <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/45 p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-emerald-200">
                      <strong className="text-emerald-300">Evolução Risus Liberada!</strong> Você tem{' '}
                      {myPendingAdvancements.length} janela(s) de evolução para rolar (todos os dados pares = +1d ou Novo Clichê).
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAdvModal(true)}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                    >
                      <Award className="w-4 h-4" /> Abrir Evolução
                    </button>
                  </div>
                )}

                {/* Play Mode vs Edit Mode Switcher */}
                <div className="rounded-2xl bg-[#141821] border border-slate-800 p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSheetMode('play');
                        setDraftData(officialChar.data);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                        sheetMode === 'play'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800/80 text-slate-400 hover:text-white'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" /> Modo de Jogo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftData(officialChar.data);
                        setSheetMode('edit');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                        sheetMode === 'edit'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800/80 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Editar Ficha
                    </button>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {sheetMode === 'play'
                      ? 'Diminua/recupere Clichês até o máx. e gerencie Ferramentas livremente (avisado silenciosamente ao Narrador).'
                      : 'Altere Nome, Descrição ou Clichês (fora de sessão exige aprovação do Narrador).'}
                  </span>
                </div>

                {/* Off-session pending changes banner (only in Edit Mode) */}
                {sheetMode === 'edit' && !isSessionActive && (
                  <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 p-3.5 space-y-2.5">
                    <div className="text-xs text-amber-200">
                      <strong className="text-amber-300">Modo Edição (Fora de Sessão):</strong> alterações estruturais precisam da aprovação do Narrador.
                    </div>
                    {offSessionDiffs.length > 0 && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={proposalNote}
                          onChange={(e) => setProposalNote(e.target.value)}
                          placeholder="Nota opcional para o Narrador..."
                          className="flex-1 rounded-xl bg-[#0b0e14] border border-amber-500/40 px-3 py-1.5 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={handleSaveOffSessionProposal}
                          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <Save className="w-3.5 h-3.5" /> Enviar {offSessionDiffs.length} Alteração(ões)
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <RisusSheet
                  data={displayedData}
                  setting={table.setting}
                  playMode={sheetMode === 'play'}
                  transferTargets={table.characters.filter((c) => c.id !== officialChar.id)}
                  onChange={handleSheetChange}
                  onPlayModeUpdate={(patch, auditSummary) =>
                    onPlayerPlayUpdate(officialChar.id, patch, auditSummary)
                  }
                  onOpenRollWithCliche={(clicheId) => {
                    setInitialRollClicheId(clicheId);
                    setShowDiceModal(true);
                  }}
                  onTransferTool={(toolId, toCharId, note) =>
                    onTransferTool(officialChar.id, toCharId, toolId, note)
                  }
                />
              </>
            )}
          </div>
        )}

        {activeTab === 'log' && (
          <div className="h-[calc(100vh-170px)] rounded-2xl bg-[#141821] border border-slate-800 p-4">
            <SessionLogPanel
              sessions={table.sessions}
              activeSessionId={table.activeSessionId}
              role="player"
              onOpenRoller={() => {
                setInitialRollClicheId(undefined);
                setShowDiceModal(true);
              }}
            />
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="rounded-2xl bg-[#141821] border border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <NotebookPen className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-bold text-white">Bloco de Anotações Particular</h2>
              </div>
              <select
                value={selectedNoteSessionId}
                onChange={(e) => setSelectedNoteSessionId(e.target.value)}
                className="rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="geral">Anotações Gerais</option>
                {table.sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    Sessão #{s.number} — {s.title}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-400" /> Salvo localmente no seu aparelho (apenas você vê estas notas).
            </p>
            <textarea
              rows={14}
              value={noteText}
              onChange={(e) => handleSavePlayerNote(e.target.value)}
              placeholder="Anote pistas, nomes de NPCs, teorias e promessas desta sessão..."
              className="w-full rounded-xl bg-[#0b0e14] border border-slate-800 p-3.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-amber-500 leading-relaxed"
            />
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[#10131b]/95 backdrop-blur-md border-t border-slate-800 grid grid-cols-4 px-2 py-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('sheet')}
          className={`flex flex-col items-center py-1 text-[11px] font-semibold ${
            activeTab === 'sheet' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <User className="w-5 h-5 mb-0.5" /> Ficha
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('log')}
          className={`flex flex-col items-center py-1 text-[11px] font-semibold ${
            activeTab === 'log' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <ScrollText className="w-5 h-5 mb-0.5" /> Log
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notes')}
          className={`flex flex-col items-center py-1 text-[11px] font-semibold ${
            activeTab === 'notes' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <NotebookPen className="w-5 h-5 mb-0.5" /> Notas
        </button>
        <button
          type="button"
          onClick={() => {
            setInitialRollClicheId(undefined);
            setShowDiceModal(true);
          }}
          className="flex flex-col items-center py-1 text-[11px] font-semibold text-amber-300"
        >
          <Dices className="w-5 h-5 mb-0.5" /> Dados
        </button>
      </nav>

      {/* Modals */}
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}

      {showDiceModal && (
        <HybridDiceModal
          tableId={table.id}
          sessionId={table.activeSessionId}
          rollerId={passport.id}
          rollerName={passport.name}
          rollerRole="player"
          characterId={officialChar?.id}
          characterName={officialChar?.name}
          cliches={displayedData?.cliches || []}
          tools={displayedData?.tools || []}
          defaultCircumstantial={Number(displayedData?.circumstantialBonus ?? 0)}
          initialClicheId={initialRollClicheId}
          onRollSubmitted={(roll) => {
            onSubmitRoll(roll);
            if (roll.inputMode === 'digital' && table.activeSessionId) {
              setActiveTab('log');
            }
          }}
          onClose={() => setShowDiceModal(false)}
        />
      )}

      {showDiffModal && (
        <DiffApprovalModal
          role="player"
          proposals={allPlayerProposals}
          onClose={() => setShowDiffModal(false)}
        />
      )}

      {showAdvModal && officialChar && (
        <AdvancementModal
          character={officialChar}
          advancements={myPendingAdvancements}
          onPerformRoll={onPerformAdvancementRoll}
          onClose={() => setShowAdvModal(false)}
        />
      )}
    </div>
  );
};
