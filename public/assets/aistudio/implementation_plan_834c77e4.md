# MDF Miter Designer

Add a dedicated **MDF Miter Designer** tab inside the existing cabinet manufacturing workspace so operators can design flexible 2–6+ panel MDF assemblies with 45° mitered joints, nest them on MDF sheets with rotation-safe edge metadata, validate T11 90° V-bit geometry and test-cut calibration, and export Syntec E60 ATC programs that machine all miter edges before contour separation—without altering existing cabinet or CNC workflows.

## User Review & Critical Decisions

> [!IMPORTANT] All four core workflow decisions have been confirmed and govern the entire design below.

- **Confirmed Decision 1 — Separate Panels with Optional Thin Skin**: T11 machines 45° miter bevels on individual nested panels (never requiring V-folding), with a configurable optional bottom feather/skin allowance (e.g., 0.3–0.5 mm) so parts remain securely supported before the final contour-cutting pass separates them.
- **Confirmed Decision 2 — Strict Tool-Reach Blocking**: When MDF thickness (minus any configured skin) exceeds the active T11 V-bit's cutting length—for example, 18 mm MDF against the standard Ø32 mm T11 bit's 16 mm cutting length or the Verified Reference preset's disabled 14 mm T11 bit—production CNC export is strictly **blocked** until a deeper T11 bit is installed and configured.
- **Confirmed Decision 3 — Unified Project Nesting & CNC Flow**: Miter assemblies integrate directly into the existing **Cut List**, **Sheet Nesting**, **CNC Sim**, and **Syntec E60** export pipeline alongside regular cabinets, while also offering a live nesting preview inside the MDF Miter Designer tab.
- **Confirmed Decision 4 — Optional Mating-Edge Suggestions**: Adding an edge strip or panel highlights likely mating edges and proposes a 45° miter joint that the user can **Accept**, **Change**, or **Remove**—no edge is ever automatically assigned a T11 miter pass without explicit user approval.

> [!NOTE] Machine-Specific Calibration Gate
> Existing Syntec E60 ATC profiles leave physical spindle/feed limits and T11 tip geometry unverified. Production export stays locked behind an explicit **Test-Cut Calibration** checklist (bevel angle, joint fit, remaining skin, surface quality, measured tool offset) until an operator records a completed MDF sample cut.

---

## 1. Overview & Core Concept

- **What It Does**: A self-contained CAD/CAM studio tab (**MDF Miter Designer**) for building MDF boxes, tabletops with 1–4 edge wraps, decorative faces, three-sided surrounds, and custom panel combinations connected by validated 45° miter joints.
- **Target Audience / Persona**: Shop-floor CNC programmers and cabinet makers operating a Syntec E60 ATC router equipped with a **T11 90° V-bit**.
- **Key Value**: Eliminates manual bevel math, prevents accidental or orphaned V-bit passes when panels are edited or removed, preserves exact edge alignment when nesting rotates parts by 90°, and enforces T11-before-profile machining order to keep parts held securely during routing.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Create Design**: Choose an assembly preset (*Tabletop + 4 Edges*, *Tabletop + 3 Edges*, *Tabletop + 2 Edges*, *Tabletop + 1 Edge*, *Complete Box*, or *Custom*) and set nominal finished width, depth/height, edge strip height, MDF thickness, and sheet material from the existing material library.
2. **Manage Panels Freely**: Add custom panels, duplicate, rename, remove any panel, or toggle individual edge strips on/off. Removing a panel immediately clears its mating joints, reclassifies affected neighbor edges, removes orphaned toolpaths, and refreshes blank dimensions, nesting, and CNC previews.
3. **Select Miter Edges**: Open **Miter Edge Selection** in the interactive 2D layout. Click any panel edge to set **45° Miter** (**Red**), **Straight Cut** (**Blue**), or **No Cut** (**Grey**). Selecting **45° Miter** prompts selection of a compatible mating edge and validates matching length, thickness, and orientation. Optional non-intrusive joint suggestion banners let the user *Accept*, *Change*, or *Remove* proposed joints.
4. **Inspect 3D & Cross-Section**: Switch seamlessly between **2D Panel Layout**, **3D Assembly** (solid beveled MDF meshes with highlighted active/mating edges), **Exploded View** (interactive explode slider showing how beveled joints meet), **Joint Cross-Section** (dimensioned SVG showing MDF thickness, 45° bevel, actual T11 V-bit profile, tip flat/radius, tool centerline, cutting depth, and remaining skin), and **Nesting Preview** (live sheet placement with rotated edge markers and toolpath order).
5. **Validate & Calibrate**: Run full preflight validation covering T11 presence/enabled state, 90° included angle, tool diameter, tip radius/flat width, cutting length vs. required bevel depth, safe Z, sheet bounds, clamp clearance, remaining skin support, machining sequence, and mating compatibility. Walk through the **Sample Test-Cut Calibration** form to record measured offset and unlock production readiness.
6. **Send to Nesting & Syntec E60 Export**: Panels flow into the main project's **Sheet Nesting** and **CNC Sim** views with full edge metadata intact. Exported Syntec E60 `.TXT` programs (CRLF, 4-decimal coordinates, no `M6`) execute T11 miter passes first, followed by any auxiliary machining, tool change to the profile cutter, and final outer contour separation.

