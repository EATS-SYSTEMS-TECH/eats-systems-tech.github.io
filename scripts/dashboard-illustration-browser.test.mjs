import assert from "node:assert/strict";
import test from "node:test";
import { illustrationCopy } from "../js/dashboard-illustration-copy.js";
import { RTL_LANGUAGES, SITE_LANGUAGES } from "../js/site-languages.js";
import { scenario, startSite, waitForDashboardStartup } from "./platform-test-fixtures.mjs";

const endpoint = "/api/v1/platform/me/illustration";
const choices = ["neutral", "man", "woman"];
const edit = "#home-account #profile-illustration-edit";
const picker = "#home-account #profile-illustration-picker";
const save = "#profile-illustration-save";
const cancel = "#profile-illustration-cancel";
const status = "#profile-illustration-status";
const radio = id => `${picker} input[name="illustration"][value="${id}"]`;

// Each browser context has independent storage. Only this mocked account
// endpoint carries the saved choice between sessions. Tests can hold a reply
// or return an error without changing the persisted value.
function remote(illustration = "neutral") {
  const calls = [];
  const replies = [];
  return {
    calls, replies,
    async handle(route) {
      const request = route.request();
      const method = request.method();
      calls.push(method === "PUT" ? request.postDataJSON() : method);
      if (replies.length) return route.fulfill(await replies.shift());
      if (method === "PUT") illustration = request.postDataJSON()?.illustration;
      return route.fulfill({ json: { illustration } });
    },
  };
}

async function session(t, browser, api, options = {}) {
  const { context, page, errors } = await scenario(browser, {
    host: "no-plan", manager: "active", verified: true, enrolled: true, ...options,
  });
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  await context.route("**" + endpoint, api.handle);
  page.setDefaultTimeout(8000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  return page;
}

async function reveal(page) {
  await page.waitForFunction(() => document.querySelector("#dashboard-loading-progress")?.value === 4);
  await page.clock.fastForward(7000);
  await waitForDashboardStartup(page);
}

async function openAccount(page, origin, language = "en") {
  await page.goto(origin + "/dashboard/?lang=" + language);
  await reveal(page);
  await page.locator("#home-profile").click();
  await page.locator(edit).waitFor();
}

async function image(page, id) {
  const img = page.locator(`${edit}[data-illustration="${id}"] img`);
  await img.waitFor();
  return img.evaluate(async node => {
    await node.decode();
    return node.currentSrc;
  });
}

async function checkHeader(page, id) {
  const images = page.locator("#manager-profile img[data-profile-illustration]");
  assert.deepEqual(await images.evaluateAll(nodes => nodes.map(img => img.dataset.profileIllustration)), [id, id]);
}

async function choose(page, id) {
  // Select via the visible label so this also exercises the mobile hit target.
  const copy = illustrationCopy(await page.locator("html").getAttribute("lang"));
  await page.locator(picker).getByText(copy[id], { exact: true }).click();
  assert.ok(await page.locator(radio(id)).isChecked());
  return image(page, id);
}

test("Account illustrations preview inline, cancel without a write and persist across browser sessions", async t => {
  const { browser, origin } = await startSite(t);
  const api = remote();
  const page = await session(t, browser, api);
  await openAccount(page, origin);
  const neutral = await image(page, "neutral");
  assert.ok(await page.locator(picker).isHidden());
  await page.locator(edit).click();
  assert.equal(await page.locator("dialog[open]").count(), 1);
  assert.ok(await page.locator(radio("neutral")).isChecked());
  const man = await choose(page, "man");
  await checkHeader(page, "neutral");
  await page.locator(cancel).click();
  assert.ok(await page.locator(picker).isHidden());
  assert.equal(await image(page, "neutral"), neutral);
  assert.deepEqual(api.calls, ["GET"]);

  await page.locator(edit).click();
  assert.ok(await page.locator(radio("neutral")).isChecked());
  const woman = await choose(page, "woman");
  assert.equal(new Set([neutral, man, woman]).size, 3);
  await page.locator(save).click();
  await page.locator(picker).waitFor({ state: "hidden" });
  assert.equal(await image(page, "woman"), woman);
  await checkHeader(page, "woman");
  assert.deepEqual(api.calls, ["GET", { illustration: "woman" }]);

  const next = await session(t, browser, api, { mobile: true });
  await openAccount(next, origin, "he");
  assert.equal(await image(next, "woman"), woman);
  await checkHeader(next, "woman");
  await next.locator(edit).click();
  assert.ok(await next.locator(radio("woman")).isChecked());
  await choose(next, "neutral");
  await next.locator(save).click();
  await next.locator(picker).waitFor({ state: "hidden" });
  await checkHeader(next, "neutral");
  assert.deepEqual(api.calls, ["GET", { illustration: "woman" }, "GET", { illustration: "neutral" }]);
});

test("An unavailable, missing or invalid account preference falls back to neutral without writing a default", async t => {
  const { browser, origin } = await startSite(t);
  for (const reply of [
    { status: 503, json: { error: { code: "UNAVAILABLE" } } },
    { json: {} },
    { json: { illustration: "unknown" } },
  ]) {
    const api = remote();
    api.replies.push(reply);
    const page = await session(t, browser, api);
    await openAccount(page, origin);
    await image(page, "neutral");
    await page.locator(edit).click();
    assert.ok(await page.locator(radio("neutral")).isChecked());
    assert.deepEqual(api.calls, ["GET"]);
    await choose(page, "man");
    await page.locator(save).click();
    await page.locator(picker).waitFor({ state: "hidden" });
    assert.deepEqual(api.calls, ["GET", { illustration: "man" }]);
  }
});

test("A failed or malformed save keeps the selection and allows retry", async t => {
  const { browser, origin } = await startSite(t);
  const api = remote();
  const page = await session(t, browser, api, { viewport: { width: 320, height: 740 } });
  await openAccount(page, origin, "he");
  await page.locator(edit).click();
  await choose(page, "woman");
  for (const reply of [{ status: 503, json: { error: { code: "UNAVAILABLE" } } }, { json: {} }]) {
    api.replies.push(reply);
    await Promise.all([
      page.waitForResponse(r => r.url().endsWith(endpoint) && r.request().method() === "PUT"),
      page.locator(save).click(),
    ]);
    await page.locator(status).filter({ hasText: illustrationCopy("he").failed }).waitFor();
    assert.ok(await page.locator(radio("woman")).isChecked());
    assert.ok(await page.locator(save).isEnabled());
    await checkHeader(page, "neutral");
  }
  await page.locator(save).click();
  await page.locator(picker).waitFor({ state: "hidden" });
  await image(page, "woman");
  assert.deepEqual(api.calls, ["GET", ...Array(3).fill({ illustration: "woman" })]);
});

for (const method of ["GET", "PUT"]) test(`Switching accounts discards a late illustration ${method} response`, async t => {
  const { browser, origin } = await startSite(t);
  const api = remote();
  const page = await session(t, browser, api);
  const held = Promise.withResolvers();
  const requested = page.waitForRequest(r => r.url().endsWith(endpoint) && r.method() === method);
  if (method === "GET") api.replies.push(held.promise);
  await openAccount(page, origin);
  if (method === "PUT") {
    await image(page, "neutral");
    await page.locator(edit).click();
    await choose(page, "man");
    api.replies.push(held.promise);
    await page.locator(save).click();
  }
  const pending = await requested;
  // The second account's saved choice differs from both the initial
  // neutral fallback and the first account's late "man" response.
  api.replies.push({ json: { illustration: "woman" } });
  await page.evaluate(() => window.fixtureChangeUser("second-account"));
  await page.locator("#home-account").waitFor({ state: "hidden" });
  await page.locator("#home-profile").click();
  const replacement = await image(page, "woman");
  await page.locator(edit).click();
  held.resolve({ json: { illustration: "man" } });
  const response = await pending.response();
  if (response) await response.finished();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await image(page, "woman"), replacement);
  await checkHeader(page, "woman");
  assert.ok(await page.locator(picker).isVisible());
  assert.ok(await page.locator(radio("woman")).isChecked());
  assert.deepEqual(api.calls, method === "GET" ? ["GET", "GET"] : ["GET", { illustration: "man" }, "GET"]);
});

