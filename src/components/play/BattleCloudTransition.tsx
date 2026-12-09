import { forwardRef, useImperativeHandle, useRef } from 'react';

export interface BattleCloudTransitionHandle {
  setCover: (cover: number) => void;
}

// Sculpted organic billow contours inside a 0..680 x 0..1000 SVG viewBox
const BACK_CLOUD_PATH =
  'M -20 -40 L 548 -40 C 618 18 648 92 594 176 C 654 248 662 346 588 424 C 658 504 652 606 582 688 C 646 772 634 888 564 1040 L -20 1040 Z';

const FRONT_SHADOW_PATH =
  'M -20 -40 L 512 -40 C 578 24 598 112 544 190 C 608 264 606 364 538 442 C 604 522 598 626 530 704 C 594 786 586 894 524 1040 L -20 1040 Z';

const FRONT_CREAM_PATH =
  'M -20 -40 L 498 -40 C 560 20 578 106 528 182 C 588 256 586 356 520 432 C 584 512 578 614 514 692 C 576 774 568 886 508 1040 L -20 1040 Z';

const GOLD_RIM_PATHS: readonly string[] = [
  'M 526 24 C 562 66 566 118 538 164',
  'M 548 224 C 586 276 584 342 538 408',
  'M 542 470 C 582 528 576 600 530 666',
  'M 538 730 C 574 794 570 864 530 936',
];

