/**
 * Defensive sanitizer for generated orthographic SVG markup before rendering
 * inside a container via innerHTML. Removes active elements, inline event
 * handlers, and unsafe URL schemes while preserving geometry, text, and styles.
 */
const DANGEROUS_ELEMENTS = ["script", "foreignObject", "iframe", "object", "embed", "audio", "video"];
const UNSAFE_SCHEME = /^\s*(?:javascript|vbscript|file):/i;
const UNSAFE_DATA = /^\s*data:(?!image\/(?:png|jpeg|jpg|gif|webp|svg\+xml);base64,)/i;

export function sanitizeSvgMarkup(rawSvg: string): string {
  if (!rawSvg || typeof rawSvg !== "string") return "";
  if (typeof DOMParser === "undefined") {
    return rawSvg
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  }
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawSvg, "image/svg+xml");
    if (doc.querySelector("parsererror")) {
      return rawSvg.replace(/<script[\s\S]*?<\/script>/gi, "");
    }
    for (const tag of DANGEROUS_ELEMENTS) {
      doc.querySelectorAll(tag).forEach((el) => el.remove());
    }
    const walker = doc.createTreeWalker(doc.documentElement, NodeFilter.SHOW_ELEMENT);
    let node: Node | null = doc.documentElement;
    while (node) {
      const el = node as Element;
      const attrs = Array.from(el.attributes);
      for (const attr of attrs) {
        const name = attr.name.toLowerCase();
        const val = attr.value;
        if (name.startsWith("on")) {
          el.removeAttribute(attr.name);
        } else if (name === "href" || name === "xlink:href" || name === "src") {
          if (UNSAFE_SCHEME.test(val) || UNSAFE_DATA.test(val)) {
            el.removeAttribute(attr.name);
          }
        }
      }
      node = walker.nextNode();
    }
    return new XMLSerializer().serializeToString(doc.documentElement);
  } catch {
    return "";
  }
}
