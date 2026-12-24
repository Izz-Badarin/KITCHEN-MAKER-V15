/**
 * Shared CSV serialization with spreadsheet formula-injection protection.
 * Prefixes values that start with `=`, `+`, `-`, `@`, tab, or CR (unless they
 * are plain numeric literals like `-12.5`) with a single quote so Excel,
 * LibreOffice Calc, and Google Sheets treat them strictly as text.
 */
const FORMULA_PREFIX = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

export function sanitizeCsvValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const str = String(value);
  if (str.length > 0 && FORMULA_PREFIX.test(str) && !PLAIN_NUMBER.test(str.trim())) {
    return `'${str}`;
  }
  return str;
}

export function csvCell(value: string | number | null | undefined): string {
  return `"${sanitizeCsvValue(value).replace(/"/g, '""')}"`;
}

export function toCsv(rows: (string | number | null | undefined)[][], lineEnding: "\r\n" | "\n" = "\r\n"): string {
  return rows.map((row) => row.map(csvCell).join(",")).join(lineEnding);
}
