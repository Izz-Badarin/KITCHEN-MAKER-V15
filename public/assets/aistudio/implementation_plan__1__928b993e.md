# Full-Workflow Workshop Accuracy & CNC Safety Roadmap

A three-phase upgrade shipping all six selected enhancements—prioritizing workshop accuracy, fewer operator mistakes, and faster, safer CNC setup first, followed by shop-floor tracking, client quoting, and smart room layouts.

---

### User Review & Critical Decisions

> [!IMPORTANT] All six requested upgrades are organized into **three sequential ship phases** so every phase can be built, tested, and used immediately without risking existing CNC output or nesting behavior.

- **Confirmed Scope**: All six selected enhancements included:
  1. Fix 3D color updates from every color picker (Settings, Edit, Material Studio, Room Planner, individual panels).
  2. 3D CNC cut preview with live toolpath safety warnings (clamp hits, low-Z rapids, margin/out-of-sheet violations, excessive pass depth, exact-stop corner readout).
  3. One-click pre-export workshop safety audit gate wired across CNC, DXF, Nesting, and Workshop Pack exports.
  4. Shop floor checklist with cabinet/sheet progress bars, bulk stage actions, barcode scanner input, and printable shift checklist.
  5. Client quote PDF with labor & CNC machining cost lines, discount, VAT/tax, hidden internal margin on client exports, and bilingual EN/AR RTL layout.
  6. Smart room layout presets and single-wall auto-fill that respects doors, windows, and wall clearances.
- **Confirmed Priority**: Workshop accuracy & fewer mistakes + faster CNC setup and machining safety ship **first** (Phase 1).
- **Recommended Defaults**:
  - **Pre-export audit posture**: Blocking errors (out-of-sheet parts, clamp collision, zero/negative sizes, missing cutout panel) pause export with a clear fix button; non-blocking warnings (tight margin, low safe Z override, missing edge banding) allow an explicit **"Export Anyway"** override.
  - **3D color override precedence**: Individual panel override wins over cabinet/material finish, which wins over Settings global color, which falls back to the starter material library color.
  - **Quote privacy default**: Internal profit margin, unit cost, and markup stay visible on screen for the workshop owner, while the printed Client Quote PDF hides internal costs by default (with a one-click toggle to show breakdown if desired).
  - **Offline-first persistence**: Every new state (audit dismissals, shop-floor progress, quote settings, labor rates, room presets) saves locally first with zero external network or CDN requirements.

---

### 1. Overview & Core Concept

- **What It Does**: Eliminates the highest-risk sources of shop waste—stale 3D colors, unseen CNC toolpath hazards, skipped pre-export checks, manual shop-floor tracking, slow quoting, and tedious wall placement—inside one unified offline CAD/CAM workflow.
- **Target Audience / Persona**: Cabinetmakers, CNC router operators, and workshop estimators moving quickly from room layout to safe cut files, shop stickers, and client proposals.
- **Key Value**: Catch costly errors visually before a single sheet is cut, reduce repetitive clicks across every stage, and keep 100% of data offline and reliable.

#### Delivery Phases

```text
┌────────────────────────────────────────────────────────────────────────────┐
│  PHASE 1 — Accuracy & CNC Machining Safety (Highest Priority)              │
│  [1] Universal 3D Color Sync   →  Every picker updates 3D immediately      │
│  [2] 3D CNC Warning Overlays   →  Clamps, low-Z rapids, bounds, pass depth │
│  [3] One-Click Pre-Export Gate →  Unified audit before CNC/DXF/Pack export │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│  PHASE 2 — Shop-Floor Execution & Client Quoting                           │
│  [4] Shop Floor Progress & Scan → Progress bars, bulk cut, USB QR scan     │
│  [5] Upgraded Client Quote PDF  → Labor, CNC time, VAT, margin privacy, AR │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│  PHASE 3 — Faster Design Entry                                             │
│  [6] Smart Room Presets & Fill  → Kitchen/wardrobe layouts & wall auto-fill│
└────────────────────────────────────────────────────────────────────────────┘
```

---

