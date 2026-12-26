import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { previewBodyClasses, previewWorkspaceStyles } from "../js/founder-preview-styles.js";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const sheets = html => [...html.matchAll(/<link rel="stylesheet" href="(\/css\/[^"]+)"/g)].map(match => match[1]);
const named = (href, name) => href.startsWith(`/css/${name}.css?`);
const body = html => {
  const tag = html.match(/<body[^>]*>/)[0];
  return { product: tag.match(/data-product="([^"]*)"/)[1], classes: tag.match(/class="([^"]*)"/)[1].split(" ") };
};

// What a page has and its preview does without: Host's cookie question, and
// the screen for API keys, which the preview does not show.
const without = { manager: [], host: ["cookie-consent", "host-api-keys"] };

for (const product of ["manager", "host"]) {
  test(`the founders' preview of ${product} has the style sheets of its page, at the same version and in the same order`, async () => {
    const own = sheets(await read(`dashboard/${product}/index.html`));
    const preview = sheets(await read("dashboard/index.html"));
    for (const [name, added] of Object.entries(previewWorkspaceStyles[product])) {
      const next = preview.findIndex(href => named(href, name));
      assert.notEqual(next, -1, `the dashboard page has ${name}.css`);
      preview.splice(next, 0, ...added);
    }
    const expected = own.filter(href => !without[product].some(name => named(href, name)));
    assert.deepEqual(preview.filter(href => own.includes(href)), expected);
    for (const href of Object.values(previewWorkspaceStyles[product]).flat()) assert.ok(own.includes(href), `${href} is on the page itself`);
  });

  test(`the founders' preview of ${product} puts the names of its page on <body>`, async () => {
    const own = body(await read(`dashboard/${product}/index.html`)), dashboard = body(await read("dashboard/index.html"));
    assert.equal(own.product, product);
    assert.deepEqual([...dashboard.classes, ...previewBodyClasses[product]].sort(), own.classes.filter(name => name !== "portal-dashboard").sort());
  });
}
