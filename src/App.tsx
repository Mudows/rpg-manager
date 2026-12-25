import React, { useEffect, useState } from 'react';
import {
  Crown,
  Dices,
  Eye,
  Globe,
  KeyRound,
  Plus,
  Wifi,
  WifiOff,
  LogIn,
  Trash2,
  BookOpen,
  Info,
  NotebookPen,
  Users,
} from 'lucide-react';
import type {
  AdvancementMode,
  AdventureNote,
  CampaignSetting,
  CharacterSheet,
  ConflictState,
  DiceRollPayload,
  GameTable,
  LocalPassport,
  NpcRecord,
  PendingSheetProposal,
  UserRole,
  WorldScenario,
} from './types';
import { CAMPAIGN_SETTINGS, getSettingDef } from './systems/risus';
import { loadLocalPassport, toPublicIdentity } from './lib/identity';
import {
  getLastTableCode,
  listCachedTables,
  loadCachedTable,
  saveCachedTable,
} from './lib/storage';
import { wsClient } from './lib/wsClient';
import { PassportModal } from './components/PassportModal';
import { PlayerWorkspace } from './components/PlayerWorkspace';
import { GmWorkspace } from './components/GmWorkspace';
import { RulesModal } from './components/RulesModal';
import { CreditsModal } from './components/CreditsModal';
import { ScenarioStudio } from './components/ScenarioStudio';

interface Toast {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'warning';
}

function detectInitialHostDevice(): boolean {
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
}