### Visual Identity & Workspace Layout

- **Aesthetic Direction**: Industrial CAD/CAM workbench matching the existing app's crisp engineering language—flat single-elevation surfaces separated by `1px` hairlines, zero decorative clutter, zero card-within-card nesting, and tabular monospace numerals for every millimeter dimension and G-code readout.
- **3-Pane Layout Structure** (optimized for 1440px+ desktop):
  - **Top Action Bar**: Single-line controls (*New Design*, *Add Panel*, *Select Edges*, *Preview*, *Nest*, *Validate*, *Generate CNC*) plus compact Undo (`Ctrl+Z`) / Redo (`Ctrl+Y`) buttons.
  - **Left Panel — Design Structure** (~270px): Assembly presets, nominal finished dimensions, MDF thickness, material picker, edge-strip toggles, panel list with inline add/remove, and pending joint suggestions.
  - **Center Interactive Viewport**: Segmented view switcher (*2D Layout*, *3D Assembly*, *Exploded View*, *Cross-Section*, *Nesting Preview*) with direct manipulation—click to select panels/edges, double-click dimensions to edit inline, right-click context menu for edge actions, `Escape` to cancel.
  - **Right Panel — Properties Inspector** (~290px): Context-sensitive inspector displaying *Panel Properties* (finished vs. blank size, thickness, grain lock), *Edge Properties* (unique edge ID, machining type, mating edge selector, miter angle, T11 assignment), or *Toolpath & Validation* (tool slot, cutting depth, centerline offset, step-down passes, feed/RPM from the active tool profile, calibration state, blocking errors).
  - **Bottom Status Bar**: Plain-text inline readouts with typographic `·` separators showing selected panel/edge ID, blank/finished dimensions, active tool, and blocking validation count.
- **Color Palette & Accessibility**:
  - Matches the application's light/dark theme tokens (`bg-slate-50 dark:bg-slate-950`, `border-slate-200 dark:border-white/10`) with full dual-theme surface/text pairing.
  - **Edge Semantics** (never hue-only—always paired with text badge or line pattern):
    - **45° Miter**: Red (`#DC2626`) with solid thick stroke and `45°` marker.
    - **Straight Cut**: Blue (`#2563EB`) with crisp solid stroke and `STR` marker.
    - **No Cut**: Grey (`#64748B`) with dashed stroke and `NONE` marker.
    - **Active / Mating Selection**: High-contrast highlight ring + subtle connector indicator linking mating edges.
