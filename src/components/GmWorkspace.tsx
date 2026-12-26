import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellOff,
  BookOpen,
  Check,
  Clock,
  Dices,
  FileDiff,
  GitBranch,
  NotebookPen,
  Play,
  QrCode,
  ScrollText,
  Sparkles,
  Square,
  Swords,
  UserCheck,
  Users,
  X,
  Zap,
  Eye,
} from 'lucide-react';
import type {
  AdvancementMode,
  AdventureNote,
  CharacterSheet,
  ConflictState,
  DiceRollPayload,
  GameTable,
  LocalPassport,
  NpcRecord,
  PendingSheetProposal,
  RisusCliche,
  RisusTool,
} from '../types';
import { getSettingDef } from '../systems/risus';
import { SessionLogPanel } from './SessionLogPanel';
import { ObsidianNotesPanel } from './ObsidianNotesPanel';
import { NpcGeneratorPanel } from './NpcGeneratorPanel';
import { WorldTimelinePanel } from './WorldTimelinePanel';
import { FamilyTreePanel } from './FamilyTreePanel';
import { ConflictResolutionPanel } from './ConflictResolutionPanel';
import { RisusSheet } from './RisusSheet';
import { HybridDiceModal } from './HybridDiceModal';
import { RulesModal } from './RulesModal';
import { DiffApprovalModal } from './DiffApprovalModal';
import { HostQrModal } from './HostQrModal';

interface GmWorkspaceProps {
  passport: LocalPassport;
  table: GameTable;
  lanUrls: string[];
  onExitTable: () => void;
  onSwitchToPlayerPreview?: () => void;
  onStartSession: (title: string) => void;
  onEndSession: (advancementMode: AdvancementMode) => void;
  onTriggerMidgameLeap: (characterId: string, clicheId?: string, reason?: string) => void;
  onMemberDecision: (memberId: string, decision: 'accepted' | 'rejected') => void;
  onSubmitRoll: (roll: DiceRollPayload) => void;
  onRevealRoll: (sessionId: string, rollId: string) => void;
  onSaveRollGmNote: (sessionId: string, eventId: string, note: string) => void;
  onUpsertCharacter: (character: CharacterSheet, silent: boolean) => void;
  onResolveProposal: (proposalId: string, decision: 'approved' | 'rejected') => void;
  onImportProposal: (proposal: PendingSheetProposal) => void;
  onSaveNotes: (notes: AdventureNote[]) => void;
  onSaveNpcs: (npcs: NpcRecord[]) => void;
  onSaveConflict: (conflict: ConflictState) => void;
  onTransferTool: (fromCharId: string, toCharId: string, toolId: string, note: string) => void;
}

