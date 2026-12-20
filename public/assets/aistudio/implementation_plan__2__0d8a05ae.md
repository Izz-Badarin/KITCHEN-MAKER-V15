# Real ATC T6 (6mm) / 4mm Automatic Tooling & Dust-Hose Piston Switching Plan

This plan makes **T6 (6mm flat router)** work reliably for part cuts and linear/back grooves while **always keeping 4mm for holes and drawer grooves**, groups every job into a **single ATC tool change** (all 4mm operations first, then one change to T6), adds automatic **gap-based cut-bit selection (`4.01` → 4mm, `6.01` → 6mm T6)** alongside manual override, and adds safe, configurable **Syntec E60 dust-hose piston switching** for machines with a 9-spindle drill unit (including **محمد القرناوي**).

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Confirmed decisions from your answers are locked into this plan. One hardware setting—the exact dust-hose piston M-codes on **محمد القرناوي**'s Syntec E60—cannot be read from the uploaded factory test files and must stay **off / PLC-automatic by default** until confirmed on the machine panel.

- **Confirmed — Fixed 4mm Rule**: Holes and drawer grooves **always** use an enabled **4mm flat router** on every ATC machine profile (automatically resolves **T2** on **محمد القرناوي** 20-Tool and **T4** on **عزات** 12-Tool, never hardcoding T4 where T4 is a Ø10mm bit).
- **Confirmed — Cut Bit Selection**: Part outer cuts and cutouts can be driven **manually** (4mm or 6mm **T6**) **or automatically from the nesting part gap**: **`4.01` mm → 4mm**, **`6.01` mm → 6mm (T6)**. Linear/back grooves (≥6mm wide) use **T6 (6mm)** when T6 is the active cut tool or available as a flat grooving bit.
- **Confirmed — Tool-Change Order**: **Group all 4mm operations first, then perform one ATC tool change to T6** (holes → drawer grooves → any 4mm cuts → single `T6` change → linear/back grooves → cutouts → outer profiles).
- **Confirmed — No Unverified Signals**: Because your machine has no ATC signal interlock to emit from the post-processor, the NC file will **not** insert any unverified signal/wait commands—only clean bare tool calls matching the Syntec E60 factory test format.
- **Open Hardware Check (Safe Default Applied)**: None of the 3 uploaded factory test files contain dust-hose piston M-codes. By default, dust-hose switching will be set to **Automatic via Syntec PLC** (no extra M-codes emitted). Once you verify your machine's exact M-code numbers on the Syntec E60 panel, you can switch to **Custom Dust Piston M-Codes** right inside the machine settings without changing any code.

> [!WARNING]
> **Planning Mode — No code has been modified yet.** After you approve this plan and it is implemented, always run the first multi-tool program (`4mm → T6`) **in the air above the spoilboard using Single Block mode** on the Syntec E60 to confirm tool length offsets (`G43 H#`), rapid clearance height, and spindle/drill-unit dust-hood behavior before cutting sheet material.

---

## 1. Overview & Core Concept

- **What It Does**: Upgrades the cabinet nesting and CNC toolpath generator into a true multi-tool ATC workflow tailored to Syntec E60 woodworking machines:
  1. Unlocks **T6 (6mm)** as a real flat grooving/cutting bit instead of rejecting it as a ball-nose bit.
  2. Automatically routes **holes and drawer grooves to 4mm**, **linear/back grooves and cuts to T6 (6mm)** (or **4mm** when selected manually or via `4.01` gap).
  3. Reorders operations strictly by **tool phase** so the ATC swaps tools **at most once** (`4mm → T6`).
  4. Enables the **9-spindle drill unit** configuration on **محمد القرناوي**'s 20-tool profile with safe, optional **spindle vs. drill-unit dust-hose piston** control.
