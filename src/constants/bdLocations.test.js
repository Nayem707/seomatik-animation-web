import assert from "node:assert/strict";
import test from "node:test";
import { BD_DISTRICTS, DHAKA_DISTRICT, getThanas } from "./bdLocations.js";

test("provides 64 Bangla districts with Bangla thana/upazila options", () => {
  assert.equal(BD_DISTRICTS.length, 64);
  assert.equal(new Set(BD_DISTRICTS).size, 64);

  for (const district of BD_DISTRICTS) {
    assert.ok(getThanas(district).length > 0, `${district} has no locations`);
    assert.match(district, /^[\u0980-\u09FF\s।-]+$/);
    for (const thana of getThanas(district)) {
      assert.match(thana, /^[\u0980-\u09FF\s।-]+$/);
    }
  }
  assert.equal(
    BD_DISTRICTS.reduce(
      (count, district) => count + getThanas(district).length,
      0,
    ),
    495,
  );
});

test("maps districts to their expected upazilas", () => {
  assert.equal(DHAKA_DISTRICT, "ঢাকা");
  assert.deepEqual(getThanas("কিশোরগঞ্জ"), [
    "কিশোরগঞ্জ সদর",
    "হোসেনপুর",
    "কটিয়াদি",
    "পাকুন্দিয়া",
    "বাজিতপুর",
    "নিকলী",
    "অষ্টগ্রাম",
    "ইটনা",
    "মিঠামইন",
    "করিমগঞ্জ",
    "তাড়াইল",
    "কুলিয়ারচর",
    "ভৈরব",
  ]);
  assert.deepEqual(getThanas("unknown"), []);
});
