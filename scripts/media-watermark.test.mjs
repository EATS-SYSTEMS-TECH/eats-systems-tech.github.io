import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import * as cheerio from "cheerio";
import { applyMediaWatermarks, WATERMARK_ASSET, WATERMARK_SHA256, WATERMARK_VERSION } from "./media-watermark.mjs";
import { SITE_LANGUAGES } from "./site-languages.mjs";
import { NICHE_DEFINITIONS } from "./niche-pages/index.mjs";
import { LANDING_PAGES } from "./landing-pages/index.mjs";
import { AUTO_OPEN_PAGE_KEY } from "./auto-open-page.mjs";
import { FEATURE_PAGES } from "./feature-pages.mjs";
import { isPageHidden } from "../js/hidden-pages.js";

const root = new URL("../", import.meta.url);

test("the cropped watermark has a faint physical bottom-right layer shown only in a video or live line-hero state", async () => {
  const bytes = await fs.readFile(new URL(WATERMARK_ASSET, root));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), WATERMARK_SHA256);
  const css = await fs.readFile(new URL("css/media-watermark.css", root), "utf8");
  assert.ok(css.includes(`../${WATERMARK_ASSET}?v=${WATERMARK_SHA256.slice(0, 12)}`));
  assert.match(css, /right:\s*12px;/);
  assert.match(css, /\.media-ai-label\s*\{[^}]*top:\s*12px;/);
  assert.match(css, /bottom:\s*8px;/);
  assert.match(css, /width:\s*clamp\(28px, 10%, 38px\);/);
  assert.match(css, /opacity:\s*(?:\.3|0\.3);/);
  assert.match(css, /\.media-watermark\s*\{[^}]*display:\s*none;/s, "Posters and no-JavaScript fallbacks have no visible watermark");
  assert.match(css, /\[data-hero-media-state=["']video["']\][^{]*\.media-watermark/);
  assert.match(css, /\[data-scene-state=["']video["']\][^{]*\.media-watermark/);
  // The white Host/Manager line heroes: shown once the live drawing is mounted
  // (never on the static no-JavaScript frame), the same mark drawn in black.
  assert.match(css, /\.niche-hero--line:is\(\[data-line-hero-state="playing"\],\[data-line-hero-state="paused"\],\[data-line-hero-state="still"\]\) > \.niche-hero__media > \.media-watermark/);
  assert.doesNotMatch(css, /data-line-hero-state="poster"/);
  assert.match(css, /\.niche-hero--line > \.niche-hero__media > \.media-watermark \{[^}]*filter:\s*brightness\(0\);/);
  assert.doesNotMatch(css, /inset-inline|direction:|html:not|a11y-fab|3\.75rem/, "The accessibility button must not move the physical corner");
  assert.match(css, /pointer-events:\s*none;/);
});

test("only a video frame gets one decorative layer; static photos retain their original elements and layout classes", () => {
  const $ = cheerio.load('<html><head></head><body class="home-en"><main><section id="home" class="hero" data-hero-scene="homepage-montage" data-hero-media-state="image"><div class="hero__media"><picture data-scene-picture><source media="(min-width:769px)" srcset="desktop.webp"><img class="hero__bg--image" src="mobile.webp" alt="Arrival"></picture><video data-video-src="scene.mp4" data-media-variants="{&quot;mobile&quot;:{}}" muted playsinline></video><button id="replay">Replay</button></div></section><img class="security-statement__media-image" src="statement.webp" width="1536" height="1024" alt="Private entrance"><div class="automation-stay__media"><picture><source srcset="host.webp"><img src="host.webp"></picture></div><div class="where-media"><img src="where.webp"></div><figure class="product-overview__figure"><img src="product.png"></figure><img class="feature-card__image" src="icon.svg"></main><header><img src="logo.webp"><img src="flag.png"></header></body></html>');
  const originalMedia = $("picture, img, video, button").toArray().map(node => $(node).toString());
  applyMediaWatermarks($, { assetPrefix: "../../" });
  assert.deepEqual($("picture, img, video, button").toArray().map(node => $(node).toString()), originalMedia);
  assert.equal($("[data-media-watermark]").length, 1);
  assert.equal($("[data-media-watermark-frame]").length, 1);
  assert.equal($(".hero__media > [data-media-watermark][aria-hidden='true']").length, 1);
  assert.equal($("[data-media-watermark]").children().length, 0, "Decoration adds no announced or focusable content");
  assert.equal($(".hero__media > .media-ai-label[role='img'][aria-label='AI-generated video']").text(), "AI");
  assert.equal($("header [data-media-watermark], .automation-stay__media [data-media-watermark], .where-media [data-media-watermark], .product-overview__figure [data-media-watermark]").length, 0);
  assert.equal($("img.security-statement__media-image").length, 1, "Static grid photo keeps its original element");
  assert.equal($(".media-watermark-image.security-statement__media-image").length, 0, "Static grid photos need no added frame");
  assert.equal($("link[data-media-watermark-style]").attr("href"), `../../css/media-watermark.css?v=${WATERMARK_VERSION}`);
  const first = $.html();
  applyMediaWatermarks($, { assetPrefix: "../../" });
  assert.equal($.html(), first, "Rendering is idempotent");
});

test("a line-animation hero gets the same single decorative layer in its media layer", () => {
  const html = '<html><head></head><body class="niche-page"><main><section class="niche-hero niche-hero--line" data-line-hero="host" data-line-hero-state="poster"><div class="niche-hero__media"><div class="line-hero__stage" data-line-hero-stage=""><picture><img id="niche-image" src="host-start.svg"></picture></div><div class="niche-hero__overlay"></div></div></section></main></body></html>';
  const $ = cheerio.load(html);
  applyMediaWatermarks($, { assetPrefix: "../" });
  assert.equal($(".niche-hero--line > .niche-hero__media[data-media-watermark-frame] > .media-watermark[data-media-watermark][aria-hidden='true']").length, 1);
  assert.equal($("[data-line-hero-stage] [data-media-watermark]").length, 0, "The stage and its frame are untouched");
  assert.equal($(".media-ai-label").length, 0, "A drawn animation is not an AI video");
  assert.equal($("link[data-media-watermark-style]").attr("href"), `../css/media-watermark.css?v=${WATERMARK_VERSION}`);
  const first = $.html();
  applyMediaWatermarks($, { assetPrefix: "../" });
  assert.equal($.html(), first, "Rendering is idempotent");
  // A stage outside a line hero is not a medium of its own.
  const plain = cheerio.load('<html><head></head><body class="niche-page"><main><div class="niche-hero"><div class="niche-hero__media"><div data-line-hero-stage=""></div></div></div></main></body></html>');
  const original = plain.html(); applyMediaWatermarks(plain, { assetPrefix: "../" }); assert.equal(plain.html(), original);
});

test("static marketing and utility pages add no watermark elements, wrappers or unused stylesheet", () => {
  for (const bodyClass of ["niche-page", "niche-page wa-page", "home-en", ""]) {
    const $ = cheerio.load(`<html><head></head><body class="${bodyClass}"><main><div class="niche-hero__media"><img src="suite.webp"></div><img class="security-statement__media-image" src="statement.webp"><img class="brand" src="logo.webp"></main></body></html>`);
    const original = $.html();
    applyMediaWatermarks($, { assetPrefix: "../../" });
    assert.equal($.html(), original, "A photo-only page remains byte-identical after this rendering step");
  }
});

test("each locale labels only its 11 AI videos and keeps the brand on drawn heroes", async () => {
  let pages = 0, frames = 0, lineFrames = 0, staticPages = 0;
  // WIFIGATE Host and Manager show a drawn line animation instead of a video;
  // since 10 Nov 2026 (owner request) their media layer carries the same mark.
  // Since 12 Nov 2026 (owner request) Auto Open shows its line animation as well.
  // A hidden page (js/hidden-pages.js) is a redirect and leaves the counts.
  const allLineHeroKeys = ["wifigate-host", "wifigate-manager", AUTO_OPEN_PAGE_KEY, ...FEATURE_PAGES.map(page => page.key)];
  const lineHeroKeys = allLineHeroKeys.filter(key => !isPageHidden(key));
  const keys = ["", ...NICHE_DEFINITIONS.map(item => item.key), ...LANDING_PAGES.map(item => item.key), ...lineHeroKeys];
  for (const { code } of SITE_LANGUAGES) for (const key of keys) {
    const relative = path.posix.join(code === "en" ? "" : code.toLowerCase(), key, "index.html");
    const $ = cheerio.load(await fs.readFile(new URL(relative, root), "utf8"));
    const videos = $("main video");
    const expected = videos.length;
    assert.equal(expected, LANDING_PAGES.some(item => item.key === key) || lineHeroKeys.includes(key) ? 0 : 1, `${relative}: current video inventory is explicit`);
    if (lineHeroKeys.includes(key)) assert.equal($(".niche-hero--line [data-line-hero-stage]").length, 1, `${relative}: the line animation replaces the video`);
    const marked = expected + (lineHeroKeys.includes(key) ? 1 : 0);
    if (lineHeroKeys.includes(key)) {
      assert.equal($(".niche-hero--line[data-line-hero-state='poster'] > .niche-hero__media[data-media-watermark-frame] > [data-media-watermark][aria-hidden='true']").length, 1, `${relative}: one layer in the line hero media`);
      lineFrames++;
    }
    assert.equal($("[data-media-watermark-frame]").length, marked, `${relative}: only video and line-hero frames own a layer`);
    assert.equal($("[data-media-watermark]").length, marked, `${relative}: no static-photo or duplicate poster layer`);
    assert.equal($(".media-ai-label").length, expected, `${relative}: one AI disclosure per video only`);
    if (marked) assert.equal($("link[data-media-watermark-style]").attr("href").split("?v=")[1], WATERMARK_VERSION);
    for (const element of videos.toArray()) {
      const frame = $(element).closest("[data-media-watermark-frame]");
      assert.equal(frame.length, 1, `${relative}: video has one containing frame`);
      assert.equal(frame.children("[data-media-watermark][aria-hidden='true']").length, 1, `${relative}: exactly one decorative layer`);
      const disclosure = frame.children(".media-ai-label[role='img']");
      assert.equal(disclosure.text(), "AI");
      assert.ok(disclosure.attr("aria-label")?.trim().length > 2, `${relative}: accessible disclosure`);
      assert.equal(disclosure.closest("[aria-hidden='true']").length, 0);
      if (code === "he") assert.equal(disclosure.attr("aria-label"), "סרטון שנוצר באמצעות בינה מלאכותית");
      const owner = frame.closest("[data-scene-video], [data-hero-scene]");
      assert.equal(owner.length, 1, `${relative}: layer follows the playback owner's state`);
      assert.equal(owner.attr(key ? "data-scene-state" : "data-hero-media-state"), "image", `${relative}: initial poster is unmarked`);
    }
    if (!key) {
      assert.equal($("[data-media-watermark-frame]").is(".hero__media"), true);
      assert.match($(".feature-card--auto-open img").attr("src"), /auto_open\.svg(?:\?|$)/);
      assert.equal($(".feature-card--auto-open [data-media-watermark], .feature-card--auto-open video, .automation-stay__media [data-media-watermark], .where-media [data-media-watermark], .product-overview__figure [data-media-watermark]").length, 0);
      assert.equal($("img.security-statement__media-image").length, 2, "Both static security photos keep their original elements");
    }
    assert.equal($("link[data-media-watermark-style]").length, marked ? 1 : 0, `${relative}: static-only pages request no overlay CSS`);
    assert.equal($("header [data-media-watermark], footer [data-media-watermark]").length, 0);
    if (!marked) staticPages++;
    frames += $("[data-media-watermark]").length;
    pages++;
  }
  assert.equal(pages, keys.length * SITE_LANGUAGES.length);
  assert.equal(staticPages, 40);
  assert.equal(lineFrames, lineHeroKeys.length * SITE_LANGUAGES.length);
  assert.equal(frames - lineFrames, 440);
});
