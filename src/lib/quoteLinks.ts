/**
 * Local registry of issued client quote approval links so users can track,
 * copy, filter expired links, and revoke active links across page reloads.
 */

export interface StoredQuoteLink {
  token: string;
  url: string;
  projectName: string;
  revisionLabel: string;
  clientName?: string;
  currency: string;
  grandTotal: number;
  expiresAtMs: number;
  createdAtMs: number;
  revoked: boolean;
}

const KEY = "cnc-quote-links-v1";
const MAX_LINKS = 40;

export function listStoredQuoteLinks(): StoredQuoteLink[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredQuoteLink =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as StoredQuoteLink).token === "string" &&
        typeof (item as StoredQuoteLink).url === "string" &&
        typeof (item as StoredQuoteLink).expiresAtMs === "number" &&
        Number.isFinite((item as StoredQuoteLink).expiresAtMs),
    );
  } catch {
    return [];
  }
}

function saveAll(links: StoredQuoteLink[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(links.slice(0, MAX_LINKS)));
  } catch (err) {
    console.warn("[quoteLinks] failed saving link registry", err);
  }
}

export function recordStoredQuoteLink(link: StoredQuoteLink): StoredQuoteLink[] {
  const next = [link, ...listStoredQuoteLinks().filter((l) => l.token !== link.token)].slice(0, MAX_LINKS);
  saveAll(next);
  return next;
}

export function markStoredQuoteLinkRevoked(token: string): StoredQuoteLink[] {
  const next = listStoredQuoteLinks().map((l) => (l.token === token ? { ...l, revoked: true } : l));
  saveAll(next);
  return next;
}

export function removeStoredQuoteLink(token: string): StoredQuoteLink[] {
  const next = listStoredQuoteLinks().filter((l) => l.token !== token);
  saveAll(next);
  return next;
}
