import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { allPartsMerged, partToggleId } from "../src/lib/model";
import {
  assignCabinetsToGroupWithNames,
  formatPartCabLabel,
  nextGroupCabinetName,
  renameGroupPrefixOnCabinets,
  renumberCabinetsInGroup,
  stripGroupPrefix,
} from "../src/lib/cabinetGroups";
import { canonicalNestableParts } from "../src/lib/nesting";
import type { CabinetGroup } from "../src/types";

const S = { ...DEFAULT_SETTINGS };
const groups: CabinetGroup[] = [
  { id: "g1", name: "Group 1", order: 0 },
  { id: "g2", name: "Kitchen Island", order: 1 },
];

// 1) Assigning into groups starts counting from 1 independently per group & type
let cabs = [
  makeCabinet("custom", 600, 720, 560, "Custom-01", S),
  makeCabinet("custom", 600, 720, 560, "Custom-02", S),
  makeCabinet("base", 700, 720, 560, "Base-01", S),
  makeCabinet("custom", 500, 720, 560, "Custom-03", S),
];

cabs = assignCabinetsToGroupWithNames(cabs, [cabs[0].id, cabs[1].id, cabs[2].id], "g1", groups);
assert.equal(cabs[0].name, "Group 1 - Custom Cab 1");
assert.equal(cabs[1].name, "Group 1 - Custom Cab 2");
assert.equal(cabs[2].name, "Group 1 - Base 1");

cabs = assignCabinetsToGroupWithNames(cabs, [cabs[3].id], "g2", groups);
assert.equal(cabs[3].name, "Kitchen Island - Custom Cab 1");
console.log("PASS 1: per-group numbering starts from 1 per group and cabinet type");

// 2) Moving between groups replaces (never stacks) the prefix & counts from 1 in destination
cabs = assignCabinetsToGroupWithNames(cabs, [cabs[1].id], "g2", groups);
assert.equal(cabs[1].name, "Kitchen Island - Custom Cab 2");
assert.equal(cabs[1].groupId, "g2");
console.log("PASS 2: moving between groups replaces prefix without stacking");

// 3) Moving to Ungrouped strips prefix cleanly
cabs = assignCabinetsToGroupWithNames(cabs, [cabs[1].id], null, groups);
assert.equal(cabs[1].name, "Custom Cab 2");
assert.equal(cabs[1].groupId, null);
assert.equal(stripGroupPrefix("Kitchen Island - Base 3", groups), "Base 3");
console.log("PASS 3: moving to Ungrouped strips group prefix cleanly");

// 4) formatPartCabLabel avoids double prefixing
assert.equal(formatPartCabLabel({ cabName: "Group 1 - Custom Cab 1", groupName: "Group 1" }), "Group 1 - Custom Cab 1");
assert.equal(formatPartCabLabel({ cabName: "Pantry", groupName: "Group 1" }), "[Group 1] Pantry");
console.log("PASS 4: formatPartCabLabel prevents duplicate prefixes");

// 5) Renaming a group updates grouped names but keeps custom names, and preserves skipNest IDs
const beforeParts = allPartsMerged(cabs, S);
const g1FirstParts = beforeParts.filter((p) => p.cabId === cabs[0].id);
const skipNest: Record<string, boolean> = {};
for (const p of g1FirstParts) skipNest[partToggleId(p)] = true;
const expectedExcludedPieces = g1FirstParts.reduce((a, p) => a + p.qty, 0);

const customCab = { ...cabs[2], name: "Corner Sink Special" };
cabs = [cabs[0], cabs[1], customCab, cabs[3]];
cabs = renameGroupPrefixOnCabinets(cabs, "g1", "Group 1", "Master Wardrobe");
assert.equal(cabs[0].name, "Master Wardrobe - Custom Cab 1");
assert.equal(cabs[2].name, "Corner Sink Special", "Manual custom cabinet name should remain intact on group rename");

const afterParts = allPartsMerged(cabs, S, undefined, undefined, undefined, skipNest);
const excluded = canonicalNestableParts(afterParts).filter((p) => p.skipNest);
const excludedPieces = excluded.reduce((a, p) => a + p.qty, 0);
assert.equal(excludedPieces, expectedExcludedPieces, "skipNest must survive cabinet renaming unchanged");
console.log(`PASS 5: group rename updates prefix, preserves custom names & ${excludedPieces} excluded pieces`);

// 6) nextGroupCabinetName fills the lowest free number starting from 1
const nextName = nextGroupCabinetName("Group 1", "custom", [
  { id: "a", name: "Group 1 - Custom Cab 1" },
  { id: "b", name: "Group 1 - Custom Cab 3" },
]);
assert.equal(nextName, "Group 1 - Custom Cab 2");

// 7) renumberCabinetsInGroup resets numbering from 1 cleanly
const renamedGroups = [{ id: "g1", name: "Master Wardrobe", order: 0 }, groups[1]];
const renumbered = renumberCabinetsInGroup(cabs, "g1", renamedGroups);
assert.equal(renumbered.count, 2);
assert.equal(renumbered.cabinets[0].name, "Master Wardrobe - Custom Cab 1");
assert.equal(renumbered.cabinets[2].name, "Master Wardrobe - Base 1");
console.log("PASS 6 & 7: lowest free number & group renumber work cleanly");

console.log("ALL GROUP NAMING & EXCLUDED PARTS CHECKS PASSED");
