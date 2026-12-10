import React from 'react';
import { AlertTriangle, CameraOff, RefreshCw, X } from 'lucide-react';
import type { BoardCalibrationStatus, CameraResolutionPreset } from '../../game/ar';
import type { ArucoDetectionMode } from '../../game/arucoDetector';
import { playClickSfx } from '../../game/audio';
import type { GameSettings } from '../../game/types';
import { UI_ICONS } from '../../game/uiIcons';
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
}) => (
  <div className="crayon-hud relative pointer-events-auto flex items-center gap-1.5 rounded-2xl p-1.5 shrink-0">
    <button
      type="button"
      data-testid="phygital-recalibrate-btn"
      title="Recalibrate physical board corners"
      onClick={() => {
        playClickSfx(settings);
        onRecalibrate();
      }}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl border-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
        calibrationStatus === 'recalibration_suggested'
          ? 'border-[#C98636] bg-[#FFF1D2] text-[#6B3B10]'
          : 'crayon-btn-secondary'
      }`}
    >
      <RefreshCw className="w-3.5 h-3.5 text-[#8A4524]" />
      <span className="hidden sm:inline">Recalibrate</span>
    </button>

    <button
      type="button"
      onClick={() => {
        playClickSfx(settings);
        onOpenMarkers();
      }}
      className="crayon-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      <img
        src={UI_ICONS.qr}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="w-3.5 h-3.5 object-contain"
      />
      <span className="hidden sm:inline">Markers</span>
    </button>

    <button
      type="button"
      aria-expanded={phygitalCamMenuOpen}
      onClick={() => {
        playClickSfx(settings);
        onToggleCamMenu();
      }}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl border-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
        phygitalCamMenuOpen
          ? 'border-[#A55734] bg-[#F6BA49] text-[#331B0E]'
          : 'crayon-btn-secondary'
      }`}
    >
      <img
        src={UI_ICONS.ar}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="w-3.5 h-3.5 object-contain"
      />
      <span className="hidden sm:inline">Camera</span>
    </button>

    <button
      type="button"
      aria-label="Stop camera"
      onClick={() => {
        playClickSfx(settings);
        onStopCamera();
      }}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl border-2 border-[#C74759] bg-[#FFE6EA] text-xs font-bold text-[#7D1D2B] hover:bg-[#FFD4DB] transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      <CameraOff className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">Stop</span>
    </button>

    {phygitalCamMenuOpen && (
      <div className="crayon-paper absolute right-0 top-full mt-2 w-64 rounded-2xl p-3 space-y-2.5 z-30">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#382115]">Camera</span>
          {videoDimsLabel && (
            <span className="font-mono tabular-nums text-[11px] font-semibold text-[#6B4736]">
              {videoDimsLabel}
            </span>
          )}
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

        <div className="flex items-center justify-between gap-1.5">
          <div className="inline-flex items-center rounded-xl border-2 border-[#D4B68C] bg-[#FFFDF5] p-0.5">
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
                  onChangeResolution(opt.id);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  resolutionPreset === opt.id
                    ? 'bg-[#F6BA49] text-[#331B0E]'
                    : 'text-[#5C3A28] hover:text-[#382115]'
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
              onToggleCanvasMirror();
            }}
            className={`px-2 py-1 rounded-xl border-2 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
              canvasMirror
                ? 'border-[#3C8E67] bg-[#DFF6EA] text-[#154830]'
                : 'border-[#D4B68C] bg-[#FFFDF5] text-[#5C3A28] hover:text-[#382115]'
            }`}
          >
            {canvasMirror ? 'Canvas On' : 'Canvas Fix'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[#6B4736]">ArUco</span>
          <div className="inline-flex items-center rounded-xl border-2 border-[#D4B68C] bg-[#FFFDF5] p-0.5">
            <button
              type="button"
              onClick={() => {
                playClickSfx(settings);
                onChangeArucoMode('four_corner');
              }}
              className={`px-2 py-0.5 rounded-lg font-bold cursor-pointer ${
                arucoZoneMode === 'four_corner'
                  ? 'bg-[#F6BA49] text-[#331B0E]'
                  : 'text-[#5C3A28] hover:text-[#382115]'
              }`}
            >
              4-Corner
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSfx(settings);
                onChangeArucoMode('single_marker');
              }}
              className={`px-2 py-0.5 rounded-lg font-bold cursor-pointer ${
                arucoZoneMode === 'single_marker'
                  ? 'bg-[#F6BA49] text-[#331B0E]'
                  : 'text-[#5C3A28] hover:text-[#382115]'
              }`}
            >
              Single
            </button>
          </div>
        </div>
        {cameraActive && <span className="sr-only">Camera active</span>}
      </div>
    )}
  </div>
);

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
        className="crayon-hud pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 rounded-xl border-2 border-[#C98636] bg-[#FFF1D2]/96 px-3.5 py-1.5 text-xs font-semibold text-[#6B3B10]"
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#B36A1B]" />
        <span>{movementWarning}</span>
        <button
          type="button"
          data-testid="phygital-warning-recalibrate-btn"
          onClick={() => {
            playClickSfx(settings);
            onRecalibrate();
          }}
          className="crayon-btn-primary px-2.5 py-0.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap"
        >
          Recalibrate
        </button>
        <button
          type="button"
          aria-label="Dismiss movement warning"
          onClick={onDismissMovementWarning}
          className="p-0.5 rounded text-[#6B3B10] hover:text-[#382115] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    )}

    {cameraActive && greenSignalDetected && (
      <div
        role="status"
        className="crayon-hud pointer-events-auto flex items-center gap-2 rounded-xl border-2 border-[#C98636] bg-[#FFF1D2]/96 px-3 py-1.5 text-xs font-semibold text-[#6B3B10]"
      >
        <span>Green frame</span>
        <button
          type="button"
          onClick={() => {
            playClickSfx(settings);
            onSwitchVga();
          }}
          className="px-2 py-0.5 rounded-lg border-2 border-[#C98636] bg-[#FFFDF5] text-[11px] font-bold text-[#6B3B10] cursor-pointer whitespace-nowrap"
        >
          640×480
        </button>
        <button
          type="button"
          onClick={() => {
            playClickSfx(settings);
            onEnableCanvasMirror();
          }}
          className="px-2 py-0.5 rounded-lg border-2 border-[#3C8E67] bg-[#DFF6EA] text-[11px] font-bold text-[#154830] cursor-pointer whitespace-nowrap"
        >
          Canvas Fix
        </button>
      </div>
    )}

    {phygitalNotice && (
      <div
        role="status"
        data-testid="phygital-scan-status"
        className={`pointer-events-auto flex items-center gap-2 rounded-xl border-2 px-3.5 py-1.5 text-xs font-semibold shadow-lg ${
          phygitalNotice.kind === 'error'
            ? 'border-[#C74759] bg-[#FFE6EA]/96 text-[#7D1D2B]'
            : phygitalNotice.kind === 'success'
              ? 'border-[#4EA87E] bg-[#DFF6EA]/96 text-[#164A32]'
              : 'crayon-hud text-[#382115]'
        }`}
      >
        <span>{phygitalNotice.message}</span>
        <button
          type="button"
          aria-label="Dismiss scan notice"
          onClick={onDismissNotice}
          className="p-0.5 rounded hover:opacity-75 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    )}
  </>
);
