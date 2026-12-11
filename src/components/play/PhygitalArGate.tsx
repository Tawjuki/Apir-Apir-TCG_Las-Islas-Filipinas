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
import { HudNotebookPanel } from '../HudNotebookPanel';
import { IconBackdropButton } from '../IconBackdropButton';
import { StorybookModal } from '../StorybookUi';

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
    <StorybookModal
      title="ArUco Markers"
      iconSrc={UI_ICONS.qr}
      size="2xl"
      zIndexClass="z-50"
      closeIcon="close"
      closeLabel="Close"
      containerClassName="pointer-events-auto"
      settings={settings}
      onClose={onClose}
      footer={
        <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-semibold text-[#7A401F]">{downloadNote ?? ''}</span>
          <div className="flex flex-wrap items-center gap-2">
            <IconBackdropButton
              onClick={handleDownloadSvgSheet}
              className="px-3.5 py-2 min-h-[38px] shrink-0"
              contentClassName="text-xs font-bold"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              SVG
            </IconBackdropButton>
            <IconBackdropButton
              tone="gold"
              onClick={() => void handleDownloadPngSheet()}
              className="px-4 py-2 min-h-[38px] shrink-0"
              contentClassName="text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              PNG
            </IconBackdropButton>
            <IconBackdropButton
              data-testid="dialog-download-card-aruco-pdf-btn"
              tone="emerald"
              onClick={handleDownloadCardPdf}
              className="px-4 py-2 min-h-[38px] shrink-0"
              contentClassName="text-xs font-bold"
            >
              <FileDown className="w-3.5 h-3.5" />
              Download PDF (30 Cards)
            </IconBackdropButton>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {BOARD_CORNER_MARKERS.map((marker) => (
          <div
            key={marker.id}
            className="crayon-card rounded-2xl p-4 text-center space-y-2.5"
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
    </StorybookModal>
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

  useEffect(() => {
    if (!boardConfigOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setBoardConfigOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [boardConfigOpen]);

  const detectedSet = new Set(detectedMarkerIds);

  return (
    <div
      data-testid="phygital-ar-gate"
      aria-label="Phygital Camera and ArUco Scan Gate"
      className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-4 sm:p-5 text-[#382115]"
    >
      {/* Sleek Single-Row Top Overlay (unboxed icons + crisp floating text) */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-4 px-1 py-1">
        <div className="flex items-center gap-3 min-w-0">
          <IconBackdropButton
            data-testid="phygital-gate-back"
            onClick={() => {
              playClickSfx(settings);
              onBack();
            }}
            className="px-3.5 py-1.5 min-h-[36px] shrink-0"
            contentClassName="text-xs sm:text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            Menu
          </IconBackdropButton>

          <div className="flex items-center gap-2.5 min-w-0 text-xs sm:text-sm [text-shadow:0_1.5px_3px_rgba(12,6,2,0.98)]">
            <img
              src={UI_ICONS.arQr}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-5 h-5 object-contain shrink-0 drop-shadow"
            />
            <span className="font-display font-extrabold text-[#FFFDF5] whitespace-nowrap">
              ArUco Scan
            </span>
            <span aria-hidden="true" className="text-[#F6BA49] hidden sm:inline">
              ·
            </span>
            <div className="hidden sm:flex items-center gap-2 font-mono tabular-nums text-xs">
              {BOARD_CORNER_MARKERS.map((m, idx) => {
                const found = detectedSet.has(m.markerId);
                return (
                  <React.Fragment key={m.id}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-[#E6C596]">
                        /
                      </span>
                    )}
                    <span
                      data-testid={`aruco-status-${m.id}`}
                      className={`inline-flex items-center gap-1 whitespace-nowrap ${
                        found ? 'text-[#8FF2B8] font-bold' : 'text-[#FFF6E5]/85 font-semibold'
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
                <span aria-hidden="true" className="text-[#F6BA49] hidden md:inline">
                  ·
                </span>
                <span className="hidden md:inline font-mono tabular-nums text-xs font-semibold text-[#FFFDF5]">
                  {videoDimsLabel}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <IconBackdropButton
            data-testid="phygital-gate-show-markers"
            onClick={() => {
              playClickSfx(settings);
              setSheetOpen(true);
            }}
            className="px-3.5 py-1.5 min-h-[36px] shrink-0"
            contentClassName="text-xs font-bold"
          >
            <img
              src={UI_ICONS.qr}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-4 h-4 object-contain"
            />
            Markers
          </IconBackdropButton>

          {cameraActive ? (
            <IconBackdropButton
              disabled={cameraBusy}
              data-testid="phygital-gate-camera-toggle"
              tone="danger"
              onClick={() => {
                playClickSfx(settings);
                onStopCamera();
              }}
              className="px-4 py-1.5 min-h-[36px] shrink-0"
              contentClassName="text-xs font-bold"
            >
              <CameraOff className="w-3.5 h-3.5" />
              Stop
            </IconBackdropButton>
          ) : (
            <IconBackdropButton
              disabled={cameraBusy}
              data-testid="phygital-gate-camera-toggle"
              tone="gold"
              onClick={() => {
                playClickSfx(settings);
                onStartCamera();
              }}
              className="px-4 py-1.5 min-h-[36px] shrink-0"
              contentClassName="text-xs font-extrabold"
            >
              <img
                src={UI_ICONS.ar}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-4 h-4 object-contain"
              />
              {cameraBusy ? 'Starting...' : 'Camera'}
            </IconBackdropButton>
          )}
        </div>
      </header>

      {/* Calibration Guidance / Error Banner while camera is active and scanning */}
      {cameraActive && calibrationProgress && (
        <div
          role="status"
          data-testid="aruco-calibration-status"
          className={`pointer-events-auto mx-auto max-w-lg px-4 py-1.5 text-center text-xs [text-shadow:0_1.5px_3px_rgba(12,6,2,0.98)] ${
            calibrationProgress.hasError
              ? 'text-[#FFB8C2]'
              : calibrationProgress.status === 'calibrating'
                ? 'text-[#9FF5C5]'
                : 'text-[#FFFDF5]'
          }`}
        >
          <p className="font-bold">{calibrationProgress.statusMessage}</p>
          {calibrationProgress.status === 'calibrating' && (
            <div className="mt-1.5 h-1.5 w-48 mx-auto rounded-full bg-black/45 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#4EE092] transition-[width] duration-100"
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
        <HudNotebookPanel
          variant="hud2"
          className="pointer-events-auto mx-auto w-full max-w-md"
          contentClassName="p-7 text-center space-y-5"
        >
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
              className="flex items-start gap-2 px-2 py-1 text-left text-xs font-bold text-[#8E2233]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B93346]" />
              <span>{cameraError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <IconBackdropButton
              disabled={cameraBusy}
              tone="gold"
              onClick={() => {
                playClickSfx(settings);
                onStartCamera();
              }}
              className="px-6 py-2.5 min-h-[42px] shrink-0"
              contentClassName="text-sm font-extrabold"
            >
              <img
                src={UI_ICONS.ar}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-4 h-4 object-contain"
              />
              {cameraBusy ? 'Starting...' : 'Camera'}
            </IconBackdropButton>
            <IconBackdropButton
              onClick={() => {
                playClickSfx(settings);
                setSheetOpen(true);
              }}
              className="px-5 py-2.5 min-h-[42px] shrink-0"
              contentClassName="text-sm font-bold"
            >
              <img
                src={UI_ICONS.qr}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-4 h-4 object-contain"
              />
              Markers
            </IconBackdropButton>
          </div>
        </HudNotebookPanel>
      )}

      {/* Slim Bottom Camera & Mode Strip */}
      <div className="flex flex-col items-center gap-2">
        {cameraActive && greenSignalDetected && (
          <div
            role="status"
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 px-2 py-1 text-xs font-bold text-[#FFE999] [text-shadow:0_1.5px_3px_rgba(12,6,2,0.98)]"
          >
            <span>Green frame</span>
            <IconBackdropButton
              onClick={() => {
                playClickSfx(settings);
                onChangePreset('vga');
                onStartCamera(selectedDeviceId, 'vga');
              }}
              className="px-3 py-1 min-h-[28px]"
              contentClassName="text-[11px] font-bold"
            >
              640×480
            </IconBackdropButton>
            <IconBackdropButton
              tone="emerald"
              onClick={() => {
                playClickSfx(settings);
                if (!canvasMirror) onToggleCanvasMirror();
              }}
              className="px-3 py-1 min-h-[28px]"
              contentClassName="text-[11px] font-bold"
            >
              Safe Canvas
            </IconBackdropButton>
          </div>
        )}

        <footer className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 px-2 py-1">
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
                  onChangePreset(opt.id);
                  if (cameraActive) {
                    onStartCamera(selectedDeviceId, opt.id);
                  }
                }}
                className="px-2.5 py-1 min-h-[30px] shrink-0"
                contentClassName="text-[11px] font-bold"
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
            className="px-3 py-1 min-h-[30px] shrink-0"
            contentClassName="text-[11px] font-bold"
          >
            {canvasMirror ? 'Safe Canvas: On' : 'Safe Canvas'}
          </IconBackdropButton>

          <div className="inline-flex items-center gap-1">
            <IconBackdropButton
              data-testid="aruco-mode-four-corner"
              tone={arucoZoneMode === 'four_corner' ? 'gold' : 'muted'}
              active={arucoZoneMode === 'four_corner'}
              onClick={() => {
                playClickSfx(settings);
                onChangeArucoMode('four_corner');
              }}
              className="px-3 py-1 min-h-[30px] shrink-0"
              contentClassName="text-[11px] font-bold"
            >
              4-Corner
            </IconBackdropButton>
            <IconBackdropButton
              data-testid="aruco-mode-single-marker"
              tone={arucoZoneMode === 'single_marker' ? 'gold' : 'muted'}
              active={arucoZoneMode === 'single_marker'}
              onClick={() => {
                playClickSfx(settings);
                onChangeArucoMode('single_marker');
              }}
              className="px-3 py-1 min-h-[30px] shrink-0"
              contentClassName="text-[11px] font-bold"
            >
              Single
            </IconBackdropButton>
          </div>

          {boardConfig && onUpdateBoardConfig && (
            <div className="relative">
              <IconBackdropButton
                data-testid="board-size-config-btn"
                tone={boardConfigOpen ? 'gold' : 'default'}
                active={boardConfigOpen}
                onClick={() => {
                  playClickSfx(settings);
                  setBoardConfigOpen((prev) => !prev);
                }}
                className="px-3 py-1 min-h-[30px] shrink-0"
                contentClassName="text-[11px] font-mono tabular-nums font-bold"
              >
                {boardConfig.widthInches}×{boardConfig.heightInches}&quot;
              </IconBackdropButton>

              {boardConfigOpen && (
                <div className="crayon-paper absolute bottom-full right-0 mb-2.5 w-68 rounded-2xl p-4 space-y-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#382115]">Physical Board</span>
                    <IconBackdropButton
                      variant="circle"
                      aria-label="Close board dimensions"
                      onClick={() => setBoardConfigOpen(false)}
                      className="w-6 h-6"
                    >
                      <X className="w-3 h-3" />
                    </IconBackdropButton>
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
