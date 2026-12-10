import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, VideoOff } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { DEFAULT_SETTINGS } from '../game/settings';
import { playClickSfx } from '../game/audio';
import {
  listVideoInputDevices,
  requestSafeCameraStream,
  sampleVideoFrameHealth,
  stopMediaStreamTracks,
  type CameraResolutionPreset,
} from '../game/cameraStream';
import { UI_ICONS } from '../game/uiIcons';
import {
  scanVideoFrameForCardArucoMarkers,
  type DetectedCardArucoMarker,
} from '../game/arucoDetector';
import { derivePhygitalCardPoolFromPlayerDeck, loadPlayerDeck } from '../game/deck';
import { resolveRenderQuality } from '../game/qualityProfile';
import { ArucoCardMeshOverlay } from './play/ArucoCardMeshOverlay';
import type { GameSettings, QualityPreset } from '../game/types';

interface SettingsViewProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onResetProfile: () => void;
  onOpenArucoMarkers?: () => void;
  onBack: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetProfile,
  onOpenArucoMarkers,
  onBack,
}) => {
  const { user, profile, authBusy, signInWithGoogle, signOutAccount } = useAuth();
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [streamVersion, setStreamVersion] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [resolutionPreset, setResolutionPreset] = useState<CameraResolutionPreset>('native');
  const [canvasMirror, setCanvasMirror] = useState(false);
  const [greenSignalDetected, setGreenSignalDetected] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mirrorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectedCardMarkersRef = useRef<DetectedCardArucoMarker[]>([]);
  const phygitalCardPool = React.useMemo(
    () => derivePhygitalCardPoolFromPlayerDeck(loadPlayerDeck()),
    []
  );

  const qualityPreset: QualityPreset = settings.qualityPreset === 'low' ? 'low' : 'high';

  const patch = (partial: Partial<GameSettings>) => {
    onUpdateSettings({ ...settings, ...partial });
  };

  const stopCameraStream = useCallback(() => {
    stopMediaStreamTracks(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    detectedCardMarkersRef.current = [];
    setCameraActive(false);
    setGreenSignalDetected(false);
  }, []);

  useEffect(() => {
    let active = true;
    void listVideoInputDevices().then((devices) => {
      if (active && devices.length > 0) setCameraDevices(devices);
    });
    return () => {
      active = false;
      stopCameraStream();
    };
  }, [stopCameraStream]);

  useEffect(() => {
    if (!cameraActive || !videoRef.current || !streamRef.current) return;
    const vid = videoRef.current;
    vid.srcObject = streamRef.current;
    void vid.play().catch(() => {});

    const scanMaxDim = resolveRenderQuality(qualityPreset).arScanMaxDim;
    let greenStreak = 0;
    let tick = 0;
    const timer = window.setInterval(() => {
      tick += 1;
      if (vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
        detectedCardMarkersRef.current = scanVideoFrameForCardArucoMarkers(vid, scanMaxDim);
      }
      if (tick % 2 !== 0) return;
      const health = sampleVideoFrameHealth(vid);
      if (!health) return;
      if (health.isUniformGreen) {
        greenStreak += 1;
        if (greenStreak >= 4) setGreenSignalDetected(true);
      } else {
        greenStreak = 0;
        setGreenSignalDetected(false);
      }
    }, 110);
    return () => {
      window.clearInterval(timer);
      detectedCardMarkersRef.current = [];
    };
  }, [cameraActive, streamVersion, qualityPreset]);

  useEffect(() => {
    if (!cameraActive || !canvasMirror) return;
    let rafId = 0;
    const drawFrame = () => {
      const vid = videoRef.current;
      const canvas = mirrorCanvasRef.current;
      if (vid && canvas && vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
        if (canvas.width !== vid.videoWidth || canvas.height !== vid.videoHeight) {
          canvas.width = vid.videoWidth;
          canvas.height = vid.videoHeight;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
      }
      rafId = window.requestAnimationFrame(drawFrame);
    };
    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [cameraActive, canvasMirror, streamVersion]);

  const startCameraStream = async (deviceId?: string, overridePreset?: CameraResolutionPreset) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser camera API is unavailable in this environment.');
      return;
    }
    const prevStream = streamRef.current;
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraBusy(true);
    setCameraError(null);
    setGreenSignalDetected(false);
    try {
      const targetDeviceId = deviceId ?? settings.preferredCameraId;
      const targetPreset = overridePreset ?? resolutionPreset;
      const { stream, activeDeviceId } = await requestSafeCameraStream({
        deviceId: targetDeviceId || undefined,
        preset: targetPreset,
        previousStream: prevStream,
      });

      streamRef.current = stream;
      setCameraActive(true);
      setStreamVersion((v) => v + 1);

      if (activeDeviceId && activeDeviceId !== settings.preferredCameraId) {
        patch({ preferredCameraId: activeDeviceId });
      }

      const devices = await listVideoInputDevices();
      setCameraDevices(devices);
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access in your browser prompt and try again.'
          : err instanceof DOMException && err.name === 'NotFoundError'
            ? 'No webcam was found on this computer.'
            : 'Unable to start the computer camera.';
      setCameraError(msg);
      stopCameraStream();
    } finally {
      setCameraBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={() => {
        playClickSfx(settings);
        onBack();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 storybook-overlay-backdrop"
    >
      <main
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[84dvh] flex flex-col overflow-hidden storybook-overlay-panel text-[#382115]"
      >
        <header className="storybook-overlay-header px-4 sm:px-5 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#FFFDF5] border-2 border-[#8A4E24] flex items-center justify-center shrink-0">
              <img src={UI_ICONS.settings} alt="" aria-hidden="true" className="w-5 h-5 object-contain" />
            </span>
            <h1
              id="settings-modal-title"
              className="font-display text-lg sm:text-xl font-extrabold tracking-wide text-[#382115] truncate"
            >
              Settings
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {statusMessage && (
              <p
                role="status"
                className="hidden sm:block rounded-lg bg-[#FFFDF5] border border-[#8A4E24] px-2.5 py-1 text-[11px] font-semibold text-[#5C3110] max-w-[200px] truncate"
              >
                {statusMessage}
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                playClickSfx(settings);
                onBack();
              }}
              className="storybook-btn-back inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto storybook-lined-paper p-4 sm:p-5 space-y-4">
          {statusMessage && (
            <p
              role="status"
              className="sm:hidden rounded-lg bg-[#FFF2C9] border border-[#C88844] px-3 py-1.5 text-xs font-semibold text-[#5C3110]"
            >
              {statusMessage}
            </p>
          )}

          {/* Audio Section */}
          <section className="storybook-section p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <img src={UI_ICONS.talino} alt="" aria-hidden="true" className="w-5 h-5 object-contain" />
              <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#7A441D]">
                Audio
              </h2>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <label htmlFor="master-volume" className="text-sm font-bold text-[#382115]">
                    Master Volume
                  </label>
                  <p className="text-xs text-[#6B4736]">
                    Adjust interface and menu audio level.
                  </p>
                </div>
                <span className="font-mono tabular-nums text-xs font-extrabold text-[#B84A27] shrink-0">
                  {settings.masterVolume}%
                </span>
              </div>
              <input
                id="master-volume"
                type="range"
                min={0}
                max={100}
                value={settings.masterVolume}
                onChange={(e) => patch({ masterVolume: Number(e.target.value) })}
                className="w-full accent-[#E0533C] cursor-pointer"
              />
            </div>

            <div className="pt-3 border-t border-[#E5C6A4] flex items-center justify-between gap-4">
              <div>
                <span className="text-sm font-bold text-[#382115]">Sound Effects</span>
                <p className="text-xs text-[#6B4736]">
                  Menu navigation and confirmation cues.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.sfxEnabled}
                aria-label="Sound Effects"
                onClick={() => {
                  const nextVal = !settings.sfxEnabled;
                  patch({ sfxEnabled: nextVal });
                  if (nextVal) {
                    playClickSfx({ ...settings, sfxEnabled: true });
                  }
                }}
                className={`relative inline-flex h-7 w-12 items-center rounded-full border-2 border-[#8A4E24] transition-colors cursor-pointer shrink-0 ${
                  settings.sfxEnabled ? 'bg-[#E0533C]' : 'bg-[#EAD6B8]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-[#FFFDF5] shadow-xs transition-transform ${
                    settings.sfxEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Display & Accessibility */}
          <section className="storybook-section p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <img src={UI_ICONS.recipes} alt="" aria-hidden="true" className="w-5 h-5 object-contain" />
              <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#7A441D]">
                Graphics &amp; Performance
              </h2>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-sm font-bold text-[#382115]">Reduced Motion</span>
                <p className="text-xs text-[#6B4736]">
                  Minimize menu transitions and hover motion.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.reducedMotion}
                aria-label="Reduced Motion"
                onClick={() => {
                  playClickSfx(settings);
                  patch({ reducedMotion: !settings.reducedMotion });
                }}
                className={`relative inline-flex h-7 w-12 items-center rounded-full border-2 border-[#8A4E24] transition-colors cursor-pointer shrink-0 ${
                  settings.reducedMotion ? 'bg-[#E0533C]' : 'bg-[#EAD6B8]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-[#FFFDF5] shadow-xs transition-transform ${
                    settings.reducedMotion ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="pt-3 border-t border-[#E5C6A4] space-y-2">
              <div>
                <span className="text-sm font-bold text-[#382115]">
                  3D Graphics Quality (Low / High)
                </span>
                <p className="text-xs text-[#6B4736]">
                  Low reduces shadows, DPR, and crowd LOD; High enables full fidelity.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {(['low', 'high'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    data-testid={`quality-preset-${tier}`}
                    onClick={() => {
                      playClickSfx(settings);
                      patch({ qualityPreset: tier });
                    }}
                    className={`px-3.5 py-2 min-h-[40px] rounded-xl text-left border-2 transition-colors cursor-pointer ${
                      qualityPreset === tier
                        ? 'bg-[#FFEEC0] border-[#D48A28] text-[#382115] shadow-[0_2px_0_rgba(165,87,52,0.25)]'
                        : 'bg-[#FFFDF6] border-[#D8B48C] text-[#6B4736] hover:border-[#A55734]'
                    }`}
                  >
                    <div className="text-xs font-extrabold capitalize">{tier}</div>
                    <div className="text-[11px] text-[#7A5138]">
                      {tier === 'low' ? 'No 3D shadows · 1x ratio' : 'Soft shadows · Full detail'}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Player Account */}
          <section className="storybook-section p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <img src={UI_ICONS.story} alt="" aria-hidden="true" className="w-5 h-5 object-contain mt-0.5 shrink-0" />
              <div className="min-w-0">
                <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#7A441D]">
                  Player Account
                </h2>
                <p className="text-xs text-[#6B4736] mt-0.5">
                  {user && profile
                    ? `Signed in as ${profile.displayName} (${profile.wins}W · ${profile.losses}L)`
                    : 'Sign in with Google to save multiplayer progress.'}
                </p>
              </div>
            </div>
            {user ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => {
                  playClickSfx(settings);
                  void signOutAccount();
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold bg-[#FFE6EA] text-[#7A1E2E] border-2 border-[#D45B6E] hover:bg-[#FFD6DD] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => {
                  playClickSfx(settings);
                  void signInWithGoogle();
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold crayon-btn-primary transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <img src={UI_ICONS.story} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                Log In / Sign Up
              </button>
            )}
          </section>

          {/* Phygital Corner Markers & Computer Camera */}
          <section className="storybook-section p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <img src={UI_ICONS.qr} alt="" aria-hidden="true" className="w-5 h-5 object-contain mt-0.5 shrink-0" />
                <div>
                  <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#7A441D]">
                    Phygital Markers &amp; Camera
                  </h2>
                  <p className="text-xs text-[#6B4736] mt-0.5">
                    Pin corner ArUco markers or test your computer camera.
                  </p>
                </div>
              </div>
              {onOpenArucoMarkers && (
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    onOpenArucoMarkers();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-bold crayon-btn-secondary transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <img src={UI_ICONS.qr} alt="" aria-hidden="true" className="w-3.5 h-3.5 object-contain" />
                  Board Markers
                </button>
              )}
            </div>

            <div className="pt-3 border-t border-[#E5C6A4] flex items-center justify-between gap-4">
              <div>
                <span className="text-sm font-bold text-[#382115]">
                  Show Corner Markers on Play Screen
                </span>
                <p className="text-xs text-[#6B4736]">
                  Displays markers 0–3 in screen corners during battle.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(settings.showCornerMarkers)}
                aria-label="Show Corner Markers on Play Screen"
                onClick={() => {
                  playClickSfx(settings);
                  patch({ showCornerMarkers: !settings.showCornerMarkers });
                }}
                className={`relative inline-flex h-7 w-12 items-center rounded-full border-2 border-[#8A4E24] transition-colors cursor-pointer shrink-0 ${
                  settings.showCornerMarkers ? 'bg-[#E0533C]' : 'bg-[#EAD6B8]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-[#FFFDF5] shadow-xs transition-transform ${
                    settings.showCornerMarkers ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="pt-3 border-t border-[#E5C6A4] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-sm font-bold text-[#382115]">
                    Computer Camera Access
                  </span>
                  <p className="text-xs text-[#6B4736]">
                    Test your webcam for physical card scanning.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="test-camera-btn"
                  disabled={cameraBusy}
                  onClick={() => {
                    playClickSfx(settings);
                    if (cameraActive) {
                      stopCameraStream();
                    } else {
                      void startCameraStream();
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[38px] rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
                    cameraActive
                      ? 'bg-[#FFE6EA] text-[#7A1E2E] border-2 border-[#D45B6E] hover:bg-[#FFD6DD]'
                      : 'crayon-btn-primary'
                  }`}
                >
                  {cameraActive ? (
                    <VideoOff className="w-3.5 h-3.5" />
                  ) : (
                    <img src={UI_ICONS.ar} alt="" aria-hidden="true" className="w-3.5 h-3.5 object-contain" />
                  )}
                  {cameraBusy ? 'Starting...' : cameraActive ? 'Stop Camera' : 'Test Camera'}
                </button>
              </div>

              {cameraError && (
                <p role="alert" className="text-xs font-medium text-[#8E2233]">
                  {cameraError}
                </p>
              )}

              {cameraDevices.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="camera-device-select" className="text-xs font-semibold text-[#6B4736]">
                    Camera Device
                  </label>
                  <select
                    id="camera-device-select"
                    value={settings.preferredCameraId ?? ''}
                    onChange={(e) => {
                      const nextId = e.target.value || undefined;
                      patch({ preferredCameraId: nextId });
                      if (cameraActive) {
                        void startCameraStream(nextId);
                      }
                    }}
                    className="px-2.5 py-1.5 min-h-[36px] rounded-xl crayon-input text-xs max-w-[240px]"
                  >
                    {!settings.preferredCameraId && (
                      <option value="">Default System Camera</option>
                    )}
                    {cameraDevices.map((dev, idx) => (
                      <option key={dev.deviceId || idx} value={dev.deviceId}>
                        {dev.label || `Camera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'native', label: 'Native' },
                      { id: 'vga', label: '640×480' },
                      { id: 'hd', label: '720p' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        playClickSfx(settings);
                        setResolutionPreset(opt.id);
                        if (cameraActive) {
                          void startCameraStream(settings.preferredCameraId, opt.id);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-lg border-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                        resolutionPreset === opt.id
                          ? 'border-[#A55734] bg-[#FFE8B3] text-[#4A2511]'
                          : 'border-[#D5B28C] bg-[#FFFDF8] text-[#6B4736] hover:border-[#BA7C4A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    setCanvasMirror((v) => !v);
                  }}
                  className={`px-2.5 py-1 rounded-lg border-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    canvasMirror
                      ? 'border-[#4EA87E] bg-[#DFF6EA] text-[#175438]'
                      : 'border-[#D5B28C] bg-[#FFFDF8] text-[#6B4736] hover:border-[#BA7C4A]'
                  }`}
                >
                  {canvasMirror ? 'Canvas Safe Render: On' : 'Canvas Safe Render: Off'}
                </button>
              </div>

              {cameraActive && (
                <div className="relative w-full aspect-video max-h-[220px] rounded-xl overflow-hidden border-2 border-[#BA7C4A] bg-[#1F150E]">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    data-testid="settings-camera-preview"
                    className={`w-full h-full object-cover ${
                      canvasMirror ? 'opacity-0 pointer-events-none' : ''
                    }`}
                  />
                  {canvasMirror && (
                    <canvas
                      ref={mirrorCanvasRef}
                      className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 z-10">
                    <ArucoCardMeshOverlay
                      videoRef={videoRef}
                      fit="cover"
                      markersRef={detectedCardMarkersRef}
                      cardPool={phygitalCardPool}
                      reducedMotion={settings.reducedMotion}
                      qualityPreset={qualityPreset}
                    />
                  </div>
                </div>
              )}

              {cameraActive && greenSignalDetected && (
                <p role="status" className="text-xs font-medium text-[#7A4B2B]">
                  Solid green video signal detected (common with DroidCam). Verify the DroidCam PC
                  client is connected, switch source above, or click 640×480 / Canvas Safe Render.
                </p>
              )}
            </div>
          </section>

          {/* Save Data & Defaults */}
          <section className="storybook-section p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <img src={UI_ICONS.fortuneBoxClosed} alt="" aria-hidden="true" className="w-5 h-5 object-contain mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-[#382115]">Save Data &amp; Defaults</h2>
                <p className="text-xs text-[#6B4736]">
                  Restore default preferences or reset your local collection.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playClickSfx(DEFAULT_SETTINGS);
                  onUpdateSettings({ ...DEFAULT_SETTINGS });
                  setStatusMessage('Restored default settings.');
                }}
                className="px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold crayon-btn-secondary transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Restore Defaults
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    setConfirmReset(true);
                  }}
                  className="px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold bg-[#FFE6EA] text-[#7A1E2E] border-2 border-[#D45B6E] hover:bg-[#FFD6DD] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Reset Progress
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playClickSfx(settings);
                    onResetProfile();
                    setConfirmReset(false);
                    setStatusMessage('Local profile reset.');
                  }}
                  className="px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold bg-[#C94A4A] text-white border-2 border-[#8F2828] hover:bg-[#B23B3B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Confirm Reset
                </button>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
