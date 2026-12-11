import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy } from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { playClickSfx } from '../game/audio';
import { isValidFirestoreId } from '../game/firestoreValidators';
import {
  sharedMultiplayerClient,
  type MultiplayerConnectionStatus,
} from '../game/multiplayerClient';
import type {
  MultiplayerRoomState,
  MultiplayerSessionConfig,
} from '../game/multiplayerTypes';
import { UI_ICONS } from '../game/uiIcons';
import type { GameSettings, PlayMode } from '../game/types';
import { IconBackdropButton } from './IconBackdropButton';
import { StorybookModal } from './StorybookUi';

interface MultiplayerLobbyModalProps {
  settings: GameSettings;
  onStartMatch: (session: MultiplayerSessionConfig) => void;
  onClose: () => void;
}

export const MultiplayerLobbyModal: React.FC<MultiplayerLobbyModalProps> = ({
  settings,
  onStartMatch,
  onClose,
}) => {
  const { user, profile, authBusy, signInWithGoogle } = useAuth();
  const [selectedMode, setSelectedMode] = useState<PlayMode>('digital');
  const [joinCode, setJoinCode] = useState('');
  const [room, setRoom] = useState<MultiplayerRoomState | null>(null);
  const [wsStatus, setWsStatus] = useState<MultiplayerConnectionStatus>('disconnected');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    sharedMultiplayerClient.setListeners({
      onStatusChange: (status) => setWsStatus(status),
      onRoomState: (nextRoom) => {
        setRoom(nextRoom);
        setErrorMsg(null);
      },
      onError: (msg) => setErrorMsg(msg),
    });
    if (user) sharedMultiplayerClient.connect();

    return () => {
      sharedMultiplayerClient.setListeners({});
    };
  }, [user]);

  useEffect(() => {
    if (!room || !user) return;
    if (
      room.status === 'active' &&
      room.players.length === 2 &&
      room.players.every((p) => p.ready)
    ) {
      const me = room.players.find((p) => p.uid === user.uid);
      const opp = room.players.find((p) => p.uid !== user.uid);
      if (!me || !opp) return;

      onStartMatch({
        roomId: room.roomId,
        role: me.role,
        localUid: me.uid,
        opponentUid: opp.uid,
        opponentName: opp.displayName,
        opponentPhotoUrl: opp.photoURL,
        mode: room.mode,
        seed: room.seed,
      });
    }
  }, [onStartMatch, room, user]);

  const handleCreateRoom = () => {
    if (!user || !profile) return;
    setErrorMsg(null);
    sharedMultiplayerClient.setSessionContext(null, user.uid);
    sharedMultiplayerClient.send({
      type: 'room:create',
      uid: user.uid,
      displayName: profile.displayName,
      photoURL: profile.photoURL,
      mode: selectedMode,
    });
  };

  // Sync newly created room record into Firestore if verified user
  useEffect(() => {
    if (!room || !user || !isValidFirestoreId(room.roomId)) return;
    const host = room.players.find((p) => p.role === 'host');
    const guest = room.players.find((p) => p.role === 'guest');
    if (!host) return;

    let cancelled = false;
    const matchRef = doc(db, 'matches', room.roomId);

    const syncMatchRecord = async () => {
      if (host.uid === user.uid && room.status === 'waiting') {
        try {
          const snap = await getDoc(matchRef);
          if (cancelled || snap.exists()) return;
          await setDoc(matchRef, {
            matchId: room.roomId,
            hostUid: host.uid,
            guestUid: '',
            mode: room.mode,
            status: 'waiting',
            winnerUid: '',
            round: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `matches/${room.roomId}`);
        }
      } else if (guest && guest.uid === user.uid && room.status === 'active') {
        try {
          let snap = await getDoc(matchRef);
          if (!snap.exists() && !cancelled) {
            await new Promise((resolve) => window.setTimeout(resolve, 450));
            if (cancelled) return;
            snap = await getDoc(matchRef);
          }
          if (cancelled || !snap.exists() || snap.data().status !== 'waiting') return;
          await updateDoc(matchRef, {
            guestUid: guest.uid,
            status: 'active',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `matches/${room.roomId}`);
        }
      }
    };

    void syncMatchRecord().catch((err) => {
      console.error(err);
    });

    return () => {
      cancelled = true;
    };
  }, [room, user]);

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4) {
      setErrorMsg('Enter a valid room code.');
      return;
    }
    setErrorMsg(null);
    sharedMultiplayerClient.setSessionContext(code, user.uid);
    sharedMultiplayerClient.send({
      type: 'room:join',
      roomId: code,
      uid: user.uid,
      displayName: profile.displayName,
      photoURL: profile.photoURL,
    });
  };

  const handleToggleReady = () => {
    if (!room || !user) return;
    const me = room.players.find((p) => p.uid === user.uid);
    if (!me) return;
    sharedMultiplayerClient.send({
      type: 'room:ready',
      roomId: room.roomId,
      uid: user.uid,
      ready: !me.ready,
    });
  };

  const handleCopyCode = () => {
    if (!room || typeof navigator === 'undefined' || !navigator.clipboard) return;
    void navigator.clipboard.writeText(room.roomId).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  const connectionLabel =
    wsStatus === 'connected'
      ? 'Lobby Online'
      : wsStatus === 'connecting'
        ? 'Connecting...'
        : 'Offline';

  return (
    <StorybookModal
      title="1v1 Multiplayer Lobby"
      titleId="multiplayer-lobby-title"
      iconSrc={UI_ICONS.battle}
      size="2xl"
      zIndexClass="z-50"
      settings={settings}
      onClose={onClose}
      headerRight={
        user ? (
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
              wsStatus === 'connected'
                ? 'border-[#3C8E68] bg-[#DFF6EA] text-[#175438]'
                : wsStatus === 'connecting'
                  ? 'border-[#C88844] bg-[#FFF2C9] text-[#5C3110]'
                  : 'border-[#D45B6E] bg-[#FFE8EC] text-[#7A1E2E]'
            }`}
          >
            {connectionLabel}
          </span>
        ) : null
      }
    >
      {!user || !profile ? (
        <div className="py-6 text-center space-y-5">
          <p className="text-sm text-[#6B4736] max-w-md mx-auto leading-relaxed">
            Sign in with your account before creating or joining an online 1v1 room.
          </p>
          <IconBackdropButton
            tone="gold"
            disabled={authBusy}
            onClick={() => {
              playClickSfx(settings);
              void signInWithGoogle();
            }}
            className="px-6 py-3 min-h-[44px]"
            contentClassName="text-sm font-bold"
          >
            <img src={UI_ICONS.story} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="w-5 h-5 object-contain" />
            {authBusy ? 'Signing In...' : 'Log In / Sign Up'}
          </IconBackdropButton>
        </div>
      ) : !room ? (
        <div className="space-y-6">
          {wsStatus !== 'connected' && (
            <div
              role="status"
              className="rounded-xl border-2 border-[#D8B48C] bg-[#FFF8EA] px-4 py-3 flex items-center justify-between gap-3 text-xs"
            >
              <span className="font-semibold text-[#6B4736]">
                {wsStatus === 'connecting'
                  ? 'Connecting to multiplayer lobby server...'
                  : 'Not connected to multiplayer lobby server.'}
              </span>
              {wsStatus === 'disconnected' && (
                <IconBackdropButton
                  onClick={() => {
                    playClickSfx(settings);
                    sharedMultiplayerClient.connect();
                  }}
                  className="px-3.5 py-1.5 min-h-[32px] shrink-0"
                  contentClassName="text-[11px] font-bold"
                >
                  Reconnect
                </IconBackdropButton>
              )}
            </div>
          )}

          <div className="space-y-4">
            <p className="font-display text-xs font-extrabold uppercase tracking-wider text-[#7A441D]">
              Host New Match
            </p>
            <div className="grid grid-cols-2 gap-3">
              <IconBackdropButton
                tone={selectedMode === 'digital' ? 'sky' : 'muted'}
                active={selectedMode === 'digital'}
                onClick={() => {
                  playClickSfx(settings);
                  setSelectedMode('digital');
                }}
                className="py-3 px-4 min-h-[46px]"
                contentClassName="text-sm font-semibold"
              >
                <img src={UI_ICONS.recipes} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="w-5 h-5 object-contain" />
                Digital
              </IconBackdropButton>
              <IconBackdropButton
                tone={selectedMode === 'phygital' ? 'gold' : 'muted'}
                active={selectedMode === 'phygital'}
                onClick={() => {
                  playClickSfx(settings);
                  setSelectedMode('phygital');
                }}
                className="py-3 px-4 min-h-[46px]"
                contentClassName="text-sm font-semibold"
              >
                <img src={UI_ICONS.ar} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="w-5 h-5 object-contain" />
                Phygital
              </IconBackdropButton>
            </div>
            <IconBackdropButton
              data-testid="create-multiplayer-room"
              tone="gold"
              disabled={wsStatus === 'connecting'}
              onClick={() => {
                playClickSfx(settings);
                handleCreateRoom();
              }}
              className="w-full py-3 min-h-[44px]"
              contentClassName="text-sm font-bold"
            >
              Create Room
            </IconBackdropButton>
          </div>

          <form
            onSubmit={handleJoinRoom}
            className="pt-6 border-t border-[#DFB98C] space-y-3.5"
          >
            <label
              htmlFor="join-room-code"
              className="block font-display text-xs font-extrabold uppercase tracking-wider text-[#7A441D]"
            >
              Join Room by Code
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="join-room-code"
                type="text"
                maxLength={12}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Enter 6-letter code"
                className="flex-1 min-h-[44px] rounded-xl crayon-input px-4 py-2.5 font-mono text-sm uppercase tracking-widest"
              />
              <IconBackdropButton
                type="submit"
                data-testid="join-multiplayer-room"
                tone="sky"
                className="px-6 py-2.5 min-h-[44px] shrink-0"
                contentClassName="text-sm font-bold"
              >
                Join Room
              </IconBackdropButton>
            </div>
          </form>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-4 rounded-2xl border-2 border-[#C88844] bg-[#FFF2D3] px-5 py-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A4B2B]">
                Room Code · {room.mode === 'phygital' ? 'Phygital AR' : 'Digital Tabletop'}
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-widest text-[#382115]">
                {room.roomId}
              </p>
            </div>
            <IconBackdropButton
              onClick={handleCopyCode}
              className="px-4 py-2.5 min-h-[40px] shrink-0"
              contentClassName="text-xs font-bold"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copied' : 'Copy'}
            </IconBackdropButton>
          </div>

          <div className="space-y-3">
            {room.players.map((p) => (
              <div
                key={p.uid}
                className="flex items-center justify-between rounded-2xl crayon-card px-5 py-3.5"
              >
                <div>
                  <p className="font-display text-sm font-bold text-[#382115]">
                    {p.displayName}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B4736] capitalize">
                    {p.role} {p.connected ? '· Connected' : '· Reconnecting'}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                    p.ready ? 'text-[#1D6F4B]' : 'text-[#9A5518]'
                  }`}
                >
                  {p.ready && <CheckCircle2 className="w-4 h-4" />}
                  {p.ready ? 'Ready' : 'Waiting'}
                </span>
              </div>
            ))}
            {room.players.length < 2 && (
              <div className="rounded-2xl border-2 border-dashed border-[#CCA27A] bg-[#FFFDF7] px-5 py-4 text-xs text-[#6B4736]">
                Share the room code with your opponent to join slot 2.
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#DFB98C]">
            <IconBackdropButton
              onClick={() => setRoom(null)}
              className="px-4 py-2.5 min-h-[42px]"
              contentClassName="text-sm font-semibold"
            >
              Leave Room
            </IconBackdropButton>
            <IconBackdropButton
              data-testid="multiplayer-ready-btn"
              tone={room.players.find((p) => p.uid === user.uid)?.ready ? 'emerald' : 'gold'}
              active={Boolean(room.players.find((p) => p.uid === user.uid)?.ready)}
              onClick={() => {
                playClickSfx(settings);
                handleToggleReady();
              }}
              className="px-5 py-2.5 min-h-[42px]"
              contentClassName="text-sm font-bold"
            >
              <img src={UI_ICONS.battle} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="w-4 h-4 object-contain" />
              {room.players.find((p) => p.uid === user.uid)?.ready
                ? 'Ready'
                : 'Mark Ready'}
            </IconBackdropButton>
          </div>
        </div>
      )}

      {errorMsg && (
        <p
          role="alert"
          className="rounded-xl border-2 border-[#D45B6E] bg-[#FFE8EC] px-3 py-2 text-xs font-medium text-[#7A1E2E]"
        >
          {errorMsg}
        </p>
      )}
    </StorybookModal>
  );
};