- **Target Audience / Persona**: Workshop CNC operator running Syntec E60 ATC routers—specifically **محمد القرناوي** (20-tool rack with 9-spindle side drill unit) and **عزات** (12-tool rack)—who switches between 4mm and 6mm nesting jobs daily and cannot afford wasted tool changes, wrong tool numbers, or unverified M-code alarms.
- **Key Value**: One-click, alarm-free multi-tool NC output where changing the nesting gap (`4.01` ↔ `6.01`) automatically drives the correct ATC cutter, tool changes drop from multiple back-and-forth swaps to **one**, and dust-hose blast gates stay safe by default until exact OEM M-codes are verified.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Automatic Gap-Driven Nesting → Multi-Tool ATC**
   - Operator opens the Nesting screen and sets **Part Gap** to **`6.01` mm** (or picks the **6mm** cut-bit preset).
   - App automatically selects **T6 (6mm flat router)** for outer cuts, cutouts, and linear/back grooves, while locking **holes and drawer grooves to 4mm** (`T2` on محمد القرناوي, `T4` on عزات).
   - Changing **Part Gap** to **`4.01` mm** automatically switches outer cuts/cutouts back to the enabled **4mm** flat router (single-tool run, **zero** tool changes).

2. **Manual Cut-Bit Override + Collision Safety Guard**
   - In the CNC inspector and Nesting controls, the operator can choose between three clear modes for part cuts:
     - **Auto (from Gap)** — `4.01` → 4mm, `6.01` → T6 (6mm)
     - **Force 4mm** — always cut with the enabled 4mm router
     - **Force T6 (6mm)** — always cut with T6 (6mm)
   - Switching manually offers to sync the nesting gap (`4.01` / `6.01`). If the operator tries to force **T6 (6mm)** while the nesting gap is narrower than **6.0 mm** (for example `4.01`), an inline amber safety warning appears immediately so parts are not over-cut.

3. **Real ATC Single-Change Preview**
   - Before exporting NC code, the CNC inspector displays a compact, scannable **ATC Sequence Strip** showing the exact phase breakdown and tool-change count:
     - Example (`6.01` gap): `Phase 1: T2 (4mm) — 24 Holes · 6 Drawer Grooves` → **`1 ATC Change`** → `Phase 2: T6 (6mm) — 4 Linear Grooves · 8 Part Cuts`
     - Example (`4.01` gap): `Phase 1: T2 (4mm) — All Operations` → **`0 ATC Changes`**
   - Tool labels dynamically match the active machine rack (`T2` on محمد القرناوي, `T4` on عزات).

4. **9-Spindle Drill Unit & Dust-Hose Piston Setup (Machine Modal)**
   - **محمد القرناوي (20-Tool)** gains the **9-Spindle Drill Unit** section inside Machine Settings with a dedicated **Dust-Hose Vacuum Piston** control offering two modes:
     - **Automatic via Syntec PLC *(Default)*** — emits no dust M-codes; explains that standard Syntec E60 machines switch the spindle/drill-unit blast gates inside the PLC ladder or `T`-macro when swapping between spindle tools and drill-bank tools.
     - **Custom OEM M-Codes** — reveals editable inputs for **Spindle Hose Open / Close**, **Drill-Unit Hose Open / Close**, and an optional **Valve Dwell (`G04`)** pause (e.g., `0.5s`) so pistons finish moving before plunging. Includes a concise tip showing where to read the exact M-code / `Y` solenoid outputs on the Syntec E60 **Diagnostics / PLC Monitor** screen.

### Visual Identity & Theme

- Follows the existing dark workshop CAD/CAM aesthetic, typography, compact inspector density, and Tailwind theme tokens (`--background`, `--card`, `--border`, `--primary`, `--muted-foreground`)—no unrequested visual redesign.
- Status badges stay restrained and utilitarian: cool slate/blue for **4mm** tooling, warm amber for **T6 (6mm)** tooling and gap-mismatch warnings, muted emerald when a program runs with **1 clean ATC change** or **0 changes**.
- All new controls live inline inside the existing Nesting gap selector, CNC right inspector, and Machine Settings modal—zero extra popups or clutter.

