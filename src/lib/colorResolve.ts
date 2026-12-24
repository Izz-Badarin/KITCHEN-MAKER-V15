import type { Cabinet, DoorSpec, PanelOverride, PlywoodMaterial, Settings } from "../types";
import { findCabinetFinishPreset } from "./cabinetFinishes";
import { plyMaterialById, plyMaterialsOf } from "./defaults";

export type ResolvedColorSource = "panel-override" | "cabinet-finish" | "cabinet-material" | "settings-global" | "library";

export interface ResolvedSurfaceAppearance {
  color: string;
  opacity: number;
  solid: boolean;
  grainRot: 0 | 90;
  source: ResolvedColorSource;
  finish?: DoorSpec["finish"];
}

export function normalizeHexColor(value: string | undefined | null, fallback = "#c29b6c"): string {
  const raw = String(value ?? "").trim();
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(raw)) {
    const r = raw[1];
    const g = raw[2];
    const b = raw[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback.toLowerCase();
}

function clampOpacity(value: number | undefined): number {
  return Math.min(1, Math.max(0.05, Number.isFinite(value) ? (value as number) : 1));
}

/**
 * Single source of truth for 3D panel color & finish precedence:
 * 1. Individual panel override (ov.matId or ov.finish)
 * 2. Cabinet finish color (roomFinishColor / plan.finishColor respecting scope)
 * 3. Explicit cabinet material (cab.matId) when different from global default
 * 4. Settings global color (colorPlywood / colorMdf / colorBack / colorKick)
 * 5. Starter material library color fallback
 */
export function resolvePanelAppearance(
  cab: Cabinet,
  settings: Settings,
  panelKey: string | undefined,
  role: "carcass" | "front" | "back" | "kick" | "drawer" = "carcass",
): ResolvedSurfaceAppearance {
  const lib = plyMaterialsOf(settings);
  const ov: PanelOverride | undefined = panelKey ? cab.panelOverrides?.[panelKey] : undefined;
  const cabFinishRaw = cab.roomFinishColor ?? cab.plan?.finishColor;
  const hasCabFinish = typeof cabFinishRaw === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(cabFinishRaw.trim());
  const cabFinishHex = hasCabFinish ? normalizeHexColor(cabFinishRaw) : null;
  const cabFinishScope = cab.roomFinishScope ?? "all";
  const cabPreset = cabFinishHex ? findCabinetFinishPreset(cabFinishHex) : undefined;

  const basePly: PlywoodMaterial = cab.matId && lib.some((m) => m.id === cab.matId)
    ? plyMaterialById(settings, cab.matId)
    : plyMaterialById(settings, settings.defaultPlyId);

  // 1. Individual panel override wins over everything else.
  if (ov?.matId) {
    const ovPly = plyMaterialById(settings, ov.matId);
    return {
      color: normalizeHexColor(ovPly.color, settings.colorPlywood),
      opacity: clampOpacity(ovPly.opacity),
      solid: !!ovPly.solid,
      grainRot: ovPly.grainRot === 90 ? 90 : 0,
      source: "panel-override",
    };
  }
  if (ov?.finish === "white") {
    return {
      color: normalizeHexColor(settings.colorMdf, "#f2f1ed"),
      opacity: clampOpacity(settings.opacityMdf),
      solid: true,
      grainRot: 0,
      source: "panel-override",
      finish: "white",
    };
  }
  if (ov?.finish === "oak") {
    return {
      color: normalizeHexColor("#a9805a"),
      opacity: clampOpacity(settings.opacityMdf),
      solid: false,
      grainRot: 0,
      source: "panel-override",
      finish: "oak",
    };
  }

  // 2. Cabinet-level room/edit finish color.
  if (cabFinishHex) {
    const appliesToRole =
      cabFinishScope === "all" ||
      (cabFinishScope === "fronts" && role === "front");
    if (appliesToRole) {
      const solid = cabPreset ? !cabPreset.woodGrain : role === "front";
      return {
        color: cabFinishHex,
        opacity: clampOpacity(role === "front" ? settings.opacityMdf : role === "back" ? settings.opacityBack : role === "kick" ? settings.opacityKick : settings.opacityPlywood),
        solid,
        grainRot: basePly.grainRot === 90 ? 90 : 0,
        source: "cabinet-finish",
        finish: cabPreset?.mdfFinish,
      };
    }
  }

  // Role defaults for backs, kicks, and fronts.
  if (role === "front") {
    const mdfHex = normalizeHexColor(settings.colorMdf, "#d6cfc3");
    const mdfPreset = findCabinetFinishPreset(mdfHex);
    return {
      color: mdfHex,
      opacity: clampOpacity(settings.opacityMdf),
      solid: mdfPreset ? !mdfPreset.woodGrain : true,
      grainRot: 0,
      source: "settings-global",
      finish: settings.mdfFinish,
    };
  }
  if (role === "back") {
    return {
      color: normalizeHexColor(settings.colorBack, "#9a8268"),
      opacity: clampOpacity(settings.opacityBack),
      solid: true,
      grainRot: 0,
      source: "settings-global",
    };
  }
  if (role === "kick") {
    return {
      color: normalizeHexColor(settings.colorKick, "#b28a5d"),
      opacity: clampOpacity(settings.opacityKick),
      solid: true,
      grainRot: 0,
      source: "settings-global",
    };
  }

  // 3. Explicit cabinet material override (different from global default).
  if (cab.matId && cab.matId !== settings.defaultPlyId && lib.some((m) => m.id === cab.matId)) {
    return {
      color: normalizeHexColor(basePly.color, settings.colorPlywood),
      opacity: clampOpacity(basePly.opacity),
      solid: !!basePly.solid,
      grainRot: basePly.grainRot === 90 ? 90 : 0,
      source: "cabinet-material",
    };
  }

  // 4. Global Settings plywood color & opacity (synced with default library material).
  if (settings.colorPlywood) {
    return {
      color: normalizeHexColor(settings.colorPlywood, basePly.color),
      opacity: clampOpacity(settings.opacityPlywood),
      solid: !!basePly.solid,
      grainRot: basePly.grainRot === 90 ? 90 : 0,
      source: "settings-global",
    };
  }

  // 5. Fallback to starter library.
  return {
    color: normalizeHexColor(basePly.color, "#c29b6c"),
    opacity: clampOpacity(basePly.opacity),
    solid: !!basePly.solid,
    grainRot: basePly.grainRot === 90 ? 90 : 0,
    source: "library",
  };
}

/** Deterministic signature so 3D viewports know immediately when any color/material changed. */
export function appearanceSignature(settings: Settings, cabinets: Cabinet[], roomColorMode?: string): string {
  const libSig = plyMaterialsOf(settings)
    .map((m) => `${m.id}:${normalizeHexColor(m.color)}:${m.solid ? 1 : 0}:${m.opacity ?? 1}:${m.grainRot ?? 0}`)
    .join("|");
  const cabSig = cabinets
    .map((c) => {
      const ovSig = Object.entries(c.panelOverrides ?? {})
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}=${v?.matId ?? ""}:${v?.finish ?? ""}`)
        .join(",");
      return `${c.id}:${c.matId ?? ""}:${c.roomFinishColor ?? ""}:${c.roomFinishScope ?? ""}:${c.handleStyle ?? ""}:${c.handleFinish ?? ""}:${c.plan?.finishColor ?? ""}:${ovSig}`;
    })
    .join(";");
  return [
    roomColorMode ?? "",
    settings.defaultPlyId,
    normalizeHexColor(settings.colorPlywood),
    normalizeHexColor(settings.colorMdf),
    normalizeHexColor(settings.colorBack),
    normalizeHexColor(settings.colorKick),
    settings.mdfFinish,
    settings.opacityPlywood ?? 1,
    settings.opacityMdf ?? 1,
    settings.opacityBack ?? 1,
    settings.opacityKick ?? 1,
    settings.glassColor ?? "",
    settings.glassOpacity ?? 0.32,
    settings.frameColor ?? "",
    libSig,
    cabSig,
  ].join("~");
}
