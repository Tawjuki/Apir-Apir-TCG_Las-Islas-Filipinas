import React, { useMemo, useState } from 'react';
import { ArrowLeft, Download, FileCode2, FileDown, Grid2X2, Printer } from 'lucide-react';
import { playClickSfx } from '../game/audio';
import {
  BOARD_CORNER_MARKERS,
  buildArucoOriginalMatrix,
  downloadArucoPng,
  downloadArucoSvg,
  downloadFourCornerCalibrationSheetPng,
  downloadLetterStickerSheetSvg,
  type BoardCornerId,
  type BoardCornerMarkerSpec,
  type MarkerPrintSizeCm,
} from '../game/aruco';
import {
  APIR_CARD_MARKER_SPECS,
  buildAruco4x4_50Matrix,
  downloadCardArucoMarkersPdf,
  type CardArucoStickerSpec,
} from '../game/arucoCardSheetPdf';
import { UI_ICONS } from '../game/uiIcons';
import type { GameSettings } from '../game/types';

interface ArucoSvgGraphicProps {
  spec: BoardCornerMarkerSpec;
  className?: string;
}

export const ArucoSvgGraphic: React.FC<ArucoSvgGraphicProps> = ({ spec, className }) => {
  const cells = useMemo(() => {
    const matrix = buildArucoOriginalMatrix(spec.markerId);
    const rects: Array<{ x: number; y: number }> = [];
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] === 0) {
          rects.push({ x: c + 1, y: r + 1 });
        }
      }
    }
    return rects;
  }, [spec.markerId]);

  return (
    <svg
      viewBox="0 0 9 9"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`${spec.label} ArUco marker ID ${spec.markerId}`}
      className={className}
    >
      <title>
        {`${spec.label} (${spec.dictionary} ID ${spec.markerId})`}
      </title>
      <rect x="0" y="0" width="9" height="9" fill="#FFFFFF" />
      {cells.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x}
          y={cell.y}
          width="1"
          height="1"
          fill="#000000"
        />
      ))}
    </svg>
  );
};

export const CardArucoSvgGraphic: React.FC<{
  spec: CardArucoStickerSpec;
  className?: string;
}> = ({ spec, className }) => {
  const cells = useMemo(() => {
    const matrix = buildAruco4x4_50Matrix(spec.markerId);
    const rects: Array<{ x: number; y: number }> = [];
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] === 0) {
          rects.push({ x: c + 1, y: r + 1 });
        }
      }
    }
    return rects;
  }, [spec.markerId]);

  return (
    <svg
      viewBox="0 0 8 8"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`${spec.cardId} ArUco ${spec.dictionary} ID ${spec.markerId}`}
      className={className}
    >
      <title>{`${spec.cardId} (${spec.dictionary} ID ${spec.markerId})`}</title>
      <rect x="0" y="0" width="8" height="8" fill="#FFFFFF" />
      {cells.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x}
          y={cell.y}
          width="1"
          height="1"
          fill="#000000"
        />
      ))}
    </svg>
  );
};

interface ArucoMarkersViewProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onBack: () => void;
}

const MARKER_SIZE_OPTIONS: ReadonlyArray<{ cm: MarkerPrintSizeCm; label: string }> = [
  { cm: 4, label: '4 cm (1.6")' },
  { cm: 5, label: '5 cm (2.0")' },
  { cm: 6, label: '6 cm (2.4")' },
];

