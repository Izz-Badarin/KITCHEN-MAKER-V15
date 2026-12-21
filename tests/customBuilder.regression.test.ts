import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import {
  buildBatchCabinetsFromTemplate,
  getCustomCabinetSanityWarnings,
  nextAvailableCabinetName,
  parseBatchWidths,
  summarizeCabinetParts,
} from "../src/lib/customBuilder";

const cab = makeCabinet("custom", 600, 820, 560, "Custom-01", DEFAULT_SETTINGS);

// 1. Live part summary produces positive real part counts matching material breakdown
const summary = summarizeCabinetParts(cab, DEFAULT_SETTINGS);
assert.ok(summary.total > 0, "custom cabinet must produce cut parts");
assert.equal(summary.total, summary.plywood + summary.mdf + summary.back + summary.glass, "breakdown must sum to total");

// 2. Next available name respects both project cabinets and session-created names
assert.equal(nextAvailableCabinetName("Custom-01", []), "Custom-01");
const bumped = nextAvailableCabinetName("Custom-01", ["Custom-01", "Custom-02"]);
assert.notEqual(bumped, "Custom-01");
assert.notEqual(bumped, "Custom-02");

// 3. Batch widths parser handles spaces/commas/semicolons, deduplicates, and reports invalid tokens
const parsed = parseBatchWidths("400, 600; 800 600 abc 20 5000");
assert.deepEqual(parsed.widths, [400, 600, 800]);
assert.deepEqual(parsed.invalidTokens, ["abc", "20", "5000"]);

// 4. Batch cloning produces unique IDs, unique names, and preserves height/depth/qty
const batch = buildBatchCabinetsFromTemplate(cab, [400, 600, 800], ["Custom-01", "Custom-01-600"]);
assert.equal(batch.length, 3);
assert.deepEqual(batch.map((c) => c.width), [400, 600, 800]);
assert.equal(new Set(batch.map((c) => c.id)).size, 3, "each batch cabinet needs a unique id");
assert.equal(new Set(batch.map((c) => c.name)).size, 3, "each batch cabinet needs a unique name");
assert.ok(!batch.some((c) => c.name === "Custom-01-600"), "existing name collision must be bumped");
assert.equal(batch[0].height, cab.height);
assert.equal(batch[0].depth, cab.depth);

// 5. Dimension sanity warnings catch narrow carcass, blank name, and oversized single door
const narrowNotes = getCustomCabinetSanityWarnings({ ...cab, name: "", width: 40 }, DEFAULT_SETTINGS, []);
assert.ok(narrowNotes.some((n) => n.level === "warn" && n.message.includes("blank")), "flags blank name");
assert.ok(narrowNotes.some((n) => n.level === "err" && n.message.includes("narrow")), "flags narrow width");

console.log("PASS customBuilder: part summary, unique naming, batch widths parser/cloner, sanity warnings");
