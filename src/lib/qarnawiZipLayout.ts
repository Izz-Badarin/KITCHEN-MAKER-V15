import type { PartMaterial, Settings } from "../types";

/** Stable method ID for محمد القرناوي (matches polyboard.ts & nesting.ts). */
export const QARNAWI_CNC_ZIP_METHOD_ID = "method-mohammad-qarnawi";

/** Material subfolders used in محمد القرناوي CNC ZIP exports. */
export const QARNAWI_ZIP_MATERIAL_FOLDERS: Record<PartMaterial, string> = {
  plywood: "polybords",
  back: "vanner back",
  mdf: "MDF",
  glass: "glass",
};

/** Threshold above which a material's sheets split into batch range subfolders. */
export const QARNAWI_ZIP_BATCH_THRESHOLD = 20;

/** Returns true strictly when the active manufacturing method is محمد القرناوي. */
export function isQarnawiMethod(S: Pick<Settings, "activeMethodId">): boolean {
  return S.activeMethodId === QARNAWI_CNC_ZIP_METHOD_ID;
}

/**
 * Batch range folder label for 1-based sheet number:
 * 1..9 -> "1-9", 10..19 -> "10-19", 20..29 -> "20-29", 30..39 -> "30-39", ...
 */
export function qarnawiBatchRangeLabel(sheetNumber1Based: number): string {
  const n = Math.max(1, Math.floor(sheetNumber1Based));
  if (n <= 9) return "1-9";
  const start = Math.floor(n / 10) * 10;
  return `${start}-${start + 9}`;
}

/** Count total exported sheets per material category. */
export function countSheetsByMaterial(
  sheets: ReadonlyArray<{ material: PartMaterial }>,
): Record<PartMaterial, number> {
  const counts: Record<PartMaterial, number> = { plywood: 0, back: 0, mdf: 0, glass: 0 };
  for (const s of sheets) {
    counts[s.material] = (counts[s.material] ?? 0) + 1;
  }
  return counts;
}

/**
 * Build the archive path for one CNC sheet file under محمد القرناوي:
 * - Always inside its material folder (`polybords`, `vanner back`, or `MDF`).
 * - When that material has strictly > 20 sheets total, nests inside
 *   `<folder> 1-9/`, `<folder> 10-19/`, `<folder> 20-29/`, ...
 */
export function buildQarnawiCncArchivePath(
  material: PartMaterial,
  materialSheetNumber1Based: number,
  totalMaterialSheets: number,
  filename: string,
): string {
  const folder = QARNAWI_ZIP_MATERIAL_FOLDERS[material] ?? "polybords";
  const cleanLeaf = filename.replace(/[\\/]+/g, "_");
  if (totalMaterialSheets > QARNAWI_ZIP_BATCH_THRESHOLD) {
    return `${folder}/${folder} ${qarnawiBatchRangeLabel(materialSheetNumber1Based)}/${cleanLeaf}`;
  }
  return `${folder}/${cleanLeaf}`;
}
