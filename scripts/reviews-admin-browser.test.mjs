import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { SITE_LANGUAGES } from "../js/site-languages.js";
import { founderAreaName } from "../js/founder-areas.js";
import { reviewAdminCopy } from "../js/reviews-admin-copy.js";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

const founder = { platformRole: "admin", admin: true, enrolled: true, verified: true };
const base = "/api/v1/product-reservations/admin/reviews";
const sample = (digit = "a") => ({
  id: digit.repeat(32), orderId: "S0000000001A", version: 2, status: "pending",
  displayName: "Example <b>buyer</b>", stars: 4, text: "First line\n<img src=x>",
  products: [{ product: "wifigate-building-rf", quantity: 2 }], createdAt: 1798473170000,
  media: ["image", "video"].map((type, index) => {
    const id = String(index + 1).repeat(32);
    return { id, type, url: base + "/" + digit.repeat(32) + "/media/" + id };
  }),
});

async function setup(t, options = {}) {
  const { origin, browser } = await startSite(t);
  const view = await scenario(browser, { ...founder, ...options });
  const { page, context } = view;
  t.after(() => context.close());
  page.setDefaultTimeout(12000);
  const requests = [], reviews = [sample(), sample("b")];
  const config = { reviewsVersion: 1, configured: true };
  let failure;
  await context.route("**/api/v1/shop/availability", route => route.fulfill({ json: config }));
  await context.route("**" + base + "**", route => {
    const req = route.request(), url = new URL(req.url());
    const headers = req.headers();
    requests.push({ method: req.method(), path: url.pathname, query: Object.fromEntries(url.searchParams),
      body: req.postDataJSON(), authorization: headers.authorization, appCheck: headers["x-firebase-appcheck"] });
    if (req.method() === "POST") {
      if (failure) return route.fulfill(failure);
      const review = reviews.find(item => url.pathname === base + "/" + item.id);
      const { status, version } = req.postDataJSON();
      Object.assign(review, { status, version: version + 1 });
      return route.fulfill({ json: { review } });
    }
    if (url.pathname.includes("/media/")) {
      const video = url.pathname.endsWith("2");
      const asset = video ? "vid/use-cases/roller-shutters-720p.mp4" : "img/manager/assignment/confirm-move-en.jpg";
      return route.fulfill({ path: fileURLToPath(new URL("../assets/" + asset, import.meta.url)),
        contentType: video ? "video/mp4" : "image/jpeg", headers: { "Cross-Origin-Resource-Policy": "same-origin" } });
    }
    const matching = reviews.filter(item => item.status === url.searchParams.get("status"));
    const paged = matching.length > 1 && !url.searchParams.has("after");
    return route.fulfill({ json: {
      reviews: paged ? matching.slice(0, 1) : matching.filter(row => !url.searchParams.get("after")?.endsWith(row.id)),
      nextCursor: paged ? "pending:1798473170000:" + reviews[0].id : null,
    } });
  });
  return { ...view, origin, requests, config, reviews,
    refuse(status, code) { failure = { status, json: { error: { code } } }; },
    action: name => page.locator('.reviews-admin [data-action="' + name + '"]'),
    open: (path = "reviews/", lang = "en") => page.goto(origin + "/dashboard/" + path + "?lang=" + lang) };
}

test("Reviews labels cover the site's locales", () => {
  for (const { code } of SITE_LANGUAGES) {
    const words = reviewAdminCopy(code);
    assert.equal(founderAreaName(code, "reviews"), words.title);
    assert.ok(Object.values(words).every(value => value?.trim()), code);
    if (code !== "en") assert.notEqual(words.intro, reviewAdminCopy("en").intro, code);
  }
});

