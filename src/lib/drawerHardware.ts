import type { DrawerSpec, Settings } from "../types";
import { profileSignature, resolveDrawerProfile } from "./defaults";

/** Assign a live hardware profile and retain a recovery copy in case it is removed. */
export function assignDrawerProfile(id: string, settings: Settings): Pick<DrawerSpec, "profileId" | "profileSnapshot" | "pinnedProfileId" | "pinnedProfileSig"> {
  if (!id) return { profileId: undefined, profileSnapshot: undefined, pinnedProfileId: undefined, pinnedProfileSig: undefined };
  const profile = resolveDrawerProfile(id, settings);
  const snapshot = JSON.parse(JSON.stringify(profile));
  snapshot.boxBackDeduct = profile.boxBackDeduct ?? settings.drawerBoxBackDeduct;
  snapshot.boxDepthFix = profile.boxDepthFix ?? settings.drawerBoxDepthFix;
  return { profileId: profile.id, profileSnapshot: snapshot, pinnedProfileId: profile.id, pinnedProfileSig: profileSignature(profile) };
}

/** Determine whether a drawer in a stack currently uses the kitchen "Last Drawer" hole-offset rule. */
export function isLastDrawerSelected(drawers: Pick<DrawerSpec, "isLastDrawer">[], index: number): boolean {
  const d = drawers[index];
  if (!d) return false;
  return d.isLastDrawer !== undefined ? d.isLastDrawer === true : index === drawers.length - 1;
}

/** Toggle a single drawer's explicit Last Drawer rule flag and clear any stale manual yOffset override. */
export function toggleDrawerLastRule(drawers: DrawerSpec[], id: string): DrawerSpec[] {
  return drawers.map((drawer, idx) => {
    if (drawer.id !== id) return drawer;
    const cur = isLastDrawerSelected(drawers, idx);
    return { ...drawer, isLastDrawer: !cur, yOffset: undefined };
  });
}
