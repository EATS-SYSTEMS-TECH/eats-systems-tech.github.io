import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { managerGateCount } from "../js/manager-gate-count.js";

test("a gate count takes the plural form of its language", () => {
  assert.equal(managerGateCount("he", 1), "1 בקר");
  assert.equal(managerGateCount("he", 4), "4 בקרים");
  assert.deepEqual([1, 2, 5, 22].map((n) => managerGateCount("pl", n)), ["1 sterownik", "2 sterowniki", "5 sterowników", "22 sterowniki"]);
  assert.deepEqual([1, 2, 3].map((n) => managerGateCount("ar", n)), ["وحدة تحكم واحدة", "وحدتا تحكم", "3 وحدات تحكم"]);
  assert.equal(managerGateCount("no", 2), "2 styringsenheter");
});

test("every site language has its own gate count", () => {
  const source = readFileSync(new URL("../js/manager-gate-count.js", import.meta.url), "utf8");
  const codes = readdirSync(new URL("login-copy/", import.meta.url)).map((name) => name.replace(".mjs", ""));
  assert.equal(codes.length, 40);
  for (const code of codes) assert.match(source, new RegExp(`\\n  "?${code}"?: \\{ .*other: `), code);
});
