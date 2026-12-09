/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArucoMarkersView } from './components/ArucoMarkersView';
import { DeckView } from './components/DeckView';
import { ExitView } from './components/ExitView';
import { MainMenu } from './components/MainMenu';
import { MultiplayerLobbyModal } from './components/MultiplayerLobbyModal';
import { PlayModeModal } from './components/PlayModeModal';
import { PlayView } from './components/PlayView';
import { SettingsView } from './components/SettingsView';
import { ShopView } from './components/ShopView';
import { TopProfileBadge } from './components/TopProfileBadge';
import { sharedMultiplayerClient } from './game/multiplayerClient';
import type { MultiplayerSessionConfig } from './game/multiplayerTypes';
import {
  listVideoInputDevices,
  queryCameraPermissionStatus,
  requestPreGameCameraAccess,
  stopMediaStreamTracks,
  type CameraPermissionStatus,
} from './game/cameraStream';
import {
  loadPlayerDeck,
  savePlayerDeck,
  type PlayerDeckConfig,
} from './game/deck';
import { clearProfileStorage } from './game/economy';
import { loadSettings, saveSettings } from './game/settings';
import type {
  BodyStateAttr,
  GameScreen,
  GameSettings,
  MenuOptionId,
  PlayMode,
} from './game/types';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

function getInitialPlayMode(): PlayMode {
  if (typeof window === 'undefined') return 'digital';
  const params = new URLSearchParams(window.location.search);
  return params.get('mode') === 'phygital' ? 'phygital' : 'digital';
}

