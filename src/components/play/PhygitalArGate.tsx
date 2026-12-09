import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CameraOff,
  Check,
  Download,
  FileCode2,
  FileDown,
  X,
} from 'lucide-react';
import type { CalibrationProgress, PhysicalBoardConfig } from '../../game/ar/types';
import {
  BOARD_CORNER_MARKERS,
  downloadFourCornerCalibrationSheetPng,
  downloadLetterStickerSheetSvg,
} from '../../game/aruco';
import { downloadCardArucoMarkersPdf } from '../../game/arucoCardSheetPdf';
import type { ArucoDetectionMode } from '../../game/arucoDetector';
import { playClickSfx } from '../../game/audio';
import type { CameraResolutionPreset } from '../../game/cameraStream';
import type { GameSettings } from '../../game/types';
import { UI_ICONS } from '../../game/uiIcons';
import { ArucoSvgGraphic } from '../ArucoMarkersView';

export interface ArucoMarkersDialogProps {
  open: boolean;
  settings: GameSettings;
  onClose: () => void;
}

export const ArucoMarkersDialog: React.FC<ArucoMarkersDialogProps> = ({
  open,
  settings,
  onClose,
}) => {
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleDownloadPngSheet = async () => {
    playClickSfx(settings);
    try {
      await downloadFourCornerCalibrationSheetPng({ markerSizeCm: 5 });
      setDownloadNote('Downloaded 11"×8.5" 300 DPI PNG sheet.');
    } catch {
      setDownloadNote('Could not generate PNG sheet. Try SVG instead.');
    }
  };

  const handleDownloadSvgSheet = () => {
    playClickSfx(settings);
    downloadLetterStickerSheetSvg({ markerSizeCm: 5 });
    setDownloadNote('Downloaded 11"×8.5" exact-scale SVG sheet.');
  };

  const handleDownloadCardPdf = () => {
    playClickSfx(settings);
    try {
      downloadCardArucoMarkersPdf();
      setDownloadNote('Downloaded 30-card DICT_4X4_50 PDF (0.50"×0.50" markers).');
    } catch {
      setDownloadNote('Could not generate card PDF.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Printable ArUco Corner Markers"
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#382115]/48 backdrop-blur-xs p-4"
    >
      <div className="crayon-paper w-full max-w-2xl rounded-3xl p-5 text-[#382115] space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-[#E6CFAF] pb-3">
          <div className="flex items-center gap-2.5">
            <img
              src={UI_ICONS.qr}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-7 h-7 object-contain"
            />
            <h2 className="font-display text-lg font-extrabold text-[#382115]">
              ArUco Markers
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={() => {
              playClickSfx(settings);
              onClose();
            }}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#C29060] bg-[#FFFDF5] text-[#5C3A28] hover:border-[#A55734] hover:text-[#382115] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {BOARD_CORNER_MARKERS.map((marker) => (
            <div
              key={marker.id}
              className="crayon-card rounded-2xl p-3 text-center space-y-2"
            >
              {/* Pure white & black ArUco fiducial box preserved for physical scanning */}
              <div className="mx-auto w-24 h-24 rounded-lg bg-white border border-[#D4B68C] p-1.5">
                <ArucoSvgGraphic spec={marker} className="w-full h-full block" />
              </div>
              <div className="text-xs font-mono font-bold text-[#8A4524]">
                {marker.shortCode}
              </div>
              <div className="text-[11px] font-medium text-[#5C3A28]">{marker.label}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6CFAF]">
          <span className="text-xs font-semibold text-[#7A401F]">{downloadNote ?? ''}</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSvgSheet}
              className="crayon-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              SVG
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadPngSheet()}
              className="crayon-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              PNG
            </button>
            <button
              type="button"
              data-testid="dialog-download-card-aruco-pdf-btn"
              onClick={handleDownloadCardPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border-2 border-[#3C8E67] bg-[#BEEFD9] text-xs font-bold text-[#154830] hover:bg-[#A5E5C8] cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              Download PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface PhygitalArGateProps {
  settings: GameSettings;
  cameraActive: boolean;
  cameraBusy: boolean;
  cameraError: string | null;
  cameraDevices: MediaDeviceInfo[];
  selectedDeviceId: string;
  resolutionPreset: CameraResolutionPreset;
  canvasMirror: boolean;
  greenSignalDetected: boolean;
  videoDimsLabel: string | null;
  arucoZoneMode: ArucoDetectionMode;
  detectedMarkerIds: readonly (0 | 1 | 2 | 3)[];
  hadLockedOnce: boolean;
  calibrationProgress?: CalibrationProgress;
  boardConfig?: PhysicalBoardConfig;
  onUpdateBoardConfig?: (next: PhysicalBoardConfig) => void;
  onStartCamera: (overrideDeviceId?: string, overridePreset?: CameraResolutionPreset) => void;
  onStopCamera: () => void;
  onSelectDevice: (deviceId: string) => void;
  onChangePreset: (preset: CameraResolutionPreset) => void;
  onToggleCanvasMirror: () => void;
  onChangeArucoMode: (mode: ArucoDetectionMode) => void;
  onBack: () => void;
}

export const PhygitalArGate: React.FC<PhygitalArGateProps> = ({
  settings,
  cameraActive,
  cameraBusy,
  cameraError,
  cameraDevices,
  selectedDeviceId,
  resolutionPreset,
  canvasMirror,
  greenSignalDetected,
  videoDimsLabel,
  arucoZoneMode,
  detectedMarkerIds,
  hadLockedOnce,
  calibrationProgress,
  boardConfig,
  onUpdateBoardConfig,
  onStartCamera,
  onStopCamera,
  onSelectDevice,
  onChangePreset,
  onToggleCanvasMirror,
  onChangeArucoMode,
  onBack,
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [boardConfigOpen, setBoardConfigOpen] = useState(false);

  const detectedSet = new Set(detectedMarkerIds);

  return (
    <div
      data-testid="phygital-ar-gate"
      aria-label="Phygital Camera and ArUco Scan Gate"
      className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-3 sm:p-4 text-[#382115]"
    >
      {/* Sleek Single-Row Top Overlay */}
      <header className="crayon-hud pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl px-3.5 py-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            data-testid="phygital-gate-back"
            onClick={() => {
              playClickSfx(settings);
              onBack();
            }}
            className="crayon-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Menu
          </button>

          <div className="flex items-center gap-2.5 min-w-0 text-xs sm:text-sm">
            <img
              src={UI_ICONS.arQr}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-5 h-5 object-contain shrink-0"
            />
            <span className="font-display font-extrabold text-[#382115] whitespace-nowrap">
              ArUco Scan
            </span>
            <span aria-hidden="true" className="text-[#BA7C4A] hidden sm:inline">
              ·
            </span>
            <div className="hidden sm:flex items-center gap-2 font-mono tabular-nums text-xs">
              {BOARD_CORNER_MARKERS.map((m, idx) => {
                const found = detectedSet.has(m.markerId);
                return (
                  <React.Fragment key={m.id}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-[#BA7C4A]">
                        /
                      </span>
                    )}
                    <span
                      data-testid={`aruco-status-${m.id}`}
                      className={`inline-flex items-center gap-1 whitespace-nowrap ${
                        found ? 'text-[#1B6B46] font-bold' : 'text-[#7C5944]'
                      }`}
                    >
                      {found && <Check className="w-3 h-3 shrink-0" />}
                      {m.shortCode}
                    </span>
                  </React.Fragment>
                );
              })}
            </div>
            {cameraActive && videoDimsLabel && (
              <>
                <span aria-hidden="true" className="text-[#BA7C4A] hidden md:inline">
                  ·
                </span>
                <span className="hidden md:inline font-mono tabular-nums text-xs font-semibold text-[#6B4736]">
                  {videoDimsLabel}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="phygital-gate-show-markers"
            onClick={() => {
              playClickSfx(settings);
              setSheetOpen(true);
            }}
            className="crayon-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <img
              src={UI_ICONS.qr}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-4 h-4 object-contain"
            />
            Markers
          </button>

          {cameraActive ? (
            <button
              type="button"
              disabled={cameraBusy}
              data-testid="phygital-gate-camera-toggle"
              onClick={() => {
                playClickSfx(settings);
                onStopCamera();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-xl border-2 border-[#C74759] bg-[#FFE6EA] text-xs font-bold text-[#7D1D2B] hover:bg-[#FFD4DB] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <CameraOff className="w-3.5 h-3.5" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              disabled={cameraBusy}
              data-testid="phygital-gate-camera-toggle"
              onClick={() => {
                playClickSfx(settings);
                onStartCamera();
              }}
              className="crayon-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <img
                src={UI_ICONS.ar}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-4 h-4 object-contain"
              />
              {cameraBusy ? 'Starting...' : 'Camera'}
            </button>
          )}
        </div>
      </header>

      {/* Calibration Guidance / Error Banner while camera is active and scanning */}
      {cameraActive && calibrationProgress && (
        <div
          role="status"
          data-testid="aruco-calibration-status"
          className={`pointer-events-auto mx-auto max-w-lg rounded-2xl border-2 px-4 py-2 text-center text-xs shadow-lg ${
            calibrationProgress.hasError
              ? 'border-[#C74759] bg-[#FFE6EA]/96 text-[#7D1D2B]'
              : calibrationProgress.status === 'calibrating'
                ? 'border-[#4EA87E] bg-[#DFF6EA]/96 text-[#164A32]'
                : 'crayon-hud text-[#382115]'
          }`}
        >
          <p className="font-semibold">{calibrationProgress.statusMessage}</p>
          {calibrationProgress.status === 'calibrating' && (
            <div className="mt-1.5 h-1.5 w-48 mx-auto rounded-full bg-[#BEEFD9] border border-[#4EA87E] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#2E8F61] transition-[width] duration-100"
                style={{
                  width: `${Math.min(
                    100,
                    (calibrationProgress.stableFrames /
                      Math.max(1, calibrationProgress.requiredStableFrames)) *
                      100
                  )}%`,
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Center Action Prompt — shown ONLY while camera is off */}
      {!cameraActive && (
        <div className="crayon-paper pointer-events-auto mx-auto w-full max-w-sm rounded-3xl p-6 text-center space-y-4">
          <img
            src={UI_ICONS.arQr}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-12 h-12 object-contain mx-auto"
          />
          <h1 className="font-display text-xl font-extrabold text-[#382115]">
            {hadLockedOnce ? 'Recalibrate Board' : 'Board Calibration'}
          </h1>

          {cameraError && (
            <div
              role="status"
              data-testid="phygital-gate-camera-error"
              className="flex items-start gap-2 rounded-xl border-2 border-[#C74759] bg-[#FFE6EA] px-3 py-2 text-left text-xs font-medium text-[#7D1D2B]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B93346]" />
              <span>{cameraError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={cameraBusy}
              onClick={() => {
                playClickSfx(settings);
                onStartCamera();
              }}
              className="crayon-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl text-sm font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <img
                src={UI_ICONS.ar}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-4 h-4 object-contain"
              />
              {cameraBusy ? 'Starting...' : 'Camera'}
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSfx(settings);
                setSheetOpen(true);
              }}
              className="crayon-btn-secondary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <img
                src={UI_ICONS.qr}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-4 h-4 object-contain"
              />
              Markers
            </button>
          </div>
        </div>
      )}

      {/* Slim Bottom Camera & Mode Strip */}
      <div className="flex flex-col items-center gap-2">
        {cameraActive && greenSignalDetected && (
          <div
            role="status"
            className="crayon-hud pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border-2 border-[#C98636] px-3 py-1.5 text-xs font-semibold text-[#6B3B10]"
          >
            <span>Green frame</span>
            <button
              type="button"
              onClick={() => {
                playClickSfx(settings);
                onChangePreset('vga');
                onStartCamera(selectedDeviceId, 'vga');
              }}
              className="px-2 py-0.5 rounded-lg border-2 border-[#C98636] bg-[#FFF1D2] text-[11px] font-bold text-[#6B3B10] hover:border-[#A55734] cursor-pointer whitespace-nowrap"
            >
              640×480
            </button>
            <button
              type="button"
              onClick={() => {
                playClickSfx(settings);
                if (!canvasMirror) onToggleCanvasMirror();
              }}
              className="px-2 py-0.5 rounded-lg border-2 border-[#3C8E67] bg-[#DFF6EA] text-[11px] font-bold text-[#154830] hover:bg-[#C6EDD9] cursor-pointer whitespace-nowrap"
            >
              Canvas Fix
            </button>
          </div>
        )}

        <footer className="crayon-hud pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl px-3 py-1.5">
          {cameraDevices.length > 0 && (
            <select
              aria-label="Camera device"
              value={selectedDeviceId}
              onChange={(e) => {
                const nextId = e.target.value;
                onSelectDevice(nextId);
                if (cameraActive) {
                  onStartCamera(nextId);
                }
              }}
              className="crayon-input max-w-[180px] rounded-lg px-2 py-1 text-xs font-medium focus:outline-none"
            >
              {!selectedDeviceId && <option value="">Default</option>}
              {cameraDevices.map((dev, idx) => (
                <option key={dev.deviceId || idx} value={dev.deviceId}>
                  {dev.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          )}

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
                  onChangePreset(opt.id);
                  if (cameraActive) {
                    onStartCamera(selectedDeviceId, opt.id);
                  }
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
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
            className={`px-2.5 py-1 rounded-xl border-2 text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              canvasMirror
                ? 'border-[#3C8E67] bg-[#DFF6EA] text-[#154830]'
                : 'border-[#D4B68C] bg-[#FFFDF5] text-[#5C3A28] hover:text-[#382115]'
            }`}
          >
            {canvasMirror ? 'Canvas On' : 'Canvas Fix'}
          </button>

          <div className="inline-flex items-center rounded-xl border-2 border-[#D4B68C] bg-[#FFFDF5] p-0.5">
            <button
              type="button"
              data-testid="aruco-mode-four-corner"
              onClick={() => {
                playClickSfx(settings);
                onChangeArucoMode('four_corner');
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                arucoZoneMode === 'four_corner'
                  ? 'bg-[#F6BA49] text-[#331B0E]'
                  : 'text-[#5C3A28] hover:text-[#382115]'
              }`}
            >
              4-Corner
            </button>
            <button
              type="button"
              data-testid="aruco-mode-single-marker"
              onClick={() => {
                playClickSfx(settings);
                onChangeArucoMode('single_marker');
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                arucoZoneMode === 'single_marker'
                  ? 'bg-[#F6BA49] text-[#331B0E]'
                  : 'text-[#5C3A28] hover:text-[#382115]'
              }`}
            >
              Single
            </button>
          </div>

          {boardConfig && onUpdateBoardConfig && (
            <div className="relative">
              <button
                type="button"
                data-testid="board-size-config-btn"
                onClick={() => {
                  playClickSfx(settings);
                  setBoardConfigOpen((prev) => !prev);
                }}
                className={`px-2.5 py-1 rounded-xl border-2 text-[11px] font-mono tabular-nums font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  boardConfigOpen
                    ? 'border-[#A55734] bg-[#FFF0CC] text-[#382115]'
                    : 'border-[#D4B68C] bg-[#FFFDF5] text-[#5C3A28] hover:text-[#382115]'
                }`}
              >
                {boardConfig.widthInches}×{boardConfig.heightInches}&quot;
              </button>

              {boardConfigOpen && (
                <div className="crayon-paper absolute bottom-full right-0 mb-2 w-60 rounded-2xl p-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#382115]">Physical Board</span>
                    <button
                      type="button"
                      aria-label="Close board dimensions"
                      onClick={() => setBoardConfigOpen(false)}
                      className="text-[#6B4736] hover:text-[#382115] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold text-[#6B4736]">Width (in)</span>
                      <input
                        type="number"
                        min={4}
                        max={48}
                        step={0.5}
                        value={boardConfig.widthInches}
                        onChange={(e) => {
                          const w = Math.max(4, Math.min(48, Number(e.target.value) || 12));
                          onUpdateBoardConfig({ ...boardConfig, widthInches: w });
                        }}
                        className="crayon-input w-full rounded-lg px-2 py-1 font-mono text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold text-[#6B4736]">Height (in)</span>
                      <input
                        type="number"
                        min={4}
                        max={36}
                        step={0.5}
                        value={boardConfig.heightInches}
                        onChange={(e) => {
                          const h = Math.max(4, Math.min(36, Number(e.target.value) || 7));
                          onUpdateBoardConfig({ ...boardConfig, heightInches: h });
                        }}
                        className="crayon-input w-full rounded-lg px-2 py-1 font-mono text-xs"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold text-[#6B4736]">Marker Size (cm)</span>
                      <input
                        type="number"
                        min={2}
                        max={15}
                        step={0.5}
                        value={boardConfig.markerSizeCm}
                        onChange={(e) => {
                          const cm = Math.max(2, Math.min(15, Number(e.target.value) || 5));
                          onUpdateBoardConfig({ ...boardConfig, markerSizeCm: cm });
                        }}
                        className="crayon-input w-full rounded-lg px-2 py-1 font-mono text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] font-semibold text-[#6B4736]">Cam Height (cm)</span>
                      <input
                        type="number"
                        min={12}
                        max={80}
                        step={0.5}
                        value={boardConfig.cameraHeightCm ?? 25.5}
                        onChange={(e) => {
                          const camCm = Math.max(12, Math.min(80, Number(e.target.value) || 25.5));
                          onUpdateBoardConfig({ ...boardConfig, cameraHeightCm: camCm });
                        }}
                        className="crayon-input w-full rounded-lg px-2 py-1 font-mono text-xs"
                      />
                    </label>
                  </div>
                  <div className="rounded-lg border border-[#E6CFAF] bg-[#FFF8EA] px-2.5 py-1.5 text-[10px] font-semibold text-[#6B4736] flex items-center justify-between">
                    <span>Physical Cards</span>
                    <span className="font-mono tabular-nums text-[#382115]">
                      {(boardConfig.cardWidthInches ?? 1).toFixed(1)}×
                      {(boardConfig.cardHeightInches ?? 1.5).toFixed(1)}&quot;
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </footer>
      </div>

      <ArucoMarkersDialog
        open={sheetOpen}
        settings={settings}
        onClose={() => setSheetOpen(false)}
      />
    </div>
  );
};