export const BattleCloudTransition = forwardRef<BattleCloudTransitionHandle>(
  function BattleCloudTransition(_props, ref) {
    const rootRef = useRef<HTMLDivElement | null>(null);
    const veilRef = useRef<HTMLDivElement | null>(null);
    const leftBackRef = useRef<HTMLDivElement | null>(null);
    const rightBackRef = useRef<HTMLDivElement | null>(null);
    const leftFrontRef = useRef<HTMLDivElement | null>(null);
    const rightFrontRef = useRef<HTMLDivElement | null>(null);
    const lastCoverAttrRef = useRef<string>('0');
    const lastVisibleRef = useRef<boolean>(false);

    useImperativeHandle(
      ref,
      () => ({
        setCover(rawCover: number) {
          const root = rootRef.current;
          if (!root) return;
          const cover = Math.max(0, Math.min(1, rawCover));
          if (cover <= 0.001) {
            if (lastVisibleRef.current) {
              lastVisibleRef.current = false;
              root.style.display = 'none';
            }
            if (lastCoverAttrRef.current !== '0') {
              lastCoverAttrRef.current = '0';
              root.setAttribute('data-cloud-cover', '0');
            }
            return;
          }

          if (!lastVisibleRef.current) {
            lastVisibleRef.current = true;
            root.style.display = 'block';
          }
          const coverAttr = cover.toFixed(2);
          if (lastCoverAttrRef.current !== coverAttr) {
            lastCoverAttrRef.current = coverAttr;
            root.setAttribute('data-cloud-cover', coverAttr);
          }

          // Smooth staggered horizontal & gentle vertical billow parallax between back and foreground cloud shelves
          const frontOffsetPct = (1 - cover) * 106;
          const backOffsetPct = (1 - Math.min(1, cover * 1.1)) * 108;
          const billowSin = Math.sin(cover * Math.PI);
          const frontLiftPct = -billowSin * 1.1;
          const backLiftPct = billowSin * 0.85;

          if (leftBackRef.current) {
            leftBackRef.current.style.transform = `translate3d(-${backOffsetPct.toFixed(3)}%, ${backLiftPct.toFixed(3)}%, 0)`;
          }
          if (rightBackRef.current) {
            rightBackRef.current.style.transform = `translate3d(${backOffsetPct.toFixed(3)}%, ${backLiftPct.toFixed(3)}%, 0)`;
          }
          if (leftFrontRef.current) {
            leftFrontRef.current.style.transform = `translate3d(-${frontOffsetPct.toFixed(3)}%, ${frontLiftPct.toFixed(3)}%, 0)`;
          }
          if (rightFrontRef.current) {
            rightFrontRef.current.style.transform = `translate3d(${frontOffsetPct.toFixed(3)}%, ${frontLiftPct.toFixed(3)}%, 0)`;
          }
          if (veilRef.current) {
            const veilOpacity = Math.max(0, Math.min(1, (cover - 0.42) / 0.5));
            veilRef.current.style.opacity = veilOpacity.toFixed(3);
          }
        },
      }),
      []
    );

    return (
      <div
        ref={rootRef}
        aria-hidden="true"
        data-testid="battle-cloud-transition"
        data-cloud-cover="0"
        style={{ display: 'none', contain: 'layout style paint' }}
        className="fixed inset-0 z-[15] pointer-events-none overflow-hidden"
      >
        {/* Center sunlit sky mist bridging both cloud banks seamlessly at peak cover */}
        <div
          ref={veilRef}
          style={{
            opacity: 0,
            background:
              'radial-gradient(circle at 50% 45%, #FBF3E4 0%, #EFE2CE 58%, #D8CBB8 100%)',
          }}
          className="absolute inset-0 will-change-[opacity]"
        />

        {/* Deeper slate-ivory cloud shelf (leading slightly during close) */}
        <div
          ref={leftBackRef}
          style={{ transform: 'translate3d(-108%, 0, 0)' }}
          className="absolute -top-[5%] left-0 h-[110%] w-[70vw] will-change-transform"
        >
          <svg
            viewBox="0 0 680 1000"
            preserveAspectRatio="none"
            className="w-full h-full block"
          >
            <path d={BACK_CLOUD_PATH} fill="#C6D1E2" />
          </svg>
        </div>

        <div
          ref={rightBackRef}
          style={{ transform: 'translate3d(108%, 0, 0)' }}
          className="absolute -top-[5%] right-0 h-[110%] w-[70vw] will-change-transform"
        >
          <svg
            viewBox="0 0 680 1000"
            preserveAspectRatio="none"
            className="w-full h-full block scale-x-[-1]"
          >
            <path d={BACK_CLOUD_PATH} fill="#C6D1E2" />
          </svg>
        </div>

        {/* Foreground warm cream & gold-rimmed sanctuary cloud curtain */}
        <div
          ref={leftFrontRef}
          style={{ transform: 'translate3d(-106%, 0, 0)' }}
          className="absolute -top-[5%] left-0 h-[110%] w-[68vw] will-change-transform"
        >
          <svg
            viewBox="0 0 680 1000"
            preserveAspectRatio="none"
            className="w-full h-full block"
          >
            <path d={FRONT_SHADOW_PATH} fill="#DFCEB4" />
            <path d={FRONT_CREAM_PATH} fill="#FAF1E0" />
            {GOLD_RIM_PATHS.map((d, i) => (
              <path
                key={`lg-${i}`}
                d={d}
                fill="none"
                stroke="#F0C86E"
                strokeWidth="10"
                strokeLinecap="round"
                opacity={0.78}
              />
            ))}
          </svg>
        </div>

        <div
          ref={rightFrontRef}
          style={{ transform: 'translate3d(106%, 0, 0)' }}
          className="absolute -top-[5%] right-0 h-[110%] w-[68vw] will-change-transform"
        >
          <svg
            viewBox="0 0 680 1000"
            preserveAspectRatio="none"
            className="w-full h-full block scale-x-[-1]"
          >
            <path d={FRONT_SHADOW_PATH} fill="#DFCEB4" />
            <path d={FRONT_CREAM_PATH} fill="#FAF1E0" />
            {GOLD_RIM_PATHS.map((d, i) => (
              <path
                key={`rg-${i}`}
                d={d}
                fill="none"
                stroke="#F0C86E"
                strokeWidth="10"
                strokeLinecap="round"
                opacity={0.78}
              />
            ))}
          </svg>
        </div>
      </div>
    );
  }
);
