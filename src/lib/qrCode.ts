import qrcode from "qrcode-generator";

/**
 * Generate a standards-compliant offline SVG QR code (ISO/IEC 18004, byte mode, ECC level L).
 * Falls back gracefully to a shorter truncated payload if input exceeds QR capacity.
 */
export function buildQrSvgString(rawPayload: string, size = 48, quietZoneModules = 2): string {
  const clean = (rawPayload || "PART").trim() || "PART";
  const safePayload = clean.length > 180 ? clean.slice(0, 180) : clean;
  const qr = qrcode(0, "L");
  qr.addData(safePayload, "Byte");
  qr.make();

  const count = qr.getModuleCount();
  const total = count + quietZoneModules * 2;
  let path = "";
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) {
        path += `M${c + quietZoneModules},${r + quietZoneModules}h1v1h-1z`;
      }
    }
  }
  const px = Math.max(18, Math.round(size * 10) / 10);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${path}" fill="#0f172a"/></svg>`;
}

/**
 * Compute QR dark-cell matrix for React SVG rendering (zero network, scannable by phones/scanners).
 */
export function buildQrMatrix(rawPayload: string): { size: number; rects: Array<{ x: number; y: number }> } {
  const clean = (rawPayload || "PART").trim() || "PART";
  const safePayload = clean.length > 180 ? clean.slice(0, 180) : clean;
  const qr = qrcode(0, "L");
  qr.addData(safePayload, "Byte");
  qr.make();

  const count = qr.getModuleCount();
  const rects: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) rects.push({ x: c, y: r });
    }
  }
  return { size: count, rects };
}