### 2. User Experience & Visual Design

- **Key User Flows**:
  - **Universal 3D Color Updates (Phase 1)**: Operator adjusts a color in Settings, Edit cabinet/door picker, Material Studio swatch, Room Planner finish mode, or an individual panel row → the 3D scene immediately invalidates only affected materials and re-renders the exact hex, grain orientation, opacity, and kick-plate tone—zero refresh needed.
  - **3D CNC Cut Preview & Warnings (Phase 1)**: Inside the CNC 3D preview, the operator sees the sheet, clamp screws, tool bit, and live toolpath plus clear warning markers directly on the 3D bed:
    - Amber halo around clamp-zone near-misses and red beacon on clamp collisions.
    - Red vertical spike on rapid moves traveling below safe Z or inside sheet bounds.
    - Dashed sheet-margin boundary highlighting any move outside usable sheet area.
    - Clickable warning list beside the viewport: clicking any warning jumps the playback scrubber and camera straight to that exact move index.
    - Subtle pass-depth indicator showing remaining material vs. final through-cut depth and current **G61 exact-stop** corner mode status.
  - **One-Click Pre-Export Safety Audit (Phase 1)**: A single **"Audit Ready / N Issues"** button sits consistently in the export bar across CNC, DXF, Nesting, and Workshop Pack. Clicking opens a clean checklist grouping **Machining Safety**, **Geometry & Joinery**, and **Materials & Banding** with direct jump links (**Open CNC**, **Fix in Settings**, **Review Cabinet**, **Open Nesting**) and a safe export confirmation.
  - **Shop Floor Checklist & Progress (Phase 2)**: Top summary shows clear completion bars by **stage** (Queued, CNC Cut, Edge Banded, Bored, Assembled), by **cabinet**, and by **nested sheet**. Operators can click **Mark Sheet Cut**, filter to incomplete items, scan a printed QR label using a standard USB barcode scanner (focused quick-scan input auto-advances the part with toast confirmation), or print a compact shift checklist.
  - **Client Quote PDF & Margin Privacy (Phase 2)**: Extends the existing BOM quote builder with editable workshop inputs (labor hours × hourly rate, CNC machine time × rate, discount %, tax/VAT %) and live internal summary (`Total Cost`, `Gross Profit`, `Margin %`, `Final Price`). Exports a clean printable **Client Quote PDF** in **English, Arabic RTL, or Bilingual**, hiding internal costs and margins by default.
  - **Smart Room Presets & Wall Auto-Fill (Phase 3)**: One-click room templates (**Straight Wardrobe Wall**, **L-Shape Kitchen**, **U-Shape Kitchen**, **Galley Kitchen**, **Walk-In Closet**) establish room walls, openings, and starter zones in a single click. Selecting any wall enables **Auto-Fill Wall**, which packs base, tall, or wall cabinets flush against that wall while automatically skipping door and window openings and honoring user-defined corner/end clearances.

- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Crisp, utilitarian CAD/CAM workshop tool matching the existing app—high-clarity engineering precision with zero visual clutter.
  - *Color Palette & Mood*: Neutral slate/white canvas (full light and dark mode parity), calm natural oak warmth in 3D previews, sky-blue interactive focus states, and strict semantic safety colors only where earned (emerald = ready/safe, amber = warning/near-miss, red = blocking collision/gouge).
  - *Typography & Hierarchy*: Keeps the existing clean sans UI typography paired with `font-mono tabular-nums` on every millimeter readout, move index, G-code coordinate, cost, margin %, and progress counter.
  - *Component Styling & Layout*: Single-elevation hairline dividers, compact unboxed inline metadata separated by `·`, functional segmented filter buttons, no decorative pulsing dots or thick left accent bars, and consistent button hierarchy matching current tabs.

