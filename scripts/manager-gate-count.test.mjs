import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { managerGateCount } from "../js/manager-gate-count.js";

test("a gate count takes the plural form of its language", () => {
  assert.equal(managerGateCount("he", 1), "1 שער");
  assert.equal(managerGateCount("he", 4), "4 שערים");
  assert.deepEqual([1, 2, 5, 22].map((n) => managerGateCount("pl", n)), ["1 brama", "2 bramy", "5 bram", "22 bramy"]);
  assert.deepEqual([1, 2, 3].map((n) => managerGateCount("ar", n)), ["بوابة واحدة", "بوابتان", "3 بوابات"]);
  assert.equal(managerGateCount("no", 2), "2 porter");
});

test("every site language has its own gate count", () => {
  const source = readFileSync(new URL("../js/manager-gate-count.js", import.meta.url), "utf8");
  const codes = readdirSync(new URL("login-copy/", import.meta.url)).map((name) => name.replace(".mjs", ""));
  assert.equal(codes.length, 40);
  for (const code of codes) assert.match(source, new RegExp(`\\n  "?${code}"?: \\{ .*other: `), code);
});
