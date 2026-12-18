import type { Cabinet, RoomConfig, RoomOpeningKind } from "../../types";

export type RoomTool = "select" | "draw-wall" | "place-door" | "place-window" | "place-archway" | "measure";
export type RoomViewMode = "2d" | "3d" | "split";
export type RoomLeftTab = "room" | "openings" | "cabinets" | "materials";

export type RoomSelection =
  | { kind: "none" }
  | { kind: "cabinet"; id: string }
  | { kind: "wall"; id: string }
  | { kind: "opening"; id: string; wallId: string };

export interface RoomHistorySnapshot {
  room: RoomConfig;
  cabinets: Cabinet[];
  label: string;
}

export interface RoomCursorReadout {
  x: number;
  z: number;
  hint?: string;
}

import {
  CABINET_FINISH_PRESETS,
  COUNTERTOP_FINISH_PRESETS as SHARED_COUNTERTOP_PRESETS,
} from "../../lib/cabinetFinishes";

export interface CountertopFinishPreset {
  name: string;
  color: string;
}

export const COUNTERTOP_FINISH_PRESETS: CountertopFinishPreset[] = SHARED_COUNTERTOP_PRESETS.map((p) => ({
  name: p.name,
  color: p.color,
}));

export const CABINET_FINISH_SWATCHES: { name: string; color: string | null }[] = [
  { name: "Default", color: null },
  ...CABINET_FINISH_PRESETS.map((p) => ({ name: p.name, color: p.color })),
];

export const ROOM_APPLIANCE_PRESET_IDS = new Set([
  "base-sink",
  "base-cooktop",
  "tall-oven-microwave",
  "tall-fridge",
]);

export function openingDefaultLabel(kind: RoomOpeningKind): string {
  return kind === "window" ? "Window" : kind === "archway" ? "Archway" : "Door";
}