- **Typography & Controls**: Reuses the existing app font stack with strict `tabular-nums` / `font-mono` alignment on all numeric inputs, dimensions, cross-section callouts, and G-code lines; single-line `whitespace-nowrap` toolbar and tab labels; zero static pill clutter for metadata.

### Interactive Feedback & Motion

- Immediate visual sync between 2D edge clicks, 3D beveled mesh highlights, cross-section geometry, and validation messages within 100–200ms.
- On-demand Three.js rendering (software WebGL guard, procedural studio lighting, proper GPU resource disposal) so 3D rotation and exploded slider adjustments stay responsive across both desktop GPUs and headless verification browsers.
- Clear empty states, inline validation alerts explaining *why* export is blocked and *how* to fix it (e.g., `"T11 cutting length (16.0 mm) is shorter than required 17.7 mm bevel depth for 18 mm MDF — configure a deeper 90° V-bit"`), and undo/redo history for all structural edits.

---

## 3. Key Product Decisions & Trade-Offs

- **Parametric Separate-Panel Math (Finished vs. Blank Dimensions)**
  - *Chosen Approach*: Keep nominal finished dimensions as the user's primary inputs and compute exact CNC flat blank dimensions, bevel setbacks, and V-bit centerline offsets dynamically from MDF thickness, miter angle, optional skin thickness, and actual T11 tool geometry (`includedAngle`, `tipFlatWidth` / `tipRadius`, `diameter`).
  - *Why*: Operators think in finished tabletop/box sizes, while the CNC needs exact flat blanks adjusted for real tool geometry—never a hardcoded single-thickness offset.
  - *Alternatives Considered*: Fixed offsets per thickness (rejected because changing MDF thickness or switching between a sharp-tip vs. flat-tip V-bit ruins joint fit).

