# Digital & Phygital Mode Split + Ordered `001`–`030` Card Scanning Plan

Add a pre-play **Digital vs. Phygital** mode selector so players keep the classic tabletop experience in Digital mode or launch into a full-screen, board-only **Phygital** battleground where ordered `001`–`030` physical cards are scanned against a shuffled side Digital Hand and remain active after putting the physical card away.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Updated to preserve both **Digital Mode** and **Phygital Mode** behind a pre-play mode choice, while keeping all confirmed Phase 1 Phygital rules intact.

- **Pre-Play Mode Choice (Digital vs. Phygital)**: Clicking **Play** prompts the player to choose **Digital Mode** (classic walnut table, 3D card rack/box, and 3D Drop Zone) or **Phygital Mode** (full-screen floating board without table or 3D card tray, plus the side Camera & Digital Hand HUD).
- **Physical Card Scanning Inputs**: Support a built-in browser webcam scanner alongside an external hand-tracking/CV bridge hook (`CustomEvent` + global bridge API) and an interactive manual `001`–`030` code tester so scanning works both with a live camera and without hardware.
- **Anti-Order-Abuse Shuffled Hand Rule**: Shuffle the player's 30 bound codes (`001`–`030`) digitally at match start and draw into the side Digital Hand panel; only physical card codes currently shown in the drawn hand can be scanned and summoned.
- **Exact Ordered `001`–`030` Deck Mapping**: Extend Deck Building so every card in the 30-card deck binds explicitly to a numbered physical slot (`001`–`030`) with reorder controls (used directly in Phygital mode and mirrored seamlessly in Digital mode).
- **Printable 8.5×11 ArUco Sticker Sheet & Sizing**: Add a one-click **Print / Download 8.5×11 Sticker Sheet** in the Board Corner Markers screen that lays out all 4 corner markers (`ID 0` Left Up, `ID 1` Left Down, `ID 2` Right Down, `ID 3` Right Up) in the four page corners with a **0.5" safe printer margin** at exact physical print scale (`5 cm × 5 cm` / `2" × 2"` total square including the white quiet zone) with dashed cut guides for sticker paper.

---

## 1. Overview & Core Concept

- **What It Does**:
  1. **Ordered Deck Binding (`001`–`030`)**: In Deck Building, players assemble their 30-card deck (16 Units, 3 Mythicals, 3 Makers, 4 Tools, 4 Food) and arrange the exact `001`–`030` slot order. Placing *Magsasaka* (Farmer) in slot `001` binds physical card `001` to *Magsasaka*.
  2. **Pre-Play Digital vs. Phygital Prompt**: Selecting **Play** presents a concise two-card mode selector:
     - **Digital Mode**: Launches the classic tabletop view with the walnut table, 3D Card Drop Zone, Card Rack, and Supply Box.
     - **Phygital Mode**: Launches the board-only 3D viewport (no walnut table, no 3D card tray) where the floating West Sanctuary Island, Central Sky Bridge, and East Systema Bastion fill the screen, ready for overhead hand tracking and optional 4-corner ArUco markers.
  3. **Anti-Abuse Shuffled Digital Hand & Scan-to-Deploy (Phygital Mode)**: During battle, the game shuffles the 30 bound codes digitally and reveals only the drawn hand (plus Pearl cost and unit/item preview) on the side panel next to the camera feed. Scanning a drawn physical card (`001`–`030`) spawns its digital counterpart into an active staging pickup; once picked up or placed into the deployment zone, the physical card can be put away immediately while the digital unit or item stays on the field.
- **Target Audience / Persona**: Both traditional digital players and tabletop-meets-digital (*phygital*) TCG players using numbered physical cards (`001`–`030`) with a webcam or overhead hand-tracking rig.
- **Key Value**: Lets players switch effortlessly between solo mouse/keyboard play and physical-card gameplay while preventing physical card-order stacking.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Deck Building (`001`–`030` Code Ordering)**:
   - Player opens **Deck** and builds a valid 30-card deck (3 Islands + 16 Units + 3 Mythicals + 3 Makers + 4 Tools + 4 Food).
   - A **Physical Card Order (`001`–`030`)** editor tab/panel displays all 30 physical card slots numbered `001` through `030`, showing each physical card number badge alongside its bound digital card portrait, category, and Pearl cost.
   - Player can move cards up/down, swap slots, or click-to-place any deck card into slot `001`..`030` (e.g., assigning *Magsasaka* to `001`), with instant persistence.
