import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { scenario, startSite } from "./platform-test-fixtures.mjs";
import { readVideo, videoIssues, videoIssueText } from "../js/social-media-checks.js";
import { gridCrop } from "../js/social-transfer.js";

const mp4 = { type: "video/mp4", size: 100_000 };
const vertical = { width: 1080, height: 1920 };
const kinds = (video, platforms, destinations, file = mp4) =>
  videoIssues(file, video, platforms, destinations).map(({ platform, kind, level }) => [platform, kind, level].join(" "));

test("each network blocks only a measured violation, at its exact published limit", () => {
  const at = (duration, platform, frame = vertical) => kinds({ duration, ...frame }, [platform]);
  for (const [platform, allowed, refused] of [
    ["facebook", [3, 90], [2.99, 90.01]],
    ["instagram", [3, 900], [2.99, 900.01]],
    ["threads", [0.5, 300], [300.01]],
    ["linkedin", [3, 1800], [2.99, 1800.01]],
    ["tiktok", [1, 600], [600.01]],
  ]) {
    for (const duration of allowed) assert.deepEqual(at(duration, platform), [], platform + " " + duration);
    for (const duration of refused) assert.deepEqual(at(duration, platform), [platform + " duration block"], platform + " " + duration);
  }
  assert.deepEqual(at(900, "youtube"), []);
  assert.deepEqual(at(900.01, "youtube"), ["youtube long warn"]);
  assert.deepEqual(at(30, "x"), []);
});

test("only a Facebook Reel needs 9:16 and 540 by 960", () => {
  const frame = (width, height, platforms = ["facebook"]) => kinds({ duration: 30, width, height }, platforms);
  assert.deepEqual(frame(540, 960), []);
  assert.deepEqual(frame(608, 1080), []);
  assert.deepEqual(frame(360, 640), ["facebook resolution block"]);
  assert.deepEqual(frame(1080, 1080), ["facebook ratio block"]);
  assert.deepEqual(frame(1920, 1080), ["facebook ratio block"]);
  assert.deepEqual(frame(1920, 1080, ["instagram", "threads", "linkedin", "youtube", "tiktok"]), []);
  assert.deepEqual(frame(0, 0), ["facebook frame warn"]);
});

test("an unreadable video warns, a video still being read says nothing and images are not checked", () => {
  assert.deepEqual(kinds(null, ["facebook", "youtube"]), ["facebook unread warn", "youtube unread warn"]);
  assert.deepEqual(kinds(undefined, ["facebook", "youtube"]), []);
  assert.deepEqual(kinds(null, ["linkedin"], [], { ...mp4, size: 74_999 }), ["linkedin size block", "linkedin unread warn"]);
  assert.deepEqual(videoIssues({ type: "image/png", size: 1 }, undefined, ["facebook"]), []);
  assert.equal(readVideo({ duration: Infinity }), null);
  assert.equal(readVideo(undefined), null);
  assert.deepEqual(readVideo({ duration: 4, videoWidth: 540, videoHeight: 960 }), { duration: 4, width: 540, height: 960 });
});

test("a tighter server limit wins and a looser one is ignored", () => {
  const limit = maxVideoSeconds => [{ platform: "tiktok", maxVideoSeconds }];
  assert.deepEqual(kinds({ duration: 61, ...vertical }, ["tiktok"], limit(60)), ["tiktok duration block"]);
  assert.deepEqual(kinds({ duration: 601, ...vertical }, ["tiktok"], limit(3600)), ["tiktok duration block"]);
  assert.deepEqual(kinds({ duration: 599, ...vertical }, ["tiktok"], limit(0)), []);
});

test("every problem has Hebrew and English text", () => {
  const videos = [null, { duration: 1000, ...vertical }, { duration: 30, width: 90, height: 160 }, { duration: 30, width: 9, height: 9 }, { duration: 30, width: 0, height: 0 }];
  for (const video of videos) for (const issue of videoIssues({ ...mp4, size: 1 }, video, ["facebook", "instagram", "threads", "linkedin", "youtube", "tiktok"])) {
    const he = videoIssueText(issue, text => text), en = videoIssueText(issue, (_, text) => text);
    assert.match(he, /[א-ת]/);
    assert.doesNotMatch(en, /[א-ת]/);
    for (const text of [he, en]) assert.doesNotMatch(text, /undefined|NaN|frame rate|fps/i);
  }
});

test("the cover guide marks the central 3:4 of the frame", () => {
  assert.deepEqual(gridCrop(1080, 1920), { left: 0, top: 12.5, width: 100, height: 75 });
  assert.deepEqual(gridCrop(300, 400), { left: 0, top: 0, width: 100, height: 100 });
  assert.deepEqual(gridCrop(1600, 900), { left: 50 * (1 - 675 / 1600), top: 0, width: 100 * 675 / 1600, height: 100 });
  assert.equal(gridCrop(0, 0), undefined);
});

