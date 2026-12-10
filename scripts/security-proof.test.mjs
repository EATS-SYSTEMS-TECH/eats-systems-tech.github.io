import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import * as cheerio from "cheerio";
import { buildOutputFilePath } from "./localized-builder-document.mjs";
import { SECURITY_PROOF_COPY, SECURITY_PROOF_PAGE_KEY, securityProofCopy } from "./security-proof.mjs";
import { RTL_LANGUAGES, SITE_LANGUAGES } from "./site-languages.mjs";

const page = async (locale, key) => cheerio.load(await fs.readFile(buildOutputFilePath(locale, key), "utf8"));

test("security proof has complete source copy in every site language", () => {
  assert.deepEqual(Object.keys(SECURITY_PROOF_COPY).sort(), SITE_LANGUAGES.map(({ code }) => code).sort());
  for (const { code } of SITE_LANGUAGES) {
    const copy = securityProofCopy(SECURITY_PROOF_PAGE_KEY, code);
    assert.ok(copy, code);
    assert.deepEqual(copy.layers.map(layer => layer.icon), ["controller", "lock", "phone", "replay"], code);
    assert.deepEqual(copy.tools.map(tool => tool.name), ["Flipper Zero", "HackRF One", "Ubertooth One", "nRF52840"], code);
    assert.match(copy.note, /^\* .*RF/, code);
  }
});

for (const { code: locale } of SITE_LANGUAGES) {
  test(`the ${locale} security page shows the localized panel above the highlights`, async () => {
    const $ = await page(locale, SECURITY_PROOF_PAGE_KEY);
    const copy = securityProofCopy(SECURITY_PROOF_PAGE_KEY, locale);
    const order = $("main section, body > section").toArray().map(node => $(node).attr("id")).filter(Boolean);
    const panel = $("#security-proof");
    const text = selector => {
      const content = panel.find(selector).clone();
      content.find("br").replaceWith(" ");
      return content.text().replace(/\u200f/g, "");
    };
    assert.equal(order[order.indexOf("security-proof") + 1], "niche-highlights", order.join(","));
    assert.ok(panel.prevAll("section").first().hasClass("niche-hero"));
    assert.equal(text("#security-proof-title"), copy.title);
    assert.equal(panel.find("#security-proof-title").attr("dir"), RTL_LANGUAGES.has(locale) ? "rtl" : "ltr");
    assert.equal(text(".security-proof__card--layers .security-proof__card-title"), copy.layersTitle);
    assert.deepEqual(panel.find(".security-proof__layer-title").toArray().map(node => $(node).text().replace(/\u200f/g, "")), copy.layers.map(layer => layer.title));
    assert.equal(text(".security-proof__standard-text"), copy.standardText);
    assert.deepEqual(panel.find(".security-proof__tool bdi[dir='ltr']").toArray().map(node => $(node).text()), copy.tools.map(tool => tool.name));
    assert.equal(text(".security-proof__tool-detail"), copy.tools[0].detail);
    assert.equal(text(".security-proof__outcome"), copy.outcome);
    assert.equal(text(".security-proof__note"), copy.note);
    assert.equal($("link[href*='css/security-proof.css']").length, 1);
  });
}

test("the panel is limited to the security page", async () => {
  assert.equal(securityProofCopy("access-history", "he"), null);
  assert.equal(securityProofCopy(SECURITY_PROOF_PAGE_KEY, "zz"), null);
  const $ = await page("he", "access-history");
  assert.equal($("#security-proof").length, 0);
  assert.equal($("link[href*='css/security-proof.css']").length, 0);
});

test("the public panel names no implementation details", () => {
  const text = JSON.stringify(SECURITY_PROOF_COPY);
  for (const detail of ["ESP32", "AES", "ECDH", "HMAC", "BLE", "Bluetooth", "\u05e9\u05e2\u05e8"]) assert.ok(!text.includes(detail), detail);
});