export const ArucoMarkersView: React.FC<ArucoMarkersViewProps> = ({
  settings,
  onUpdateSettings,
  onBack,
}) => {
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<BoardCornerId | 'sheet' | null>(null);
  const [markerSizeCm, setMarkerSizeCm] = useState<MarkerPrintSizeCm>(5);

  const handleDownloadPng = async (spec: BoardCornerMarkerSpec) => {
    playClickSfx(settings);
    setDownloadingId(spec.id);
    try {
      await downloadArucoPng(spec, 1026);
      setDownloadFeedback(`Downloaded ${spec.label} PNG (${spec.fileSlug}.png).`);
    } catch {
      setDownloadFeedback(`Unable to export PNG for ${spec.label}. Try SVG download.`);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadSvg = (spec: BoardCornerMarkerSpec) => {
    playClickSfx(settings);
    downloadArucoSvg(spec);
    setDownloadFeedback(`Downloaded ${spec.label} SVG (${spec.fileSlug}.svg).`);
  };

  const handleDownloadSheetPng = async () => {
    playClickSfx(settings);
    setDownloadingId('sheet');
    try {
      await downloadFourCornerCalibrationSheetPng({ markerSizeCm });
      setDownloadFeedback(
        `Downloaded 11"×8.5" 300 DPI PNG (${markerSizeCm} cm markers, full-bleed).`
      );
    } catch {
      setDownloadFeedback('Unable to generate the 11"×8.5" PNG sheet.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadSheetSvg = () => {
    playClickSfx(settings);
    downloadLetterStickerSheetSvg({ markerSizeCm });
    setDownloadFeedback(
      `Downloaded 11"×8.5" exact-scale SVG (${markerSizeCm} cm markers, full-bleed).`
    );
  };

  const handlePrintSheet = () => {
    playClickSfx(settings);
    window.print();
  };

  const handleDownloadCardPdf = () => {
    playClickSfx(settings);
    try {
      downloadCardArucoMarkersPdf();
      setDownloadFeedback(
        'Downloaded 30-card DICT_4X4_50 PDF (0.50"×0.50" markers, print at 100% scale).'
      );
    } catch {
      setDownloadFeedback('Unable to generate card ArUco PDF.');
    }
  };

  const cornerVisibleOnPlay = Boolean(settings.showCornerMarkers);

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="aruco-markers-title"
        onClick={() => {
          playClickSfx(settings);
          onBack();
        }}
        className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 storybook-overlay-backdrop print:hidden"
      >
        <main
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl max-h-[85dvh] flex flex-col overflow-hidden storybook-overlay-panel text-[#382115]"
        >
          {/* Honey-Gold Storybook Header */}
          <header className="storybook-overlay-header px-4 sm:px-5 py-3 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[#FFFDF5] border-2 border-[#8A4E24] flex items-center justify-center shrink-0">
                <img src={UI_ICONS.qr} alt="" aria-hidden="true" className="w-5 h-5 object-contain" />
              </span>
              <h1
                id="aruco-markers-title"
                className="font-display text-lg sm:text-xl font-extrabold tracking-wide text-[#382115] truncate"
              >
                Board Corner Markers
              </h1>
            </div>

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
          </header>

          {/* Compact Action Strip */}
          <div className="px-4 py-2 bg-[#FFFDF5] border-b-2 border-[#D4A77A] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="print-aruco-sheet-btn"
                onClick={handlePrintSheet}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl crayon-btn-secondary text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                Print 11×8.5 Sheet
              </button>
              <button
                type="button"
                data-testid="download-aruco-sheet-svg-btn"
                onClick={handleDownloadSheetSvg}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl crayon-btn-secondary text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                11×8.5 SVG
              </button>
              <button
                type="button"
                data-testid="download-aruco-sheet-btn"
                disabled={downloadingId === 'sheet'}
                onClick={handleDownloadSheetPng}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl crayon-btn-primary text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Grid2X2 className="w-3.5 h-3.5" />
                Download 4-Corner Sheet
              </button>
              <button
                type="button"
                data-testid="download-card-aruco-pdf-btn"
                onClick={handleDownloadCardPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl border-2 border-[#3C8E68] bg-[#BEEFD9] text-[#144730] text-xs font-bold hover:bg-[#D0F4E4] shadow-[0_2px_0_#3C8E68] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileDown className="w-3.5 h-3.5" />
                Download PDF
              </button>
            </div>
            {downloadFeedback && (
              <p
                role="status"
                className="text-xs font-semibold text-[#6E3D16] bg-[#FFF2C9] border border-[#C88844] rounded-lg px-2.5 py-1 max-w-[300px] truncate"
              >
                {downloadFeedback}
              </p>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto storybook-lined-paper p-4 sm:p-5 space-y-5">
          {/* Section 1: 11"x8.5" Landscape Sticker Sheet Preview & On-Screen Toggle */}
          <section
            aria-label="Board Boundary Map"
            className="p-4 sm:p-5 storybook-section grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-center"
          >
            <div className="flex justify-center">
              <div
                data-testid="letter-sheet-preview"
                className="relative w-full max-w-[540px] aspect-[11/8.5] rounded-sm bg-white shadow-md border-2 border-[#BA7C4A]"
              >
                {/* Clean white full 11"x8.5" sheet showing ONLY the 4 corner ArUco markers flush at corners */}
                <div className="relative w-full h-full">
                  {/* Left Up (ID 0) */}
                  <div className="absolute top-0 left-0 w-16 h-16 sm:w-20 sm:h-20 bg-white">
                    <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[0]} className="w-full h-full block" />
                  </div>

                  {/* Left Down (ID 1) */}
                  <div className="absolute bottom-0 left-0 w-16 h-16 sm:w-20 sm:h-20 bg-white">
                    <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[1]} className="w-full h-full block" />
                  </div>

                  {/* Right Down (ID 2) */}
                  <div className="absolute bottom-0 right-0 w-16 h-16 sm:w-20 sm:h-20 bg-white">
                    <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[2]} className="w-full h-full block" />
                  </div>

                  {/* Right Up (ID 3) */}
                  <div className="absolute top-0 right-0 w-16 h-16 sm:w-20 sm:h-20 bg-white">
                    <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[3]} className="w-full h-full block" />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2">
                  <img src={UI_ICONS.arQr} alt="" aria-hidden="true" className="w-6 h-6 object-contain" />
                  <h2 className="font-display text-lg font-bold text-[#382115]">
                    11&quot; × 8.5&quot; Landscape Sticker Sheet
                  </h2>
                </div>
                <p className="mt-1.5 text-sm text-[#6B4736] leading-relaxed">
                  Clean 11&quot; × 8.5&quot; landscape sheet containing only the four <span className="font-mono font-semibold text-[#382115]">DICT_ARUCO_ORIGINAL</span> corner markers placed flush to the page edges with no safe margin—no center text or border lines.
                </p>
              </div>

              <div className="pt-4 border-t border-[#E5C6A4] space-y-2">
                <div className="flex items-center justify-between text-xs text-[#6B4736]">
                  <span className="font-bold text-[#382115]">Sticker Marker Size</span>
                  <span className="font-mono tabular-nums font-medium">11&quot; × 8.5&quot; · Edge-to-Edge</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {MARKER_SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt.cm}
                      type="button"
                      data-testid={`marker-size-${opt.cm}cm`}
                      onClick={() => {
                        playClickSfx(settings);
                        setMarkerSizeCm(opt.cm);
                      }}
                      className={`px-3 py-2 min-h-[40px] rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        markerSizeCm === opt.cm
                          ? 'crayon-btn-primary'
                          : 'crayon-btn-secondary text-[#6B4736]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#E5C6A4] flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-[#382115]">
                    <img src={UI_ICONS.ar} alt="" aria-hidden="true" className="w-4 h-4 object-contain" />
                    <span>Show on Play Screen</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#6B4736]">
                    Pin these four markers onto the corners of the battle screen for live camera alignment.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cornerVisibleOnPlay}
                  data-testid="toggle-screen-aruco-btn"
                  onClick={() => {
                    playClickSfx(settings);
                    onUpdateSettings({
                      ...settings,
                      showCornerMarkers: !cornerVisibleOnPlay,
                    });
                  }}
                  className={`px-4 py-2 min-h-[40px] rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    cornerVisibleOnPlay
                      ? 'crayon-btn-primary'
                      : 'crayon-btn-secondary text-[#6B4736]'
                  }`}
                >
                  {cornerVisibleOnPlay ? 'Visible' : 'Hidden'}
                </button>
              </div>
            </div>
          </section>

          {/* Section 2: Four Distinct Downloadable Corner Markers */}
          <section aria-label="Downloadable Corner Markers">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {BOARD_CORNER_MARKERS.map((marker) => (
                <article
                  key={marker.id}
                  data-testid={`aruco-card-${marker.id}`}
                  className="p-4 rounded-2xl crayon-paper flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-1.5 text-xs text-[#6B4736]">
                      <span className="font-semibold">{marker.positionLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-bold text-[#9A4E22]">
                        ID {marker.markerId}
                      </span>
                    </div>

                    {/* Pure White Quiet-Zone Framing for Scannability */}
                    <div className="w-full aspect-square max-w-[216px] mx-auto p-3 rounded-lg bg-white border-2 border-[#CFA073] flex items-center justify-center shadow-inner">
                      <ArucoSvgGraphic spec={marker} className="w-full h-full block" />
                    </div>

                    <div>
                      <h3 className="font-display text-base font-bold text-[#382115]">
                        {marker.label}
                      </h3>
                      <p className="mt-1 text-xs text-[#6B4736] leading-relaxed">
                        {marker.description}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E5C6A4]">
                    <button
                      type="button"
                      data-testid={`download-png-${marker.id}`}
                      disabled={downloadingId === marker.id}
                      onClick={() => handleDownloadPng(marker)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl crayon-btn-primary text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      <Download className="w-3.5 h-3.5" />
                      PNG
                    </button>
                    <button
                      type="button"
                      data-testid={`download-svg-${marker.id}`}
                      onClick={() => handleDownloadSvg(marker)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl crayon-btn-secondary text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <FileCode2 className="w-3.5 h-3.5" />
                      SVG
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Section 3: 30 Printable Card ArUco Stickers (OpenCV DICT_4X4_50, 0.50" x 0.50") */}
          <section
            aria-label="Card ArUco Sticker Sheet PDF"
            data-testid="card-aruco-pdf-section"
            className="p-5 sm:p-6 rounded-2xl crayon-paper space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-[#E5C6A4]">
              <div className="flex items-start gap-3">
                <img src={UI_ICONS.recipes} alt="" aria-hidden="true" className="w-7 h-7 object-contain mt-0.5 shrink-0" />
                <div>
                  <h2 className="font-display text-lg font-bold text-[#382115]">
                    APIR APIR Card Sticker Sheet (30 Markers · DICT_4X4_50)
                  </h2>
                  <p className="mt-1 text-sm text-[#6B4736] leading-relaxed">
                    Marker IDs <span className="font-mono font-semibold text-[#382115]">0–29</span> mapped to{' '}
                    <span className="font-mono font-semibold text-[#382115]">APIR-APIR-001</span> through{' '}
                    <span className="font-mono font-semibold text-[#382115]">APIR-APIR-030</span>. Each marker is{' '}
                    <span className="font-mono font-bold text-[#9A4E22]">0.50&quot; × 0.50&quot;</span> on a white background for 100% scale printing.
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="download-card-aruco-pdf-section-btn"
                onClick={handleDownloadCardPdf}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border-2 border-[#3C8E68] bg-[#BEEFD9] text-[#144730] text-sm font-bold hover:bg-[#D0F4E4] shadow-[0_2px_0_#3C8E68] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileDown className="w-4 h-4" />
                Download PDF
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-3">
              {APIR_CARD_MARKER_SPECS.map((spec) => (
                <div
                  key={spec.cardId}
                  data-testid={`card-aruco-tile-${spec.cardId}`}
                  className="rounded-xl crayon-card p-2.5 flex flex-col items-center gap-2"
                >
                  <div className="w-16 h-16 rounded-sm bg-white border border-[#D8B48C] p-1 flex items-center justify-center">
                    <CardArucoSvgGraphic spec={spec} className="w-full h-full block" />
                  </div>
                  <div className="text-center leading-tight">
                    <div className="font-mono text-[11px] font-bold text-[#382115]">
                      {spec.cardId}
                    </div>
                    <div className="font-mono text-[10px] font-medium text-[#6B4736]">
                      ID {spec.markerId}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
          </div>
        </main>
      </div>

      {/* Strict Single-Page 11"x8.5" Landscape Print Sheet (full 11"x8.5" with @page 0 margin) — ArUco markers only */}
      <section
        aria-label="Printable 11 by 8.5 Landscape ArUco Sticker Sheet"
        data-testid="aruco-print-sheet"
        className="hidden print:block w-[11in] h-[8.5in] overflow-hidden bg-white relative box-border"
      >
        {/* Top-Left: ID 0 */}
        <div
          className="absolute top-0 left-0 bg-white"
          style={{ width: `${markerSizeCm}cm`, height: `${markerSizeCm}cm` }}
        >
          <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[0]} className="w-full h-full block" />
        </div>

        {/* Bottom-Left: ID 1 */}
        <div
          className="absolute bottom-0 left-0 bg-white"
          style={{ width: `${markerSizeCm}cm`, height: `${markerSizeCm}cm` }}
        >
          <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[1]} className="w-full h-full block" />
        </div>

        {/* Bottom-Right: ID 2 */}
        <div
          className="absolute bottom-0 right-0 bg-white"
          style={{ width: `${markerSizeCm}cm`, height: `${markerSizeCm}cm` }}
        >
          <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[2]} className="w-full h-full block" />
        </div>

        {/* Top-Right: ID 3 */}
        <div
          className="absolute top-0 right-0 bg-white"
          style={{ width: `${markerSizeCm}cm`, height: `${markerSizeCm}cm` }}
        >
          <ArucoSvgGraphic spec={BOARD_CORNER_MARKERS[3]} className="w-full h-full block" />
        </div>
      </section>
    </>
  );
};