### Interactive Feedback

- Changing `partClearance` to `4.01` or `6.01` immediately updates the active cut tool, the ATC sequence strip, and the live 2D toolpath preview color coding (4mm vs. T6).
- Any gap `<` selected cut-bit diameter renders a non-blocking inline warning directly beneath the selector with a one-click **Set Gap to 6.01 mm** / **Switch to 4mm** fix button.
- Switching between `Auto (from Gap)` and manual `4mm` / `T6 (6mm)` updates the tool-change counter and NC preview live without reloading the job.

---

## 3. Key Product Decisions & Trade-Offs

### Decision 1 — Fix T6 Definition & Remove Hardcoded T4 Assumption
- **Chosen Approach**: Reclassify **T6** in both the 12-tool and 20-tool ATC cabinet racks (and library defaults) from **ball-nose** to a **flat 6mm router/grooving cutter** (updating saved profiles safely when the user has not customized T6). Replace every hardcoded `T4` lookup for holes and drawer grooves with a dynamic resolver that finds the machine's **enabled 4mm flat router** (`T2` on محمد القرناوي 20-Tool, `T4` on عزات 12-Tool).
- **Why**: Currently, T6 is skipped everywhere by ball-nose filters, so 6mm linear grooves and cuts can never pick T6. Worse, forcing `T4` breaks **محمد القرناوي**'s 20-tool rack because **`T4` on that rack is a Ø10mm end mill**, not a 4mm bit.
- **Alternatives Considered**: Hardcoding `T4` for holes/drawer grooves and asking the user to manually swap collets—rejected because it risks plunging a 10mm tool into a 4mm drawer groove.

### Decision 2 — Strict Two-Phase ATC Tool Ordering
- **Chosen Approach**: Sort operations by **assigned tool phase first**, then by operation priority within each tool phase:
  1. **Phase 1 — 4mm Flat Router**: holes → drawer grooves → (if 4mm is the cut tool: linear/back grooves → cutouts → outer profiles).
  2. **Single ATC Tool Change** (omitted if no T6 operations exist).
  3. **Phase 2 — T6 (6mm Flat Router)**: linear/back grooves → cutouts → outer profiles.
  Apply this identical ordering to both the standard nesting generator and point-to-point/drill-unit output.
- **Why**: Current ordering sorts by operation category before tool number, causing 4mm drawer grooves and T6 linear grooves to interleave across parts and trigger repeated unnecessary tool changes.
- **Alternatives Considered**: Operation-first sorting (`holes → all grooves → cuts`)—rejected because mixing 4mm drawer grooves and T6 linear grooves wastes ATC time and violates your confirmed preference.

### Decision 3 — Gap-Driven Auto Cut-Bit Selection (`4.01` ↔ `6.01`)
- **Chosen Approach**: Introduce a clean cut-bit mode (`auto-from-gap` | `4mm` | `6mm`). When set to `auto-from-gap`, typing or selecting a gap near **`6.01` mm** (±0.05 mm tolerance) selects **T6 (6mm)**, while **`4.01` mm** (±0.05 mm) selects the machine's enabled **4mm** router. Syncing works bidirectionally when using the bit-diameter dropdown, and manual override always warns if `gap < bitDiameter`.
- **Why**: Prevents the common workshop mismatch where the operator changes the nesting gap to `6.01` expecting T6 to cut, only to export a program still running 4mm (or vice versa).
- **Alternatives Considered**: One-way dropdown only—rejected because manually typing `6.01` or `4.01` into the gap field currently fails to update the active ATC cut tool.

### Decision 4 — Dust-Hose Vacuum Piston Switching (Factory Files + Syntec E60 Findings)

**What we found in your 3 uploaded factory test files:**