export default function App() {
  const [screen, setScreen] = useState<GameScreen>(() =>
    shouldAutostart() ? 'play' : 'title'
  );
  const [playMode, setPlayMode] = useState<PlayMode>(() => getInitialPlayMode());
  const [playModePromptOpen, setPlayModePromptOpen] = useState(false);
  const [multiplayerPromptOpen, setMultiplayerPromptOpen] = useState(false);
  const [multiplayerSession, setMultiplayerSession] =
    useState<MultiplayerSessionConfig | null>(null);
  const [bodyState, setBodyState] = useState<BodyStateAttr>(() =>
    shouldAutostart() ? 'playing' : 'title'
  );
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [playerDeck, setPlayerDeck] = useState<PlayerDeckConfig>(() => loadPlayerDeck());
  const [cameraPermissionStatus, setCameraPermissionStatus] =
    useState<CameraPermissionStatus>('unknown');
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [cameraPermissionError, setCameraPermissionError] = useState<string | null>(null);
  const [preacquiredCamera, setPreacquiredCamera] = useState<{
    stream: MediaStream | null;
    deviceId?: string;
  } | null>(null);
  const preacquiredCameraRef = useRef<MediaStream | null>(null);
  preacquiredCameraRef.current = preacquiredCamera?.stream ?? null;

  useEffect(() => {
    document.body.dataset.state = bodyState;
  }, [bodyState]);

  useEffect(() => {
    if (settings.reducedMotion) {
      document.documentElement.classList.add('reduce-motion');
    } else {
      document.documentElement.classList.remove('reduce-motion');
    }
  }, [settings.reducedMotion]);

  // Ask for camera access before the game starts (on title mount) and keep device list synced
  useEffect(() => {
    if (shouldAutostart()) return;
    let active = true;

    const initCameraAccess = async () => {
      const status = await queryCameraPermissionStatus();
      if (!active) return;

      if (status === 'unavailable') {
        setCameraPermissionStatus('unavailable');
        return;
      }

      if (status === 'granted') {
        const devices = await listVideoInputDevices();
        if (!active) return;
        setCameraPermissionStatus('granted');
        setCameraDevices(devices);
        setCameraPermissionError(null);
        return;
      }

      if (status === 'denied') {
        const devices = await listVideoInputDevices();
        if (!active) return;
        setCameraPermissionStatus('denied');
        setCameraDevices(devices);
        setCameraPermissionError(
          'Camera permission was denied. Allow camera access in your browser and retry.'
        );
        return;
      }

      // 'prompt' or 'unknown' — request camera permission early before starting a match
      const result = await requestPreGameCameraAccess({
        deviceId: settings.preferredCameraId,
      });
      if (!active) return;
      setCameraPermissionStatus(result.status);
      setCameraDevices(result.devices);
      setCameraPermissionError(result.errorMessage ?? null);
    };

    void initCameraAccess();

    const handleDeviceChange = () => {
      void listVideoInputDevices().then((devices) => {
        if (active) setCameraDevices(devices);
      });
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);

    return () => {
      active = false;
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
    };
    // Run once on startup before the game starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      stopMediaStreamTracks(preacquiredCameraRef.current);
      preacquiredCameraRef.current = null;
    };
  }, []);

  const handleMenuSelect = useCallback((option: MenuOptionId) => {
    if (option === 'play') {
      setPlayModePromptOpen(true);
    } else if (option === 'shop') {
      setPlayModePromptOpen(false);
      setScreen('shop');
      setBodyState('title');
    } else if (option === 'deck') {
      setPlayModePromptOpen(false);
      setScreen('deck');
      setBodyState('title');
    } else if (option === 'aruco') {
      setPlayModePromptOpen(false);
      setScreen('aruco');
      setBodyState('title');
    } else if (option === 'settings') {
      setPlayModePromptOpen(false);
      setScreen('settings');
      setBodyState('title');
    } else if (option === 'exit') {
      setPlayModePromptOpen(false);
      setScreen('exit');
      setBodyState('title');
    }
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    const saved = saveSettings(next);
    setSettings(saved);
  }, []);

  const handleSelectPlayMode = useCallback(
    (
      selectedMode: PlayMode,
      cameraHandoff?: { stream: MediaStream; deviceId?: string }
    ) => {
      if (selectedMode === 'digital') {
        stopMediaStreamTracks(cameraHandoff?.stream);
        stopMediaStreamTracks(preacquiredCameraRef.current);
        setPreacquiredCamera(null);
      } else {
        if (
          cameraHandoff?.deviceId &&
          cameraHandoff.deviceId !== settings.preferredCameraId
        ) {
          const saved = saveSettings({
            ...settings,
            preferredCameraId: cameraHandoff.deviceId,
          });
          setSettings(saved);
        }
        setPreacquiredCamera(
          cameraHandoff
            ? { stream: cameraHandoff.stream, deviceId: cameraHandoff.deviceId }
            : null
        );
      }
      setMultiplayerSession(null);
      setPlayMode(selectedMode);
      setPlayModePromptOpen(false);
      setMultiplayerPromptOpen(false);
      setScreen('play');
      setBodyState('playing');
    },
    [settings]
  );

  const handleStartMultiplayerMatch = useCallback(
    (session: MultiplayerSessionConfig) => {
      stopMediaStreamTracks(preacquiredCameraRef.current);
      setPreacquiredCamera(null);
      setMultiplayerSession(session);
      setPlayMode(session.mode);
      setPlayModePromptOpen(false);
      setMultiplayerPromptOpen(false);
      setScreen('play');
      setBodyState('playing');
    },
    []
  );

  const handleReturnToMenu = useCallback(() => {
    stopMediaStreamTracks(preacquiredCameraRef.current);
    setPreacquiredCamera(null);
    sharedMultiplayerClient.disconnect();
    setMultiplayerSession(null);
    setPlayModePromptOpen(false);
    setMultiplayerPromptOpen(false);
    setScreen('title');
    setBodyState('title');
  }, []);

  const handleSaveDeck = useCallback((next: PlayerDeckConfig) => {
    const saved = savePlayerDeck(next);
    setPlayerDeck(saved);
  }, []);

  const handleResetProfile = useCallback(() => {
    clearProfileStorage();
  }, []);

  if (screen === 'play') {
    return (
      <PlayView
        key={`${playMode}-${multiplayerSession?.roomId ?? 'solo'}`}
        playMode={playMode}
        settings={settings}
        playerDeck={playerDeck}
        initialCameraStream={preacquiredCamera?.stream ?? null}
        initialCameraDeviceId={preacquiredCamera?.deviceId}
        multiplayerSession={multiplayerSession}
        onBack={handleReturnToMenu}
      />
    );
  }

  return (
    <>
      <TopProfileBadge settings={settings} />

      {screen === 'shop' && (
        <ShopView settings={settings} onBack={handleReturnToMenu} />
      )}
      {screen === 'deck' && (
        <DeckView
          settings={settings}
          deck={playerDeck}
          onSaveDeck={handleSaveDeck}
          onBack={handleReturnToMenu}
        />
      )}
      {screen === 'aruco' && (
        <ArucoMarkersView
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onBack={handleReturnToMenu}
        />
      )}
      {screen === 'settings' && (
        <SettingsView
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onResetProfile={handleResetProfile}
          onOpenArucoMarkers={() => {
            setScreen('aruco');
            setBodyState('title');
          }}
          onBack={handleReturnToMenu}
        />
      )}
      {screen === 'exit' && (
        <ExitView settings={settings} onReturnToMenu={handleReturnToMenu} />
      )}
      {screen === 'title' && (
        <>
          <MainMenu
            settings={settings}
            modalOpen={playModePromptOpen || multiplayerPromptOpen}
            onSelect={handleMenuSelect}
          />
          {playModePromptOpen && (
            <PlayModeModal
              settings={settings}
              cameraPermissionStatus={cameraPermissionStatus}
              cameraDevices={cameraDevices}
              cameraPermissionError={cameraPermissionError}
              onCameraPermissionChange={(next) => {
                setCameraPermissionStatus(next.status);
                if (next.devices) setCameraDevices(next.devices);
                if (next.errorMessage !== undefined) {
                  setCameraPermissionError(next.errorMessage);
                }
              }}
              onUpdatePreferredCamera={(deviceId) => {
                handleUpdateSettings({ ...settings, preferredCameraId: deviceId });
              }}
              onOpenMultiplayer={() => {
                setPlayModePromptOpen(false);
                setMultiplayerPromptOpen(true);
              }}
              onOpenSettings={() => {
                setPlayModePromptOpen(false);
                setScreen('settings');
                setBodyState('title');
              }}
              onSelectMode={handleSelectPlayMode}
              onClose={() => setPlayModePromptOpen(false)}
            />
          )}
          {multiplayerPromptOpen && (
            <MultiplayerLobbyModal
              settings={settings}
              onStartMatch={handleStartMultiplayerMatch}
              onClose={() => setMultiplayerPromptOpen(false)}
            />
          )}
        </>
      )}
    </>
  );
}
