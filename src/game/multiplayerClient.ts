import type {
  MultiplayerRoomState,
  WsClientMessage,
  WsServerMessage,
} from './multiplayerTypes';
import { auth } from '../firebase';

export type MultiplayerConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export interface MultiplayerClientListeners {
  onStatusChange?: (status: MultiplayerConnectionStatus) => void;
  onRoomState?: (room: MultiplayerRoomState) => void;
  onClashStart?: (msg: Extract<WsServerMessage, { type: 'match:clash_start' }>) => void;
  onMatchEnded?: (msg: Extract<WsServerMessage, { type: 'match:ended' }>) => void;
  onBattleFrame?: (frame: Extract<WsServerMessage, { type: 'match:battle_frame' }>['frame']) => void;
  onBattleSkill?: (msg: Extract<WsServerMessage, { type: 'match:mythic_skill' }>) => void;
  onError?: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: MultiplayerConnectionStatus = 'disconnected';
  private closedExplicitly = false;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private reconnectAttempt = 0;
  private pendingQueue: WsClientMessage[] = [];
  private activeRoomId: string | null = null;
  private activeUid: string | null = null;
  private listeners: MultiplayerClientListeners = {};
  private authenticatedSocket: WebSocket | null = null;

  setListeners(next: MultiplayerClientListeners): void {
    this.listeners = next;
  }

  setSessionContext(roomId: string | null, uid: string | null): void {
    this.activeRoomId = roomId;
    this.activeUid = uid;
  }

  getStatus(): MultiplayerConnectionStatus {
    return this.status;
  }

  connect(): void {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.closedExplicitly = false;
    this.updateStatus(this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const socket = new WebSocket(wsUrl);
    this.ws = socket;

    socket.onopen = () => {
      void auth.currentUser?.getIdToken().then((idToken) => {
        if (socket !== this.ws || socket.readyState !== WebSocket.OPEN) return;
        socket.send(JSON.stringify({ type: 'auth', idToken }));
      }).catch(() => socket.close(4001, 'Authentication failed'));
      if (!auth.currentUser) socket.close(4001, 'Sign in required');
    };

    socket.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as WsServerMessage;
        switch (msg.type) {
          case 'auth:ok': {
            this.authenticatedSocket = socket;
            this.reconnectAttempt = 0;
            this.updateStatus('connected');
            this.startHeartbeat();
            if (this.activeRoomId && this.activeUid) {
              this.sendImmediate({ type: 'room:sync_request', roomId: this.activeRoomId, uid: this.activeUid });
            }
            const queued = [...this.pendingQueue];
            this.pendingQueue = [];
            for (const queuedMessage of queued) this.send(queuedMessage);
            break;
          }
          case 'room:state':
            this.activeRoomId = msg.room.roomId;
            this.listeners.onRoomState?.(msg.room);
            break;
          case 'match:clash_start':
            this.listeners.onClashStart?.(msg);
            break;
          case 'match:ended':
            this.listeners.onMatchEnded?.(msg);
            break;
          case 'match:battle_frame':
            this.listeners.onBattleFrame?.(msg.frame);
            break;
          case 'match:mythic_skill':
            this.listeners.onBattleSkill?.(msg);
            break;
          case 'error':
            this.listeners.onError?.(msg.message);
            break;
          case 'pong':
          case 'prep:opponent':
            break;
        }
      } catch {
        // Ignore malformed frame
      }
    };

    socket.onclose = (event) => {
      this.stopHeartbeat();
      if (this.authenticatedSocket === socket) this.authenticatedSocket = null;
      this.ws = null;
      if (this.closedExplicitly) {
        this.updateStatus('disconnected');
        return;
      }
      if (event.code === 4001) {
        this.updateStatus('disconnected');
        return;
      }
      this.scheduleReconnect();
    };

    socket.onerror = () => {
      // onclose handles reconnect transition cleanly
    };
  }

  send(message: WsClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.authenticatedSocket === this.ws) {
      this.sendImmediate(message);
      return;
    }
    if (message.type !== 'ping') {
      this.pendingQueue.push(message);
    }
    this.connect();
  }

  disconnect(): void {
    this.closedExplicitly = true;
    this.stopHeartbeat();
    if (this.reconnectTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.pendingQueue = [];
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.updateStatus('disconnected');
  }

  private sendImmediate(message: WsClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.authenticatedSocket === this.ws) {
      this.ws.send(JSON.stringify(message));
    }
  }

  private updateStatus(next: MultiplayerConnectionStatus): void {
    this.status = next;
    this.listeners.onStatusChange?.(next);
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    if (typeof window === 'undefined') return;
    this.heartbeatTimer = window.setInterval(() => {
      this.sendImmediate({ type: 'ping' });
    }, 15000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (typeof window === 'undefined' || this.closedExplicitly) return;
    if (this.reconnectTimer !== null) return;
    this.updateStatus('reconnecting');
    const delayMs = Math.min(8000, 600 * Math.pow(1.6, this.reconnectAttempt));
    this.reconnectAttempt += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.closedExplicitly) {
        this.connect();
      }
    }, delayMs);
  }
}

export const sharedMultiplayerClient = new MultiplayerClient();