| Factory Test File | Encoding / Size | Operations & Tool Sequence | `M06` / `G54` / `M30` | Dust / Vacuum M-Codes |
| :--- | :--- | :--- | :--- | :--- |
| **`001_F_18`** (front 18mm) | ASCII, 44 lines | `T1` → `G43H1` → `M03S18000` → cut `Z-0.10` → `G00 Z28.00` → `M05`; then `T3` (holes `Z7.00`); then `T2` (grooves `Z13.00`) | None | **None** |
| **`001_Z_18`** (back 18mm) | ASCII, 85 lines | `T4` (holes `Z4.20`) → `M05`; `T3` (holes `Z7.00`) → `M05`; `T2` (grooves `Z13.00`) → `M05`; `T1` (profiles `Z-0.10`) → `M05` | None | **None** |
| **`T型槽`** (`T___`, slot test) | GBK, 4,811 lines | Header `([平底]JD-8.00)`, `G54`, `S24000 M3`, plunge passes `Z-6.333` / `Z-12.667` / `Z-19.000`, retract `G00 Z10.000` | `G54`, `M30` (no `T` / `M06`) | **None** |

**What this proves + Syntec E60 web research:**
1. **Bare `T#` tool changes**: Your Syntec E60 executes ATC tool changes via bare `T#` + `G43 H#` + `M03 S18000` calling the OEM tool-change macro (no `M06` required). We will preserve that clean bare `T#` convention and avoid inserting any unverified signal/wait commands.
2. **Why no dust-hose M-codes appear in the test files**: On Syntec E60 / 60W-E / 6MA woodworking machines, pneumatic outputs (spindle dust-hood piston and 9-spindle drill-unit blast-gate piston) are **OEM-defined in the PLC ladder** rather than standardized across all Chinese factories. There are two real-world ways your machine operates them:
   - **Automatic via PLC / `T`-macro *(most common)***: Calling a main spindle tool (`T1`–`T20`) vs. a drill-bank tool (commonly `T11`–`T19` / `T21`–`T29` / `T101`–`T115`) automatically toggles the two solenoid valves inside the controller's ladder or macro—no M-code needed in the NC file.
   - **Explicit OEM M-code pairs *(only if exposed by the builder)***: Syntec OEMs commonly map auxiliary pneumatic gates to custom pairs such as `M50/M51`, `M60/M61`, `M15/M16`, `M08/M09`, or `M175/M176` via M-code macro parameters (`Pr3601`–`Pr3610` / PLC `Y` outputs).