test("Verified founder enters from the Hebrew dashboard, pages and publishes with version checks", async t => {
  const { open, page, action, requests, errors } = await setup(t);
  await open("", "he");
  const tile = page.locator("#home-founders #founder-tile-reviews");
  await tile.waitFor();
  assert.equal(await tile.locator("strong").innerText(), "ביקורות לקוחות");
  assert.equal(await tile.evaluate(node => node.closest(".founder-topic").dataset.topic), "marketing");
  await tile.click();
  await page.locator(".review-card").waitFor();
  assert.equal(await page.locator(".founder-nav [aria-current]").textContent(), "ביקורות לקוחות");
  assert.match(await page.locator(".review-card").innerText(), /S0000000001A/);
  assert.match(await page.locator(".review-products bdi").textContent(), /Building M · RF × 2/);
  assert.match(await page.locator(".review-rating").textContent(), /4\/5/);
  assert.equal(await page.locator(".review-card h2").textContent(), sample().displayName);
  assert.equal(await page.locator(".review-card img,.review-card h2 b").count(), 0);
  assert.equal(requests.length, 1, "attachments are private and lazy");
  await action("more").click();
  await page.locator(".review-card").nth(1).waitFor();
  assert.equal(requests[1].query.after, "pending:1798473170000:" + sample().id);
  await action("publish").first().click();
  await action("published").click();
  await action("reject").waitFor();
  assert.deepEqual(requests.find(row => row.method === "POST").body, { status: "published", version: 2 });
  assert.equal(await action("reject").textContent(), "הסרה מהאתר");
  await action("reject").click();
  await action("rejected").click();
  await action("publish").waitFor();
  assert.deepEqual(requests.filter(row => row.method === "POST").at(-1).body, { status: "rejected", version: 3 });
  assert.ok(requests.every(row => row.authorization === "Bearer isolated-token" && row.appCheck === "browser-app-check"));
  for (const width of [320, 390, 900, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
  }
  assert.deepEqual(errors, []);
});

test("Private image and video previews use authenticated blobs and release them on close and role change", async t => {
  const { open, page, requests, state, errors } = await setup(t);
  await open();
  await page.locator(".review-card").waitFor();
  await page.evaluate(() => {
    const release = URL.revokeObjectURL;
    window.discarded = [];
    URL.revokeObjectURL = value => { window.discarded.push(value); release(value); };
  });
  const previews = page.locator(".review-preview summary");
  await previews.first().click();
  await page.waitForFunction(() => document.querySelector(".review-preview img")?.naturalWidth > 0);
  await previews.first().click();
  await page.waitForFunction(() => window.discarded.length === 1);
  await previews.last().click();
  await page.waitForFunction(() => document.querySelector(".review-preview video[controls]")?.readyState > 0);
  assert.deepEqual(requests.slice(1).map(row => row.path), sample().media.map(media => media.url));
  assert.ok(requests.every(row => row.authorization === "Bearer isolated-token" && row.appCheck === "browser-app-check"));
  Object.assign(state, { platformRole: null, admin: false });
  await page.evaluate(() => window.fixtureChangeUser("other-member"));
  await page.locator(".review-card").waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => window.discarded.filter(value => value.startsWith("blob:")).length), 2);
  assert.equal(await page.locator(".founder-nav").count(), 0);
  assert.deepEqual(errors, []);
});

test("An ineligible order refuses publication locally and a stale decision requires a refresh", async t => {
  const { open, page, action, refuse, calls, errors } = await setup(t);
  await open();
  refuse(403, "REVIEW_NOT_ELIGIBLE");
  await action("publish").click();
  await page.getByText(reviewAdminCopy("en").ineligible).waitFor();
  assert.ok(await action("publish").isDisabled());
  assert.ok(await action("reject").isEnabled());
  assert.equal(calls.includes("signout"), false);
  refuse(409, "VERSION_CONFLICT");
  await action("reject").click();
  await page.getByText(reviewAdminCopy("en").conflict).waitFor();
  assert.ok(await action("reject").isDisabled());
  await action("refresh").click();
  await action("publish").waitFor();
  assert.ok(await action("publish").isEnabled());
  assert.deepEqual(errors, []);
});

test("An older shop API exposes no tile, navigation entry or review data", async t => {
  const { open, page, config, requests } = await setup(t);
  delete config.reviewsVersion;
  await open("");
  await page.locator("#founder-tile-platform").waitFor();
  assert.equal(await page.locator("#founder-tile-reviews").count(), 0);
  await open("sales/");
  await page.locator(".founder-nav").waitFor();
  assert.equal(await page.locator('[data-founder-nav="reviews"]').count(), 0);
  await open();
  await page.locator("#platform-retry").waitFor();
  assert.equal(await page.locator(".reviews-admin").count(), 0);
  assert.deepEqual(requests, []);
});

test("A direct link cannot fetch reviews without a founder role and second factor", async t => {
  const { open, page, state, requests } = await setup(t, { verified: false });
  await open();
  await page.locator("#platform-security").waitFor();
  Object.assign(state, { verified: true, admin: false, platformRole: null });
  await open();
  await page.getByText("This page is for WIFIGATE Founders only.").waitFor();
  assert.equal(await page.locator(".reviews-admin,.founder-nav").count(), 0);
  assert.deepEqual(requests, []);
});
