import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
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
import { IconBackdropButton } from './IconBackdropButton';
import { StorybookModal } from './StorybookUi';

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
    <StorybookModal
      title="Play Mode"
      titleId="play-mode-modal-title"
      iconSrc={UI_ICONS.battle}
      size="3xl"
      zIndexClass="z-50"
      closeDisabled={cameraBusy}
      settings={settings}
      onClose={onClose}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
        {/* Digital Mode */}
        <div className="group flex flex-col justify-between rounded-2xl border-2 border-[#75B2D4] bg-[#EBF7FD] hover:border-[#4D92BC] hover:bg-[#E1F3FC] p-5 sm:p-6 transition-all shadow-[0_3px_0_rgba(77,146,188,0.2)]">
          <div>
            <img src={UI_ICONS.recipes} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="h-11 w-11 object-contain drop-shadow" />
            <h3 className="mt-4 font-display text-xl font-bold text-[#1D4866]">
              Digital
            </h3>
            <p className="mt-1.5 text-sm text-[#3F6B89]">3D Tabletop</p>
          </div>

          <div className="mt-6 pt-5 border-t border-[#75B2D4]/45 flex items-center justify-end">
            <IconBackdropButton
              data-testid="select-digital-mode"
              tone="sky"
              disabled={cameraBusy}
              onClick={() => {
                playClickSfx(settings);
                onSelectMode('digital');
              }}
              onMouseEnter={() => playHoverSfx(settings)}
              className="min-h-10 px-6 py-2.5 shrink-0"
              contentClassName="text-sm font-bold"
            >
              <img src={UI_ICONS.battle} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="w-4 h-4 object-contain" />
              Play
            </IconBackdropButton>
          </div>
        </div>

        {/* Phygital Mode with Pre-Game Camera Permission Check */}
        <div
          data-testid="phygital-mode-card"
          className="group flex flex-col justify-between rounded-2xl border-2 border-[#CE8C4B] bg-[#FFF2D3] hover:border-[#A55734] p-5 sm:p-6 transition-all shadow-[0_3px_0_rgba(165,87,52,0.2)]"
        >
          <div className="space-y-4">
            <div>
              <img src={UI_ICONS.ar} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="h-11 w-11 object-contain drop-shadow" />
              <h3 className="mt-4 font-display text-xl font-bold text-[#4A2511]">
                Phygital
              </h3>
              <p className="mt-1.5 text-sm text-[#7A4B2B] inline-flex items-center gap-1.5">
                <img src={UI_ICONS.arQr} alt="" aria-hidden="true" className="h-4 w-4 object-contain shrink-0" />
                Camera &amp; Cards
              </p>
            </div>

            <div
              data-testid="pregame-camera-status"
              className={`flex items-center justify-between gap-3 rounded-xl border-2 px-3 py-2.5 text-xs ${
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
                <IconBackdropButton
                  data-testid="pregame-allow-camera-btn"
                  tone="gold"
                  disabled={cameraBusy}
                  onClick={() => {
                    playClickSfx(settings);
                    void handleRequestCameraOnly();
                  }}
                  className="px-3.5 py-1.5 min-h-[30px] shrink-0"
                  contentClassName="text-[11px] font-bold"
                >
                  {cameraBusy ? 'Checking...' : 'Allow'}
                </IconBackdropButton>
              )}
            </div>

            {cameraDevices.length > 0 && (
              <div className="space-y-1.5">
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
                  className="w-full rounded-lg crayon-input px-3 py-2 text-xs"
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
                className="rounded-xl border-2 border-[#D45B6E] bg-[#FFE8EC] px-3.5 py-2.5 text-xs text-[#7A1E2E] space-y-2"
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

          <div className="mt-6 pt-5 border-t border-[#CE8C4B]/45 flex items-center justify-end">
            <IconBackdropButton
              data-testid="select-phygital-mode"
              tone="gold"
              disabled={cameraBusy}
              onClick={() => {
                playClickSfx(settings);
                void handleStartPhygital();
              }}
              onMouseEnter={() => playHoverSfx(settings)}
              className="min-h-10 px-6 py-2.5 shrink-0"
              contentClassName="text-sm font-bold"
            >
              <img src={UI_ICONS.ar} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="w-4 h-4 object-contain" />
              {cameraBusy
                ? 'Requesting Camera...'
                : cameraReady
                  ? 'Play'
                  : 'Allow Camera & Play'}
            </IconBackdropButton>
          </div>
        </div>
      </div>

      {onOpenMultiplayer && (
        <div className="pt-5 border-t border-[#DFB98C] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img src={UI_ICONS.story} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="h-6 w-6 object-contain shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#7A441D]">
                Online 1v1 Multiplayer
              </p>
              <p className="mt-0.5 text-xs text-[#6B4736]">
                Host a match room or join with a 6-letter code.
              </p>
            </div>
          </div>
          <IconBackdropButton
            data-testid="open-multiplayer-lobby-btn"
            disabled={cameraBusy}
            onClick={() => {
              playClickSfx(settings);
              onOpenMultiplayer();
            }}
            onMouseEnter={() => playHoverSfx(settings)}
            className="min-h-10 px-6 py-2.5 shrink-0"
            contentClassName="text-sm font-bold"
          >
            Open Lobby
          </IconBackdropButton>
        </div>
      )}
    </StorybookModal>
  );
};