- **True 90° V-Bit Centerline & Depth Calculation**
  - *Chosen Approach*: Compute required cut depth $d = T - s$ (for full miter through thickness $T$ minus optional skin $s$, or with controlled step-down passes up to T11's max step-down). Account for actual tip flat width $w_{\text{tip}}$ (or tip radius $r$) and included angle $\alpha = 90^\circ$ ($\tan(\alpha/2) = 1.0$) so the cutting flank exactly hits the finished outside reference edge without over-cutting or leaving a proud lip.
  - *Why*: Gives mathematically accurate cross-section rendering, honest reach checks, and repeatable glue-up corners.
  - *Alternatives Considered*: Simple fixed `T / 2` offset (rejected as inaccurate for flat-tip/radiused V-bits and variable thickness).

- **Rotation-Safe Edge Metadata in Nesting**
  - *Chosen Approach*: Store miter edge descriptors in panel-local coordinates (`top`, `right`, `bottom`, `left`) with unique persistent edge IDs and explicit rotation transform helpers (`0°`, `90°`, `180°`, `270°`, no mirroring unless explicitly enabled).
  - *Why*: When the existing sheet nesting engine rotates a panel by 90° to minimize sheet count, every T11 pass, lead-in/lead-out, and mating reference automatically tracks its true physical edge on the sheet.
  - *Alternatives Considered*: Baking world-space coordinates before nesting (rejected because nesting rotation would misplace bevels onto wrong edges).

- **Hard Separation of T11 Miter Passes vs. Profile Cuts**
  - *Chosen Approach*: Emit all T11 90° V-bit miter passes as their own tool segment **before** auxiliary operations and **before** the profile-cutting tool separates panels, reusing the existing Syntec E60 post-processor format (`T11` → `G43 H11` → no `M6`, 4-decimal CRLF).
  - *Why*: Preserves sheet rigidity and vacuum hold-down so panels never shift during heavy V-bit cuts.
  - *Alternatives Considered*: Cutting each panel completely before starting the next (rejected as unsafe due to loss of hold-down).

- **Strict Preservation of Existing Workflows**
  - *Chosen Approach*: Keep all miter fields strictly optional on existing part and tool definitions, and keep normal cabinet/CNC generation paths untouched when no miter assemblies exist.
  - *Why*: Guarantees existing regression suites and Syntec E60 cabinet exports remain byte-for-byte compatible.

- **Data Persistence & Undo/Redo**
  - *Chosen Approach*: Store miter assemblies inside the existing project persistence state (localStorage + existing project export/import/cloud save flow) with an in-tab undo/redo stack (`Ctrl+Z` / `Ctrl+Y`). No new database collections or security rules are needed.
  - *Why*: Designs save, reopen, and sync seamlessly alongside cabinets with zero extra infrastructure.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                         Application Shell & Tabs                        │
│  [Design: Studio | Assembly | MDF Miter Designer | Project | Settings]  │
│  [Production: Cut List | Sheet Nesting]   [CNC: CNC Sim | Syntec Export]│
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
        ┌───────────────────────┴────────────────────────┐
        ▼                                                ▼
┌──────────────────────────────┐        ┌─────────────────────────────────┐
│   MDF Miter Designer Tab     │        │   Existing Project Pipeline     │
│  • Left: Structure & Presets │        │  • Combined Parts Generator     │
│  • Center: 2D / 3D / Explode │        │  • Sheet Nesting (rot-aware)    │
│    / Cross-Section / Nest    │        │  • Tool Library (T11 profile)   │
│  • Right: Panel/Edge/Tool    │        │  • Syntec E60 Post-Processor    │
│  • History: Undo / Redo      │        │    (T11 first → profile last)   │
└───────────────┬──────────────┘        └────────────────┬────────────────┘
                │                                        │
                └──────────────────┬─────────────────────┘
                                   ▼
        ┌─────────────────────────────────────────────────────────┐
        │          Miter Geometry, Validation & CAM Core          │
        │  • Parametric Panel Generator (1–6+ flexible panels)    │
        │  • Joint & Blank Calculator (actual T11 tip/angle math) │
        │  • Optional Suggestion Engine (Accept / Change / Drop)  │
        │  • Edge Coordinate Transform (0° / 90° / 180° / 270°)   │
        │  • Safety & Reach Validator + Calibration Gate          │
        │  • T11 Toolpath & Syntec E60 Segment Builder            │
        └─────────────────────────────────────────────────────────┘
```

### Data Model & State

- **MiterAssembly**: Holds ID, name, preset kind, nominal finished dimensions (`width`, `depth`, `edgeHeight`), MDF thickness, material reference, optional skin thickness, `includeInProject` toggle (default on), `panels[]`, `joints[]`, dismissed/accepted suggestion tracking, and test-cut `calibration` record.
- **MiterPanel**: Holds unique panel ID, label, role (`main-face`, `edge-front`, `edge-back`, `edge-left`, `edge-right`, `top`, `bottom`, `side-left`, `side-right`, `front`, `back`, `custom`), nominal finished `w`/`h`, calculated blank `w`/`h`, thickness, grain lock flag, optional 3D assembly transform metadata, and exactly four `edges` (`top`, `right`, `bottom`, `left`).
- **MiterEdge**: Holds unique persistent edge ID, side index, machining mode (`miter-45`, `straight`, `none`), optional `matingEdgeId`, bevel angle (`45°`), orientation flag (inner/outer bevel face), and assigned tool number (`11`).
- **MiterJoint**: Normalized pair linking two unique edge IDs with compatibility state (length match within tolerance, thickness match, valid opposing angles) and suggestion status (`accepted` | `suggested`).
- **Tool Extensions (Optional)**: Adds optional V-bit geometry fields to machine tool slots (`includedAngleDeg`, `tipFlatWidthMm`, `tipRadiusMm`, `calibratedOffsetMm`, `calibrationVerifiedAt`) so existing tool profiles load untouched and operators can configure T11 accurately.
- **Part Extension (Optional)**: Attaches optional `miterEdges` descriptors to generated nesting parts so rotation, DXF labels, CNC Sim rendering, and Syntec E60 ordering stay synchronized with the exact nested sheet placement.

### Interactive Component & State Mapping

- **Preset / Dimension Controls → Geometry Recalculation**: Changing finished dimensions, MDF thickness, skin thickness, or material triggers deterministic recalculation of flat blanks, bevel offsets, 3D meshes, cross-section math, and live validation errors; pushes a snapshot onto the Undo stack.
- **Add / Remove Panel & Edge Strip Toggles → Referential Cleanup**: Removing a panel or turning off a strip prunes every joint referencing its edges, resets orphaned mating edges to `straight` (never leaving dangling `miter-45` passes), refreshes suggestions, and updates project nesting parts immediately.
- **2D Interactive Canvas → Edge Editing & Suggestions**: Clicking an edge opens its inspector properties and highlights it in the 3D preview; choosing `45° Miter` lists valid mating edges and flags length/thickness mismatches in real time. Suggestion cards offer one-click *Accept*, *Change*, or *Remove*. Double-clicking a panel dimension opens inline numeric editing. `Escape` clears active selection/mode; `Ctrl+Z` / `Ctrl+Y` traverse history.
- **3D Assembly & Exploded View → Real Beveled Meshes**: Procedural Three.js geometry builds true chamfered/beveled slabs from each panel's actual `miter-45` edges (not un-beveled boxes), supports orbit/zoom/pan, highlights the active edge and its mating edge in red/amber, and smoothly translates panels along assembly normals as the Exploded slider moves from `0%` to `100%`.
- **Cross-Section View → Exact T11 Geometry**: Dimensioned SVG draws the MDF slab cross-section, finished outside/inside references, desired 45° bevel plane, actual T11 V-bit silhouette (diameter, 90° angle, tip flat/radius, flute reach), tool centerline, required cut depth, and remaining skin. Displays immediate red warning overlays when required depth exceeds T11 cutting length or remaining skin violates safety bounds.
- **Validation & Calibration Gate → Export Control**: Real-time validator computes structured blocking errors (`T11 missing/disabled`, `angle ≠ 90°`, `depth > cuttingLength`, `mating mismatch`, `unsafe Z / sheet bounds`, `clamp clearance`, `calibration incomplete`). Production Syntec E60 export is blocked whenever any error is present, while preview/simulation remains accessible so operators can inspect and fix issues.
- **Nesting Preview & CNC Integration**: Generates T11 V-bit simulation paths (step-down passes with safe Z retracts and lead-in/lead-out overruns where supported inside sheet bounds), displays actual swept V-groove material-removal profile preview, and orders Syntec E60 output strictly as: **T11 Miter Bevels → Auxiliary Machining → Profile Cutter Separation**.

### Verification Plan (Automated & Visual)

- **Automated Regression Suite (`AT-01` through `AT-15`)**: Covers 5-panel tabletop generation, 4-panel and 3-panel removal with zero orphaned joints/toolpaths, custom panel counts, single-edge T11 targeting, incompatible mating rejection, thickness-driven recalculation, 90° nesting rotation coordinate transforms, panel deletion cleanup, missing/too-short T11 blocking, cross-section math accuracy, T11-before-profile operation ordering, unsafe depth/clearance blocking, save/reopen persistence, and normal cabinet Syntec E60 output regression.
- **Visual Verification Checks (`VR-01` through `VR-08`)**: Browser screenshots verifying 5-panel tabletop, 3-panel configuration, selected red miter edge highlight, mating-edge 3D preview, dimensioned V-bit cross-section, nested panels with rotated miter edges, T11-before-profile toolpath preview, and exploded assembly—confirming zero clipped labels, zero floating meshes, and clean light/dark contrast.
