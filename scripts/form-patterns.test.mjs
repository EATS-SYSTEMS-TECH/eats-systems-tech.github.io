import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

// A browser reads a field's pattern as a regular expression with the v flag,
// where some characters (a hyphen among them) must be escaped inside a class.
// It ignores a pattern it cannot read, and then the field accepts anything.
const root = new URL("../", import.meta.url);
const literal = String.raw`("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|(?:String\.raw)?\`[^\`]*\`)`;
const inScripts = [
  new RegExp(String.raw`\.pattern\s*=\s*${literal}`, "g"),
  new RegExp(String.raw`["']?pattern["']?\s*[:,]\s*${literal}`, "g"),
];

async function files(folder, ends) {
  const entries = await readdir(new URL(folder, root), { recursive: true });
  return entries
    .filter((name) => ends.some((end) => name.endsWith(end)) && !/\.bundle\.js$/.test(name))
    .map((name) => folder + name.replaceAll("\\", "/"));
}

test("every form pattern is one a browser can read", async () => {
  const patterns = [];
  for (const file of await files("js/", [".js"])) {
    const source = await readFile(new URL(file, root), "utf8");
    for (const expression of inScripts)
      for (const [, value] of source.matchAll(expression))
        patterns.push([file, Function(`return ${value}`)()]);
  }
  for (const file of [...(await files("dashboard/", [".html"])), ...(await files("templates/", [".html"]))]) {
    const source = await readFile(new URL(file, root), "utf8");
    for (const [, value] of source.matchAll(/\spattern="([^"]*)"/g)) patterns.push([file, value]);
  }
  for (const name of ["js/host-automation.js", "js/host-integrations.js", "js/host-support.js"])
    assert.ok(patterns.some(([file]) => file === name), `${name} has a pattern to check`);
  const unreadable = patterns.filter(([, pattern]) => {
    try {
      new RegExp(`^(?:${pattern})$`, "v");
      return false;
    } catch {
      return true;
    }
  });
  assert.deepEqual(unreadable, []);
});
