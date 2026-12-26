import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import { WebSocketServer, WebSocket } from 'ws';
import { HostStore } from './store.js';
import type {
  AdventureNote,
  GameTable,
  NpcRecord,
  PendingAdvancement,
  PublicIdentity,
  SessionEventEntry,
  UserRole,
  WorldScenario,
  WsClientMessage,
  WsServerMessage,
} from '../src/types/index.js';

const PORT = Number(process.env.PORT || 3456);
const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

const store = new HostStore();

function getLanUrls(port: number): string[] {
  const ifaces = os.networkInterfaces();
  const urls: string[] = [];
  for (const list of Object.values(ifaces)) {
    if (!list) continue;
    for (const addr of list) {
      if (addr.family === 'IPv4' && !addr.internal) {
        urls.push(`http://${addr.address}:${port}`);
      }
    }
  }
  if (urls.length === 0) {
    urls.push(`http://localhost:${port}`);
  }
  return urls;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `MESA-${suffix}`;
}

function isLocalHostRequest(req: express.Request): boolean {
  const ip = req.socket.remoteAddress || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

// --- REST Endpoints ---

app.get('/api/host-info', (req, res) => {
  res.json({
    port: PORT,
    lanUrls: getLanUrls(PORT),
    devLanUrls: getLanUrls(5173),
    hostname: os.hostname(),
    isHostClient: isLocalHostRequest(req),
  });
});

app.get('/api/tables', (req, res) => {
  if (!isLocalHostRequest(req)) {
    res.status(403).json({ error: 'Apenas o aplicativo Host (Narrador) pode listar mesas.' });
    return;
  }
  const gmId = req.query.gmId as string | undefined;
  const tables = store.listTables();
  if (gmId) {
    res.json(tables.filter((t) => t.gmId === gmId));
    return;
  }
  res.json(
    tables.map((t) => ({
      id: t.id,
      code: t.code,
      name: t.name,
      systemId: t.systemId,
      setting: t.setting,
      gmName: t.gmName,
      maxPlayers: t.maxPlayers,
      activeSessionId: t.activeSessionId,
      acceptedCount: t.members.filter((m) => m.role === 'player' && m.status === 'accepted').length,
    }))
  );
});

app.post('/api/tables', (req, res) => {
  if (!isLocalHostRequest(req)) {
    res.status(403).json({ error: 'Para criar ou gerenciar mesas, é necessário executar o aplicativo no seu próprio dispositivo.' });
    return;
  }
  const body = req.body as Partial<GameTable> & { scenarioId?: string };
  if (!body.name || !body.gmId || !body.gmName) {
    res.status(400).json({ error: 'Campos obrigatórios ausentes.' });
    return;
  }
  const now = new Date().toISOString();
  const tableId = body.id || `tbl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const sourceScenario = body.scenarioId ? store.getScenarioById(body.scenarioId) : undefined;
  let scenarioFolderName: string | undefined;
  let initialNotes: AdventureNote[] = body.gmNotes || [
    {
      id: `note_${Date.now()}`,
      tableId,
      title: 'Visão Geral da Aventura',
      folder: 'Campanha/Sessão 1',
      content:
        '# Preparação da Sessão 1\n\nEscreva em **Markdown completo** (tabelas, imagens, listas e checklists interativas):\n\n- [ ] Definir o gancho inicial em [[Cena de Abertura]]\n- [ ] Apresentar o primeiro NPC da campanha\n\n> Dica: digite `[[` para buscar e linkar notas, ou `@` para mencionar personagens e NPCs da mesa!',
      tags: ['preparo', 'sessao-1'],
      updatedAt: now,
    },
  ];
  let initialNpcs: NpcRecord[] = body.npcs || [];

  if (sourceScenario) {
    const cleanScenarioName = sourceScenario.name.replace(/\//g, '-').trim() || 'Cenário';
    scenarioFolderName = `Cenário: ${cleanScenarioName}`;

    const clonedScenarioNotes: AdventureNote[] = sourceScenario.notes.map((n, idx) => {
      const subFolder = (n.folder || 'Geral').replace(/^\/+|\/+$/g, '');
      return {
        ...n,
        id: `note_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        tableId,
        folder: subFolder ? `${scenarioFolderName}/${subFolder}` : scenarioFolderName!,
        tags: [...(n.tags || [])],
      };
    });

    const campaignStarterNote: AdventureNote = {
      id: `note_${Date.now()}_start`,
      tableId,
      title: 'Visão Geral da Campanha',
      folder: 'Campanha/Sessão 1',
      content: `# ${body.name.trim()}\n\nBaseada no cenário **${sourceScenario.name}**.\n\n- [ ] Escolher o ponto de partida nas notas do cenário (\`${scenarioFolderName}\`)\n- [ ] Definir o primeiro conflito dos jogadores\n\n> As notas de referência do cenário estão na pasta **${scenarioFolderName}** (inicialmente recolhida no painel lateral). Você pode linká-las aqui digitando \`[[\` e citar os NPCs do cenário com \`@\`.`,
      tags: ['campanha', 'sessao-1'],
      updatedAt: now,
    };

    initialNotes = [campaignStarterNote, ...clonedScenarioNotes];

    const npcIdMap = new Map<string, string>();
    const clonedNpcsBase = sourceScenario.npcs.map((npc, idx) => {
      const newId = `npc_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
      npcIdMap.set(npc.id, newId);
      return { npc, newId };
    });

    initialNpcs = clonedNpcsBase.map(({ npc, newId }) => ({
      ...npc,
      id: newId,
      tableId,
      cliches: npc.cliches.map((c) => ({ ...c })),
      tools: npc.tools.map((t) => ({ ...t })),
      manualRelations: (npc.manualRelations || []).map((mr) => ({
        ...mr,
        targetNpcId: mr.targetNpcId ? npcIdMap.get(mr.targetNpcId) || mr.targetNpcId : undefined,
      })),
    }));
  }

  const table: GameTable = {
    id: tableId,
    code: body.code || generateRoomCode(),
    name: body.name.trim(),
    systemId: 'risus',
    setting: body.setting || sourceScenario?.setting || 'medieval',
    maxPlayers: body.maxPlayers || 5,
    adventureName: body.adventureName || '',
    sourceScenarioId: sourceScenario?.id,
    sourceScenarioName: sourceScenario?.name,
    scenarioFolderName,
    gmId: body.gmId,
    gmName: body.gmName,
    createdAt: now,
    members: [
      {
        id: body.gmId,
        name: body.gmName,
        avatarColor: '#f59e0b',
        role: 'gm',
        status: 'accepted',
        online: true,
        joinedAt: now,
      },
    ],
    characters: body.characters || [],
    pendingProposals: [],
    pendingAdvancements: [],
    sessions: [],
    activeSessionId: null,
    gmNotes: initialNotes.map((n) => ({ ...n, tableId })),
    npcs: initialNpcs,
  };
  store.upsertTable(table);
  res.status(201).json(table);
});

app.delete('/api/tables/:id', (req, res) => {
  if (!isLocalHostRequest(req)) {
    res.status(403).json({ error: 'Apenas o aplicativo Host (Narrador) pode excluir mesas.' });
    return;
  }
  const ok = store.deleteTable(req.params.id);
  res.json({ deleted: ok });
});

// --- World Scenarios REST Endpoints (Host-Only) ---

app.get('/api/scenarios', (req, res) => {
  if (!isLocalHostRequest(req)) {
    res.status(403).json({ error: 'Apenas o aplicativo Host (Narrador) pode acessar cenários.' });
    return;
  }
  const gmId = req.query.gmId as string | undefined;
  const scenarios = store.listScenarios();
  res.json(gmId ? scenarios.filter((s) => s.gmId === gmId) : scenarios);
});

app.post('/api/scenarios', (req, res) => {
  if (!isLocalHostRequest(req)) {
    res.status(403).json({ error: 'Apenas o aplicativo Host (Narrador) pode criar cenários.' });
    return;
  }
  const body = req.body as Partial<WorldScenario>;
  if (!body.name || !body.gmId || !body.gmName) {
    res.status(400).json({ error: 'Campos obrigatórios ausentes para o cenário.' });
    return;
  }
  const now = new Date().toISOString();
  const id = body.id || `scn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const scenario: WorldScenario = {
    id,
    name: body.name.trim(),
    description: (body.description || '').trim(),
    setting: body.setting || 'medieval',
    gmId: body.gmId,
    gmName: body.gmName,
    createdAt: now,
    updatedAt: now,
    notes: body.notes || [
      {
        id: `note_${Date.now()}_world`,
        tableId: id,
        title: 'Visão Geral do Cenário',
        folder: 'Mundo',
        content: `# ${body.name.trim()}\n\n${body.description?.trim() || 'Descreva aqui o tom, os temas principais e os grandes segredos deste cenário.'}\n\n## Pontos de Partida\n- [[Região Inicial]]\n- [[Facções Principais]]\n\n> Dica: organize suas notas em pastas (ex.: \`Locais/Cidades\`, \`Facções\`, \`História\`). Use \`[[\` para linkar notas e \`@\` para citar NPCs do cenário.`,
        tags: ['mundo'],
        updatedAt: now,
      },
    ],
    npcs: body.npcs || [],
  };
  store.upsertScenario(scenario);
  res.status(201).json(scenario);
});

app.put('/api/scenarios/:id', (req, res) => {
  if (!isLocalHostRequest(req)) {
    res.status(403).json({ error: 'Apenas o aplicativo Host (Narrador) pode editar cenários.' });
    return;
  }
  const existing = store.getScenarioById(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Cenário não encontrado.' });
    return;
  }
  const body = req.body as Partial<WorldScenario>;
  const updated: WorldScenario = {
    ...existing,
    name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : existing.name,
    description: typeof body.description === 'string' ? body.description : existing.description,
    setting: body.setting || existing.setting,
    notes: Array.isArray(body.notes) ? body.notes : existing.notes,
    npcs: Array.isArray(body.npcs) ? body.npcs : existing.npcs,
    updatedAt: new Date().toISOString(),
  };
  store.upsertScenario(updated);
  res.json(updated);
});

app.delete('/api/scenarios/:id', (req, res) => {
  if (!isLocalHostRequest(req)) {
    res.status(403).json({ error: 'Apenas o aplicativo Host (Narrador) pode excluir cenários.' });
    return;
  }
  const ok = store.deleteScenario(req.params.id);
  res.json({ deleted: ok });
});

// Serve production Vite build when running `npm start`
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// --- WebSocket Real-Time Local Tabletop Server ---

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 * 1024 });