export const GmWorkspace: React.FC<GmWorkspaceProps> = ({
  passport,
  table,
  lanUrls,
  onExitTable,
  onSwitchToPlayerPreview,
  onStartSession,
  onEndSession,
  onTriggerMidgameLeap,
  onMemberDecision,
  onSubmitRoll,
  onRevealRoll,
  onSaveRollGmNote,
  onUpsertCharacter,
  onResolveProposal,
  onImportProposal,
  onSaveNotes,
  onSaveNpcs,
  onSaveConflict,
  onTransferTool,
}) => {
  const settingDef = getSettingDef(table.setting);
  const [mainTab, setMainTab] = useState<'notes' | 'conflict' | 'sheets' | 'npcs' | 'timeline' | 'family' | 'log'>('notes');
  const [jumpNote, setJumpNote] = useState<{ id: string; nonce: number } | undefined>(undefined);

  function handleOpenNote(noteId: string) {
    setJumpNote((prev) => ({ id: noteId, nonce: (prev?.nonce || 0) + 1 }));
    setMainTab('notes');
  }
  const activeConflict: ConflictState = table.conflict || {
    title: 'Conflito Atual',
    round: 1,
    pcIds: [],
    npcInstances: [],
  };
  const [selectedCharId, setSelectedCharId] = useState<string>(table.characters[0]?.id || '');
  const [silentEdit, setSilentEdit] = useState(false);

  const [showQr, setShowQr] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showDiffModal, setShowDiffModal] = useState(false);
  const [showDiceModal, setShowDiceModal] = useState(false);
  const [diceContext, setDiceContext] = useState<{
    characterId?: string;
    characterName?: string;
    cliches?: RisusCliche[];
    tools?: RisusTool[];
    initialClicheId?: string;
  }>({});

  const [sessionTitleDraft, setSessionTitleDraft] = useState('');
  const [showStartSessionModal, setShowStartSessionModal] = useState(false);
  const [showEndSessionModal, setShowEndSessionModal] = useState(false);
  const [endAdvMode, setEndAdvMode] = useState<AdvancementMode>('full');

  // Mid-Game Leap modal
  const [showLeapModal, setShowLeapModal] = useState(false);
  const [leapCharId, setLeapCharId] = useState('');
  const [leapClicheId, setLeapClicheId] = useState('');
  const [leapReason, setLeapReason] = useState('');

  const pendingMembers = table.members.filter((m) => m.role === 'player' && m.status === 'pending');
  const acceptedPlayers = table.members.filter((m) => m.role === 'player' && m.status === 'accepted');
  const pendingProposals = table.pendingProposals.filter((p) => p.status === 'pending');

  const selectedChar =
    table.characters.find((c) => c.id === selectedCharId) || table.characters[0] || null;
  const leapChar = table.characters.find((c) => c.id === leapCharId) || table.characters[0] || null;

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

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#0d0f14] pb-16 lg:pb-0 lg:overflow-hidden">
      {/* Top GM Command Bar */}
      <header className="sticky top-0 z-30 bg-[#10131b]/95 backdrop-blur-md border-b border-slate-800 px-3 sm:px-5 py-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onExitTable}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              title="Voltar às mesas"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm font-bold text-white truncate">{table.name}</h1>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 font-bold">
                  {table.code}
                </span>
                <span className="hidden sm:inline text-xs text-amber-400 font-medium">
                  • Risus ({settingDef.label})
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {table.activeSessionId ? (
              <button
                type="button"
                onClick={() => {
                  setEndAdvMode('full');
                  setShowEndSessionModal(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 border border-red-500/50 text-red-300 font-bold text-xs flex items-center gap-1.5"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> Encerrar Sessão
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSessionTitleDraft(`Sessão ${table.sessions.length + 1}`);
                  setShowStartSessionModal(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-600/20"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Abrir Sessão
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setLeapCharId(table.characters[0]?.id || '');
                setLeapClicheId('');
                setLeapReason('');
                setShowLeapModal(true);
              }}
              disabled={table.characters.length === 0}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-amber-300 text-xs font-semibold flex items-center gap-1.5"
              title="Conceder Mid-Game Leap (Salto de Evolução em Jogo)"
            >
              <Zap className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Mid-Game Leap</span>
            </button>

            {onSwitchToPlayerPreview && (
              <button
                type="button"
                onClick={onSwitchToPlayerPreview}
                className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-xs font-semibold flex items-center gap-1.5"
                title="Testar esta mesa na Visão do Jogador"
              >
                <Eye className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Visão Jogador</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowQr(true)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold flex items-center gap-1.5"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Convidar</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDiffModal(true)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${
                pendingProposals.length > 0
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 animate-pulse'
                  : 'bg-slate-800 border-transparent text-slate-300 hover:bg-slate-700'
              }`}
            >
              <FileDiff className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Aprovações</span>
              {pendingProposals.length > 0 && (
                <span className="px-1.5 rounded-full bg-amber-500 text-slate-950 font-black text-[10px]">
                  {pendingProposals.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5"
              title="Regras Rápidas (Ctrl+K)"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Regras</span>
            </button>
          </div>
        </div>
      </header>

      {/* Pending Join Requests Alert Bar */}
      {pendingMembers.length > 0 && (
        <div className="bg-amber-500/15 border-b border-amber-500/35 px-4 py-2 flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div className="flex items-center gap-2 text-xs text-amber-200 font-semibold">
            <UserCheck className="w-4 h-4 text-amber-400" />
            <span>Pedidos de entrada na mesa:</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {pendingMembers.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-2 rounded-lg bg-[#0d1017] border border-amber-500/40 px-2.5 py-1 text-xs"
              >
                <span className="font-bold text-white">{m.name}</span>
                <button
                  type="button"
                  onClick={() => onMemberDecision(m.id, 'accepted')}
                  className="p-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white"
                  title="Aceitar jogador"
                >
                  <Check className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onMemberDecision(m.id, 'rejected')}
                  className="p-1 rounded bg-red-600/80 hover:bg-red-500 text-white"
                  title="Recusar jogador"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Responsive Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-3 sm:p-4 min-h-0">
        {/* Left / Primary Studio Pane (8 cols) */}
        <div className="lg:col-span-8 flex flex-col min-h-0 rounded-2xl bg-[#141821] border border-slate-800 overflow-hidden">
          <div className="hidden lg:flex items-center justify-between px-4 border-b border-slate-800 bg-[#10131b] shrink-0">
            <div className="flex items-center gap-1 overflow-x-auto">
              {[
                { id: 'notes' as const, label: 'Notas', icon: NotebookPen },
                {
                  id: 'conflict' as const,
                  label: `Conflitos (${activeConflict.pcIds.length + activeConflict.npcInstances.length})`,
                  icon: Swords,
                },
                { id: 'sheets' as const, label: `Fichas (${table.characters.length})`, icon: Users },
                { id: 'npcs' as const, label: `NPCs (${table.npcs.length})`, icon: Sparkles },
                { id: 'timeline' as const, label: 'Linha do Tempo', icon: Clock },
                { id: 'family' as const, label: 'Genealogia', icon: GitBranch },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMainTab(t.id)}
                    className={`px-3 py-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                      mainTab === t.id
                        ? 'border-amber-400 text-amber-300'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>
            <div className="text-[11px] text-slate-400">
              Jogadores: <strong className="text-white">{acceptedPlayers.length}/{table.maxPlayers}</strong>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 min-h-0">
            <div className={mainTab === 'notes' ? 'h-full' : 'hidden'}>
              <ObsidianNotesPanel
                tableId={table.id}
                notes={table.gmNotes}
                characters={table.characters}
                npcs={table.npcs}
                onSaveNotes={onSaveNotes}
                scenarioFolderName={table.scenarioFolderName}
                initiallyCollapsedFolders={table.scenarioFolderName ? [table.scenarioFolderName] : []}
                defaultNewNoteFolder="Campanha/Sessão 1"
                initialSelectedNoteId={jumpNote?.id}
                jumpNoteNonce={jumpNote?.nonce}
              />
            </div>

            {mainTab === 'conflict' && (
              <ConflictResolutionPanel
                conflict={activeConflict}
                characters={table.characters}
                npcs={table.npcs}
                onSaveConflict={onSaveConflict}
                onUpdateCharacterCliche={(char, clicheId, delta) => {
                  const nextCliches = char.data.cliches.map((c) =>
                    c.id === clicheId
                      ? { ...c, currentDice: Math.max(0, Math.min(c.maxDice, c.currentDice + delta)) }
                      : c
                  );
                  onUpsertCharacter({ ...char, data: { ...char.data, cliches: nextCliches } }, true);
                }}
                onRestoreCharacterCliches={(char) => {
                  const nextCliches = char.data.cliches.map((c) => ({ ...c, currentDice: c.maxDice }));
                  onUpsertCharacter({ ...char, data: { ...char.data, cliches: nextCliches } }, true);
                }}
                onOpenRoll={(ctx) => {
                  setDiceContext(ctx);
                  setShowDiceModal(true);
                }}
              />
            )}

            {mainTab === 'npcs' && (
              <NpcGeneratorPanel
                tableId={table.id}
                setting={table.setting}
                gmNotes={table.gmNotes}
                npcs={table.npcs}
                onSaveNpcs={onSaveNpcs}
                onOpenNote={handleOpenNote}
                onRollForNpc={(npc) => {
                  setDiceContext({
                    characterName: npc.name,
                    cliches: npc.cliches,
                    tools: npc.tools,
                  });
                  setShowDiceModal(true);
                }}
              />
            )}

            {mainTab === 'timeline' && (
              <WorldTimelinePanel
                tableId={table.id}
                notes={table.gmNotes}
                npcs={table.npcs}
                onOpenNote={handleOpenNote}
                onSaveNotes={onSaveNotes}
              />
            )}

            {mainTab === 'family' && (
              <FamilyTreePanel
                tableId={table.id}
                notes={table.gmNotes}
                npcs={table.npcs}
                onOpenNote={handleOpenNote}
                onSaveNpcs={onSaveNpcs}
              />
            )}

            {mainTab === 'sheets' && (
              <div className="space-y-4">
                {table.characters.length === 0 ? (
                  <div className="text-center py-12 text-xs text-slate-500">
                    Nenhum jogador criou ficha nesta mesa ainda. Compartilhe o QR Code para eles entrarem!
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {table.characters.map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => setSelectedCharId(ch.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                              selectedChar?.id === ch.id
                                ? 'bg-amber-500 text-slate-950 font-bold'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {ch.name}{' '}
                            <span className="opacity-70 text-[10px]">({ch.ownerName})</span>
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => setSilentEdit((v) => !v)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                          silentEdit
                            ? 'bg-purple-500/15 border-purple-500/50 text-purple-300'
                            : 'bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        {silentEdit ? <BellOff className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                        {silentEdit ? 'Edição Silenciosa' : 'Notificar Jogador'}
                      </button>
                    </div>

                    {selectedChar && (
                      <RisusSheet
                        data={selectedChar.data}
                        setting={table.setting}
                        transferTargets={table.characters.filter((c) => c.id !== selectedChar.id)}
                        onChange={(nextData) => {
                          const nextName = nextData.name?.trim() || selectedChar.name;
                          onUpsertCharacter(
                            {
                              ...selectedChar,
                              name: nextName,
                              data: nextData,
                            },
                            silentEdit
                          );
                        }}
                        onOpenRollWithCliche={(clicheId) => {
                          setDiceContext({
                            characterId: selectedChar.id,
                            characterName: selectedChar.name,
                            cliches: selectedChar.data.cliches,
                            tools: selectedChar.data.tools,
                            initialClicheId: clicheId,
                          });
                          setShowDiceModal(true);
                        }}
                        onTransferTool={(toolId, toCharId, note) =>
                          onTransferTool(selectedChar.id, toCharId, toolId, note)
                        }
                      />
                    )}
                  </>
                )}
              </div>
            )}

            {mainTab === 'log' && (
              <div className="h-[calc(100vh-190px)] lg:hidden">
                <SessionLogPanel
                  sessions={table.sessions}
                  activeSessionId={table.activeSessionId}
                  role="gm"
                  onRevealRoll={onRevealRoll}
                  onSaveGmNote={onSaveRollGmNote}
                  onOpenRoller={() => {
                    setDiceContext({});
                    setShowDiceModal(true);
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Persistent Live Column on Desktop */}
        <aside className="hidden lg:flex lg:col-span-4 flex-col gap-3 min-h-0">
          <div className="rounded-2xl bg-[#141821] border border-slate-800 p-3 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Mesa Conectada ({acceptedPlayers.length}/{table.maxPlayers})
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  table.activeSessionId
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {table.activeSessionId ? 'SESSÃO ATIVA' : 'PAUSADA'}
              </span>
            </div>
            {acceptedPlayers.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                Nenhum jogador conectado ainda. Clique em <strong>Convidar</strong> para exibir o QR Code.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {acceptedPlayers.map((m) => (
                  <span
                    key={m.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0b0e14] border border-slate-800 text-xs text-slate-200"
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${m.online ? 'bg-emerald-400' : 'bg-slate-600'}`}
                    />
                    {m.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 rounded-2xl bg-[#141821] border border-slate-800 p-3.5 overflow-hidden">
            <SessionLogPanel
              sessions={table.sessions}
              activeSessionId={table.activeSessionId}
              role="gm"
              onRevealRoll={onRevealRoll}
              onSaveGmNote={onSaveRollGmNote}
              onOpenRoller={() => {
                setDiceContext({});
                setShowDiceModal(true);
              }}
            />
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#10131b]/95 backdrop-blur-md border-t border-slate-800 grid grid-cols-6 px-1 py-1.5">
        <button
          type="button"
          onClick={() => setMainTab('log')}
          className={`flex flex-col items-center py-1 text-[10px] font-semibold ${
            mainTab === 'log' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <ScrollText className="w-5 h-5 mb-0.5" /> Log
        </button>
        <button
          type="button"
          onClick={() => setMainTab('conflict')}
          className={`flex flex-col items-center py-1 text-[10px] font-semibold ${
            mainTab === 'conflict' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <Swords className="w-5 h-5 mb-0.5" /> Conflito
        </button>
        <button
          type="button"
          onClick={() => setMainTab('notes')}
          className={`flex flex-col items-center py-1 text-[10px] font-semibold ${
            mainTab === 'notes' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <NotebookPen className="w-5 h-5 mb-0.5" /> Notas
        </button>
        <button
          type="button"
          onClick={() => setMainTab('sheets')}
          className={`flex flex-col items-center py-1 text-[10px] font-semibold ${
            mainTab === 'sheets' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <Users className="w-5 h-5 mb-0.5" /> Fichas
        </button>
        <button
          type="button"
          onClick={() => setMainTab('npcs')}
          className={`flex flex-col items-center py-1 text-[10px] font-semibold ${
            mainTab === 'npcs' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <Sparkles className="w-5 h-5 mb-0.5" /> NPCs
        </button>
        <button
          type="button"
          onClick={() => {
            setDiceContext({});
            setShowDiceModal(true);
          }}
          className="flex flex-col items-center py-1 text-[10px] font-semibold text-amber-300"
        >
          <Dices className="w-5 h-5 mb-0.5" /> Dados
        </button>
      </nav>

      {/* Start Session Modal */}
      {showStartSessionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowStartSessionModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#141821] border border-slate-700 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-white">Abrir Nova Sessão de Jogo</h3>
            <p className="text-xs text-slate-400">
              Todas as rolagens e Clichês desafiados serão registrados automaticamente para a evolução de fim de sessão.
            </p>
            <input
              type="text"
              value={sessionTitleDraft}
              onChange={(e) => setSessionTitleDraft(e.target.value)}
              placeholder="Título da sessão..."
              autoFocus
              className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowStartSessionModal(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onStartSession(sessionTitleDraft);
                  setShowStartSessionModal(false);
                }}
                className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                Iniciar Agora
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End Session + Risus Character Advancement Selector Modal */}
      {showEndSessionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowEndSessionModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#141821] border border-amber-500/40 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-white">Encerrar Sessão & Evolução (Risus)</h3>
            <p className="text-xs text-slate-400">
              Escolha como os jogadores poderão progredir seus personagens ao final desta sessão:
            </p>

            <div className="space-y-2">
              {[
                {
                  id: 'full' as const,
                  title: 'Evolução Completa (Regra Padrão)',
                  desc: 'Cada jogador rola contra cada Clichê desafiado na sessão (todos pares = +1d, máx. 6, ou Novo Clichê).',
                },
                {
                  id: 'long_haul' as const,
                  title: 'Evolução Parcial (Long-Haul Variant)',
                  desc: 'Cada jogador escolhe apenas 1 Clichê para tentar evoluir (ideal para campanhas longas).',
                },
                {
                  id: 'none' as const,
                  title: 'Encerrar sem Evolução',
                  desc: 'Apenas encerra o log da sessão sem liberar rolagens de evolução.',
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEndAdvMode(opt.id)}
                  className={`w-full text-left rounded-xl p-3 border transition-colors ${
                    endAdvMode === opt.id
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-[#0b0e14] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowEndSessionModal(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onEndSession(endAdvMode);
                  setShowEndSessionModal(false);
                }}
                className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
              >
                Confirmar Encerramento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mid-Game Leap Modal (GM Controlled) */}
      {showLeapModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowLeapModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#141821] border border-amber-500/40 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" /> Mid-Game Leap (Salto em Jogo)
              </h3>
              <button onClick={() => setShowLeapModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Conceda uma rolagem instantânea de evolução para um jogador que acabou de fazer algo espetacular na mesa!
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Personagem</label>
                <select
                  value={leapChar?.id || ''}
                  onChange={(e) => {
                    setLeapCharId(e.target.value);
                    setLeapClicheId('');
                  }}
                  className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-2 text-sm text-white"
                >
                  {table.characters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name} ({ch.ownerName})
                    </option>
                  ))}
                </select>
              </div>

              {leapChar && (
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Clichê Específico (opcional)</label>
                  <select
                    value={leapClicheId}
                    onChange={(e) => setLeapClicheId(e.target.value)}
                    className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-2 text-xs text-white"
                  >
                    <option value="">Jogador escolhe qualquer Clichê</option>
                    {leapChar.data.cliches
                      .filter((c) => c.maxDice < 6)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.maxDice}d6)
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Motivo (Log)</label>
                <input
                  type="text"
                  value={leapReason}
                  onChange={(e) => setLeapReason(e.target.value)}
                  placeholder="Ex: Usou Cabeleireiro contra o dragão e venceu!"
                  className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={!leapChar}
              onClick={() => {
                if (!leapChar) return;
                onTriggerMidgameLeap(leapChar.id, leapClicheId || undefined, leapReason.trim() || undefined);
                setShowLeapModal(false);
              }}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs"
            >
              Conceder Mid-Game Leap
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      {showQr && (
        <HostQrModal
          tableName={table.name}
          tableCode={table.code}
          lanUrls={lanUrls}
          onClose={() => setShowQr(false)}
        />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}

      {showDiceModal && (
        <HybridDiceModal
          tableId={table.id}
          sessionId={table.activeSessionId}
          rollerId={passport.id}
          rollerName={passport.name}
          rollerRole="gm"
          characterId={diceContext.characterId}
          characterName={diceContext.characterName}
          cliches={diceContext.cliches}
          tools={diceContext.tools}
          initialClicheId={diceContext.initialClicheId}
          onRollSubmitted={onSubmitRoll}
          onClose={() => setShowDiceModal(false)}
        />
      )}

      {showDiffModal && (
        <DiffApprovalModal
          role="gm"
          proposals={table.pendingProposals}
          onResolveProposal={onResolveProposal}
          onImportProposalCode={onImportProposal}
          onClose={() => setShowDiffModal(false)}
        />
      )}
    </div>
  );
};
