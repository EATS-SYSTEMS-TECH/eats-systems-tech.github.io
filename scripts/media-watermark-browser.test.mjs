import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { chromium } from "playwright-core";
import { isPageHidden } from "../js/hidden-pages.js";

const origin = (process.env.SITE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const screenshots = process.env.SCREENSHOT_DIR;
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome", headless: true });
const overlaps = (a, b) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
// A hidden page (js/hidden-pages.js) is a redirect without media.
const shownRoute = route => !isPageHidden(route.slice(0, -1));
const routes = ["", "roller-shutters/", "hotels-airbnb/", "shabbat-clock-electric-gate/", "wifigate-host/", "wifigate-manager/", "auto-open/"].filter(shownRoute);
// Routes without a video: the Shabbat page's photo (unmarked) and the
// Host, Manager and Auto Open line animations (the same mark, dark on their
// white hero).
const staticRoutes = new Set(["shabbat-clock-electric-gate/"]);
const lineRoutes = new Set(["wifigate-host/", "wifigate-manager/", "auto-open/"]);
const report = { schema: "wifigate.video-watermark.browser.v1", kind: "host_browser", status: "RUNNING", cases: [], policyCases: [], failureCases: [], noJavaScriptCases: [], captures: [] };
const denyAnalytics = () => localStorage.setItem("wifigate-cookie-consent-v1", JSON.stringify({ version: 1, analytics: false, savedAt: Date.now() }));
const frameSelector = "[data-media-watermark-frame]";
function owner(page, route) { return page.locator(route ? ".niche-hero" : "#home.hero"); }
function video(page, route) { return owner(page, route).locator("video"); }
function playButton(page, route) { return page.locator(route ? "[data-scene-replay]" : "#hero-replay"); }
function pauseButton(page, route) { return page.locator(route ? ".niche-hero [data-scene-pause]" : "#hero-pause-toggle"); }
async function capture(page, name) {
  if (!screenshots) return;
  const bytes = await page.screenshot();
  const file = `${name}.png`;
  await fs.writeFile(path.join(screenshots, file), bytes, { flag: "wx" });
  report.captures.push({ file, sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length });
}
async function markState(page, route) {
  return owner(page, route).evaluate(element => {
    const mark = element.querySelector("[data-media-watermark]");
    const label = element.querySelector(".media-ai-label");
    if (!label || getComputedStyle(label).display !== getComputedStyle(mark).display) {
      throw new Error("AI disclosure and logo must follow the same video state");
    }
    const v = element.querySelector("video");
    return { state: element.dataset.sceneState || element.dataset.heroMediaState, display: mark ? getComputedStyle(mark).display : null, opacity: mark ? Number(getComputedStyle(mark).opacity) : null, src: v?.getAttribute("src") ?? null, paused: v?.paused ?? null };
  });
}
async function assertUnmarkedPoster(page, route, noSource = true) {
  const value = await markState(page, route);
  assert.equal(value.state, "image");
  assert.equal(value.display, "none", "A poster, blocked autoplay or no-JavaScript image has no visible watermark");
  assert.equal(value.opacity, .3);
  if (noSource) assert.equal(value.src, null);
  return value;
}
async function waitPlaying(page, route) {
  await video(page, route).evaluate(async v => {
    const deadline = performance.now() + 20000;
    while (v.paused || v.readyState < 2 || v.currentTime < .15) {
      if (v.error) throw new Error("Accepted media failed to decode");
      if (performance.now() > deadline) throw new Error("Accepted video did not play");
      await new Promise(resolve => setTimeout(resolve, 30));
    }
  });
}
async function inspectVideoLayer(page, route) {
  const result = await page.locator(frameSelector).evaluate(element => {
    const box = node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
    const mark = element.querySelector(":scope > [data-media-watermark]");
    const label = element.querySelector(":scope > .media-ai-label");
    const style = getComputedStyle(mark), bounds = box(mark);
    const hero = element.closest(".hero,.niche-hero");
    const visible = node => { const s = getComputedStyle(node), r = box(node); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
    const controls = [...hero.querySelectorAll("button,a,input")].filter(visible).map(box);
    const text = [...hero.querySelectorAll("h1,h2,p,.hero__proof,.niche-hero__eyebrow,.niche-breadcrumb")].filter(visible).map(box);
    const hit = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    const a11y = document.getElementById("a11y-fab");
    const ai = label && { ...box(label), visible: visible(label), text: label.textContent, pointer: getComputedStyle(label).pointerEvents };
    return { frame: box(element), mark: bounds, ai, display: style.display, filter: style.filter, pointer: style.pointerEvents, opacity: Number(style.opacity), background: style.backgroundImage, ariaHidden: mark.getAttribute("aria-hidden"), markHit: hit === mark, controls, text, accessibility: a11y && visible(a11y) ? box(a11y) : null, scrollWidth: document.documentElement.scrollWidth, viewportWidth: innerWidth };
  });
  assert.equal(result.display, "block");
  assert.equal(result.filter, lineRoutes.has(route) ? "brightness(0)" : "none", "Dark mark on the white line hero, the original white mark on video");
  assert.equal(result.opacity, .3, "Thirty percent opacity leaves the original artwork faint");
  assert.equal(result.pointer, "none");
  assert.equal(result.ariaHidden, "true");
  assert.equal(result.markHit, false);
  assert.match(result.background, /wifigate-watermark\.webp\?v=5e918aed6fa3/);
  assert.ok(Math.abs(result.frame.right - result.mark.right - 12) < 1.1, "Physical right inset is 12px in both LTR and RTL");
  assert.ok(Math.abs(result.frame.bottom - result.mark.bottom - 8) < 1.1, "Mark stays at the physical bottom edge");
  assert.ok(result.mark.x >= result.frame.x && result.mark.y >= result.frame.y);
  assert.ok(Math.abs(result.mark.width - Math.min(38, Math.max(28, result.frame.width * .1))) < .1);
  assert.ok(result.scrollWidth <= result.viewportWidth);
  for (const control of result.controls) assert.equal(overlaps(result.mark, control), false, "Mark clears the video owner's actions");
  for (const block of result.text) assert.equal(overlaps(result.mark, block), false, "Mark clears hero copy");
  if (lineRoutes.has(route)) {
    assert.equal(result.ai, null, "Drawn scenes keep the logo alone");
  } else {
    assert.ok(result.ai?.visible && result.ai.text === "AI");
    assert.equal(result.ai.pointer, "none");
    assert.ok(Math.abs(result.ai.y - result.frame.y - 12) < .5);
    assert.ok(Math.abs(result.frame.right - result.ai.right - 12) < .5);
    for (const control of [...result.controls, ...result.text]) {
      assert.ok(!overlaps(result.ai, control), "AI clears video buttons, navigation and copy");
    }
    for (const control of result.controls) {
      assert.ok(control.bottom <= result.frame.bottom + .5, "Wrapped copy must not push actions out of the video");
    }
    if (result.accessibility) {
      assert.ok(!overlaps(result.mark, result.accessibility), "Logo clears accessibility button");
      assert.ok(!overlaps(result.ai, result.accessibility), "AI clears accessibility button");
    }
  }
  return { physicalRightPixels: 12, bottomPixels: 8, ai: result.ai, opacity: result.opacity, pointerEvents: result.pointer };
}
async function staticPhotosHaveNoLayer(page, route) {
  const checks = await page.evaluate(() => {
    const extra = [...document.querySelectorAll("main [data-media-watermark-frame]")].filter(frame => !frame.querySelector("video") && !frame.matches(".niche-hero--line > .niche-hero__media"));
    const grid = [...document.querySelectorAll(".security-statement__media-image")];
    const host = document.querySelector(".home-en .business-plan__media");
    return { photoOnlyFrames: extra.length, gridImagesRetained: grid.every(item => item.tagName === "IMG"), staticHostMarks: host?.querySelectorAll("[data-media-watermark]").length || 0 };
  });
  assert.equal(checks.photoOnlyFrames, 0);
  assert.equal(checks.gridImagesRetained, true);
  assert.equal(checks.staticHostMarks, 0);
  if (staticRoutes.has(route)) {
    assert.equal(await page.locator("[data-media-watermark],link[data-media-watermark-style]").count(), 0);
    assert.equal(await page.locator("main video").count(), 0);
  }
}
try {
  if (screenshots) await fs.mkdir(screenshots, { recursive: true });
  for (const locale of ["", "he/"]) for (const route of routes) for (const width of [320, 390, 1280]) {
    const shortVideo = width === 320 && !staticRoutes.has(route) && !lineRoutes.has(route);
    const height = shortVideo ? 568 : width < 769 ? 844 : 900;
    const id = `${locale || "en/"}${route || "home/"}${width}`;
    const result = { id, locale: locale || "en", route: route || "home", width, height, status: "RUNNING" };
    report.cases.push(result);
    const context = await browser.newContext({ viewport: { width, height } });
    try {
      await context.addInitScript(denyAnalytics);
      await context.addInitScript(() => Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: true } }));
      const page = await context.newPage();
      await page.goto(`${origin}/${locale}${route}`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await staticPhotosHaveNoLayer(page, route);
      const hasVideo = !staticRoutes.has(route) && !lineRoutes.has(route);
      assert.equal(await page.locator(frameSelector).count(), staticRoutes.has(route) ? 0 : 1);
      if (lineRoutes.has(route)) {
        // Live drawing: marked while playing, paused, collapsed or replayed.
        await page.waitForFunction(() => document.querySelector(".niche-hero--line")?.dataset.lineHeroState === "playing", {}, { timeout: 15000 });
        assert.equal(await page.locator("main video").count(), 0);
        result.playing = await inspectVideoLayer(page, route);
        await capture(page, `video-watermark-${locale ? "he" : "en"}-${route.replace(/\/$/, "")}-${width}-line`);
        await pauseButton(page, route).click();
        assert.equal(await page.locator(".niche-hero--line [data-media-watermark]").evaluate(mark => getComputedStyle(mark).display), "block", "A paused drawing retains its watermark");
        await page.locator("[data-hero-text-toggle]").click();
        await page.waitForFunction(() => getComputedStyle(document.querySelector(".niche-hero__text")).visibility === "hidden");
        assert.equal(await page.locator(".niche-hero--line [data-media-watermark]").evaluate(mark => getComputedStyle(mark).display), "block", "Collapsed text keeps the mark");
        await page.locator("[data-hero-text-toggle]").click();
        await pauseButton(page, route).click();
        result.lineHero = true;
      } else if (!hasVideo) {
        result.staticPhotoUnmarked = true;
        await capture(page, `video-watermark-${locale ? "he" : "en"}-${route.replace(/\/$/, "")}-${width}-static`);
      } else {
        result.poster = await assertUnmarkedPoster(page, route);
        await capture(page, `video-watermark-${locale ? "he" : "en"}-${route.replace(/\/$/, "") || "home"}-${width}-poster`);
        await playButton(page, route).click(); await waitPlaying(page, route);
        result.playing = await inspectVideoLayer(page, route);
        await capture(page, `video-watermark-${locale ? "he" : "en"}-${route.replace(/\/$/, "") || "home"}-${width}-playing`);
        const pauseAction = route ? pauseButton(page, route) : playButton(page, route);
        await pauseAction.click();
        assert.equal((await markState(page, route)).paused, true);
        assert.equal((await markState(page, route)).display, "block", "A paused visible video retains its watermark");
        await pauseAction.click(); await waitPlaying(page, route);
        await video(page, route).evaluate(v => { v.currentTime = Math.max(0, v.duration - .25); });
        await page.waitForFunction(selector => document.querySelector(selector)?.ended, route ? ".niche-hero video" : "#hero-video", { timeout: 10000 });
        const ended = await markState(page, route);
        assert.equal(ended.display, route ? "block" : "none", "Completion follows the displayed medium: held video frame or restored homepage poster");
        result.endState = ended.state; result.endDisplay = ended.display;
        await playButton(page, route).click(); await waitPlaying(page, route);
        assert.equal((await markState(page, route)).display, "block");
        result.pauseResumeReplay = true;
      }
      result.status = "PASS";
    } finally { await context.close(); }
  }
  for (const locale of ["", "he/"]) for (const route of ["", "roller-shutters/"]) {
    const context = await browser.newContext({ viewport: { width: locale ? 390 : 1280, height: 900 }, reducedMotion: "reduce" });
    try {
      await context.addInitScript(denyAnalytics); const page = await context.newPage();
      await page.goto(`${origin}/${locale}${route}`, { waitUntil: "load" });
      await assertUnmarkedPoster(page, route); await playButton(page, route).click(); await waitPlaying(page, route);
      assert.equal((await markState(page, route)).display, "block");
      report.policyCases.push({ locale: locale || "en", route: route || "home", policy: "reduced-motion", posterUnmarked: true, explicitPlayMarked: true, status: "PASS" });
    } finally { await context.close(); }
  }
  for (const route of ["", "roller-shutters/"]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    try {
      await context.addInitScript(denyAnalytics); await context.route(/\.mp4(?:\?|$)/, request => request.abort());
      const page = await context.newPage(); await page.goto(`${origin}/he/${route}`, { waitUntil: "load" });
      await page.waitForFunction(selector => Boolean(document.querySelector(selector)?.error), route ? ".niche-hero video" : "#hero-video", { timeout: 15000 });
      await assertUnmarkedPoster(page, route, false);
      report.failureCases.push({ route: route || "home", mediaFailurePosterUnmarked: true, status: "PASS" });
    } finally { await context.close(); }
  }
  for (const locale of ["", "he/"]) for (const route of ["", "wifigate-host/", "wifigate-manager/", "shabbat-clock-electric-gate/"].filter(shownRoute)) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
    try {
      const page = await context.newPage(); await page.goto(`${origin}/${locale}${route}`, { waitUntil: "load" });
      if (staticRoutes.has(route)) assert.equal(await page.locator("[data-media-watermark]").count(), 0);
      else if (lineRoutes.has(route)) {
        // The static frame is a poster: the layer exists but stays hidden.
        const mark = await page.locator(".niche-hero--line[data-line-hero-state='poster'] [data-media-watermark]").evaluate(element => ({ display: getComputedStyle(element).display, opacity: Number(getComputedStyle(element).opacity) }));
        assert.deepEqual(mark, { display: "none", opacity: .3 });
      }
      else await assertUnmarkedPoster(page, route);
      report.noJavaScriptCases.push({ locale: locale || "en", route: route || "home", posterUnmarked: true, status: "PASS" });
    } finally { await context.close(); }
  }
  report.status = "PASS";
  console.log(`Video and line-hero watermark: ${report.cases.length} HE/EN 320/390/1280 route cases, ${report.policyCases.length} reduced-motion, ${report.failureCases.length} failure and ${report.noJavaScriptCases.length} no-JavaScript cases passed; unmarked photos/posters, opacity .3, physical bottom-right and existing playback states.`);
} catch (error) { report.status = "FAIL"; report.error = String(error.message || error); throw error; }
finally {
  await browser.close();
  if (screenshots) await fs.writeFile(path.join(screenshots, "video-watermark-browser-report.json"), JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
}