const headers = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "authorization,content-type,x-firebase-appcheck",
};
const media = ["image/png", "video/mp4"];
const base = {
  stagingEnabled: true, publishingEnabled: true, captionRequired: false, metaConnectionEnabled: true, threadsConnectionEnabled: true,
  mediaTypes: media, captionLimit: 2200, uploadLimit: 12 * 1024 * 1024,
  selectablePlatforms: ["facebook", "instagram", "threads", "youtube"],
  destinations: [
    { platform: "facebook", account: "WIFIGATE.io", publishingEnabled: true, mediaTypes: media, liveCaptionRequired: false },
    { platform: "instagram", account: "@wifigate.io", publishingEnabled: true, mediaTypes: ["image/jpeg", "video/mp4"], liveCaptionRequired: false },
    { platform: "threads", account: "@wifigate.io", publishingEnabled: true, mediaTypes: media, liveCaptionRequired: false },
    { platform: "youtube", account: "@WIFIGATE", publishingEnabled: false, mediaTypes: ["video/mp4"] },
  ],
  delivery: { mode: "live", platforms: ["facebook", "instagram", "threads"] },
};
const flags = { postHistoryEnabled: true, aiDisclosureEnabled: true, captionsEnabled: true, coverEnabled: true, languages: ["en", "he", "pt-BR"] };

async function composer(t, extra, { hebrew = false } = {}) {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, {
    admin: true, platformRole: "admin", enrolled: true, verified: true, viewport: { width: 390, height: 844 },
  });
  const posts = [], uploads = [];
  await context.route("**/api/v1/social-media/**", route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const reply = json => route.fulfill({ headers, json });
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (path.endsWith("/availability")) return reply({ ...base, ...extra });
    if (path.endsWith("/accounts/meta")) return reply({ status: "connected", version: 1, facebookPublishingReady: true });
    if (path.endsWith("/accounts/threads")) return reply({ status: "connected", account: "@wifigate.io", version: 1 });
    if (request.method() === "PUT") {
      uploads.push(path);
      return reply({ uploadId: path.split("/").at(-1) });
    }
    if (request.method() === "GET") return reply({ items: [], nextCursor: null, post: { targets: [] } });
    if (path.endsWith("/posts")) posts.push(request.postDataJSON());
    return reply({ post: { targets: [] } });
  });
  await page.goto(origin + "/dashboard/social-media/" + (hebrew ? "?lang=he" : ""));
  await page.locator("#availability-threads[data-state=live]").waitFor();
  return {
    page, posts, uploads,
    toggle: name => page.locator(`label:has(input[value=${name}])`).click(),
    approve: page.locator("#social-approve"),
    checks: page.locator("#social-media-checks li"),
  };
}

// Synthetic color clips: portrait is 180 x 320 and 3.8 s, landscape 320 x 180 and 1 s.
const clip = async name => ({
  name: name + ".mp4", mimeType: "video/mp4", buffer: await readFile(new URL("./fixtures/social-" + name + ".mp4", import.meta.url)),
});

test("the deployed server without the new flags shows no new control and receives no new field", async t => {
  const { page, posts, toggle, approve } = await composer(t, {});
  await toggle("threads");
  await page.locator("#social-file").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from("image") });
  await page.getByText("Media uploaded.").waitFor();
  for (const id of ["social-details", "social-captions", "social-cover", "social-rows", "social-audio-note"]) {
    assert.equal(await page.locator("#" + id).isHidden(), true, id);
  }
  assert.equal(await page.locator("#social-tiktok-connection section").count(), 0);
  assert.equal(await page.locator("input[value=tiktok]").isDisabled(), true);
  await page.locator("#social-caption").fill("Plain post");
  await approve.click();
  await page.locator("#social-preview").waitFor({ state: "hidden" });
  assert.deepEqual(Object.keys(posts[0]).sort(), ["caption", "platforms", "uploadId"]);
});

test("a real video is held for Facebook, explained per network and uploaded once the destinations fit", async t => {
  const { page, uploads, toggle, checks, approve } = await composer(t, {});
  await toggle("facebook");
  await toggle("threads");
  await page.locator("#social-file").setInputFiles(await clip("landscape"));
  await checks.filter({ hasText: "Facebook" }).first().waitFor();
  assert.deepEqual((await checks.allInnerTexts()).map(text => text.split(" · ")), [
    ["Facebook", "The video must be between 3 and 90 seconds long."],
    ["Facebook", "The video must be vertical, 9:16."],
  ]);
  assert.match(await page.locator("#social-format-note").innerText(), /still on your device/);
  assert.equal(await page.locator("#social-audio-note").isVisible(), true);
  assert.equal(await approve.isDisabled(), true);
  assert.equal(uploads.length, 0);
  await toggle("facebook");
  await page.getByText("Media uploaded.").waitFor();
  assert.equal(await checks.count(), 0);
  assert.equal(await approve.isEnabled(), true);
  // Adding the network again after the upload blocks approval, not the file.
  await toggle("facebook");
  assert.equal(await checks.count(), 2);
  assert.equal(await approve.isDisabled(), true);
  assert.equal(uploads.length, 1);
});

