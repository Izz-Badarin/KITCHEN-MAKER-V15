# Critical Studio & Documentation Upgrade Plan

## Goal & Priority Order

Fix the missing/buried door options, inaccurate Studio door and cover panel fitting, cramped report typography, and loose camera framing across Cabinet Studio and Assembly Studio—without rebuilding existing features or touching CNC manufacturing output.

**Execution Priority**
1. Unified Door Style selector & customization controls
2. Accurate Studio door positioning, preview replacement & streamlined workflow
3. Parametric cover panel fitting across mixed depths & multi-wall runs
4. High-readability A4 portrait cabinet PDFs, A3 landscape assembly PDFs & HTML reports
5. Tight bounding-box camera framing & high-resolution report captures
6. Automated verification of Acceptance Tests A–J and honest visual verification status

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                         CABINET & ASSEMBLY UI                        │
│  [Unified Door Style]   [Studio Doors Workflow]   [Cover Fit Panel]  │
│  Standard | Black Glass  Add -> Style -> Panels    Auto Fit / Cab /  │
│  Engraved | Finger Pull  Snap / Fit / Reset        Assembly / Flush  │
└──────────────┬─────────────────────┬───────────────────────┬─────────┘
               │                     │                       │
               ▼                     ▼                       ▼
┌──────────────────────────────────────────────────────────────────────┐
│                 PARAMETRIC GEOMETRY & ALIGNMENT LAYER                │
│  • Preserves carcass dimensions & zero CNC/cut-list impact           │
│  • Resolves true carcass front vs door front planes (overlay/inset)  │
│  • Computes wall-local origins for Back, Left & Right (90° turns)    │
│  • Auto-updates Studio doors & covers whenever any cabinet resizes   │
└──────────────┬─────────────────────┬───────────────────────┬─────────┘
               │                     │                       │
               ▼                     ▼                       ▼
