import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { startSite } from "./platform-test-fixtures.mjs";
import { installAppCheckFixture } from "./app-check-browser-fixture.mjs";
import { SITE_LANGUAGES } from "./site-languages.mjs";
import { products } from "./shop-catalog-fixture.mjs";
import { reviewCopy, REVIEW_COPY } from "../js/shop-review-copy.js";

const lines = products.map((id) => id === "wifigate-999" ? "wifigate-all" : id);
const url = (lang, line) => (lang === "en" ? "" : "/" + lang.toLowerCase()) + "/shop/" + line + "/";
const endpoint = "/api/v1/shop/reviews";
const purchase = [
  { product: "wifigate-work", quantity: 2 },
  { product: "wifigate-manager", quantity: 1 },
  { product: "wifigate-building-large-rf", quantity: 1 },
];
const order = { orderId: "S00000000000", email: "buyer@example.invalid" };
const reviewId = "a".repeat(32);
const mediaId = "b".repeat(32);

test("all product pages have the stock hook and localized review copy", async () => {
  assert.deepEqual(Object.keys(REVIEW_COPY).sort(), SITE_LANGUAGES.map(({ code }) => code).sort());
  for (const { code } of SITE_LANGUAGES) {
    const words = Object.values(reviewCopy(code));
    assert.equal(words.length, REVIEW_COPY[code].length);
    assert.ok(words.every((word) => word?.trim()), code);
    for (const line of lines) {
      const html = await readFile(new URL(".." + url(code, line) + "index.html", import.meta.url), "utf8");
      assert.ok(html.includes('class="shop-product-detail"') && html.includes("js/site-cart.js?"), code + "/" + line);
    }
  }
});

