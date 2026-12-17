import assert from "node:assert/strict";
import { createUser, ensureActiveUser, getActiveUserId, IZZAT_USER_NAME, listUsers, QARNAWI_USER_NAME, setActiveUserId, userStorageKey } from "../src/lib/users";
import { IZZAT_MACHINE_PROFILE_ID, QARNAWI_MACHINE_PROFILE_ID } from "../src/lib/atcTools";
import { IZZAT_METHOD_ID, QARNAWI_METHOD_ID } from "../src/lib/polyboard";
import { listBackups, rotateBackups } from "../src/lib/storage";

const values = new Map<string, string>();
const storage = {
  get length() { return values.size; },
  clear() { values.clear(); },
  getItem(key: string) { return values.get(key) ?? null; },
  key(index: number) { return [...values.keys()][index] ?? null; },
  removeItem(key: string) { values.delete(key); },
  setItem(key: string, value: string) { values.set(key, String(value)); },
} satisfies Storage;
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });

const version = 99;
const first = createUser("Existing user", version);
setActiveUserId(first.id, version);
const second = createUser("New user", version);

assert.notEqual(first.id, second.id, "new user receives its own ID");
assert.equal(getActiveUserId(version), first.id, "creating a user does not activate it before the app saves the current user");
assert.deepEqual(listUsers(version).map((user) => user.id).sort(), [first.id, second.id].sort(), "new user is saved in the registry");
assert.notEqual(userStorageKey(first.id, version), userStorageKey(second.id, version), "each user has a separate settings/project storage key");

setActiveUserId(second.id, version);
assert.equal(getActiveUserId(version), second.id, "new user activates after the app completes its switch");

rotateBackups(version, "first-user-backup", first.id);
rotateBackups(version, "second-user-backup", second.id);
assert.equal(listBackups(version, first.id).length, 1, "first user lists only its own backup");
assert.equal(listBackups(version, second.id).length, 1, "second user lists only its own backup");
assert.match(storage.getItem(listBackups(version, first.id)[0].key) ?? "", /first-user-backup/);
assert.match(storage.getItem(listBackups(version, second.id)[0].key) ?? "", /second-user-backup/);

// Fresh launch seeds the two linked workshop users bound to their relative methods & CNC profiles
const ensured = ensureActiveUser(100, false);
const izzat = ensured.users.find((u) => u.name === IZZAT_USER_NAME);
const qarnawi = ensured.users.find((u) => u.name === QARNAWI_USER_NAME);
assert.ok(izzat && qarnawi, "linked users عزات ابو رياش and محمد القرناوي are seeded");
assert.equal(izzat.defaultMethodId, IZZAT_METHOD_ID, "عزات ابو رياش user is bound to عزات ابو رياش method");
assert.equal(qarnawi.defaultMethodId, QARNAWI_METHOD_ID, "محمد القرناوي user is bound to محمد القرناوي method");
assert.equal(izzat.defaultMachineProfileId, IZZAT_MACHINE_PROFILE_ID, "عزات ابو رياش user is bound to 12-Tool Syntec CNC profile");
assert.equal(qarnawi.defaultMachineProfileId, QARNAWI_MACHINE_PROFILE_ID, "محمد القرناوي user is bound to 20-Tool Syntec CNC profile");
console.log("PASS users: creation ordering, isolated storage keys, per-user backup scopes, and linked workshop users");
