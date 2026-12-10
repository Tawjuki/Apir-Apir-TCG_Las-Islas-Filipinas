import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Copy } from 'lucide-react';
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="multiplayer-lobby-title"
      onClick={() => {
        playClickSfx(settings);
        onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center storybook-overlay-backdrop p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl max-h-[85dvh] flex flex-col overflow-hidden storybook-overlay-panel text-[#382115]"
      >
        <div className="storybook-overlay-header px-4 sm:px-5 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#FFFDF5] border-2 border-[#8A4E24] flex items-center justify-center shrink-0">
              <img src={UI_ICONS.battle} alt="" aria-hidden="true" className="w-5 h-5 object-contain" />
            </span>
            <h2
              id="multiplayer-lobby-title"
              className="font-display text-lg sm:text-xl font-extrabold tracking-wide text-[#382115] truncate"
            >
              1v1 Multiplayer Lobby
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              playClickSfx(settings);
              onClose();
            }}
            aria-label="Close"
            className="storybook-btn-back inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto storybook-lined-paper p-4 sm:p-5 space-y-4">
        {!user || !profile ? (
          <div className="storybook-section p-5 text-center space-y-4">
            <p className="text-sm text-[#6B4736]">
              Sign in with your account before creating or joining an online 1v1 room.
            </p>
            <button
              type="button"
              disabled={authBusy}
              onClick={() => {
                playClickSfx(settings);
                void signInWithGoogle();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl crayon-btn-primary text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              <img src={UI_ICONS.story} alt="" aria-hidden="true" className="w-5 h-5 object-contain" />
              {authBusy ? 'Signing In...' : 'Log In / Sign Up'}
            </button>
          </div>
        ) : !room ? (
          <div className="space-y-4">
            <div className="storybook-section p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#7A5138]">
                Host New Match
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    setSelectedMode('digital');
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 text-sm font-semibold cursor-pointer transition-colors ${
                    selectedMode === 'digital'
                      ? 'border-[#4D92BC] bg-[#E3F3FC] text-[#1D4866]'
                      : 'border-[#D5B28C] bg-[#FFFDF8] text-[#6B4736] hover:border-[#BA7C4A]'
                  }`}
                >
                  <img src={UI_ICONS.recipes} alt="" aria-hidden="true" className="w-5 h-5 object-contain" />
                  Digital
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    setSelectedMode('phygital');
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 text-sm font-semibold cursor-pointer transition-colors ${
                    selectedMode === 'phygital'
                      ? 'border-[#B87430] bg-[#FFEEC7] text-[#5B3110]'
                      : 'border-[#D5B28C] bg-[#FFFDF8] text-[#6B4736] hover:border-[#BA7C4A]'
                  }`}
                >
                  <img src={UI_ICONS.ar} alt="" aria-hidden="true" className="w-5 h-5 object-contain" />
                  Phygital
                </button>
              </div>
              <button
                type="button"
                data-testid="create-multiplayer-room"
                disabled={wsStatus === 'connecting'}
                onClick={() => {
                  playClickSfx(settings);
                  handleCreateRoom();
                }}
                className="w-full py-2.5 rounded-xl crayon-btn-primary text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                Create Room
              </button>
            </div>

            <form
              onSubmit={handleJoinRoom}
              className="rounded-xl crayon-card p-4 space-y-3"
            >
              <label
                htmlFor="join-room-code"
                className="block text-xs font-bold uppercase tracking-wider text-[#7A5138]"
              >
                Join Room by Code
              </label>
              <div className="flex gap-2">
                <input
                  id="join-room-code"
                  type="text"
                  maxLength={12}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Enter 6-letter code"
                  className="flex-1 rounded-xl crayon-input px-3 py-2 font-mono text-sm uppercase tracking-widest"
                />
                <button
                  type="submit"
                  data-testid="join-multiplayer-room"
                  className="px-5 py-2 rounded-xl border-2 border-[#3C7CA3] bg-[#8AD0F2] text-sm font-bold text-[#153952] hover:bg-[#9FD9F5] shadow-[0_2px_0_#3C7CA3] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Join
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-between rounded-xl border-2 border-[#C88844] bg-[#FFF2D3] px-4 py-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A4B2B]">
                  Room Code · {room.mode === 'phygital' ? 'Phygital AR' : 'Digital Tabletop'}
                </p>
                <p className="font-mono text-2xl font-bold tracking-widest text-[#382115]">
                  {room.roomId}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl crayon-btn-secondary text-xs font-bold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="space-y-2">
              {room.players.map((p) => (
                <div
                  key={p.uid}
                  className="flex items-center justify-between rounded-xl crayon-card px-4 py-3"
                >
                  <div>
                    <p className="font-display text-sm font-bold text-[#382115]">
                      {p.displayName}
                    </p>
                    <p className="text-xs text-[#6B4736] capitalize">
                      {p.role} {p.connected ? '· Connected' : '· Reconnecting'}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold ${
                      p.ready ? 'text-[#1D6F4B]' : 'text-[#9A5518]'
                    }`}
                  >
                    {p.ready && <CheckCircle2 className="w-4 h-4" />}
                    {p.ready ? 'Ready' : 'Waiting'}
                  </span>
                </div>
              ))}
              {room.players.length < 2 && (
                <div className="rounded-xl border-2 border-dashed border-[#CCA27A] bg-[#FFFDF7] px-4 py-3 text-xs text-[#6B4736]">
                  Share the room code with your opponent to join slot 2.
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setRoom(null)}
                className="px-4 py-2 rounded-xl crayon-btn-secondary text-sm font-semibold cursor-pointer"
              >
                Leave Room
              </button>
              <button
                type="button"
                data-testid="multiplayer-ready-btn"
                onClick={() => {
                  playClickSfx(settings);
                  handleToggleReady();
                }}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl crayon-btn-primary text-sm font-bold cursor-pointer"
              >
                <img src={UI_ICONS.battle} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                {room.players.find((p) => p.uid === user.uid)?.ready
                  ? 'Ready'
                  : 'Mark Ready'}
              </button>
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
        </div>
      </div>
    </div>
  );
};