2. **Pre-Play Mode Choice → Digital or Phygital Launch**:
   - Clicking **Play** opens a clean two-option modal/overlay: **Digital Mode** (Mouse/Touch Tabletop) vs. **Phygital Mode** (Physical Cards `001`–`030` + Board-Only Arena).
   - Choosing **Digital Mode** runs the classic tabletop scene untouched.
   - Choosing **Phygital Mode** opens directly onto the full-screen floating West Sanctuary Island (no walnut table, no 3D card rack/box) with the **Phygital Camera & Digital Hand Panel** docked cleanly along the right edge (`320px` collapsible drawer/rail on desktop), leaving the center arena unobstructed.
3. **Shuffled Digital Hand & Card Scanning (Phygital Mode)**:
   - At match start and each round draw, the engine shuffles the player's 30 bound codes and deals into the **Digital Hand** (e.g., `004 · Sundalo`, `017 · Bakunawa`, `001 · Magsasaka`, `024 · Itak`, `028 · Sinigang`).
   - Player holds their physical `001`–`030` cards in hand, checks the side Digital Hand panel to see which codes are drawn, and holds a matching physical card up to the webcam (or triggers it via external bridge / manual tester pad).
   - If the scanned code is **not** in the current drawn hand, the scanner flashes a concise rejection notice (*"Card 012 is not in your drawn hand"*).
   - If the scanned code **is** in the drawn hand and affordable, the scanner confirms recognition (`"Scanned 001 · Magsasaka — Pick up & place on West Island"`), transitions the card to **Digital Pickup Active (You may put the physical card away)**, and spawns the 3D digital counterpart ready to drop onto the West Island deployment zone (or onto an allied unit for Tool/Food cards, or into the Maker building slot).
4. **Pick Up, Place & Put Away**:
   - Using mouse/pointer (or future hand-tracking pinch/move/release events), the player positions the materialized digital unit/item over the West Island deployment zone and drops it into battle.
   - Removing the physical card from camera view at any time after scan confirmation never cancels or removes the digital unit.

### Visual Identity & Theme

- **Aesthetic Direction**: Warm obsidian sanctuary tactical interface (`#0B0E13` backdrop, `#121822` structural panels, `#D4A853` / `#F0C86E` antique gold highlights, `#6DD0FF` Sanctuary teal, `#FF5468` Systema crimson) layered cleanly over the full-bleed 3D island arena.
- **Typography & Hierarchy**: Existing `Cinzel` display headings, `Plus Jakarta Sans` UI copy, and `IBM Plex Mono` (`tabular-nums`) for physical card codes (`001`–`030`), Pearl costs, timers, and Keep HP.
- **Spatial & Anti-Slop Discipline**:
  - Full-viewport 3D canvas (`w-full h-full`) with dark frosted HUD rails (`bg-[#0B0E13]/88 backdrop-blur-sm border border-[#263140]`) that never cover the center deployment zone.
  - Zero pill-badge clutter: card category, Pearl cost, and slot status render as clean inline typographic metadata separated by `·`.
  - Single-line controls (`whitespace-nowrap shrink-0`) with $\ge 40\text{px}$ hit targets and clear text + icon indicators for scan states (never color-only).

### Interactive Feedback & Motion

- **Scan Confirmation & Pickup Cue**: When a card scans, a crisp gold/teal holographic pulse highlights the active slot in the side panel, displays `"Card Captured — Safe to Put Physical Card Away"`, and attaches the 3D digital preview to the deployment cursor / 3D hand rig.
- **Deployment Drop Settling**: Placing the scanned counterpart onto the island triggers a particle burst and smooth settle animation; canceling returns the card cleanly to the drawn hand without losing Pearls.
- **Webcam & Fallback States**: Handles camera permission denied, camera off, or unsupported environments gracefully—keeping the manual `001`–`030` tester and external bridge active at all times.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Pre-Play Digital vs. Phygital Mode Split (Tabletop vs. Board-Only)**
  - *Chosen Approach*: Keep **Digital Mode** with the walnut table, sanctuary hall, 3D Card Drop Zone, Card Rack, and Card Box intact, while **Phygital Mode** omits the table, hall surround, and 3D card tray so the floating island board fills 100% of the viewport alongside the side Phygital HUD.
  - *Why*: Lets players play traditionally with mouse/touch or switch to physical-card board-only play where the 2D-projected board plane is clear for overhead hand tracking and no `Board | Slots` camera tilt is needed.
  - *Alternatives Considered*: Replacing Digital Mode completely; rejected so solo/digital tabletop gameplay stays available anytime.