- **Interactive Feedback & Motion**:
  - Immediate toast confirmation on bulk stage updates, QR scan advance, wall auto-fill placement, quote PDF generation, and audit pass/override.
  - Smooth jump-to-move scrubber focus on 3D CNC warning clicks; respects `prefers-reduced-motion` and software-WebGL pacing.
  - Clear empty states when no warnings exist ("All toolpath moves clear clamps, margins, and safe Z"), when a wall has no room left around openings, or when a scan code does not match a project part.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Single-Source 3D Material Resolution**
  - *Chosen Approach*: Centralize color, opacity, solid-vs-grain, and override precedence inside one resolver function used by carcass sides, tops/bottoms, shelves, dividers, drawer boxes, doors, kick plates, backs, and room finish swatches—plus explicit cache keying by resolved color + finish + opacity.
  - *Why*: Eliminates split-brain rendering where one panel updates while shelves, kick plates, or non-default plywood materials stay stale.
  - *Alternatives Considered*: Patching individual picker handlers one by one (fragile and prone to regressing on the next material addition).

- **Decision 2 — Non-Destructive Warning Overlays on Existing 3D CNC Canvas**
  - *Chosen Approach*: Reuse the existing Three.js CNC bed renderer and toolpath move list; compute safety diagnostics in a pure analyzer module that outputs typed move-indexed warnings rendered with lightweight instanced markers and colored line buffers (GPU-friendly and software-WebGL safe).
  - *Why*: Zero duplicate geometry engine, crisp real-time scrubbing, and fast performance even on large multi-sheet jobs.
  - *Alternatives Considered*: Full voxel/CSG Boolean stock subtraction (too heavy for low-end workshop PCs and Electron software-GL fallbacks).

- **Decision 3 — Unified Audit Gate Over Existing Preflight & CNC Validators**
  - *Chosen Approach*: Combine existing geometry/cutout/sheet-fit checks with existing CNC validation rules (safe Z, min feed/plunge, clamp clearance, exact-stop G61 confirmation) plus new edge-banding and hinge-clash checks behind one shared audit report and modal.
  - *Why*: Operators see one trustworthy green/amber/red verdict instead of checking three separate tabs before exporting.

- **Decision 4 — Offline USB-Scanner Ready Barcode Workflow**
  - *Chosen Approach*: Add a fast keyboard-wedge scan box (auto-matches part QR/code, advances stage, plays subtle visual toast + optional undo) alongside bulk cabinet/sheet buttons—no external camera libraries or cloud dependency required.
  - *Why*: Works instantly in offline workshops with inexpensive handheld USB scanners or manual code entry.

- **Decision 5 — Client-Safe Quote Separation**
  - *Chosen Approach*: Persist workshop quote preferences (labor rate, CNC rate, VAT %, discount, markup, language, hide-margin flag) locally per project; reuse the existing BOM cost calculations and bilingual print renderer so sheet counts, hardware quantities, and edge-banding rolls always stay synced.
  - *Why*: Prevents accidental margin leaks on customer PDFs while keeping quoting a one-click task.

- **Decision 6 — Opening-Aware Greedy Wall Auto-Fill**
  - *Chosen Approach*: Split each target wall into free spans around doors/windows minus corner clearances, then place matching cabinet widths (snapping standard fillers where remaining gaps fall below minimum cabinet width) with full undo support in the existing Room Planner history stack.
  - *Why*: Predictable, fast, deterministic layouts without overlapping openings or requiring trial-and-error dragging.

---

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        Persistent Offline Workspace                        │
│  Settings · Material Library · Project/Room · Quote Prefs · Shop Stages   │
└──────────────┬──────────────────────┬───────────────────────┬──────────────┘
               │                      │                       │
               ▼                      ▼                       ▼