test("a video the browser cannot read is explained and still allowed", async t => {
  const { page, uploads, toggle, checks, approve } = await composer(t, {});
  await toggle("facebook");
  await page.locator("#social-file").setInputFiles({ name: "x.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(100) });
  await page.getByText("Media uploaded.").waitFor();
  assert.equal(await checks.getAttribute("data-level"), "warn");
  assert.match(await checks.innerText(), /could not be checked.*between 3 and 90 seconds, 9:16, at least/);
  assert.equal(await approve.isEnabled(), true);
  assert.equal(uploads.length, 1);
});

test("the AI answer is required and sent with the language, the network texts and the chosen cover frame", async t => {
  const { page, posts, toggle, approve } = await composer(t, flags);
  await toggle("instagram");
  await toggle("threads");
  await toggle("youtube");
  assert.equal(await page.locator("#social-cover").isHidden(), true);
  await page.locator("#social-file").setInputFiles(await clip("portrait"));
  await page.getByText("Media uploaded.").waitFor();
  await page.locator("#social-video-title").fill("Clip");
  await page.locator("#social-caption").fill("Shared text " + "x".repeat(600));
  assert.equal(await page.locator("#social-caption").getAttribute("aria-invalid"), "true");
  await page.locator("#social-captions-label").click();
  assert.equal(await page.locator("#social-caption-facebook").isHidden(), true);
  await page.locator("#social-caption-threads").fill("Short text");
  await page.locator("#social-caption-instagram").fill("   ");
  assert.equal(await page.locator("#social-caption").getAttribute("aria-invalid"), "false");
  assert.equal(await page.locator("#social-caption-threads-count").innerText(), "10 / 500");
  assert.equal(await approve.isDisabled(), true);
  assert.match(await page.locator("#social-ai-note").innerText(), /before approval/);
  await page.locator("#social-ai-yes").click();
  assert.equal(await page.locator("#social-ai-note").innerText(), "YouTube receives the label. Label it yourself on Instagram, Threads.");
  assert.equal(await approve.isEnabled(), true);
  await page.locator("#social-language").selectOption("pt-BR");
  await page.locator("#social-preview video").evaluate(video => new Promise(resolve => {
    video.onseeked = resolve;
    video.currentTime = 0.5;
  }));
  await page.locator("#social-cover-use").click();
  assert.equal(await page.locator("#social-cover-time").innerText(), "0.5 s");
  const guide = await page.locator(".cover-guide").evaluate(node => [node.style.left, node.style.top, node.style.width, node.style.height]);
  assert.deepEqual(guide, ["0%", "12.5%", "100%", "75%"]);
  assert.equal(await page.locator("#social-cover canvas").evaluate(canvas => canvas.getContext("2d").getImageData(5, 5, 1, 1).data[3]), 255);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no overflow at " + width);
  }
  await approve.click();
  await page.locator("#social-preview").waitFor({ state: "hidden" });
  assert.deepEqual(posts.map(({ uploadId, caption, ...rest }) => rest), [{
    platforms: ["youtube", "instagram", "threads"], youtubeDetails: { title: "Clip", privacy: "private" },
    aiGenerated: true, language: "pt-BR", captions: { threads: "Short text" }, coverOffsetMs: 500,
  }]);
  // The next post starts without an answer, a cover or earlier texts.
  assert.equal(await page.locator("#social-ai input:checked").count(), 0);
  assert.equal(await page.locator("#social-caption-threads").inputValue(), "");
  assert.equal(await page.locator("#social-cover-frame").isHidden(), true);
});

test("Hebrew controls are translated, a No answer is sent and a cover is dropped with Instagram", async t => {
  const { page, posts, toggle, approve } = await composer(t, flags, { hebrew: true });
  await toggle("instagram");
  await toggle("threads");
  await page.locator("#social-file").setInputFiles(await clip("portrait"));
  await page.getByText("המדיה הועלתה.").waitFor();
  await page.locator("#social-ai-no").click();
  assert.equal(await page.locator("#social-ai-note").innerText(), "");
  assert.deepEqual(await page.locator("#social-language option").allInnerTexts(), ["לא צוינה", "אנגלית", "עברית", "פורטוגזית (ברזיל)"]);
  await page.locator("#social-cover-use").click();
  // The video never played, so this also covers a frame the browser has to load.
  await page.waitForFunction(() => {
    const canvas = document.querySelector("#social-cover canvas");
    return canvas.width > 0 && canvas.getContext("2d").getImageData(5, 5, 1, 1).data[3] === 255;
  });
  await page.locator("#social-captions-label").click();
  for (const id of ["social-details", "social-captions", "social-cover", "social-audio-note"]) {
    assert.doesNotMatch((await page.locator("#" + id).innerText()).replace(/Instagram|Threads/g, ""), /[A-Za-z]{3}/, id);
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  if (process.env.SOCIAL_SHOT) await page.screenshot({ path: process.env.SOCIAL_SHOT, fullPage: true });
  await toggle("instagram");
  await approve.click();
  await page.locator("#social-preview").waitFor({ state: "hidden" });
  const { uploadId, ...sent } = posts[0];
  assert.deepEqual(sent, { caption: "", platforms: ["threads"], aiGenerated: false });
});