- **Decision 2: Client-Side Hybrid Card Recognition (Webcam CV + External Hook + Manual Tester)**
  - *Chosen Approach*: Build a dedicated browser webcam frame analyzer that detects the high-contrast center `001`–`030` numeral / `APIR-APIR-001` band against pre-loaded `001`–`030` card templates, paired with a debounced scan lock (`~1.2s` hold/cooldown) AND a documented global bridge (`window.apirPhygitalBridge`) + `CustomEvent` API for Python/MediaPipe/OpenCV hand tracking, plus a manual `001`–`030` tester pad inside the side panel.
  - *Why*: Works offline with zero external API latency/cost, immediately supports the existing `001`–`030` card artwork, and lets external hand-tracking scripts inject both card scans and normalized hand coordinates later without refactoring game logic.
  - *Alternatives Considered*: Server-side Vision LLM calls per frame; rejected due to latency, rate limits, and unnecessary network overhead during real-time play.

- **Decision 3: Full 30-Card Shuffled Digital Hand with Strict Code Validation**
  - *Chosen Approach*: Keep all 30 physical code bindings (`001`–`030`) active in the battle draw pile rather than slicing down to 8 cards; shuffle them at match start, draw up to 5 cards into the side Digital Hand, replenish each round, and validate every scanned code against the currently drawn hand.
  - *Why*: Every physical card `001`–`030` in the player's physical stack stays meaningful, and fixed-order deck stacking is impossible because the digital side panel dictates which codes are playable on any given turn.
  - *Alternatives Considered*: Allowing any `001`–`030` card to scan freely; rejected because players could just pick their strongest cards every turn.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ Deck Builder (Ordered 001–030 Physical Code Binding)                        │
│  • 30-card quota validation (16 Unit / 3 Mythic / 3 Maker / 4 Tool / 4 Food)│
│  • Ordered slot array [001..030] <-> CardId + localStorage persistence      │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │ derives 30-entry CodeMap (001..030)
                                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ Battle State Engine (Shuffled Draw & Scan-to-Deploy Lifecycle)              │
│  • Shuffles 30 bound codes into Draw Pile -> deals 5-card Digital Hand      │
│  • validateAndScanPhysicalCode(code) -> creates active StagedScanPickup     │
│  • deployStagedPickupToMap / applyToAlly / buildMaker -> consumes hand slot │
└───────────┬─────────────────────────────────────────┬───────────────────────┘
            │                                         │
            ▼                                         ▼
┌───────────────────────────────┐     ┌───────────────────────────────────────┐
│ Board-Only 3D Viewport        │     │ Side Phygital Camera & Digital Hand   │
│  • Floating Islands + Bridge  │◄───►│  • Live Webcam + 001–030 Matcher      │
│  • No Table / No 3D Card Tray │     │  • Shuffled Digital Hand (Codes+Cost) │
│  • Staged Pickup Preview +    │     │  • "Safe to Put Card Away" State      │
│    Hand-Tracking Ready Hook   │     │  • Manual Code Pad (001–030)          │
│  • Optional ArUco Corners     │     └───────────────────▲───────────────────┘
└───────────────────────────────┘                         │
                                                          │
┌─────────────────────────────────────────────────────────┴───────────────────┐
│ Phygital Input Bridge (window.apirPhygitalBridge & CustomEvents)            │
│  • scanCard(code: "001".."030")                                             │
│  • setHandPointer(nx, ny, gesture: "hover" | "pinch" | "release")           │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **Ordered Deck Schema**: Extend `PlayerDeckConfig` with `orderedSlots: DeckSlotBinding[]` (length up to 30, index `0..29` corresponding to physical codes `'001'..'030'`). Normalization automatically derives/repairs `orderedSlots` from existing saved `unitIds`, `mythicalIds`, `makerIds`, `toolIds`, and `foodIds` so older local storage saves migrate seamlessly.
- **Physical Code Map (`001`–`030`)**: Each entry maps a padded 3-digit string (`'001'`..`'030'`) to a `BattleCardId` and `DeckCardCategory`, preserving duplicates (e.g., two copies of `sundalo` bind to two distinct physical codes such as `003` and `009`).
- **Battle Phygital Hand & Staged Pickup State**:
  - `drawPile`: shuffled array of `{ code: '001'..'030', cardId: BattleCardId, category: DeckCardCategory }`.
  - `phygitalHand`: fixed 5-slot array (`PhygitalHandSlot | null`) rendered in the side panel with each slot's physical code (`001`–`030`), digital identity, Pearl cost, and scan state.
  - `activeScanPickup`: `{ handIndex, code, cardId, category, physicalPutAwaySafe: true } | null` representing the scanned digital counterpart currently picked up and waiting to be dropped onto the West Island deployment zone (or an allied unit).