┌──────────────────────┐  ┌──────────────────────┐  ┌────────────────────────┐
│   Pure Analysis &    │  │   3D Visualization     │  │   Document & Print     │
│   Planning Layer     │  │        Layer         │  │        Layer           │
│                      │  │                      │  │                        │
│ • Color Precedence   │  │ • Cabinet/Room 3D    │  │ • Pre-Export Audit     │
│   Resolver           │  │   (Live Material     │  │   Checklist Modal      │
│ • Toolpath Safety    │  │   Cache Refresh)     │  │ • Printable Shift      │
│   Analyzer (Moves)   │  │ • CNC Bed 3D Preview │  │   Checklist            │
│ • Unified Audit Hub  │  │   + Warning Beacons  │  │ • Client Quote PDF     │
│ • Quote Calculator   │  │   + Move Jump        │  │   (EN / AR RTL / Both, │
│ • Wall Auto-Fill &   │  │                      │  │   Margin-Hidden)       │
│   Room Presets       │  │                      │  │                        │
└──────────────┬───────┘  └──────────┬───────────┘  └───────────┬────────────┘
               │                     │                          │
               └─────────────────────┼──────────────────────────┘
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                    Operator Views & Interactive Controls                   │
│  3D / Edit / Room  ·  CNC Preview  ·  Export Bar  ·  Shop Floor  ·  BOM    │
└────────────────────────────────────────────────────────────────────────────┘
```

- **Data Model & State**:
  - **Material & Color Resolution**: Single resolved appearance descriptor per panel (`hex`, `solid`, `opacity`, `grainRot`, `source`: panel override / finish / global / library).
  - **Toolpath Safety Finding**: `{ id, severity: "error" | "warning", kind: "clamp" | "rapid-low-z" | "out-of-bounds" | "margin" | "pass-depth", moveIndex, x, y, z, message }`.
  - **Unified Audit Report**: Extends existing preflight findings with category (`Machining`, `Geometry`, `Materials`), severity, direct navigation target, and optional auto-fix action.
  - **Shop Floor Progress State**: Existing local/cloud part stage map plus derived cabinet-level and nested-sheet-level completion rollups and an undoable last-action entry.
  - **Quote Configuration** (persisted per project): Labor hours & rate, CNC machine hours & rate, discount %, VAT/tax %, markup %, validity days, language (`en` / `ar` / `both`), `showInternalBreakdown` toggle (defaults to `false` on PDF export).
  - **Room Preset & Wall Fill Spec**: Wall-span free intervals derived from wall length minus opening widths and corner reserves, with generated cabinets pushed cleanly onto the existing Room Planner undo stack.

- **Interactive Component & State Mapping**:
  - *Color pickers (Settings, Edit, Material Studio, Room Planner, Panel row)* → update owning config/override state → single resolver generates updated material key → 3D scene refreshes affected meshes without leaking disposed textures/materials.
  - *CNC 3D warning list & scrubber* → selecting a finding jumps playback progress directly to `moveIndex`, highlights the beacon on the 3D bed, and displays move coordinates, feed, Z depth, and G61 status.
  - *Export bar audit trigger (CNC / DXF / Nesting / Pack)* → runs unified audit on current project → displays blocking vs. warning counts → **Fix** routes directly to the target tab/cabinet, **Export Anyway** proceeds only when zero blocking errors remain (or user confirms override for warnings).
  - *Shop Floor controls* → **Mark Sheet Cut / Mark Cabinet Done**, filter tabs, and QR scan input atomically update the stage map, recalculate progress bars, persist locally, and emit toast with **Undo**.
  - *BOM Quote builder* → live inputs recalculate `Cost`, `Profit`, `Margin %`, and `Client Total`; **Print Client Quote PDF** passes a clean margin-safe snapshot to the offline HTML print renderer using the active EN/AR RTL language choice.
  - *Room Planner Preset & Auto-Fill controls* → preview wall free spans around openings → **Apply Preset** or **Auto-Fill Wall** records an undo snapshot, populates cabinets snapped flush with correct orientation, and re-runs collision/opening checks immediately.

- **Verification Strategy**:
  - Add focused automated regression tests for: (1) color precedence resolution across all 5 picker sources, (2) toolpath safety detection for clamp hits, low-Z rapids, out-of-bounds, and pass-depth warnings, (3) unified pre-export audit blocking vs. warning logic, (4) shop-floor rollups, bulk stage transitions, and QR lookup matching, (5) quote calculation math (labor, machining, discount, VAT, margin privacy flag, EN/AR RTL rendering), and (6) opening-aware wall auto-fill span packing without overlaps.
  - Co-run TypeScript linting, production build, and full automated test suite after each ship phase.
