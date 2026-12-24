/**
 * Persisted layout preferences for CNC Output workspace bars.
 * Stored in localStorage independently of project data so toggling bars
 * never marks the project dirty or pollutes Undo history.
 */
export interface CncLayoutPrefs {
  topRibbon: boolean;
  leftTree: boolean;
  rightInspector: boolean;
  bottomPanel: boolean;
  cutBannerExpanded: boolean;
  leftWidth?: number;
  rightWidth?: number;
}

export const CNC_LAYOUT_STORAGE_KEY = "cnc_output_layout_v2";

export const DEFAULT_CNC_LEFT_WIDTH = 316;
export const DEFAULT_CNC_RIGHT_WIDTH = 376;

export const DEFAULT_CNC_LAYOUT_PREFS: CncLayoutPrefs = {
  topRibbon: false,
  leftTree: false,
  rightInspector: false,
  bottomPanel: false,
  cutBannerExpanded: false,
  leftWidth: DEFAULT_CNC_LEFT_WIDTH,
  rightWidth: DEFAULT_CNC_RIGHT_WIDTH,
};

export function loadCncLayoutPrefs(): CncLayoutPrefs {
  if (typeof window === "undefined") return DEFAULT_CNC_LAYOUT_PREFS;
  try {
    const raw = window.localStorage.getItem(CNC_LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_CNC_LAYOUT_PREFS;
    const parsedUnknown: unknown = JSON.parse(raw);
    if (!parsedUnknown || typeof parsedUnknown !== "object" || Array.isArray(parsedUnknown)) {
      return DEFAULT_CNC_LAYOUT_PREFS;
    }
    const parsed = parsedUnknown as Partial<CncLayoutPrefs>;
    return {
      topRibbon: typeof parsed.topRibbon === "boolean" ? parsed.topRibbon : DEFAULT_CNC_LAYOUT_PREFS.topRibbon,
      leftTree: typeof parsed.leftTree === "boolean" ? parsed.leftTree : DEFAULT_CNC_LAYOUT_PREFS.leftTree,
      rightInspector: typeof parsed.rightInspector === "boolean" ? parsed.rightInspector : DEFAULT_CNC_LAYOUT_PREFS.rightInspector,
      bottomPanel: typeof parsed.bottomPanel === "boolean" ? parsed.bottomPanel : DEFAULT_CNC_LAYOUT_PREFS.bottomPanel,
      cutBannerExpanded:
        typeof parsed.cutBannerExpanded === "boolean" ? parsed.cutBannerExpanded : DEFAULT_CNC_LAYOUT_PREFS.cutBannerExpanded,
      leftWidth: typeof parsed.leftWidth === "number" && parsed.leftWidth >= 240 && parsed.leftWidth <= 520
        ? parsed.leftWidth
        : DEFAULT_CNC_LEFT_WIDTH,
      rightWidth: typeof parsed.rightWidth === "number" && parsed.rightWidth >= 290 && parsed.rightWidth <= 560
        ? parsed.rightWidth
        : DEFAULT_CNC_RIGHT_WIDTH,
    };
  } catch {
    return DEFAULT_CNC_LAYOUT_PREFS;
  }
}

export function saveCncLayoutPrefs(prefs: CncLayoutPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CNC_LAYOUT_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota/privacy mode errors silently.
  }
}

export function shouldIgnoreCncLayoutShortcut(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (target.isContentEditable) return true;
  return false;
}