3. **How to check the exact behavior on محمد القرناوي's Syntec E60 panel** (takes ~2 minutes):
   - Open **Diagnostics / PLC Monitor / I/O (`X`/`Y`)** on the controller while toggling the spindle dust hood vs. the 9-spindle drill unit (or running a drill-bank `T` number). Watch which **`Y`** solenoid outputs turn green.
   - If the pistons switch automatically when changing between a spindle `T#` and a drill-bank `T#`, keep the app on **Automatic via Syntec PLC**.
   - If the OEM gave separate M-codes (check **Parameter → M-Code Table** or the builder's **E60 PLC M-Code Sheet**), enter those exact codes under **Custom OEM M-Codes** in Machine Settings.
- **Chosen Approach**: Default to **Automatic via Syntec PLC** (zero unverified M-codes emitted), attach the 9-spindle drill-unit config to **محمد القرناوي (20-Tool)** with optional editable Open/Close M-code pairs for both the spindle hose piston and the drill-unit hose piston, plus an optional `G04` dwell before plunging. Keep global `M08/M09` hidden/off for Syntec ATC profiles so legacy coolant codes never interfere.
- **Alternatives Considered**: Guessing and hardcoding `M50/M51` or `M60/M61` by default—rejected because sending an unmapped or wrongly mapped M-code on a Syntec E60 can trigger a PLC alarm or fire an unrelated clamp/pin piston.

### Decision 5 — Note on Tool-Change Retract Differences vs. Factory Files
- **Chosen Approach**: Keep the existing safe retract (`G0 Z[parkZ]` → `M5` → `T#` → `G43 H#` → `M3 S[rpm]`), and make sure **no `M06`** and **no unverified wait/signal codes** are emitted.
- **Why**: The factory test files retract to `Z28.00` before `M05` and omit `G49` and `X/Y` return between tools. Avoiding unnecessary rapid trips to `Y3050` between tools is faster; retaining a safe clearance `Z` before `M5` keeps the spindle clear while swapping from 4mm to T6. Dry-running the first program in Single Block mode confirms `G43 H#` behavior on your exact macro.

---

## 4. Technical Architecture & Data Strategy

### System Architecture & Data Flow

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Operator Controls (UI Layer)                       │
│                                                                      │
│  ┌──────────────────────┐   ┌───────────────────┐   ┌─────────────┐  │
│  │ Nesting Controls     │   │ CNC Inspector     │   │ Machine     │  │
│  │ • Part Gap (4.01 /   │   │ • Cut-Bit Mode    │   │ Settings    │  │
│  │   6.01 mm)           │   │   Auto/4mm/T6     │   │ • 20-Tool / │  │
│  │ • Bit Preset Dropdwn │   │ • ATC Sequence    │   │   12-Tool   │  │
│  └──────────┬───────────┘   │   Strip (1 change)│   │ • 9-Drill   │  │
│             │               │ • Gap < Bit Warn  │   │ • Dust Hose │  │
│             │               └─────────┬─────────┘   │   Piston    │  │
└─────────────┼─────────────────────────┼─────────────┴──────┬──────┘  │
              ▼                         ▼                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│                   Tool Resolution & Rules Engine                     │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ Gap & Cut-Bit Resolver                                         │  │
│  │ • Holes & Drawer Grooves ──► Enabled 4mm Flat Router (T2 / T4) │  │
│  │ • Part Gap ≈ 6.01 / Force 6mm ──► T6 (6mm Flat Router)         │  │
│  │ • Part Gap ≈ 4.01 / Force 4mm ──► Enabled 4mm Flat Router      │  │
│  │ • Linear / Back Grooves ≥6mm ──► T6 (when flat & enabled)      │  │
│  │ • Safety Guard: flag when partClearance < resolvedBitDiameter  │  │
│  └──────────────────────────────┬─────────────────────────────────┘  │
└─────────────────────────────────┼────────────────────────────────────┘
                                  ▼
┌──────────────────────────────────────────────────────────────────────┐
│                  Two-Phase ATC Toolpath Sorter                       │
│                                                                      │
│   ┌─────────────────────────────────┐                                │
│   │ Phase 1 — All 4mm Operations    │                                │
│   │   Holes → Drawer Grooves        │                                │
│   │   (+ 4mm cuts if gap is 4.01)   │                                │
│   └────────────────┬────────────────┘                                │
│                    │  (1 bare T6 change, only if Phase 2 non-empty)  │
│                    ▼                                                 │
│   ┌─────────────────────────────────┐                                │
│   │ Phase 2 — All T6 (6mm) Ops      │                                │
│   │   Linear/Back Grooves →         │                                │
│   │   Cutouts → Outer Profiles      │                                │
│   └────────────────┬────────────────┘                                │
└────────────────────┼─────────────────────────────────────────────────┘
                     ▼
┌──────────────────────────────────────────────────────────────────────┐
│           Syntec E60 Post-Processor & Piston Injector                │
│                                                                      │
│  • Bare T# + G43 H# + M03 S# (no M06, no unverified wait signals)    │
│  • Dust-Hose Mode = "auto-plc" (default) ──► emit nothing            │
│  • Dust-Hose Mode = "custom-mcodes" ──► on Spindle ↔ Drill switch:   │
│      Close opposite hose M-code → Open active hose M-code → G04      │
│  • End program cleanly: Z retract → M05 → M30 (and reset hoses if    │
│    custom M-codes are configured)                                    │
└──────────────────────────────────────────────────────────────────────┘
```

### Data Model & State (Plain Terms)

- **ATC Tool Rack Catalog (12-Tool & 20-Tool Defaults + Saved-Profile Migration)**
  - **T6** changes from ball-nose to a **flat 6mm router/grooving bit** with production feed, plunge, and step-down defaults suitable for sheet cutting and linear grooving.
  - A lightweight normalization ensures existing saved profiles whose T6 is still the unmodified factory ball-nose default seamlessly upgrade to the flat 6mm definition without overwriting any custom user edits.
- **Cut-Bit Selection Mode (Job / Nesting Settings)**
  - New mode setting: `auto-from-gap` *(default)*, `force-4mm`, or `force-6mm`.
  - Existing `partClearance` (`4.01` / `6.01`) and `bitDiameter` (`4` / `6`) stay the single source of truth; the resolver derives the effective cut tool number from the active machine rack.
- **Dust-Hose Vacuum Piston Config (Attached to 9-Spindle Drill Unit Config)**
  - Stored per machine profile (persisted via the existing machine-profile storage mechanism):
    - Mode: `auto-plc` *(default)* or `custom-mcodes`
    - Spindle hose **Open** & **Close** M-code strings (empty by default)
    - Drill-unit hose **Open** & **Close** M-code strings (empty by default)
    - Optional valve dwell time in seconds (`0` = disabled)
  - **محمد القرناوي (20-Tool)** profile receives the 9-spindle drill-unit config initialized in `auto-plc` mode so it is ready to customize as soon as you inspect the controller.

### Interactive Component & State Mapping

- **Nesting Gap Input & Bit Preset Dropdown**
  - Typing `6.01` or `4.01` (within ±0.05 mm) while in `auto-from-gap` updates the resolved cut tool (`T6` vs. enabled `4mm`), re-runs toolpath grouping, and refreshes the tool-change count.
  - Picking `4mm` or `6mm` in the dropdown updates both `partClearance` (`4.01` / `6.01`) and the resolved cut tool together.
- **CNC Inspector Cut-Bit Mode Toggle & ATC Sequence Strip**
  - Switching `Auto` / `4mm` / `T6 (6mm)` immediately re-evaluates assignments and renders Phase 1 (4mm) → transition count (`0` or `1 ATC Change`) → Phase 2 (T6), plus a drill-unit phase indicator when the 9-spindle unit is active.
  - When `partClearance < resolvedCutTool.diameter`, renders the inline warning with quick-fix buttons (`Set Gap to 6.01 mm` or `Use 4mm`).
- **Machine Settings — 9-Spindle Drill Unit & Dust-Hose Pistons**
  - Toggling between **Automatic via Syntec PLC** and **Custom OEM M-Codes** shows/hides the editable M-code fields and dwell input.
  - Validates M-code formatting (e.g., `M50`, `M51`) so typos or blank fields cannot silently produce broken NC lines.

### Key Generation Sequences

1. **Standard Routing Only (No Drill Unit Engaged)**
   - **6.01 mm gap**: `Phase 1: 4mm (T2/T4) [Holes → Drawer Grooves]` → **1 bare `T6` change** → `Phase 2: T6 (6mm) [Linear/Back Grooves → Cutouts → Profiles]` → `M05` → `M30`.
   - **4.01 mm gap**: `Phase 1: 4mm (T2/T4) [Holes → Drawer Grooves → Linear/Back Grooves → Cutouts → Profiles]` → **0 tool changes** → `M05` → `M30`.
2. **With 9-Spindle Drill Unit Engaged (`custom-mcodes` enabled)**
   - Entering the drill-unit phase emits **Close Spindle Hose M-code** → **Open Drill-Unit Hose M-code** → optional `G04` dwell before the first drill plunge.
   - Returning to the main spindle (`4mm` or `T6`) emits **Close Drill-Unit Hose M-code** → **Open Spindle Hose M-code** → optional `G04` dwell before `M03`.
   - In **`auto-plc` mode (default)**, none of those M-codes are emitted—the Syntec E60 PLC/macro handles valve switching automatically on tool change.