### Interactive Component & State Mapping

- **Deck Builder Reorder & Slot Binding**:
  - Adding/removing a card in any category updates both the category list and `orderedSlots`; moving or swapping an item inside the `001`–`030` ordered grid reorders `orderedSlots` directly and persists on Save.
- **Webcam Scanner + Template Matcher**:
  - Captures video frames on a throttled interval (`~8–10 fps` when camera is enabled) over a centered card-guide ROI, normalizes brightness/contrast, and scores against pre-computed grayscale/binary templates generated from the `001`–`030` number artwork (plus an optional high-contrast numeric/code OCR fallback). Requires consecutive consistent frame hits before firing `scanPhysicalCode(code)` to avoid false triggers.
- **Scan-and-Put-Away Deployment Flow**:
  - **Scan Trigger** (via Webcam, External Bridge, or Manual Tester) → checks `phase === 'player_prep'`, checks code exists in `phygitalHand`, checks Pearl cost and unit/maker/mythic caps → sets `activeScanPickup` (`physicalPutAwaySafe = true`) and hides/diminishes nothing if the physical card leaves view.
  - **Board Placement** (pointer move + click/release, or external hand-tracking `pinch`/`release` at normalized coordinates `(nx, ny)`) → raycasts onto West Island deployment zone (for Units/Mythicals/Makers) or nearest allied unit (for Tools/Food) → spawns unit/building or equips item, deducts Pearls, clears the hand slot, and clears `activeScanPickup`.
  - **Cancel / Swap**: Pressing `Esc` or clicking Cancel releases `activeScanPickup` back to the drawn hand slot without spending Pearls.

### Key Sequences & External Hand-Tracking Hook

- Expose a typed global bridge (`window.apirPhygitalBridge`) and window `CustomEvent` channel (`apir:phygital-scan`, `apir:phygital-hand`) accepting:
  - `scanCard(code: string)` — triggers the exact same validated scan pipeline as the webcam.
  - `setHandCursor({ nx: number; ny: number; pinching: boolean })` — moves the 3D floating Player Hand / deployment beacon over the board in normalized screen space `[0..1]`, pinching to pick up or confirm placement and releasing to deploy onto the West Island.
- Keep `settings.showCornerMarkers` (the 4 `DICT_ARUCO_ORIGINAL` corner markers) functioning identically over the board-only viewport so external overhead cameras can compute the 4-corner homography directly onto the board screen.
- Upgrade the Board Corner Markers screen with a **Single-Page Printable 11"×8.5" (US Letter Landscape) Sticker Paper Sheet** featuring a **0.5" outer safe margin** and **only the 4 ArUco markers** (no center words or extra lines):
  - **Exact 1-Page Landscape Print Layout (`Print 11×8.5 Sheet`)**: Uses `@page { size: 11in 8.5in; margin: 0.5in; }` with a strictly bounded `10.0in × 7.5in` (`overflow-hidden`) printable container so the content never spills onto a second page. Places only the 4 crisp SVG ArUco markers (`ID 0` LU, `ID 1` LD, `ID 2` RD, `ID 3` RU) in each corner at exact physical scale (`4 cm`, `5 cm / ~2"`, or `6 cm`).
  - **Exact-Scale SVG & 300 DPI PNG Export (`Download 4-Corner Sheet` / `11×8.5 SVG`)**: Generates both an exact-dimension vector SVG (`width="11in" height="8.5in"`, `0.5in` margin inset) and a `3300 × 2550 px` PNG with embedded `300 DPI` (`pHYs`) print metadata (`150 px` = `0.5"` margins on all four sides) containing only the 4 corner markers on white. Also retains the existing `1026 × 1026 px` individual PNGs and individual SVGs.
