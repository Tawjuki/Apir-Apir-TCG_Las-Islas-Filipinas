import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { playClickSfx, playHoverSfx } from '../game/audio';
import {
  describeCameraError,
  listVideoInputDevices,
  requestPreGameCameraAccess,
  requestSafeCameraStream,
  type CameraPermissionStatus,
} from '../game/cameraStream';
import { UI_ICONS } from '../game/uiIcons';
import type { GameSettings, PlayMode } from '../game/types';

interface PlayModeModalProps {
  settings: GameSettings;
  cameraPermissionStatus: CameraPermissionStatus;
  cameraDevices: MediaDeviceInfo[];
  cameraPermissionError: string | null;
  onCameraPermissionChange: (next: {
    status: CameraPermissionStatus;
    devices?: MediaDeviceInfo[];
    errorMessage?: string | null;
  }) => void;
  onUpdatePreferredCamera: (deviceId: string | undefined) => void;
  onSelectMode: (
    mode: PlayMode,
    cameraHandoff?: { stream: MediaStream; deviceId?: string }
  ) => void;
  onOpenMultiplayer?: () => void;
  onOpenSettings?: () => void;
  onClose: () => void;
}

export const PlayModeModal: React.FC<PlayModeModalProps> = ({
  settings,
  cameraPermissionStatus,
  cameraDevices,
  cameraPermissionError,
  onCameraPermissionChange,
  onUpdatePreferredCamera,
  onSelectMode,
  onOpenMultiplayer,
  onOpenSettings,
  onClose,
}) => {
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(
    settings.preferredCameraId ?? ''
  );
  const [cameraBusy, setCameraBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(cameraPermissionError);

  useEffect(() => {
    setSelectedDeviceId(settings.preferredCameraId ?? '');
  }, [settings.preferredCameraId]);

  useEffect(() => {
    setLocalError(cameraPermissionError);
  }, [cameraPermissionError]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !cameraBusy) {
        e.preventDefault();
        playClickSfx(settings);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cameraBusy, onClose, settings]);

  const handleRequestCameraOnly = async () => {
    if (cameraBusy) return;
    setCameraBusy(true);
    setLocalError(null);
    try {
      const result = await requestPreGameCameraAccess({
        deviceId: selectedDeviceId || undefined,
      });
      onCameraPermissionChange({
        status: result.status,
        devices: result.devices,
        errorMessage: result.errorMessage ?? null,
      });
      setLocalError(result.errorMessage ?? null);
      if (result.activeDeviceId && !selectedDeviceId) {
        setSelectedDeviceId(result.activeDeviceId);
        onUpdatePreferredCamera(result.activeDeviceId);
      }
    } finally {
      setCameraBusy(false);
    }
  };

  const handleStartPhygital = async () => {
    if (cameraBusy) return;
    setCameraBusy(true);
    setLocalError(null);
    try {
      const { stream, activeDeviceId } = await requestSafeCameraStream({
        deviceId: selectedDeviceId || undefined,
      });
      const devices = await listVideoInputDevices();
      const resolvedId = activeDeviceId ?? (selectedDeviceId || undefined);
      onCameraPermissionChange({
        status: 'granted',
        devices,
        errorMessage: null,
      });
      onSelectMode('phygital', { stream, deviceId: resolvedId });
    } catch (err) {
      const { status, message } = describeCameraError(err);
      const devices = await listVideoInputDevices();
      onCameraPermissionChange({
        status,
        devices,
        errorMessage: message,
      });
      setLocalError(message);
    } finally {
      setCameraBusy(false);
    }
  };

  const cameraReady = cameraPermissionStatus === 'granted';
  const statusLabel =
    cameraPermissionStatus === 'granted'
      ? 'Camera access granted'
      : cameraPermissionStatus === 'denied'
        ? 'Camera access blocked'
        : cameraPermissionStatus === 'unavailable'
          ? 'No camera detected'
          : 'Camera permission needed';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="play-mode-modal-title"
      onClick={() => {
        if (!cameraBusy) {
          playClickSfx(settings);
          onClose();
        }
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
              id="play-mode-modal-title"
              className="font-display text-lg sm:text-xl font-extrabold tracking-wide text-[#382115] truncate"
            >
              Play Mode
            </h2>
          </div>

          <button
            type="button"
            disabled={cameraBusy}
            onClick={() => {
              playClickSfx(settings);
              onClose();
            }}
            onMouseEnter={() => playHoverSfx(settings)}
            aria-label="Close"
            className="storybook-btn-back inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto storybook-lined-paper p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Digital Mode */}
          <div className="group flex flex-col justify-between rounded-xl border-2 border-[#75B2D4] bg-[#EBF7FD] hover:border-[#4D92BC] hover:bg-[#E1F3FC] p-4 transition-all shadow-[0_3px_0_rgba(77,146,188,0.2)]">
            <div>
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#75B2D4] bg-[#FFFDF5]">
                <img src={UI_ICONS.recipes} alt="" aria-hidden="true" className="h-8 w-8 object-contain" />
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-[#1D4866]">
                Digital
              </h3>
              <p className="mt-1 text-sm text-[#3F6B89]">3D Tabletop</p>
            </div>

            <div className="mt-5 pt-4 border-t border-[#75B2D4]/45 flex items-center justify-end">
              <button
                type="button"
                data-testid="select-digital-mode"
                disabled={cameraBusy}
                onClick={() => {
                  playClickSfx(settings);
                  onSelectMode('digital');
                }}
                onMouseEnter={() => playHoverSfx(settings)}
                className="inline-flex min-h-10 items-center gap-2 px-5 py-2 rounded-xl border-2 border-[#3C7CA3] bg-[#8AD0F2] text-sm font-bold text-[#153952] hover:bg-[#9FD9F5] shadow-[0_2px_0_#3C7CA3] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <img src={UI_ICONS.battle} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                Play
              </button>
            </div>
          </div>

          {/* Phygital Mode with Pre-Game Camera Permission Check */}
          <div
            data-testid="phygital-mode-card"
            className="group flex flex-col justify-between rounded-xl border-2 border-[#CE8C4B] bg-[#FFF2D3] hover:border-[#A55734] p-5 transition-all shadow-[0_3px_0_rgba(165,87,52,0.2)]"
          >
            <div className="space-y-3">
              <div>
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#CE8C4B] bg-[#FFFDF5]">
                  <img src={UI_ICONS.ar} alt="" aria-hidden="true" className="h-8 w-8 object-contain" />
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-[#4A2511]">
                  Phygital
                </h3>
                <p className="mt-1 text-sm text-[#7A4B2B] inline-flex items-center gap-1.5">
                  <img src={UI_ICONS.arQr} alt="" aria-hidden="true" className="h-4 w-4 object-contain shrink-0" />
                  Camera &amp; Cards
                </p>
              </div>

              <div
                data-testid="pregame-camera-status"
                className={`flex items-center justify-between gap-2 rounded-lg border-2 px-2.5 py-2 text-xs ${
                  cameraReady
                    ? 'border-[#4EA87E] bg-[#DFF6EA] text-[#175438]'
                    : cameraPermissionStatus === 'denied' ||
                        cameraPermissionStatus === 'unavailable'
                      ? 'border-[#D45B6E] bg-[#FFE6EA] text-[#7A1E2E]'
                      : 'border-[#D3984A] bg-[#FFEEC7] text-[#5C3613]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  {cameraReady ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#237B54]" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  {statusLabel}
                </span>

                {!cameraReady && (
                  <button
                    type="button"
                    data-testid="pregame-allow-camera-btn"
                    disabled={cameraBusy}
                    onClick={() => {
                      playClickSfx(settings);
                      void handleRequestCameraOnly();
                    }}
                    className="px-2.5 py-1 rounded-lg crayon-btn-primary text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    {cameraBusy ? 'Checking...' : 'Allow'}
                  </button>
                )}
              </div>

              {cameraDevices.length > 0 && (
                <div className="space-y-1">
                  <label
                    htmlFor="pregame-camera-select"
                    className="block text-[11px] font-semibold text-[#6B4736]"
                  >
                    Camera Input
                  </label>
                  <select
                    id="pregame-camera-select"
                    value={selectedDeviceId}
                    disabled={cameraBusy}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedDeviceId(nextId);
                      onUpdatePreferredCamera(nextId || undefined);
                    }}
                    className="w-full rounded-lg crayon-input px-2.5 py-2 text-xs"
                  >
                    {!selectedDeviceId && <option value="">Default System Camera</option>}
                    {cameraDevices.map((dev, idx) => (
                      <option key={dev.deviceId || idx} value={dev.deviceId}>
                        {dev.label || `Camera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {localError && (
                <div
                  role="alert"
                  data-testid="pregame-camera-error"
                  className="rounded-lg border-2 border-[#D45B6E] bg-[#FFE8EC] px-3 py-2 text-xs text-[#7A1E2E] space-y-1.5"
                >
                  <p>{localError}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-0.5">
                    {onOpenSettings && (
                      <button
                        type="button"
                        onClick={() => {
                          playClickSfx(settings);
                          onOpenSettings();
                        }}
                        className="underline font-semibold text-[#5C2918] hover:text-[#382115] cursor-pointer"
                      >
                        Camera Settings
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="phygital-continue-without-camera"
                      onClick={() => {
                        playClickSfx(settings);
                        onSelectMode('phygital');
                      }}
                      className="underline font-medium text-[#6B4736] hover:text-[#382115] cursor-pointer"
                    >
                      Enter AR Setup Anyway
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-[#CE8C4B]/45 flex items-center justify-end">
              <button
                type="button"
                data-testid="select-phygital-mode"
                disabled={cameraBusy}
                onClick={() => {
                  playClickSfx(settings);
                  void handleStartPhygital();
                }}
                onMouseEnter={() => playHoverSfx(settings)}
                className="inline-flex min-h-10 items-center gap-2 px-5 py-2 rounded-xl crayon-btn-primary text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <img src={UI_ICONS.ar} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                {cameraBusy
                  ? 'Requesting Camera...'
                  : cameraReady
                    ? 'Play'
                    : 'Allow Camera & Play'}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {onOpenMultiplayer ? (
            <button
              type="button"
              data-testid="open-multiplayer-lobby-btn"
              disabled={cameraBusy}
              onClick={() => {
                playClickSfx(settings);
                onOpenMultiplayer();
              }}
              onMouseEnter={() => playHoverSfx(settings)}
              className="inline-flex min-h-10 items-center gap-2 px-4 py-2 rounded-xl border-2 border-[#A884D6] bg-[#F1E8FC] text-sm font-bold text-[#3D2663] hover:bg-[#E7DAFB] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 shadow-[0_2px_0_rgba(125,92,175,0.28)]"
            >
              <img src={UI_ICONS.story} alt="" aria-hidden="true" className="h-5 w-5 object-contain" />
              Online 1v1 Multiplayer
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            disabled={cameraBusy}
            onClick={() => {
              playClickSfx(settings);
              onClose();
            }}
            className="inline-flex min-h-10 items-center px-4 py-2 rounded-xl crayon-btn-secondary text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};