test("Founder preview uses only a sample illustration without reading or writing the founder's preference", async t => {
  const { browser, origin } = await startSite(t);
  const api = remote("woman");
  const page = await session(t, browser, api, { admin: true, platformRole: "admin" });
  await openAccount(page, origin);
  await image(page, "woman");
  await page.locator("#home-account .home-drawer-close").click();
  await page.locator(".founder-preview__toggle").click();
  await page.locator('.founder-preview__option input[value="pay"]').check();
  await Promise.all([
    page.waitForURL(url => url.searchParams.get("preview") === "profile"),
    page.locator(".founder-preview__action").click(),
  ]);
  await reveal(page);
  await page.locator("#home-profile").click();
  await image(page, "neutral");
  await page.locator(edit).click();
  await choose(page, "man");
  await page.locator(save).click();
  await page.locator(picker).waitFor({ state: "hidden" });
  await image(page, "man");
  await checkHeader(page, "man");
  await page.locator("#home-account .home-drawer-close").click();
  const pay = page.locator('.founder-preview__pages a[href*="preview=pay"]');
  if (!await pay.isVisible()) await page.locator(".founder-preview__toggle").click();
  await pay.click();
  await reveal(page);
  await page.locator('#pay-root .pay-shell[data-mode="workspace"]').waitFor();
  await checkHeader(page, "man");
  assert.deepEqual(api.calls, ["GET"]);
});

test("All published languages show the complete illustration picker on mobile and desktop", async t => {
  const { browser, origin } = await startSite(t);
  const api = remote();
  const page = await session(t, browser, api);
  for (const { code } of SITE_LANGUAGES) await t.test(code, async () => {
    const copy = illustrationCopy(code);
    await openAccount(page, origin, code);
    assert.equal(await page.locator("html").getAttribute("lang"), code);
    assert.equal(await page.locator("html").getAttribute("dir"), RTL_LANGUAGES.has(code) ? "rtl" : "ltr");
    await page.locator(edit).click();
    const panel = page.locator(picker);
    await panel.waitFor();
    for (const [width, height] of [[320, 740], [1440, 950]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await panel.getByText(copy.title, { exact: true }).isVisible());
      assert.ok(await panel.getByText(copy.hint, { exact: true }).isVisible());
      assert.equal(await panel.getByRole("radio").count(), choices.length);
      for (const id of choices) {
        assert.ok(await panel.getByRole("radio", { name: copy[id], exact: true }).isVisible(), copy[id]);
      }
      assert.equal(await page.locator(save).innerText(), copy.save);
      assert.equal(await page.locator(cancel).innerText(), copy.cancel);
      const overflow = await panel.evaluate(root => {
        const elements = [document.documentElement, root.closest("dialog"), root, ...root.querySelectorAll("*")];
        return elements.filter(node => node.clientWidth && (node.scrollWidth > node.clientWidth + 1 ||
          (node.clientHeight && node.scrollHeight > node.clientHeight + 1 && getComputedStyle(node).overflowY === "hidden")))
          .map(node => node.id || node.className || node.tagName);
      });
      assert.deepEqual(overflow, [], `${code} at ${width}px`);
    }
  });
});