export function App() {
  const [passport, setPassport] = useState<LocalPassport | null>(() => loadLocalPassport());
  const [showPassportModal, setShowPassportModal] = useState(!loadLocalPassport());
  // Host device natively runs in Narrator mode; LAN clients are strictly Player-only!
  const [isHostDevice, setIsHostDevice] = useState<boolean>(() => detectInitialHostDevice());
  const [playerTestPreview, setPlayerTestPreview] = useState<boolean>(false);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected');
  const [lanUrls, setLanUrls] = useState<string[]>([]);

  const [activeTable, setActiveTable] = useState<GameTable | null>(null);
  const [activeScenario, setActiveScenario] = useState<WorldScenario | null>(null);
  const [savingScenario, setSavingScenario] = useState(false);
  const [gmLobbyTab, setGmLobbyTab] = useState<'tables' | 'scenarios'>('tables');
  const [joinPendingInfo, setJoinPendingInfo] = useState<{ code: string; name: string } | null>(null);
  const [hostTables, setHostTables] = useState<GameTable[]>([]);
  const [hostScenarios, setHostScenarios] = useState<WorldScenario[]>([]);
  const [cachedTables, setCachedTables] = useState<GameTable[]>(() => listCachedTables());
  const [toasts, setToasts] = useState<Toast[]>([]);

  const [inviteCode, setInviteCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('join') || getLastTableCode();
  });

  // Create Table form (GM — Risus + Campaign Setting + Optional Scenario!)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTableName, setNewTableName] = useState('');
  const [newSetting, setNewSetting] = useState<CampaignSetting>('medieval');
  const [newMaxPlayers, setNewMaxPlayers] = useState(5);
  const [newAdventure, setNewAdventure] = useState('');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('');

  // Create Scenario form (GM — Standalone Worldbuilding Studio)
  const [showCreateScenarioForm, setShowCreateScenarioForm] = useState(false);
  const [newScenarioName, setNewScenarioName] = useState('');
  const [newScenarioDesc, setNewScenarioDesc] = useState('');
  const [newScenarioSetting, setNewScenarioSetting] = useState<CampaignSetting>('medieval');

  const [showLobbyRules, setShowLobbyRules] = useState(false);
  const [showCredits, setShowCredits] = useState(false);

  function pushToast(message: string, tone: Toast['tone'] = 'info') {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }

  const effectiveRole: UserRole = isHostDevice && !playerTestPreview ? 'gm' : 'player';

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('join') && !detectInitialHostDevice()) {
      setPlayerTestPreview(true);
    }
  }, []);

  useEffect(() => {
    wsClient.connect();
    const unsubStatus = wsClient.onStatus(setWsStatus);
    const unsubMsg = wsClient.onMessage((msg) => {
      switch (msg.type) {
        case 'connected':
          setLanUrls(msg.hostInfo.lanUrls);
          break;
        case 'table_state':
          setJoinPendingInfo(null);
          setActiveTable(msg.table);
          saveCachedTable(msg.table);
          setCachedTables(listCachedTables());
          break;
        case 'join_pending':
          setJoinPendingInfo({ code: msg.tableCode, name: msg.tableName });
          break;
        case 'join_rejected':
          setJoinPendingInfo(null);
          pushToast(msg.reason, 'warning');
          break;
        case 'notification':
          pushToast(msg.message, msg.tone || 'info');
          break;
        case 'error':
          pushToast(msg.message, 'warning');
          break;
      }
    });

    fetch('/api/host-info')
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.isHostClient === 'boolean') {
          setIsHostDevice(d.isHostClient);
        }
        if (Array.isArray(d.devLanUrls) && window.location.port === '5173') {
          setLanUrls(d.devLanUrls);
        } else if (Array.isArray(d.lanUrls)) {
          setLanUrls(d.lanUrls);
        }
      })
      .catch(() => {});

    return () => {
      unsubStatus();
      unsubMsg();
    };
  }, []);

  useEffect(() => {
    if (!passport || !isHostDevice) return;
    fetch(`/api/tables?gmId=${encodeURIComponent(passport.id)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (Array.isArray(list)) setHostTables(list);
      })
      .catch(() => {});

    fetch(`/api/scenarios?gmId=${encodeURIComponent(passport.id)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (Array.isArray(list)) setHostScenarios(list);
      })
      .catch(() => {});
  }, [passport, activeTable, activeScenario, isHostDevice]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinParam = params.get('join');
    if (joinParam && passport && wsStatus === 'connected' && !activeTable && !joinPendingInfo) {
      wsClient.send({
        type: 'join_request',
        tableCode: joinParam,
        identity: toPublicIdentity(passport),
      });
    }
  }, [passport, wsStatus, activeTable, joinPendingInfo]);

  async function handleCreateTable(e: React.FormEvent) {
    e.preventDefault();
    if (!passport || !newTableName.trim()) return;
    try {
      const res = await fetch('/api/tables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTableName.trim(),
          systemId: 'risus',
          setting: newSetting,
          maxPlayers: newMaxPlayers,
          adventureName: newAdventure.trim(),
          scenarioId: selectedScenarioId || undefined,
          gmId: passport.id,
          gmName: passport.name,
        }),
      });
      if (!res.ok) throw new Error('Falha ao criar mesa no servidor local.');
      const created = (await res.json()) as GameTable;
      setHostTables((prev) => [created, ...prev]);
      setShowCreateForm(false);
      setNewTableName('');
      setNewAdventure('');
      setSelectedScenarioId('');
      openTableAsGm(created);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao criar mesa.', 'warning');
    }
  }

  async function handleCreateScenario(e: React.FormEvent) {
    e.preventDefault();
    if (!passport || !newScenarioName.trim()) return;
    try {
      const res = await fetch('/api/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newScenarioName.trim(),
          description: newScenarioDesc.trim(),
          setting: newScenarioSetting,
          gmId: passport.id,
          gmName: passport.name,
        }),
      });
      if (!res.ok) throw new Error('Falha ao criar cenário.');
      const created = (await res.json()) as WorldScenario;
      setHostScenarios((prev) => [created, ...prev]);
      setShowCreateScenarioForm(false);
      setNewScenarioName('');
      setNewScenarioDesc('');
      setActiveScenario(created);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao criar cenário.', 'warning');
    }
  }

  async function handleUpdateScenario(updated: WorldScenario) {
    setActiveScenario(updated);
    setHostScenarios((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    setSavingScenario(true);
    try {
      const res = await fetch(`/api/scenarios/${updated.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      if (res.ok) {
        const saved = (await res.json()) as WorldScenario;
        setHostScenarios((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
      }
    } catch {
      pushToast('Erro ao salvar alterações do cenário.', 'warning');
    } finally {
      setSavingScenario(false);
    }
  }

  async function handleDeleteScenario(id: string) {
    await fetch(`/api/scenarios/${id}`, { method: 'DELETE' }).catch(() => {});
    setHostScenarios((prev) => prev.filter((s) => s.id !== id));
    if (activeScenario?.id === id) setActiveScenario(null);
  }

  function startNewTableFromScenario(scenario: WorldScenario) {
    setActiveScenario(null);
    setGmLobbyTab('tables');
    setSelectedScenarioId(scenario.id);
    setNewSetting(scenario.setting);
    setShowCreateForm(true);
  }

  async function handleDeleteTable(id: string) {
    await fetch(`/api/tables/${id}`, { method: 'DELETE' }).catch(() => {});
    setHostTables((prev) => prev.filter((t) => t.id !== id));
  }

  function openTableAsGm(table: GameTable) {
    if (!passport || !isHostDevice) return;
    setPlayerTestPreview(false);
    setActiveTable(table);
    wsClient.send({
      type: 'auth',
      identity: toPublicIdentity(passport),
      role: 'gm',
      tableCode: table.code,
    });
  }

  function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    if (!passport || !inviteCode.trim()) return;
    const code = inviteCode.trim().toUpperCase();
    if (wsStatus === 'connected') {
      wsClient.send({
        type: 'join_request',
        tableCode: code,
        identity: toPublicIdentity(passport),
      });
    } else {
      const cached = loadCachedTable(code);
      if (cached) {
        setActiveTable(cached);
        pushToast('Servidor local offline — abrindo última cópia em cache da mesa.', 'info');
      } else {
        pushToast('Sem conexão com o servidor local do Narrador.', 'warning');
      }
    }
  }

  // --- Standalone Scenario Studio (Host Only, outside any Table) ---
  if (passport && activeScenario && effectiveRole === 'gm' && isHostDevice) {
    return (
      <>
        <ScenarioStudio
          scenario={activeScenario}
          saving={savingScenario}
          onExit={() => setActiveScenario(null)}
          onUpdateScenario={handleUpdateScenario}
          onCreateTableFromScenario={startNewTableFromScenario}
        />
        <ToastOverlay toasts={toasts} />
      </>
    );
  }

  // --- Active Workspaces ---
  if (passport && activeTable) {
    if (effectiveRole === 'gm' && isHostDevice && activeTable.gmId === passport.id) {
      return (
        <>
          <GmWorkspace
            passport={passport}
            table={activeTable}
            lanUrls={lanUrls}
            onExitTable={() => setActiveTable(null)}
            onSwitchToPlayerPreview={() => setPlayerTestPreview(true)}
            onStartSession={(title) =>
              wsClient.send({ type: 'start_session', tableId: activeTable.id, title })
            }
            onEndSession={(advancementMode: AdvancementMode) =>
              wsClient.send({ type: 'end_session', tableId: activeTable.id, advancementMode })
            }
            onTriggerMidgameLeap={(characterId, clicheId, reason) =>
              wsClient.send({
                type: 'trigger_midgame_leap',
                tableId: activeTable.id,
                characterId,
                clicheId,
                reason,
              })
            }
            onMemberDecision={(memberId, decision) =>
              wsClient.send({ type: 'member_decision', tableId: activeTable.id, memberId, decision })
            }
            onSubmitRoll={(roll) => {
              if (!activeTable.activeSessionId) {
                pushToast('Abra uma sessão para registrar rolagens no log oficial.', 'warning');
                return;
              }
              wsClient.send({ type: 'submit_roll', tableId: activeTable.id, roll });
            }}
            onRevealRoll={(sessionId, rollId) =>
              wsClient.send({ type: 'reveal_roll', tableId: activeTable.id, sessionId, rollId })
            }
            onSaveRollGmNote={(sessionId, eventId, note) =>
              wsClient.send({ type: 'set_roll_gm_note', tableId: activeTable.id, sessionId, eventId, note })
            }
            onUpsertCharacter={(character, silent) =>
              wsClient.send({ type: 'upsert_character', tableId: activeTable.id, character, silent })
            }
            onResolveProposal={(proposalId, decision) =>
              wsClient.send({ type: 'resolve_proposal', tableId: activeTable.id, proposalId, decision })
            }
            onImportProposal={(proposal) =>
              wsClient.send({ type: 'submit_proposal', tableId: activeTable.id, proposal })
            }
            onSaveNotes={(notes: AdventureNote[]) =>
              wsClient.send({ type: 'save_gm_notes', tableId: activeTable.id, notes })
            }
            onSaveNpcs={(npcs: NpcRecord[]) =>
              wsClient.send({ type: 'save_npcs', tableId: activeTable.id, npcs })
            }
            onSaveConflict={(conflict: ConflictState) =>
              wsClient.send({ type: 'save_conflict', tableId: activeTable.id, conflict })
            }
            onTransferTool={(fromCharacterId, toCharacterId, toolId, note) =>
              wsClient.send({
                type: 'transfer_tool',
                tableId: activeTable.id,
                fromCharacterId,
                toCharacterId,
                toolId,
                note,
              })
            }
          />
          <ToastOverlay toasts={toasts} />
        </>
      );
    }

    return (
      <>
        <PlayerWorkspace
          passport={passport}
          table={activeTable}
          wsStatus={wsStatus}
          onExitTable={() => setActiveTable(null)}
          onReturnToGmMode={
            isHostDevice && activeTable.gmId === passport.id
              ? () => setPlayerTestPreview(false)
              : undefined
          }
          onUpsertCharacter={(character: CharacterSheet) =>
            wsClient.send({ type: 'upsert_character', tableId: activeTable.id, character })
          }
          onPlayerPlayUpdate={(characterId, patch, auditSummary) =>
            wsClient.send({
              type: 'player_play_update',
              tableId: activeTable.id,
              characterId,
              ...patch,
              auditSummary,
            })
          }
          onSubmitProposal={(proposal: PendingSheetProposal) =>
            wsClient.send({ type: 'submit_proposal', tableId: activeTable.id, proposal })
          }
          onSubmitRoll={(roll: DiceRollPayload) => {
            if (!activeTable.activeSessionId) {
              pushToast('Rolagem local de treino (aguardando Narrador abrir a sessão).', 'info');
              return;
            }
            wsClient.send({ type: 'submit_roll', tableId: activeTable.id, roll });
          }}
          onTransferTool={(fromCharacterId, toCharacterId, toolId, note) =>
            wsClient.send({
              type: 'transfer_tool',
              tableId: activeTable.id,
              fromCharacterId,
              toCharacterId,
              toolId,
              note,
            })
          }
          onPerformAdvancementRoll={(params) =>
            wsClient.send({
              type: 'perform_advancement_roll',
              tableId: activeTable.id,
              ...params,
            })
          }
        />
        <ToastOverlay toasts={toasts} />
      </>
    );
  }

  // --- Unified Lobby ---
  return (
    <div className="min-h-screen bg-[#0d0f14] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 bg-[#10131b]/90 px-4 sm:px-6 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Dices className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight text-white">MesaRPG • Risus</h1>
              <p className="text-[11px] text-slate-400">Companion Presencial • 100% Local-First</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLobbyRules(true)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Regras Risus</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCredits(true)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-300 text-xs font-semibold flex items-center gap-1.5"
              title="Créditos e atribuições"
            >
              <Info className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Créditos</span>
            </button>

            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                wsStatus === 'connected'
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {wsStatus === 'connected' ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {wsStatus === 'connected' ? 'Host Local Ativo' : 'Modo Offline'}
            </span>

            {passport && (
              <button
                type="button"
                onClick={() => setShowPassportModal(true)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#161b26] hover:bg-slate-800 border border-slate-700/80 text-xs font-semibold text-white"
              >
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: passport.avatarColor }} />
                <span className="max-w-[100px] truncate">{passport.name}</span>
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        {/* Host-only Mode Banner: Native Narrator + Player Preview Toggle */}
        {isHostDevice && (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#131722] border border-slate-800 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400">
                {playerTestPreview ? <Eye className="w-4 h-4" /> : <Crown className="w-4 h-4" />}
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {playerTestPreview
                    ? 'Visão do Jogador (Modo de Teste do Narrador)'
                    : 'Aplicativo Host — Modo Narrador Nativo'}
                </div>
                <div className="text-[11px] text-slate-400">
                  {playerTestPreview
                    ? 'Simulando a experiência que seus jogadores veem ao conectar pelo celular.'
                    : 'Jogadores conectados pela rede têm acesso exclusivo às suas fichas.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPlayerTestPreview((v) => !v)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                playerTestPreview
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300'
              }`}
            >
              {playerTestPreview ? (
                <>
                  <Crown className="w-3.5 h-3.5" /> Voltar ao Modo Narrador
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" /> Visão do Jogador (Teste)
                </>
              )}
            </button>
          </section>
        )}

        {joinPendingInfo && (
          <div className="max-w-xl mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/40 p-5 text-center space-y-2">
            <div className="text-sm font-bold text-amber-300">Aguardando aprovação do Narrador...</div>
            <p className="text-xs text-slate-300">
              Seu pedido de entrada na mesa <strong>{joinPendingInfo.name}</strong> ({joinPendingInfo.code}) foi enviado.
            </p>
          </div>
        )}

        {/* PLAYER VIEW (LAN Clients OR Narrator Test Preview) */}
        {effectiveRole === 'player' && (
          <section className="max-w-xl mx-auto space-y-6">
            <form
              onSubmit={handleJoinByCode}
              className="rounded-2xl bg-[#141821] border border-slate-800 p-5 space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-white">Entrar em uma Mesa Ativa</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Digite o código de convite exibido pelo Narrador (ex: MESA-4K9A) ou escaneie o QR Code dele.
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="MESA-XXXX"
                  className="flex-1 rounded-xl bg-[#0b0e14] border border-slate-700 px-4 py-3 text-base font-mono font-bold tracking-widest text-amber-300 placeholder-slate-600 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-2 shrink-0"
                >
                  <LogIn className="w-4 h-4" /> Entrar
                </button>
              </div>
            </form>

            {cachedTables.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Suas Mesas Recentes (Acesso Offline às Fichas)
                </h3>
                <div className="space-y-2">
                  {cachedTables.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setActiveTable(t);
                        if (passport && wsStatus === 'connected') {
                          wsClient.send({
                            type: 'auth',
                            identity: toPublicIdentity(passport),
                            role: 'player',
                            tableCode: t.code,
                          });
                        }
                      }}
                      className="w-full text-left rounded-xl bg-[#141821] hover:bg-[#1a202c] border border-slate-800 p-3.5 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div>
                        <div className="text-sm font-bold text-white">{t.name}</div>
                        <div className="text-xs text-slate-400">
                          Risus ({getSettingDef(t.setting).label}) • Código {t.code} • Narrador: {t.gmName}
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-amber-400">Abrir Ficha →</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!isHostDevice && (
              <p className="text-center text-[11px] text-slate-500 pt-2">
                Conectado como Jogador. Para criar e gerenciar suas próprias mesas como Narrador, é necessário executar o aplicativo MesaRPG no seu próprio dispositivo.
              </p>
            )}
          </section>
        )}

        {/* GM VIEW (Host Device Only) */}
        {effectiveRole === 'gm' && isHostDevice && (
          <section className="space-y-6">
            {/* GM Lobby Navigation Tabs: Mesas vs. Cenários */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGmLobbyTab('tables')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    gmLobbyTab === 'tables'
                      ? 'bg-amber-500/15 border border-amber-500/40 text-amber-300'
                      : 'bg-[#141821] border border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Dices className="w-4 h-4" /> Suas Mesas ({hostTables.length})
                </button>
                <button
                  type="button"
                  onClick={() => setGmLobbyTab('scenarios')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    gmLobbyTab === 'scenarios'
                      ? 'bg-indigo-500/15 border border-indigo-500/40 text-indigo-300'
                      : 'bg-[#141821] border border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Globe className="w-4 h-4" /> Estúdio de Cenários ({hostScenarios.length})
                </button>
              </div>

              {gmLobbyTab === 'tables' ? (
                <button
                  type="button"
                  onClick={() => setShowCreateForm((v) => !v)}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-500/20"
                >
                  <Plus className="w-4 h-4" /> Nova Mesa
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCreateScenarioForm((v) => !v)}
                  className="px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-500/20"
                >
                  <Plus className="w-4 h-4" /> Novo Cenário
                </button>
              )}
            </div>

            {gmLobbyTab === 'tables' && (
              <>
                {showCreateForm && (
                  <form
                    onSubmit={handleCreateTable}
                    className="rounded-2xl bg-[#141821] border border-amber-500/40 p-5 space-y-4"
                  >
                    <h3 className="text-sm font-bold text-amber-300">Configurar Nova Mesa Risus</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">Nome da Mesa / Campanha</label>
                        <input
                          type="text"
                          required
                          value={newTableName}
                          onChange={(e) => setNewTableName(e.target.value)}
                          placeholder="Ex: Crônicas da Taverna do Grifo"
                          className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Carregar Cenário de Referência (Opcional)
                        </label>
                        <select
                          value={selectedScenarioId}
                          onChange={(e) => {
                            const id = e.target.value;
                            setSelectedScenarioId(id);
                            const found = hostScenarios.find((s) => s.id === id);
                            if (found) setNewSetting(found.setting);
                          }}
                          className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3.5 py-2.5 text-sm text-white"
                        >
                          <option value="">Nenhum (começar do zero)</option>
                          {hostScenarios.map((sc) => (
                            <option key={sc.id} value={sc.id}>
                              {sc.name} ({sc.notes.length} notas • {sc.npcs.length} NPCs)
                            </option>
                          ))}
                        </select>
                        {selectedScenarioId && (
                          <p className="text-[10px] text-indigo-300 mt-1">
                            As notas e NPCs do cenário serão copiados de forma independente para uma pasta recolhida nesta mesa.
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Gênero da Campanha (Risus)
                        </label>
                        <select
                          value={newSetting}
                          onChange={(e) => setNewSetting(e.target.value as CampaignSetting)}
                          className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3.5 py-2.5 text-sm text-white"
                        >
                          {CAMPAIGN_SETTINGS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {getSettingDef(newSetting).description}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-300 mb-1">Máx. Jogadores</label>
                          <input
                            type="number"
                            min={1}
                            max={12}
                            value={newMaxPlayers}
                            onChange={(e) => setNewMaxPlayers(Number(e.target.value))}
                            className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3.5 py-2.5 text-sm text-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-300 mb-1">Aventura (Opcional)</label>
                          <input
                            type="text"
                            value={newAdventure}
                            onChange={(e) => setNewAdventure(e.target.value)}
                            placeholder="Ex: O Farol"
                            className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3.5 py-2.5 text-sm text-white"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateForm(false);
                          setSelectedScenarioId('');
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                      >
                        Criar Mesa e Abrir Estúdio
                      </button>
                    </div>
                  </form>
                )}

                {hostTables.length === 0 ? (
                  <div className="rounded-2xl bg-[#141821] border border-dashed border-slate-800 p-10 text-center space-y-2">
                    <p className="text-sm font-semibold text-slate-300">Você ainda não criou nenhuma mesa Risus.</p>
                    <p className="text-xs text-slate-500">
                      Clique em <strong>Nova Mesa</strong> ou monte primeiro seu mundo no <strong>Estúdio de Cenários</strong>!
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {hostTables.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-2xl bg-[#141821] border border-slate-800 hover:border-amber-500/40 p-4 flex flex-col justify-between gap-4 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-base font-bold text-white">{t.name}</h3>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold">
                                {t.code}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5">
                              Risus • {getSettingDef(t.setting).label} {t.adventureName ? `• ${t.adventureName}` : ''}
                            </p>
                            {t.sourceScenarioName && (
                              <span className="inline-flex items-center gap-1 mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300">
                                <Globe className="w-2.5 h-2.5" /> Cenário: {t.sourceScenarioName}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteTable(t.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800"
                            title="Excluir mesa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                          <span className="text-xs text-slate-400">
                            {t.sessions.length} sessão(ões) • {t.characters.length} ficha(s)
                          </span>
                          <button
                            type="button"
                            onClick={() => openTableAsGm(t)}
                            className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                          >
                            Abrir Estúdio →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {gmLobbyTab === 'scenarios' && (
              <>
                {showCreateScenarioForm && (
                  <form
                    onSubmit={handleCreateScenario}
                    className="rounded-2xl bg-[#141821] border border-indigo-500/40 p-5 space-y-4"
                  >
                    <h3 className="text-sm font-bold text-indigo-300">Criar Novo Cenário de RPG</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">Nome do Cenário</label>
                        <input
                          type="text"
                          required
                          value={newScenarioName}
                          onChange={(e) => setNewScenarioName(e.target.value)}
                          placeholder="Ex: Reinos de Cinza e Névoa"
                          className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">Gênero Base (Risus)</label>
                        <select
                          value={newScenarioSetting}
                          onChange={(e) => setNewScenarioSetting(e.target.value as CampaignSetting)}
                          className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3.5 py-2.5 text-sm text-white"
                        >
                          {CAMPAIGN_SETTINGS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-300 mb-1">Descrição (Opcional)</label>
                        <input
                          type="text"
                          value={newScenarioDesc}
                          onChange={(e) => setNewScenarioDesc(e.target.value)}
                          placeholder="Uma premissa curta do mundo, época ou conflito central..."
                          className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCreateScenarioForm(false)}
                        className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs"
                      >
                        Criar e Abrir Cenário
                      </button>
                    </div>
                  </form>
                )}

                {hostScenarios.length === 0 ? (
                  <div className="rounded-2xl bg-[#141821] border border-dashed border-slate-800 p-10 text-center space-y-2">
                    <Globe className="w-8 h-8 text-indigo-400/60 mx-auto" />
                    <p className="text-sm font-semibold text-slate-300">Nenhum cenário criado ainda.</p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Crie mundos, regiões, facções e NPCs fora de uma mesa e carregue-os em quantas campanhas quiser como referência pronta!
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {hostScenarios.map((sc) => (
                      <div
                        key={sc.id}
                        className="rounded-2xl bg-[#141821] border border-slate-800 hover:border-indigo-500/40 p-4 flex flex-col justify-between gap-4 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-base font-bold text-white">{sc.name}</h3>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300">
                                {getSettingDef(sc.setting).label}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                              {sc.description || 'Sem descrição.'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteScenario(sc.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800"
                            title="Excluir cenário"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 gap-2 flex-wrap">
                          <span className="text-xs text-slate-400 flex items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <NotebookPen className="w-3.5 h-3.5 text-slate-500" /> {sc.notes.length} nota(s)
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-slate-500" /> {sc.npcs.length} NPC(s)
                            </span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startNewTableFromScenario(sc)}
                              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs"
                            >
                              Usar em Mesa
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveScenario(sc)}
                              className="px-4 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs"
                            >
                              Abrir Cenário →
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </main>

      {showPassportModal && (
        <PassportModal
          passport={passport}
          required={!passport}
          onSave={(p) => setPassport(p)}
          onClose={() => setShowPassportModal(false)}
        />
      )}

      {showLobbyRules && <RulesModal onClose={() => setShowLobbyRules(false)} />}

      {showCredits && <CreditsModal onClose={() => setShowCredits(false)} />}

      <ToastOverlay toasts={toasts} />
    </div>
  );
}

const ToastOverlay: React.FC<{ toasts: Toast[] }> = ({ toasts }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed top-16 right-4 z-50 space-y-2 max-w-xs w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto rounded-xl px-3.5 py-2.5 text-xs font-semibold shadow-xl border backdrop-blur-md ${
            t.tone === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
              : t.tone === 'warning'
              ? 'bg-amber-950/90 border-amber-500/50 text-amber-200'
              : 'bg-slate-900/95 border-slate-700 text-slate-200'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
};

export default App;
