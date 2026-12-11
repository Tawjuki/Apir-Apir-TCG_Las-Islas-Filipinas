import React, { useEffect } from 'react';
import { AlertTriangle, CameraOff, RefreshCw, X } from 'lucide-react';
import type { BoardCalibrationStatus, CameraResolutionPreset } from '../../game/ar';
import type { ArucoDetectionMode } from '../../game/arucoDetector';
import { playClickSfx } from '../../game/audio';
import type { GameSettings } from '../../game/types';
import { UI_ICONS } from '../../game/uiIcons';
import { IconBackdropButton } from '../IconBackdropButton';
import type { PhygitalNoticeState } from './usePhygitalCameraSession';

export interface PhygitalCameraControlsToolbarProps {
  settings: GameSettings;
  calibrationStatus: BoardCalibrationStatus;
  phygitalCamMenuOpen: boolean;
  videoDimsLabel: string | null;
  cameraDevices: readonly MediaDeviceInfo[];
  selectedDeviceId: string;
  cameraActive: boolean;
  resolutionPreset: CameraResolutionPreset;
  canvasMirror: boolean;
  arucoZoneMode: ArucoDetectionMode;
  onRecalibrate: () => void;
  onOpenMarkers: () => void;
  onToggleCamMenu: () => void;
  onStopCamera: () => void;
  onSelectDevice: (deviceId: string) => void;
  onChangeResolution: (preset: CameraResolutionPreset) => void;
  onToggleCanvasMirror: () => void;
  onChangeArucoMode: (mode: ArucoDetectionMode) => void;
}

