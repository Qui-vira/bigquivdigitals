/** Run: npx tsx --test tests/classes/waitlist-choices.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readChoices, SKILLS } from "../../lib/waitlist-choices";

test("7 skills, and ticks become one short code", () => {
  assert.equal(SKILLS.length, 7);
  assert.deepEqual(readChoices({ wants: ["hire", "skill"], skill: "editing" }), { ok: true, wants: "skill:editing+hire", whatsapp: "" });
});
test("forms that send no choices still work, and unknown values are dropped", () => {
  assert.deepEqual(readChoices({}), { ok: true, wants: "", whatsapp: "" });
  assert.deepEqual(readChoices({ wants: ["x", 3], skill: "nope" }), { ok: true, wants: "", whatsapp: "" });
});
test("WhatsApp numbers are cleaned, bad ones refused", () => {
  assert.deepEqual(readChoices({ whatsapp: "+234 801 234-5678" }), { ok: true, wants: "", whatsapp: "+2348012345678" });
  assert.equal(readChoices({ whatsapp: "12ab" }).ok, false);
  assert.equal(readChoices({ whatsapp: "123" }).ok, false);
});
