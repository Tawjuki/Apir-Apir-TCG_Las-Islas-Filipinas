import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  MultiplayerPlayerSlot,
  MultiplayerPrepPayload,
  MultiplayerRoomState,
  PlayMode,
  WsClientMessage,
  WsServerMessage,
} from './src/game/multiplayerTypes.ts';

interface InternalRoom {
  roomId: string;
  mode: PlayMode;
  status: 'waiting' | 'active' | 'finished';
  round: number;
  seed: number;
  players: MultiplayerPlayerSlot[];
  prepsByRound: Map<number, Record<string, MultiplayerPrepPayload>>;
  winnerUid: string | null;
  sockets: Map<string, WebSocket>;
  updatedAt: number;
}

const PORT = Number(process.env.PORT ?? 3000);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rooms = new Map<string, InternalRoom>();

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 24; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `RM${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function sanitizeRoomId(raw: string | undefined): string {
  const clean = (raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
  return clean;
}

function sanitizeShortText(raw: string | undefined, fallback: string, maxLen: number): string {
  const trimmed = (raw ?? '').trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

function toPublicRoomState(room: InternalRoom): MultiplayerRoomState {
  const currentPreps = room.prepsByRound.get(room.round) ?? {};
  return {
    roomId: room.roomId,
    mode: room.mode,
    status: room.status,
    round: room.round,
    seed: room.seed,
    players: room.players.map((p) => ({ ...p })),
    prepSubmittedUids: Object.keys(currentPreps),
    winnerUid: room.winnerUid,
  };
}

function sendJson(ws: WebSocket, msg: WsServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoomState(room: InternalRoom): void {
  const payload: WsServerMessage = {
    type: 'room:state',
    room: toPublicRoomState(room),
  };
  for (const sock of room.sockets.values()) {
    sendJson(sock, payload);
  }
}

function broadcastMessage(room: InternalRoom, msg: WsServerMessage): void {
  for (const sock of room.sockets.values()) {
    sendJson(sock, msg);
  }
}

function pickRoundFirstAttackerUid(room: InternalRoom, round: number): string {
  const host = room.players.find((p) => p.role === 'host') ?? room.players[0];
  const guest = room.players.find((p) => p.role === 'guest') ?? room.players[1];
  if (!host) return '';
  if (!guest) return host.uid;
  const seedStartsHost = room.seed % 2 === 0;
  const hostFirst = round % 2 === 1 ? seedStartsHost : !seedStartsHost;
  return hostFirst ? host.uid : guest.uid;
}

async function createServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/multiplayer/rooms/:roomId', (req, res) => {
    const code = sanitizeRoomId(req.params.roomId);
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    res.json({ room: toPublicRoomState(room) });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let boundRoomId: string | null = null;
    let boundUid: string | null = null;

    ws.on('message', (raw) => {
      let msg: WsClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as WsClientMessage;
      } catch {
        sendJson(ws, {
          type: 'error',
          code: 'BAD_JSON',
          message: 'Invalid WebSocket message format.',
        });
        return;
      }

      if (msg.type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'room:create') {
        const uid = sanitizeShortText(msg.uid, '', 128);
        if (!uid) {
          sendJson(ws, { type: 'error', code: 'UNAUTH', message: 'Sign in required.' });
          return;
        }
        const requestedId = sanitizeRoomId(msg.roomId);
        const roomId =
          requestedId.length >= 4 && !rooms.has(requestedId)
            ? requestedId
            : generateRoomCode();
        const mode: PlayMode = msg.mode === 'phygital' ? 'phygital' : 'digital';
        const room: InternalRoom = {
          roomId,
          mode,
          status: 'waiting',
          round: 1,
          seed: Math.floor(Math.random() * 1_000_000) + 1,
          players: [
            {
              uid,
              displayName: sanitizeShortText(msg.displayName, 'Host', 64),
              photoURL: sanitizeShortText(msg.photoURL, '', 512),
              role: 'host',
              ready: true,
              connected: true,
            },
          ],
          prepsByRound: new Map(),
          winnerUid: null,
          sockets: new Map([[uid, ws]]),
          updatedAt: Date.now(),
        };
        rooms.set(roomId, room);
        boundRoomId = roomId;
        boundUid = uid;
        broadcastRoomState(room);
        return;
      }

      if (msg.type === 'room:join') {
        const uid = sanitizeShortText(msg.uid, '', 128);
        const roomId = sanitizeRoomId(msg.roomId);
        const room = rooms.get(roomId);
        if (!uid) {
          sendJson(ws, { type: 'error', code: 'UNAUTH', message: 'Sign in required.' });
          return;
        }
        if (!room) {
          sendJson(ws, {
            type: 'error',
            code: 'NOT_FOUND',
            message: `Room ${roomId} does not exist.`,
          });
          return;
        }
        const existingPlayer = room.players.find((p) => p.uid === uid);
        if (existingPlayer) {
          existingPlayer.connected = true;
          existingPlayer.displayName = sanitizeShortText(
            msg.displayName,
            existingPlayer.displayName,
            64
          );
          existingPlayer.photoURL = sanitizeShortText(
            msg.photoURL,
            existingPlayer.photoURL,
            512
          );
        } else {
          if (room.players.length >= 2) {
            sendJson(ws, {
              type: 'error',
              code: 'ROOM_FULL',
              message: `Room ${roomId} already has 2 players.`,
            });
            return;
          }
          room.players.push({
            uid,
            displayName: sanitizeShortText(msg.displayName, 'Challenger', 64),
            photoURL: sanitizeShortText(msg.photoURL, '', 512),
            role: 'guest',
            ready: false,
            connected: true,
          });
        }
        room.sockets.set(uid, ws);
        boundRoomId = roomId;
        boundUid = uid;
        room.updatedAt = Date.now();
        broadcastRoomState(room);
        return;
      }

      if (msg.type === 'room:ready') {
        const room = rooms.get(sanitizeRoomId(msg.roomId));
        if (!room) return;
        const player = room.players.find((p) => p.uid === msg.uid);
        if (!player) return;
        player.ready = Boolean(msg.ready);
        if (room.players.length === 2 && room.players.every((p) => p.ready)) {
          room.status = 'active';
        }
        room.updatedAt = Date.now();
        broadcastRoomState(room);
        return;
      }

      if (msg.type === 'room:sync_request') {
        const room = rooms.get(sanitizeRoomId(msg.roomId));
        if (!room) return;
        const player = room.players.find((p) => p.uid === msg.uid);
        if (player) {
          player.connected = true;
          room.sockets.set(msg.uid, ws);
          boundRoomId = room.roomId;
          boundUid = msg.uid;
        }
        sendJson(ws, { type: 'room:state', room: toPublicRoomState(room) });
        const currentPreps = room.prepsByRound.get(room.round);
        if (currentPreps && room.players.length === 2) {
          const allSubmitted = room.players.every((p) => Boolean(currentPreps[p.uid]));
          if (allSubmitted) {
            sendJson(ws, {
              type: 'match:clash_start',
              roomId: room.roomId,
              round: room.round,
              firstAttackerUid: pickRoundFirstAttackerUid(room, room.round),
              preps: currentPreps,
            });
          }
        }
        return;
      }

      if (msg.type === 'prep:submit') {
        const room = rooms.get(sanitizeRoomId(msg.roomId));
        if (!room || room.status === 'finished') return;
        const isParticipant = room.players.some((p) => p.uid === msg.uid);
        if (!isParticipant) return;

        const targetRound = Math.max(1, Math.min(99, Math.floor(msg.payload.round || room.round)));
        let roundMap = room.prepsByRound.get(targetRound);
        if (!roundMap) {
          roundMap = {};
          room.prepsByRound.set(targetRound, roundMap);
        }

        // Idempotent store for this player's prep in targetRound
        roundMap[msg.uid] = {
          ...msg.payload,
          round: targetRound,
          senderUid: msg.uid,
          units: Array.isArray(msg.payload.units) ? msg.payload.units.slice(0, 12) : [],
          activeBuffs: Array.isArray(msg.payload.activeBuffs)
            ? msg.payload.activeBuffs.slice(0, 16)
            : [],
        };
        room.updatedAt = Date.now();
        broadcastRoomState(room);

        if (
          room.players.length === 2 &&
          room.players.every((p) => Boolean(roundMap && roundMap[p.uid]))
        ) {
          const firstAttackerUid = pickRoundFirstAttackerUid(room, targetRound);
          broadcastMessage(room, {
            type: 'match:clash_start',
            roomId: room.roomId,
            round: targetRound,
            firstAttackerUid,
            preps: roundMap,
          });
          room.round = targetRound + 1;
        }
        return;
      }

      if (msg.type === 'match:finish') {
        const room = rooms.get(sanitizeRoomId(msg.roomId));
        if (!room || room.status === 'finished') return;
        const validWinner = room.players.some((p) => p.uid === msg.winnerUid);
        if (!validWinner) return;
        room.status = 'finished';
        room.winnerUid = msg.winnerUid;
        room.updatedAt = Date.now();
        broadcastMessage(room, {
          type: 'match:ended',
          roomId: room.roomId,
          winnerUid: msg.winnerUid,
        });
        broadcastRoomState(room);
      }
    });

    ws.on('close', () => {
      if (!boundRoomId || !boundUid) return;
      const room = rooms.get(boundRoomId);
      if (!room) return;
      if (room.sockets.get(boundUid) === ws) {
        room.sockets.delete(boundUid);
        const player = room.players.find((p) => p.uid === boundUid);
        if (player) {
          player.connected = false;
        }
        room.updatedAt = Date.now();
        broadcastRoomState(room);
      }
    });
  });

  // Periodic cleanup of abandoned rooms older than 30 minutes
  setInterval(() => {
    const cutoff = Date.now() - 30 * 60 * 1000;
    for (const [id, room] of rooms.entries()) {
      const anyConnected = room.players.some((p) => p.connected);
      if (!anyConnected && room.updatedAt < cutoff) {
        rooms.delete(id);
      }
    }
  }, 60_000).unref();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void createServer();