export const PhygitalCameraControlsToolbar: React.FC<PhygitalCameraControlsToolbarProps> = ({
  settings,
  calibrationStatus,
  phygitalCamMenuOpen,
  videoDimsLabel,
  cameraDevices,
  selectedDeviceId,
  cameraActive,
  resolutionPreset,
  canvasMirror,
  arucoZoneMode,
  onRecalibrate,
  onOpenMarkers,
  onToggleCamMenu,
  onStopCamera,
  onSelectDevice,
  onChangeResolution,
  onToggleCanvasMirror,
  onChangeArucoMode,
}) => {
  useEffect(() => {
    if (!phygitalCamMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onToggleCamMenu();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phygitalCamMenuOpen, onToggleCamMenu]);

  return (
    <div className="relative pointer-events-auto flex items-center gap-2 shrink-0">
    <IconBackdropButton
      data-testid="phygital-recalibrate-btn"
      title="Recalibrate physical board corners"
      tone={calibrationStatus === 'recalibration_suggested' ? 'gold' : 'default'}
      active={calibrationStatus === 'recalibration_suggested'}
      onClick={() => {
        playClickSfx(settings);
        onRecalibrate();
      }}
      className="px-3 py-1.5 min-h-[34px] shrink-0"
      contentClassName="text-xs font-bold"
    >
      <RefreshCw className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">Recalibrate</span>
    </IconBackdropButton>

    <IconBackdropButton
      onClick={() => {
        playClickSfx(settings);
        onOpenMarkers();
      }}
      className="px-3 py-1.5 min-h-[34px] shrink-0"
      contentClassName="text-xs font-bold"
    >
      <img
        src={UI_ICONS.qr}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="w-3.5 h-3.5 object-contain"
      />
      <span className="hidden sm:inline">Markers</span>
    </IconBackdropButton>

    <IconBackdropButton
      aria-expanded={phygitalCamMenuOpen}
      tone={phygitalCamMenuOpen ? 'gold' : 'default'}
      active={phygitalCamMenuOpen}
      onClick={() => {
        playClickSfx(settings);
        onToggleCamMenu();
      }}
      className="px-3 py-1.5 min-h-[34px] shrink-0"
      contentClassName="text-xs font-bold"
    >
      <img
        src={UI_ICONS.ar}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="w-3.5 h-3.5 object-contain"
      />
      <span className="hidden sm:inline">Camera</span>
    </IconBackdropButton>

    <IconBackdropButton
      aria-label="Stop camera"
      tone="danger"
      onClick={() => {
        playClickSfx(settings);
        onStopCamera();
      }}
      className="px-3 py-1.5 min-h-[34px] shrink-0"
      contentClassName="text-xs font-bold"
    >
      <CameraOff className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">Stop</span>
    </IconBackdropButton>

    {phygitalCamMenuOpen && (
      <div className="crayon-paper absolute right-0 top-full mt-2.5 w-72 rounded-2xl p-4 space-y-3.5 z-30">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#382115]">Camera</span>
          <div className="flex items-center gap-1.5">
            {videoDimsLabel && (
              <span className="font-mono tabular-nums text-[11px] font-semibold text-[#6B4736]">
                {videoDimsLabel}
              </span>
            )}
            <IconBackdropButton
              variant="circle"
              aria-label="Close camera settings"
              onClick={onToggleCamMenu}
              className="w-6 h-6"
            >
              <X className="w-3 h-3" />
            </IconBackdropButton>
          </div>
        </div>

        {cameraDevices.length > 0 && (
          <select
            aria-label="Camera device"
            value={selectedDeviceId}
            onChange={(e) => onSelectDevice(e.target.value)}
            className="crayon-input w-full rounded-lg px-2 py-1.5 text-xs font-medium focus:outline-none"
          >
            {!selectedDeviceId && <option value="">Default</option>}
            {cameraDevices.map((dev, idx) => (
              <option key={dev.deviceId || idx} value={dev.deviceId}>
                {dev.label || `Camera ${idx + 1}`}
              </option>
            ))}
          </select>
        )}

        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="inline-flex items-center gap-1">
            {(
              [
                { id: 'native', label: 'Native' },
                { id: 'vga', label: '640×480' },
                { id: 'hd', label: '720p' },
              ] as const
            ).map((opt) => (
              <IconBackdropButton
                key={opt.id}
                tone={resolutionPreset === opt.id ? 'gold' : 'muted'}
                active={resolutionPreset === opt.id}
                onClick={() => {
                  playClickSfx(settings);
                  onChangeResolution(opt.id);
                }}
                className="px-2 py-1 min-h-[26px]"
                contentClassName="text-[10px] font-bold"
              >
                {opt.label}
              </IconBackdropButton>
            ))}
          </div>

          <IconBackdropButton
            tone={canvasMirror ? 'emerald' : 'muted'}
            active={canvasMirror}
            onClick={() => {
              playClickSfx(settings);
              onToggleCanvasMirror();
            }}
            className="px-2.5 py-1 min-h-[26px]"
            contentClassName="text-[10px] font-bold"
          >
            {canvasMirror ? 'Safe Canvas: On' : 'Safe Canvas'}
          </IconBackdropButton>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[#6B4736]">ArUco</span>
          <div className="inline-flex items-center gap-1">
            <IconBackdropButton
              tone={arucoZoneMode === 'four_corner' ? 'gold' : 'muted'}
              active={arucoZoneMode === 'four_corner'}
              onClick={() => {
                playClickSfx(settings);
                onChangeArucoMode('four_corner');
              }}
              className="px-2.5 py-0.5 min-h-[24px]"
              contentClassName="text-[10px] font-bold"
            >
              4-Corner
            </IconBackdropButton>
            <IconBackdropButton
              tone={arucoZoneMode === 'single_marker' ? 'gold' : 'muted'}
              active={arucoZoneMode === 'single_marker'}
              onClick={() => {
                playClickSfx(settings);
                onChangeArucoMode('single_marker');
              }}
              className="px-2.5 py-0.5 min-h-[24px]"
              contentClassName="text-[10px] font-bold"
            >
              Single
            </IconBackdropButton>
          </div>
        </div>
        {cameraActive && <span className="sr-only">Camera active</span>}
      </div>
    )}
  </div>
  );
};

export interface PhygitalStatusBannersProps {
  settings: GameSettings;
  movementWarning: string | null;
  cameraActive: boolean;
  greenSignalDetected: boolean;
  phygitalNotice: PhygitalNoticeState | null;
  onRecalibrate: () => void;
  onDismissMovementWarning: () => void;
  onSwitchVga: () => void;
  onEnableCanvasMirror: () => void;
  onDismissNotice: () => void;
}

export const PhygitalStatusBanners: React.FC<PhygitalStatusBannersProps> = ({
  settings,
  movementWarning,
  cameraActive,
  greenSignalDetected,
  phygitalNotice,
  onRecalibrate,
  onDismissMovementWarning,
  onSwitchVga,
  onEnableCanvasMirror,
  onDismissNotice,
}) => (
  <>
    {movementWarning && (
      <div
        role="status"
        data-testid="phygital-movement-warning"
        className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 px-2 py-1 text-xs font-bold text-[#FFE999] [text-shadow:0_1.5px_3px_rgba(12,6,2,0.98)]"
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#FFE48A]" />
        <span>{movementWarning}</span>
        <IconBackdropButton
          data-testid="phygital-warning-recalibrate-btn"
          tone="gold"
          onClick={() => {
            playClickSfx(settings);
            onRecalibrate();
          }}
          className="px-3 py-1 min-h-[28px]"
          contentClassName="text-[11px] font-bold"
        >
          Recalibrate
        </IconBackdropButton>
        <IconBackdropButton
          variant="circle"
          aria-label="Dismiss movement warning"
          onClick={onDismissMovementWarning}
          className="w-6 h-6"
        >
          <X className="w-3 h-3" />
        </IconBackdropButton>
      </div>
    )}

    {cameraActive && greenSignalDetected && (
      <div
        role="status"
        className="pointer-events-auto flex items-center gap-2.5 px-2 py-1 text-xs font-bold text-[#FFE999] [text-shadow:0_1.5px_3px_rgba(12,6,2,0.98)]"
      >
        <span>Green frame</span>
        <IconBackdropButton
          onClick={() => {
            playClickSfx(settings);
            onSwitchVga();
          }}
          className="px-2.5 py-0.5 min-h-[28px]"
          contentClassName="text-[11px] font-bold"
        >
          640×480
        </IconBackdropButton>
        <IconBackdropButton
          tone="emerald"
          onClick={() => {
            playClickSfx(settings);
            onEnableCanvasMirror();
          }}
          className="px-2.5 py-0.5 min-h-[28px]"
          contentClassName="text-[11px] font-bold"
        >
          Safe Canvas
        </IconBackdropButton>
      </div>
    )}

    {phygitalNotice && (
      <div
        role="status"
        data-testid="phygital-scan-status"
        className={`pointer-events-auto flex items-center gap-2.5 px-2 py-1 text-xs font-bold [text-shadow:0_1.5px_3px_rgba(12,6,2,0.98)] ${
          phygitalNotice.kind === 'error'
            ? 'text-[#FFB8C2]'
            : phygitalNotice.kind === 'success'
              ? 'text-[#B8F5D4]'
              : 'text-[#FFFDF5]'
        }`}
      >
        <span>{phygitalNotice.message}</span>
        <IconBackdropButton
          variant="circle"
          aria-label="Dismiss scan notice"
          onClick={onDismissNotice}
          className="w-6 h-6"
        >
          <X className="w-3 h-3" />
        </IconBackdropButton>
      </div>
    )}
  </>
);
