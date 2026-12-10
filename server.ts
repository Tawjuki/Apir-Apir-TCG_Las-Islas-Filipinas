import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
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
  latestGuestFrame?: import('./src/game/multiplayerTypes.ts').MultiplayerBattleFrame;
  latestClashStart?: Extract<WsServerMessage, { type: 'match:clash_start' }>;
  lastBattleFrameAt?: number;
}

const PORT = Number(process.env.PORT ?? 3000);
const appRoot = process.cwd();

function loadFirebaseApiKey(): string | undefined {
  const fromEnv = process.env.MULTIPLAYER_FIREBASE_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  try {
    const raw = fs.readFileSync(path.resolve(appRoot, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: unknown };
    return typeof parsed.apiKey === 'string' && parsed.apiKey.trim().length > 0
      ? parsed.apiKey.trim()
      : undefined;
  } catch {
    return undefined;
  }
}

const rooms = new Map<string, InternalRoom>();
const firebaseApiKey = loadFirebaseApiKey();

async function verifyFirebaseIdToken(idToken: string): Promise<string | null> {
  if (!firebaseApiKey || idToken.length > 8192) return null;
  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!response.ok) return null;
    const body = (await response.json()) as { users?: Array<{ localId?: string; emailVerified?: boolean }> };
    const account = body.users?.[0];
    return account?.emailVerified && account.localId ? account.localId : null;
  } catch {
    return null;
  }
}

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
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 384 * 1024 });

  wss.on('connection', (ws) => {
    let boundRoomId: string | null = null;
    let boundUid: string | null = null;
    let authenticatedUid: string | null = null;
    let authenticating = false;

    ws.on('message', (raw) => {
      if (!authenticatedUid) {
        if (authenticating) return;
        let authMessage: { type?: string; idToken?: string };
        try {
          authMessage = JSON.parse(raw.toString()) as typeof authMessage;
        } catch {
          ws.close(4001, 'Authentication required');
          return;
        }
        if (authMessage.type !== 'auth' || typeof authMessage.idToken !== 'string') {
          ws.close(4001, 'Authentication required');
          return;
        }
        authenticating = true;
        void verifyFirebaseIdToken(authMessage.idToken).then((uid) => {
          if (!uid || ws.readyState !== WebSocket.OPEN) {
            ws.close(4001, 'Verified sign-in required');
            return;
          }
          authenticatedUid = uid;
          sendJson(ws, { type: 'auth:ok' });
        });
        return;
      }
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

      if ('uid' in msg && msg.uid !== authenticatedUid) {
        sendJson(ws, { type: 'error', code: 'UID_MISMATCH', message: 'The signed-in account does not match this action.' });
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
        if (!player) {
          sendJson(ws, { type: 'error', code: 'NOT_PARTICIPANT', message: 'Join this room before syncing it.' });
          return;
        }
        player.connected = true;
        room.sockets.set(msg.uid, ws);
        boundRoomId = room.roomId;
        boundUid = msg.uid;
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
        if (!room.latestGuestFrame && room.latestClashStart) {
          sendJson(ws, room.latestClashStart);
        }
        if (room.latestGuestFrame) {
          sendJson(ws, { type: 'match:battle_frame', frame: room.latestGuestFrame });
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
          const clashStart: Extract<WsServerMessage, { type: 'match:clash_start' }> = {
            type: 'match:clash_start',
            roomId: room.roomId,
            round: targetRound,
            firstAttackerUid,
            preps: roundMap,
          };
          room.latestClashStart = clashStart;
          broadcastMessage(room, clashStart);
          room.round = targetRound + 1;
        }
        return;
      }

      if (msg.type === 'battle:mythic_skill') {
        const room = rooms.get(sanitizeRoomId(msg.roomId));
        if (!room || room.status !== 'active') return;
        const sender = room.players.find((player) => player.uid === authenticatedUid);
        if (!sender || sender.role !== 'guest' || msg.round !== room.round - 1) return;
        const hostUid = room.players.find((player) => player.role === 'host')?.uid;
        const hostSocket = hostUid ? room.sockets.get(hostUid) : undefined;
        if (!hostSocket) return;
        sendJson(hostSocket, {
          type: 'match:mythic_skill',
          roomId: room.roomId,
          senderUid: sender.uid,
          round: msg.round,
          mythicUid: sanitizeShortText(msg.mythicUid, '', 128),
          allyTargetUid: msg.allyTargetUid ? sanitizeShortText(msg.allyTargetUid, '', 128) : undefined,
          enemyTargetUid: msg.enemyTargetUid ? sanitizeShortText(msg.enemyTargetUid, '', 128) : undefined,
          pointX: Number.isFinite(msg.pointX) ? Math.max(-100, Math.min(100, msg.pointX!)) : undefined,
          pointZ: Number.isFinite(msg.pointZ) ? Math.max(-100, Math.min(100, msg.pointZ!)) : undefined,
        });
        return;
      }

      if (msg.type === 'battle:frame') {
        const room = rooms.get(sanitizeRoomId(msg.roomId));
        if (!room || room.status !== 'active' || room.players[0]?.uid !== authenticatedUid) return;
        if (msg.frame.roomId !== room.roomId || msg.guestFrame.roomId !== room.roomId) return;
        if (msg.frame.units.length > 144 || msg.guestFrame.units.length > 144) return;
        const now = Date.now();
        if (room.latestGuestFrame && msg.guestFrame.seq <= room.latestGuestFrame.seq) return;
        if (now - (room.lastBattleFrameAt ?? 0) < 50) return;
        room.lastBattleFrameAt = now;
        room.latestGuestFrame = msg.guestFrame;
        room.updatedAt = Date.now();
        const guestUid = room.players.find((p) => p.role === 'guest')?.uid;
        const guestSocket = guestUid ? room.sockets.get(guestUid) : undefined;
        if (guestSocket) sendJson(guestSocket, { type: 'match:battle_frame', frame: msg.guestFrame });
        if (msg.frame.outcome !== 'ongoing' && guestUid) {
          const winnerUid = msg.frame.outcome === 'victory' ? room.players[0].uid : guestUid;
          room.status = 'finished';
          room.winnerUid = winnerUid;
          broadcastMessage(room, { type: 'match:ended', roomId: room.roomId, winnerUid });
          broadcastRoomState(room);
        }
        return;
      }

      if (msg.type === 'match:finish') {
        // Match outcomes are decided by the host's authoritative battle frame.
        return;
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
    const distDir = path.resolve(appRoot, 'dist');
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