interface ClientSession {
  ws: WebSocket;
  identity?: PublicIdentity;
  role?: UserRole;
  tableId?: string;
}

const clients = new Set<ClientSession>();

function sendTo(ws: WebSocket, msg: WsServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function sanitizeTableForClient(table: GameTable, client: ClientSession): GameTable {
  const isGm = client.identity?.id === table.gmId;
  if (isGm) return table;

  const userId = client.identity?.id;

  const filteredSessions = table.sessions.map((sess) => ({
    ...sess,
    events: sess.events
      .filter((ev) => {
        if (ev.privateParticipantIds && ev.privateParticipantIds.length > 0) {
          if (!userId || !ev.privateParticipantIds.includes(userId)) {
            return false;
          }
        }
        if (ev.type === 'roll' && ev.roll) {
          if (ev.roll.visibility === 'gm_secret' && !ev.roll.revealedToTable) {
            return false;
          }
        }
        return true;
      })
      .map((ev) => {
        const cleanEvent: SessionEventEntry = { ...ev, gmPrivateNote: undefined };
        if (cleanEvent.roll) {
          const isBlind = cleanEvent.roll.visibility === 'player_blind' && !cleanEvent.roll.revealedToTable;
          cleanEvent.roll = {
            ...cleanEvent.roll,
            gmPrivateNote: undefined,
            ...(isBlind
              ? {
                  rawDice: [],
                  total: 0,
                  outcomeLabel: 'Rolagem Cega (Enviada ao Narrador)',
                  outcomeTone: undefined,
                }
              : {}),
          };
        }
        return cleanEvent;
      }),
  }));

  return {
    ...table,
    gmNotes: [],
    npcs: [],
    conflict: undefined,
    sessions: filteredSessions,
    pendingProposals: table.pendingProposals.filter((p) => p.playerId === userId),
    pendingAdvancements: table.pendingAdvancements.filter((a) => a.playerId === userId && !a.resolved),
  };
}

function broadcastTable(table: GameTable) {
  for (const client of clients) {
    if (client.tableId !== table.id) continue;
    const isGm = client.identity?.id === table.gmId;
    const member = table.members.find((m) => m.id === client.identity?.id);
    if (isGm || member?.status === 'accepted') {
      sendTo(client.ws, {
        type: 'table_state',
        table: sanitizeTableForClient(table, client),
      });
    }
  }
}

function notifyUser(tableId: string, userId: string, message: string, tone: 'info' | 'success' | 'warning' = 'info') {
  for (const client of clients) {
    if (client.tableId === tableId && client.identity?.id === userId) {
      sendTo(client.ws, { type: 'notification', message, tone });
    }
  }
}

function appendSessionEvent(
  table: GameTable,
  event: Omit<SessionEventEntry, 'id' | 'sessionId' | 'timestamp'>,
  explicitSessionId?: string
) {
  const targetSession =
    (explicitSessionId && table.sessions.find((s) => s.id === explicitSessionId)) ||
    (table.activeSessionId && table.sessions.find((s) => s.id === table.activeSessionId)) ||
    table.sessions[table.sessions.length - 1];
  if (!targetSession) return;
  targetSession.events.push({
    ...event,
    id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    sessionId: targetSession.id,
    timestamp: new Date().toISOString(),
  });
}

wss.on('connection', (ws) => {
  const client: ClientSession = { ws };
  clients.add(client);

  sendTo(ws, {
    type: 'connected',
    hostInfo: { lanUrls: getLanUrls(PORT), port: PORT },
  });

  ws.on('message', (raw) => {
    let msg: WsClientMessage;
    try {
      msg = JSON.parse(raw.toString()) as WsClientMessage;
    } catch {
      sendTo(ws, { type: 'error', message: 'Mensagem inválida.' });
      return;
    }

    switch (msg.type) {
      case 'ping': {
        sendTo(ws, { type: 'pong' });
        break;
      }

      case 'auth': {
        client.identity = msg.identity;
        client.role = msg.role;
        if (msg.tableCode) {
          const table = store.getTableByCode(msg.tableCode);
          if (!table) {
            sendTo(ws, { type: 'error', message: `Mesa ${msg.tableCode} não encontrada neste host.` });
            return;
          }
          client.tableId = table.id;
          const existing = table.members.find((m) => m.id === msg.identity.id);
          if (table.gmId === msg.identity.id) {
            if (existing) existing.online = true;
            store.upsertTable(table);
            broadcastTable(table);
          } else if (existing?.status === 'accepted') {
            existing.online = true;
            existing.name = msg.identity.name;
            existing.avatarColor = msg.identity.avatarColor;
            store.upsertTable(table);
            broadcastTable(table);
          } else if (existing?.status === 'pending') {
            sendTo(ws, { type: 'join_pending', tableCode: table.code, tableName: table.name });
          } else if (existing?.status === 'rejected') {
            sendTo(ws, { type: 'join_rejected', tableCode: table.code, reason: 'Entrada recusada pelo Narrador.' });
          } else {
            table.members.push({
              id: msg.identity.id,
              name: msg.identity.name,
              avatarColor: msg.identity.avatarColor,
              role: 'player',
              status: 'pending',
              online: true,
              joinedAt: new Date().toISOString(),
            });
            store.upsertTable(table);
            sendTo(ws, { type: 'join_pending', tableCode: table.code, tableName: table.name });
            broadcastTable(table);
            notifyUser(table.id, table.gmId, `${msg.identity.name} pediu para entrar na mesa.`, 'info');
          }
        }
        break;
      }

      case 'join_request': {
        client.identity = msg.identity;
        client.role = 'player';
        const table = store.getTableByCode(msg.tableCode);
        if (!table) {
          sendTo(ws, { type: 'error', message: `Código de mesa "${msg.tableCode}" não encontrado.` });
          return;
        }
        client.tableId = table.id;
        const acceptedPlayers = table.members.filter((m) => m.role === 'player' && m.status === 'accepted').length;
        const existing = table.members.find((m) => m.id === msg.identity.id);

        if (existing?.status === 'accepted' || table.gmId === msg.identity.id) {
          if (existing) existing.online = true;
          store.upsertTable(table);
          broadcastTable(table);
          return;
        }

        if (!existing && acceptedPlayers >= table.maxPlayers) {
          sendTo(ws, { type: 'join_rejected', tableCode: table.code, reason: 'A mesa atingiu o limite máximo de jogadores.' });
          return;
        }

        if (existing) {
          existing.status = 'pending';
          existing.online = true;
          existing.name = msg.identity.name;
          existing.avatarColor = msg.identity.avatarColor;
        } else {
          table.members.push({
            id: msg.identity.id,
            name: msg.identity.name,
            avatarColor: msg.identity.avatarColor,
            role: 'player',
            status: 'pending',
            online: true,
            joinedAt: new Date().toISOString(),
          });
        }
        store.upsertTable(table);
        sendTo(ws, { type: 'join_pending', tableCode: table.code, tableName: table.name });
        broadcastTable(table);
        notifyUser(table.id, table.gmId, `${msg.identity.name} solicitou entrada na mesa.`, 'warning');
        break;
      }

      case 'member_decision': {
        const table = store.getTableById(msg.tableId);
        if (!table || client.identity?.id !== table.gmId) return;
        const member = table.members.find((m) => m.id === msg.memberId);
        if (!member) return;
        member.status = msg.decision;
        store.upsertTable(table);
        broadcastTable(table);
        if (msg.decision === 'rejected') {
          for (const c of clients) {
            if (c.tableId === table.id && c.identity?.id === msg.memberId) {
              sendTo(c.ws, {
                type: 'join_rejected',
                tableCode: table.code,
                reason: 'O Narrador recusou sua entrada nesta mesa.',
              });
            }
          }
        } else {
          notifyUser(table.id, msg.memberId, `Você foi aceito na mesa "${table.name}"!`, 'success');
        }
        break;
      }

      case 'start_session': {
        const table = store.getTableById(msg.tableId);
        if (!table || client.identity?.id !== table.gmId) return;
        for (const s of table.sessions) {
          if (s.status === 'active') {
            s.status = 'ended';
            s.endedAt = new Date().toISOString();
          }
        }
        const num = table.sessions.length + 1;
        const sessionId = `sess_${Date.now()}`;
        table.sessions.push({
          id: sessionId,
          tableId: table.id,
          number: num,
          title: msg.title?.trim() || `Sessão ${num}`,
          status: 'active',
          startedAt: new Date().toISOString(),
          challengedClichesByChar: {},
          events: [
            {
              id: `ev_${Date.now()}`,
              sessionId,
              type: 'system',
              timestamp: new Date().toISOString(),
              message: `Sessão #${num} ("${msg.title?.trim() || `Sessão ${num}`}") iniciada pelo Narrador.`,
            },
          ],
        });
        table.activeSessionId = sessionId;
        store.upsertTable(table);
        broadcastTable(table);
        break;
      }

      case 'end_session': {
        const table = store.getTableById(msg.tableId);
        if (!table || client.identity?.id !== table.gmId) return;
        const active = table.sessions.find((s) => s.id === table.activeSessionId);
        if (active) {
          active.status = 'ended';
          active.endedAt = new Date().toISOString();
          active.advancementMode = msg.advancementMode;
          const modeLabel =
            msg.advancementMode === 'full'
              ? 'Evolução Completa (todos os Clichês desafiados)'
              : msg.advancementMode === 'long_haul'
              ? 'Evolução Parcial — Long-Haul Variant (1 Clichê à escolha)'
              : 'Sem rolagem de evolução';
          active.events.push({
            id: `ev_${Date.now()}`,
            sessionId: active.id,
            type: 'system',
            timestamp: new Date().toISOString(),
            message: `Sessão #${active.number} encerrada pelo Narrador. (${modeLabel})`,
          });

          // Grant Risus End-of-Session Advancement to each player character!
          if (msg.advancementMode === 'full' || msg.advancementMode === 'long_haul') {
            for (const ch of table.characters) {
              const allUpgradable = ch.data.cliches.filter((c) => c.maxDice < 6).map((c) => c.id);
              const challenged = (active.challengedClichesByChar[ch.id] || []).filter((id) =>
                allUpgradable.includes(id)
              );
              // In 'full', use challenged clichés (fallback to all upgradable if physical dice were rolled without selecting)
              const eligible =
                msg.advancementMode === 'full'
                  ? challenged.length > 0
                    ? challenged
                    : allUpgradable
                  : allUpgradable;

              if (eligible.length > 0) {
                const adv: PendingAdvancement = {
                  id: `adv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  characterId: ch.id,
                  playerId: ch.ownerId,
                  source: 'end_of_session',
                  mode: msg.advancementMode,
                  sessionId: active.id,
                  eligibleClicheIds: eligible,
                  rolledClicheIds: [],
                  remainingPicks: msg.advancementMode === 'long_haul' ? 1 : eligible.length,
                  createdAt: new Date().toISOString(),
                  resolved: false,
                };
                table.pendingAdvancements.push(adv);
                notifyUser(
                  table.id,
                  ch.ownerId,
                  `Evolução de Fim de Sessão liberada para ${ch.name}! (${
                    msg.advancementMode === 'full' ? 'Completa' : 'Parcial — Long-Haul'
                  })`,
                  'success'
                );
              }
            }
          }
        }
        table.activeSessionId = null;
        store.upsertTable(table);
        broadcastTable(table);
        break;
      }

      case 'trigger_midgame_leap': {
        const table = store.getTableById(msg.tableId);
        if (!table || client.identity?.id !== table.gmId) return;
        const ch = table.characters.find((c) => c.id === msg.characterId);
        if (!ch) return;

        const eligible = msg.clicheId
          ? [msg.clicheId]
          : ch.data.cliches.filter((c) => c.maxDice < 6).map((c) => c.id);
        if (eligible.length === 0) {
          sendTo(ws, { type: 'error', message: `${ch.name} já tem todos os Clichês no máximo (6d).` });
          return;
        }

        const adv: PendingAdvancement = {
          id: `adv_leap_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          characterId: ch.id,
          playerId: ch.ownerId,
          source: 'midgame_leap',
          mode: 'midgame_leap',
          sessionId: table.activeSessionId || undefined,
          eligibleClicheIds: eligible,
          rolledClicheIds: [],
          remainingPicks: 1,
          createdAt: new Date().toISOString(),
          resolved: false,
        };
        table.pendingAdvancements.push(adv);
        appendSessionEvent(table, {
          type: 'advancement',
          message: `Mid-Game Leap! O Narrador concedeu uma rolagem instantânea de evolução para ${ch.name}${
            msg.reason ? ` (${msg.reason})` : ''
          }.`,
        });
        store.upsertTable(table);
        broadcastTable(table);
        notifyUser(
          table.id,
          ch.ownerId,
          `Mid-Game Leap concedido pelo Narrador para ${ch.name}! Role para tentar evoluir.`,
          'success'
        );
        break;
      }

      case 'perform_advancement_roll': {
        const table = store.getTableById(msg.tableId);
        if (!table) return;
        const adv = table.pendingAdvancements.find((a) => a.id === msg.advancementId && !a.resolved);
        if (!adv) return;
        const isGm = client.identity?.id === table.gmId;
        if (!isGm && client.identity?.id !== adv.playerId) return;

        const ch = table.characters.find((c) => c.id === adv.characterId);
        if (!ch) return;
        const cliche = ch.data.cliches.find((c) => c.id === msg.clicheId);
        if (!cliche) return;
        if (adv.rolledClicheIds.includes(cliche.id)) return;

        // Roll full uninjured rating (maxDice) in d6 — Risus rule: all even numbers = +1 permanent die (max 6)
        const count = Math.max(1, cliche.maxDice);
        const dice =
          msg.inputMode === 'physical' && msg.physicalDice && msg.physicalDice.length === count
            ? msg.physicalDice
            : Array.from({ length: count }, () => Math.floor(Math.random() * 6) + 1);

        const allEven = dice.every((d) => d % 2 === 0);
        let outcomeText = '';

        if (allEven) {
          const newClicheLabel = msg.newClicheName?.trim();
          if (newClicheLabel) {
            // "Adding New Clichés": forego upgrading existing cliché to learn/raise a new cliché
            const existingNew = ch.data.cliches.find(
              (c) => c.name.toLowerCase() === newClicheLabel.toLowerCase()
            );
            if (existingNew) {
              existingNew.maxDice = Math.min(6, existingNew.maxDice + 1);
              existingNew.currentDice = Math.min(existingNew.maxDice, existingNew.currentDice + 1);
            } else {
              ch.data.cliches.push({
                id: `cl_${Date.now()}`,
                name: newClicheLabel,
                maxDice: 1,
                currentDice: 1,
                primary: false,
              });
            }
            outcomeText = `SUCESSO (todos pares: [${dice.join(', ')}])! ${ch.name} abriu mão de subir "${cliche.name}" e ganhou +1 dado no novo Clichê "${newClicheLabel}"!`;
          } else if (cliche.maxDice < 6) {
            cliche.maxDice += 1;
            cliche.currentDice = Math.min(cliche.maxDice, cliche.currentDice + 1);
            outcomeText = `SUCESSO (todos pares: [${dice.join(', ')}])! "${cliche.name}" de ${ch.name} evoluiu para ${cliche.maxDice}d6!`;
          } else {
            outcomeText = `Todos pares [${dice.join(', ')}], mas "${cliche.name}" já está no máximo (6d6).`;
          }
          ch.updatedAt = new Date().toISOString();
        } else {
          outcomeText = `Sem evolução desta vez ([${dice.join(', ')}] — nem todos os dados caíram pares) para "${cliche.name}" de ${ch.name}.`;
        }

        adv.rolledClicheIds.push(cliche.id);
        adv.remainingPicks = Math.max(0, adv.remainingPicks - 1);
        if (adv.remainingPicks === 0 || adv.rolledClicheIds.length >= adv.eligibleClicheIds.length) {
          adv.resolved = true;
        }

        appendSessionEvent(
          table,
          {
            type: 'advancement',
            message: outcomeText,
          },
          adv.sessionId
        );

        store.upsertTable(table);
        broadcastTable(table);
        notifyUser(table.id, ch.ownerId, outcomeText, allEven ? 'success' : 'info');
        break;
      }

      case 'submit_roll': {
        const table = store.getTableById(msg.tableId);
        if (!table || !table.activeSessionId) {
          sendTo(ws, { type: 'error', message: 'Nenhuma sessão ativa no momento para registrar rolagens.' });
          return;
        }
        const active = table.sessions.find((s) => s.id === table.activeSessionId);
        // Track challenged clichés automatically for End-of-Session Advancement!
        if (active && msg.roll.characterId && msg.roll.clicheIds && msg.roll.clicheIds.length > 0) {
          const prev = active.challengedClichesByChar[msg.roll.characterId] || [];
          active.challengedClichesByChar[msg.roll.characterId] = Array.from(
            new Set([...prev, ...msg.roll.clicheIds])
          );
        }
        appendSessionEvent(table, {
          type: 'roll',
          message: `${msg.roll.characterName || msg.roll.rollerName} rolou ${msg.roll.label}`,
          roll: { ...msg.roll, sessionId: table.activeSessionId },
        });
        store.upsertTable(table);
        broadcastTable(table);
        break;
      }

      case 'reveal_roll': {
        const table = store.getTableById(msg.tableId);
        if (!table || client.identity?.id !== table.gmId) return;
        const session = table.sessions.find((s) => s.id === msg.sessionId);
        const ev = session?.events.find((e) => e.roll?.id === msg.rollId);
        if (ev?.roll) {
          ev.roll.revealedToTable = true;
          store.upsertTable(table);
          broadcastTable(table);
        }
        break;
      }

      case 'set_roll_gm_note': {
        const table = store.getTableById(msg.tableId);
        if (!table || client.identity?.id !== table.gmId) return;
        const session = table.sessions.find((s) => s.id === msg.sessionId);
        const ev = session?.events.find((e) => e.id === msg.eventId);
        if (ev) {
          ev.gmPrivateNote = msg.note;
          if (ev.roll) ev.roll.gmPrivateNote = msg.note;
          store.upsertTable(table);
          broadcastTable(table);
        }
        break;
      }

      case 'transfer_tool': {
        const table = store.getTableById(msg.tableId);
        if (!table) return;
        const fromChar = table.characters.find((c) => c.id === msg.fromCharacterId);
        const toChar = table.characters.find((c) => c.id === msg.toCharacterId);
        if (!fromChar || !toChar || fromChar.id === toChar.id) return;

        const isGm = client.identity?.id === table.gmId;
        const isSender = client.identity?.id === fromChar.ownerId;
        if (!isGm && !isSender) return;

        const idx = fromChar.data.tools.findIndex((t) => t.id === msg.toolId);
        if (idx < 0) return;

        const [movedTool] = fromChar.data.tools.splice(idx, 1);
        toChar.data.tools.push({ ...movedTool, id: `tool_${Date.now()}_${Math.random().toString(36).slice(2, 5)}` });
        fromChar.updatedAt = new Date().toISOString();
        toChar.updatedAt = new Date().toISOString();

        const bonusTag = movedTool.bonus > 0 ? ` (+${movedTool.bonus}d)` : '';
        appendSessionEvent(table, {
          type: 'item_transfer',
          message: `${fromChar.name} transferiu "${movedTool.name}${bonusTag}" para ${toChar.name}${
            msg.note ? ` (${msg.note})` : ''
          }.`,
          privateParticipantIds: [fromChar.ownerId, toChar.ownerId],
        });

        store.upsertTable(table);
        broadcastTable(table);

        notifyUser(
          table.id,
          toChar.ownerId,
          `${fromChar.name} transferiu "${movedTool.name}${bonusTag}" para ${toChar.name}.`,
          'success'
        );
        notifyUser(
          table.id,
          fromChar.ownerId,
          `Você transferiu "${movedTool.name}${bonusTag}" para ${toChar.name}.`,
          'info'
        );
        break;
      }

      case 'upsert_character': {
        const table = store.getTableById(msg.tableId);
        if (!table) return;
        const isGm = client.identity?.id === table.gmId;
        const isOwner = client.identity?.id === msg.character.ownerId;
        if (!isGm && !isOwner) return;

        const existingIdx = table.characters.findIndex((c) => c.id === msg.character.id);
        if (!isGm && existingIdx >= 0 && !table.activeSessionId) {
          sendTo(ws, {
            type: 'error',
            message: 'Fora de sessão, alterações na ficha devem ser enviadas como proposta para aprovação do Narrador.',
          });
          return;
        }

        const updatedChar = {
          ...msg.character,
          updatedAt: new Date().toISOString(),
          lastModifiedBy: isGm ? ('gm' as const) : ('player' as const),
        };
        if (existingIdx >= 0) {
          table.characters[existingIdx] = updatedChar;
        } else {
          table.characters.push(updatedChar);
        }
        store.upsertTable(table);
        broadcastTable(table);

        if (isGm && !msg.silent && msg.character.ownerId !== table.gmId) {
          notifyUser(
            table.id,
            msg.character.ownerId,
            `O Narrador atualizou a ficha de ${msg.character.name}.`,
            'info'
          );
        }
        break;
      }

      case 'submit_proposal': {
        const table = store.getTableById(msg.tableId);
        if (!table) return;
        table.pendingProposals = table.pendingProposals.filter(
          (p) => !(p.characterId === msg.proposal.characterId && p.status === 'pending')
        );
        table.pendingProposals.push(msg.proposal);
        store.upsertTable(table);
        broadcastTable(table);
        notifyUser(
          table.id,
          table.gmId,
          `${msg.proposal.playerName} enviou alterações pendentes na ficha de ${msg.proposal.characterName}.`,
          'warning'
        );
        break;
      }

      case 'resolve_proposal': {
        const table = store.getTableById(msg.tableId);
        if (!table || client.identity?.id !== table.gmId) return;
        const prop = table.pendingProposals.find((p) => p.id === msg.proposalId);
        if (!prop) return;
        prop.status = msg.decision;
        if (msg.decision === 'approved') {
          const char = table.characters.find((c) => c.id === prop.characterId);
          if (char) {
            char.data = prop.proposedData;
            char.updatedAt = new Date().toISOString();
            char.lastModifiedBy = 'player';
            if (prop.proposedData.name?.trim()) {
              char.name = prop.proposedData.name.trim();
            }
          }
          notifyUser(
            table.id,
            prop.playerId,
            `Suas alterações em ${prop.characterName} foram APROVADAS pelo Narrador!`,
            'success'
          );
        } else {
          notifyUser(
            table.id,
            prop.playerId,
            `Suas alterações em ${prop.characterName} foram recusadas pelo Narrador.`,
            'warning'
          );
        }
        store.upsertTable(table);
        broadcastTable(table);
        break;
      }

      case 'player_play_update': {
        const table = store.getTableById(msg.tableId);
        if (!table) return;
        const ch = table.characters.find((c) => c.id === msg.characterId);
        if (!ch) return;
        const isGm = client.identity?.id === table.gmId;
        const isOwner = client.identity?.id === ch.ownerId;
        if (!isGm && !isOwner) return;

        // In Play Mode, player can ONLY reduce/recover currentDice up to maxDice (never raise maxDice or alter cliché names!)
        if (msg.cliches) {
          ch.data.cliches = ch.data.cliches.map((orig) => {
            const incoming = msg.cliches?.find((x) => x.id === orig.id);
            if (!incoming) return orig;
            const safeCurrent = Math.max(0, Math.min(orig.maxDice, Number(incoming.currentDice)));
            return { ...orig, currentDice: safeCurrent };
          });
        }

        // In Play Mode, player can freely add, edit, or delete tools without approval — silently logged to GM!
        if (msg.tools) {
          ch.data.tools = msg.tools;
        }

        if (msg.circumstantialBonus !== undefined) {
          ch.data.circumstantialBonus = Number(msg.circumstantialBonus) || 0;
        }

        ch.updatedAt = new Date().toISOString();
        ch.lastModifiedBy = isGm ? 'gm' : 'player';

        if (!isGm && msg.auditSummary) {
          appendSessionEvent(table, {
            type: 'sheet_update',
            message: `[Modo de Jogo] ${ch.name}: ${msg.auditSummary}`,
            privateParticipantIds: [table.gmId], // Private silent log entry for GM only!
          });
        }

        store.upsertTable(table);
        broadcastTable(table);
        break;
      }

      case 'save_conflict': {
        const table = store.getTableById(msg.tableId);
        if (!table || client.identity?.id !== table.gmId) return;
        table.conflict = msg.conflict;
        store.upsertTable(table);
        broadcastTable(table);
        break;
      }

      case 'save_gm_notes': {
        const table = store.getTableById(msg.tableId);
        if (!table || client.identity?.id !== table.gmId) return;
        table.gmNotes = msg.notes;
        store.upsertTable(table);
        broadcastTable(table);
        break;
      }

      case 'save_npcs': {
        const table = store.getTableById(msg.tableId);
        if (!table || client.identity?.id !== table.gmId) return;
        table.npcs = msg.npcs;
        store.upsertTable(table);
        broadcastTable(table);
        break;
      }
    }
  });

  ws.on('close', () => {
    clients.delete(client);
    if (client.tableId && client.identity) {
      const table = store.getTableById(client.tableId);
      if (table) {
        const member = table.members.find((m) => m.id === client.identity?.id);
        if (member) {
          member.online = false;
          store.upsertTable(table);
          broadcastTable(table);
        }
      }
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🎲 MesaRPG (Risus Edition) Local Host ativo!`);
  console.log(`   Local: http://localhost:${PORT}`);
  for (const url of getLanUrls(PORT)) {
    console.log(`   Rede LAN: ${url}`);
  }
});