test("reviews stay gated, share the feed across lines, and submit only after verification", { timeout: 100_000 }, async (t) => {
  const { browser, origin } = await startSite(t);
  const page = await browser.newPage({ serviceWorkers: "block", viewport: { width: 360, height: 840 } });
  page.setDefaultTimeout(6000);
  const errors = [], reads = [], checks = [], uploads = [];
  let enabled = false;
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST" };
  page.on("pageerror", (e) => errors.push(e.message));
  await page.context().route("**/*", (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    const reply = (json, status = 200) => route.fulfill({ headers, json, status });
    if (pathname.startsWith("/api/v1/shop/")) {
      if (request.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
      if (pathname.endsWith("/availability")) return reply({ configured: false, ...(enabled && { reviewsVersion: 1 }) });
      if (request.method() === "GET" && pathname === endpoint) {
        const more = searchParams.has("after");
        reads.push(searchParams.toString());
        return reply({ summary: { count: 2, average: 4.5 }, nextCursor: more ? null : "a+b&/=",
          reviews: [{
            id: more ? "c".repeat(32) : reviewId, displayName: "<b>Buyer</b>", stars: more ? 4 : 5,
            text: "Text <br> & 5", createdAt: 1700000000000, products: purchase,
            media: more ? [] : [
              { id: mediaId, type: "video", url: endpoint + "/" + reviewId + "/media/" + mediaId },
              { id: mediaId, type: "image", url: "https://invalid.example/a" },
            ],
          }] });
      }
      if (pathname === endpoint + "/verify") {
        checks.push({ body: request.postDataJSON(), key: request.headers()["x-firebase-appcheck"] });
        if (checks.length === 1) return reply({ error: { code: "REVIEW_NOT_ELIGIBLE" } }, 403);
        return reply({ products: purchase, uploadToken: "fixture-" + checks.length });
      }
      if (request.method() === "POST" && pathname === endpoint) {
        uploads.push({ data: request.postDataBuffer().toString(), headers: request.headers() });
        if (uploads.length === 1) return reply({ error: { code: "INVALID_REVIEW_TOKEN" } }, 403);
        return reply({ status: "pending" }, 201);
      }
      return route.abort();
    }
    if (request.url().startsWith(origin)) return route.continue();
    return route.abort();
  });
  await installAppCheckFixture(page.context());
  const section = page.locator(".shop-reviews");
  const visit = async (lang, product) => {
    const loaded = page.waitForResponse((res) => res.url().endsWith("/shop/availability"));
    await page.goto(origin + url(lang, product));
    await loaded;
  };
  await visit("en", "wifigate-stay");
  assert.equal(await section.count(), 0);
  assert.equal(reads.length, 0);
  enabled = true;
  for (const [lang, product, width] of [["en", "wifigate-private-home", 1200], ["ar", "wifigate-stay", 320], ["he", "wifigate-all-large", 360]]) {
    await page.setViewportSize({ width, height: 880 });
    await visit(lang, product);
    await section.scrollIntoViewIfNeeded();
    const card = section.locator("article");
    await card.waitFor();
    assert.equal(await section.locator("h2").textContent(), reviewCopy(lang).title);
    assert.equal(await card.locator("h3").textContent(), "<b>Buyer</b>");
    assert.equal(await card.locator("b, br, img").count(), 0);
    assert.equal(await card.locator("video").getAttribute("preload"), "none");
    assert.deepEqual(await card.locator("li").allTextContents(), [
      "WIFIGATE Work M × 2", "WIFIGATE Manager × 1", "WIFIGATE Building L · 433.92 MHz × 1",
    ].map((line) => line.replace(/\d$/, (num) => Number(num).toLocaleString(lang))));
    assert.equal(await section.evaluate((node) => node.scrollWidth <= node.clientWidth), true);
  }
  assert.deepEqual(reads, ["", "", ""]);
  await section.locator(".shop-reviews__secondary").click();
  await section.locator("article").nth(1).waitFor();
  assert.equal(reads.at(-1), "after=a%2Bb%26%2F%3D");
  await section.locator(".shop-reviews__header button").click();
  const verify = section.locator(".shop-reviews__verify");
  const form = section.locator(".shop-reviews__form");
  const status = section.locator(".shop-reviews__panel [role=status]");
  const submitOrder = async () => {
    await verify.locator("[name=orderId]").fill(order.orderId.toLowerCase());
    await verify.locator("[name=email]").fill(order.email);
    await verify.locator("button").click();
  };
  const he = reviewCopy("he");
  await submitOrder();
  await status.getByText(he.invalid).waitFor();
  assert.equal(await form.isVisible(), false);
  await submitOrder();
  await form.waitFor();
  assert.equal(await section.evaluate((node) => node.scrollWidth <= node.clientWidth), true);
  await form.locator("[name=displayName]").fill("Test");
  await form.locator("[name=stars]").nth(3).check();
  for (const privateText of [order.orderId, order.email, "https://example.invalid", "123456789", "<b>", "\u202eText"]) {
    await form.locator("textarea").fill(privateText);
    await form.locator("[type=submit]").click();
    assert.equal(await form.locator("textarea").evaluate((node) => node.validationMessage), he.plain);
  }
  await form.locator("textarea").fill("Review text");
  const photo = { name: "photo.jpg", buffer: Buffer.from("fixture"), mimeType: "image/jpeg" };
  const photos = form.locator("[name=photos]");
  for (const invalid of [[photo, photo, photo], [{ ...photo, name: "wrong.ext" }], [{ ...photo, mimeType: "image/svg+xml" }]]) {
    await photos.setInputFiles(invalid);
    await form.locator("[type=submit]").click();
    await status.getByText(he.mediaInvalid).waitFor();
  }
  assert.equal(uploads.length, 0);
  await photos.setInputFiles([photo, photo]);
  await form.locator("[name=video]").setInputFiles({ ...photo, name: "video.mp4", mimeType: "video/mp4" });
  await form.locator("[type=submit]").click();
  await verify.waitFor();
  await submitOrder();
  await form.waitFor();
  assert.equal(await form.locator("textarea").inputValue(), "Review text");
  await form.locator("[type=submit]").click();
  await status.getByText(he.pending).waitFor();
  assert.equal(uploads.length, 2);
  for (const check of checks) assert.deepEqual(check, { body: order, key: "browser-app-check" });
  for (const [i, upload] of uploads.entries()) {
    assert.equal(upload.headers["x-review-token"], "fixture-" + (i + 2));
    assert.equal(upload.headers["x-firebase-appcheck"], "browser-app-check");
    assert.equal(upload.data.match(/name="media"/g)?.length, 3);
    assert.ok(!upload.data.includes(photo.name));
    assert.match(upload.data, /name="stars"\r\n\r\n4/);
    assert.ok(!upload.data.includes(order.email) && !upload.data.includes(order.orderId));
  }
  assert.equal(await section.locator("article").count(), 2);
  assert.deepEqual(errors, []);
});