┌────────────────────────┐ ┌────────────────────┐ ┌────────────────────┐
│   3D STUDIO PREVIEW    │ │  CAMERA FRAMING    │ │  VECTOR REPORTS    │
│ • Hides replaced cab   │ │ • Tight box fit    │ │ • Cab PDF: A4 Port │
│   doors automatically  │ │   including doors  │ │ • Asm PDF: A3 Land │
│ • Shared reference     │ │   & cover panels   │ │ • Enlarged bold    │
│   C-channel handles &  │ │ • High-res studio  │ │   vector dims      │
│   engraved grooves     │ │   renders (with &  │ │ • Zero overlap &   │
│ • Instant live updates │ │   without MDF)     │ │   tight margins    │
└────────────────────────┘ └────────────────────┘ └────────────────────┘
```

---

## Detailed Design

### 1. Unified Door Style Selector (Cabinet Studio)
Previously, Black Frame Glass, Engraved MDF, and Integrated Finger-Pull Handle controls were buried as separate sub-panels—and switching door styles could leave mismatched material flags.

- **Single Prominent Selector**: Place a clear **"Door Style"** control directly inside the door configuration header with four one-click modes:
  - **Standard MDF**
  - **Black Frame Glass**
  - **Engraved MDF**
  - **MDF with Integrated Finger Pull**
- **Context-Aware Options**: Selecting a style immediately switches the active configuration panel, updates the 3D preview live, preserves exact cabinet dimensions, and persists across save/reopen:
  - *Black Frame Glass*: Black aluminum perimeter frame width, transparent/tinted glass color, and opacity.
  - *Engraved MDF*: Pattern (Lines, Fluted, Miter Frame), vertical/horizontal orientation, spacing, groove width, visual groove depth, and edge offset.
  - *MDF with Integrated Finger Pull*: Reference-matched concave C-channel edge-pull profile, position/floor height, length, and selectable finish.
- **Zero CNC Side Effects**: Visual handles, decorative engraving grooves, and presentation glass framing never add toolpaths, alter cut-list dimensions, or change generated G-code/DXF output.
- **Report Parity**: The selected door style, finish, and visual details carry directly into Cabinet Studio and Assembly Studio reports.

---

### 2. Accurate Studio Door Fitting & Workflow (Assembly Studio)
Studio doors previously floated in front of cabinets because depth used the outer door face instead of the true carcass front plane, ignored overlay/inset clearances, used a simple flat bar instead of the reference C-channel handle, and risked visual doubling with existing cabinet doors.

- **Confirmed Fit Rule**: When Studio doors target a cabinet (or group) that already has doors, **auto-fit cleanly to the carcass front plane and visually replace/hide the original cabinet doors**—without altering manufacturing data on the source cabinet.
- **True Parametric Positioning**:
  - Compute the exact mounting datum from carcass depth (never double-counting existing door thickness), door thickness, overlay vs. inset mode, hinge/sliding clearance, and reveal.
  - Respect real cabinet rotation and wall origins across Back, Left, and Right walls in L-shape and U-shape layouts so doors sit flush with zero unintended gaps or intersections.
  - Support single, double, and multi-panel door splits with consistent meeting gaps.
- **Shared High-Detail 3D Meshes**: Reuse the **exact same reference-matched concave C-channel finger-pull geometry, finish palette, and decorative engraving groove meshes** as Cabinet Studio (replacing the old flat bar box).
- **Streamlined Studio Doors Workflow**:
  1. Select a cabinet or active group.
  2. Click **Add Doors**.
  3. Pick style (Standard MDF, Black Frame Glass, Engraved MDF, Integrated Finger Pull).
  4. Pick panel count (Single / Double / Multi-panel).
  5. Auto-fit onto the opening with live 3D preview and clear readouts (width, height, thickness, overlay/inset, door gap, door style, handle style).
  6. Adjust only if needed.
- **Dedicated Quick Actions**:
  - **Snap Door to Cabinet Front**
  - **Fit Door to Selected Cabinet**
  - **Fit Doors to Selected Cabinet Group**
  - **Reset Door Position**

---

### 3. Parametric Cover Panel Fitting
Side covers, top/bottom covers, fillers, and end panels previously spanned raw min/max coordinates across mixed depths with no flush or reveal/overhang controls.

- **Confirmed Default Alignment**: On mixed-depth cabinets, covers default to **Flush Back to Door Front Face** (running from the rear flush datum to the outer front door plane).
- **Accurate Face Detection & Orientation**:
  - Left/right side covers, top/bottom covers, end panels, and fillers auto-detect the correct mounting face, respect board thickness, front/back alignment, and wall orientation (Back/Left/Right walls).
  - Resizing any linked cabinet automatically recomputes attached cover dimensions and positions in both 3D and 2D drawings.
- **Explicit Fitting Controls**:
  - **Auto Fit Cover**
  - **Fit to Selected Cabinet**
  - **Fit to Entire Assembly**
  - **Front Flush / Back Flush** (with Door Front vs. Carcass Front span option)
  - **Adjustable Reveal** (mm)
  - **Adjustable Overhang** (mm)
  - Left/right side selector and flush mode for filler strips.

---

### 4. Readable PDF & HTML Technical Reports
Currently, individual cabinet reports render four large landscape drawings squeezed onto one A4 landscape page, shrinking dimension labels to near-unreadable sizes, and assembly drawings allocate excessive margins with small label text relative to the sheet width.

- **Individual Cabinet PDF — A4 Portrait (Confirmed)**:
  - Switch report pagination to **A4 portrait** with balanced compact margins, crisp print-scale previews, and extra dedicated pages so no elevation is crammed into a tiny quadrant.
  - Give Front (WITH doors), Front (WITHOUT doors when MDF doors exist), Side Section, and Top Plan large, dedicated full-width vector frames sized specifically for A4 portrait legibility.
- **Assembly PDF — A3 Landscape**:
  - Preserve **A3 landscape** for multi-cabinet and multi-wall assemblies.
  - Tighten outer drafting margins and title block height to reclaim substantial drawing area.
- **Large, High-Contrast Vector Dimensions**:
  - Dramatically enlarge dimension text, arrow markers, stroke weights, and halo padding on both A4 portrait and A3 landscape sheets so every measurement stays bold and readable when printed or viewed on screen.
  - Upgrade lane spacing and collision avoidance so internal shelf/divider, compartment, drawer, door, toe-kick, thickness, and assembly offset labels never overlap or clip.
  - Pick optimal metric scales automatically per frame and add extra pages whenever a dense assembly or tall cut list needs breathing room.
- **HTML Report Clarity**:
  - Ensure all inline vector drawings, tables, and high-resolution renders scale cleanly on screen and in print preview with explicit `@media print` sizing and zero clipped edges.

---

### 5. Tight Automatic Camera Framing
Currently, studio capture framing only measures the raw carcass group and uses a fixed spherical distance multiplier—so protruding doors, handles, and cover panels can clip or float with excessive empty space.

- **Full-Bounds Projection Framing**: Compute exact 3D bounding boxes across **both** the cabinets and all visible Studio doors/covers/end panels, projecting all eight corners against the camera's actual FOV and aspect ratio to fill the frame cleanly with tight balanced margins.
- **Zero Cropping & High Resolution**: Keep doors, covers, and angled multi-wall runs completely inside the viewport at crisp high resolution.
- **Dual MDF Views**: Whenever a cabinet or assembly includes MDF doors, automatically capture and display **both Front WITH doors and Front WITHOUT doors** with legible dimensions and clean backdrops.

---

### 6. Verification Plan & Transparency

- **Automated Regression Suite (Acceptance Tests A–J)**:
  - **A**: 800×2400×600 wardrobe cycling through all 4 door styles (dims preserved, correct visual config).
  - **B**: Overlay Studio door flush fitting on carcass front with existing cabinet door preview cleanly replaced.
  - **C**: L-shape multi-wall door orientation & origin alignment across Back, Left, and Right walls.
  - **D**: Left/right/top/bottom cover fitting with default Flush Back to Door Front Face, reveal, and overhang on mixed-depth cabinets.
  - **E**: Dynamic resize test verifying doors and covers automatically recompute without drift.
  - **F & G**: Individual cabinet A4 portrait report and 6-cabinet wardrobe A3 landscape drawing generation checks (font-size floor, zero clipping, page counts, dual MDF views).
  - **H**: Standalone HTML report structural/data accuracy (door styles, cover specs, enlarged SVGs, print rules).
  - **I**: Full save/reopen serialization round-trip preserving door styles, Studio door settings, and cover panel fit parameters.
  - **J**: Byte-for-byte / structural CNC invariance comparing cut lists, toolpaths, and part quantities before and after applying decorative handles, engraving, black-frame glass visuals, and Studio elements.
- **Build & Type Verification**: Clean production compile, zero TypeScript lint errors, and all existing + new automated test suites passing.
- **Honest Visual Verification**: During implementation, check whether a headless browser screenshot tool is available in this environment to open the running app and capture real PNG screenshots of each door style, fitted Studio doors, cover panels, and sample PDFs. If browser-based screenshot capture is unavailable in the container, report visual verification explicitly as **NOT VERIFIED** with the exact reason—never claim uncaptured visual checks passed.
