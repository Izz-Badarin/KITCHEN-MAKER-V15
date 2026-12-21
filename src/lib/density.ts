import { useEffect, useState } from "react";

export type UiDensity = "comfortable" | "compact";

const DENSITY_STORAGE_KEY = "cnc-ui-density";
const DENSITY_EVENT = "cnc-density-change";
const GUIDED_STORAGE_KEY = "cnc-guided-mode";
const GUIDED_EVENT = "cnc-guided-mode-change";

export function getUiDensity(): UiDensity {
  if (typeof window === "undefined") return "comfortable";
  try {
    const saved = localStorage.getItem(DENSITY_STORAGE_KEY);
    if (saved === "compact") return "compact";
  } catch {
    // ignore storage failures
  }
  return "comfortable";
}

export function applyUiDensityToDom(density: UiDensity): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.density = density;
}

export function setUiDensity(density: UiDensity): void {
  applyUiDensityToDom(density);
  try {
    localStorage.setItem(DENSITY_STORAGE_KEY, density);
  } catch {
    // ignore storage failures
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DENSITY_EVENT, { detail: density }));
  }
}

export function toggleUiDensity(): UiDensity {
  const next: UiDensity = getUiDensity() === "comfortable" ? "compact" : "comfortable";
  setUiDensity(next);
  return next;
}

export function useUiDensity(): UiDensity {
  const [density, setDensityState] = useState<UiDensity>(() => {
    const d = getUiDensity();
    applyUiDensityToDom(d);
    return d;
  });

  useEffect(() => {
    applyUiDensityToDom(getUiDensity());
    const sync = () => setDensityState(getUiDensity());
    window.addEventListener(DENSITY_EVENT, sync);
    return () => window.removeEventListener(DENSITY_EVENT, sync);
  }, []);

  return density;
}

export function getGuidedModeDefault(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(GUIDED_STORAGE_KEY);
    if (raw === "true") return true;
    if (raw === "false") return false;
  } catch {
    // ignore
  }
  return false;
}

export function setGuidedModePref(enabled: boolean): void {
  try {
    localStorage.setItem(GUIDED_STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    // ignore
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(GUIDED_EVENT, { detail: enabled }));
  }
}

export function useGuidedMode(): [boolean, (next: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(() => getGuidedModeDefault());

  useEffect(() => {
    const sync = () => setEnabled(getGuidedModeDefault());
    window.addEventListener(GUIDED_EVENT, sync);
    return () => window.removeEventListener(GUIDED_EVENT, sync);
  }, []);

  const update = (next: boolean) => {
    setEnabled(next);
    setGuidedModePref(next);
  };

  return [enabled, update];
}
