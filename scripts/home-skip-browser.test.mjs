import assert from "node:assert/strict";
import test from "node:test";
import { startSite } from "./platform-test-fixtures.mjs";

// Check the generated page, where one replay button replaces the template's
// original media controls. Tab must reach it without scrolling it under the nav.
async function checkSkip(page) {
  await page.keyboard.press("Tab");
  await page.waitForFunction(() => {
    const skip = document.querySelector(".skip-link:focus-visible");
    return skip && skip.getBoundingClientRect().top >= 0;
  });
  await page.keyboard.press("Enter");
  await page.locator("main#main-content:focus").waitFor();
  await page.keyboard.press("Tab");
  const replay = page.locator("#hero-replay:focus-visible");
  await replay.waitFor();
  const { top, headerBottom, clear } = await replay.evaluate(button => {
    const box = button.getBoundingClientRect();
    const headerBottom = document.querySelector(".site-header").getBoundingClientRect().bottom;
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return { top: box.top, headerBottom, clear: button.contains(hit) };
  });
  assert.ok(top >= headerBottom, `Replay starts at ${top}px under a header ending at ${headerBottom}px`);
  assert.ok(clear, "The focused replay button must be reachable");
}

async function checkFooter(page, selector) {
  const links = page.locator(selector);
  await links.first().hover();
  await page.waitForFunction(blue, selector + ":hover");
  // Moving the mouse away and tabbing to a different link makes the keyboard
  // check independent of the previous hover and its color transition.
  await page.mouse.move(0, 0);
  await links.first().focus();
  await page.keyboard.press("Tab");
  assert.ok(await links.nth(1).evaluate(link => link === document.activeElement));
  await page.waitForFunction(blue, selector + ":focus-visible:not(:hover)");

  function blue(query) {
    const link = document.querySelector(query);
    if (!link) return false;
    const style = getComputedStyle(link);
    return style.backgroundColor === "rgb(20, 107, 255)" && style.borderTopColor === style.backgroundColor;
  }
}

test("home keyboard entry and footer controls", async t => {
  const { origin, browser } = await startSite(t);
  for (const path of ["/index.html", "/he/"]) for (const width of [320, 1440]) {
    await t.test(`${path} at ${width}px`, async () => {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      try {
        await page.route(url => url.origin !== origin, route => route.abort());
        await page.addInitScript(() => localStorage.setItem("wifigate-cookie-consent-v1",
          JSON.stringify({ version: 1, analytics: false, savedAt: Date.now() })));
        assert.equal((await page.goto(origin + path)).status(), 200);
        await page.evaluate(() => document.fonts.ready);
        await checkSkip(page);
        await checkFooter(page, ".site-footer__store");
        await checkFooter(page, ".site-footer__social-link");
      } finally {
        await page.close();
      }
    });
  }
});
