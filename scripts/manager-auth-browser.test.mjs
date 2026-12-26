import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { startSite } from "./platform-test-fixtures.mjs";

test("Manager authenticator keeps site styling, RTL, keyboard focus and formatted-code paste", async (t) => {
  const { origin, browser } = await startSite(t);
  const source = (await readFile(new URL("../dashboard/manager/index.html", import.meta.url), "utf8"))
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
    // This isolated MFA fixture removes the startup script, so apply its
    // production styles directly instead of waiting for that script's loader.
    .replace(/ media="print" data-manager-style/g, "");
  for (const language of ["en", "he"]) for (const width of [390, 1440]) {
    await t.test(`${language} ${width}px`, async () => {
      const page = await browser.newPage({ viewport: { width, height: 740 } });
      t.after(() => page.close());
      await page.route(origin + "/js/site-auth.js*", (route) => route.fulfill({
        contentType: "application/javascript",
        body: `export async function resolveTotp(resolver, factor, code) {
          window.verifications.push({factor,code});
          if(code !== "123456") throw {code:"auth/invalid-verification-code"};
          return {user:{uid:"synthetic-user"}};
        }`,
      }));
      await page.route(origin + "/manager-auth-fixture", (route) => route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: source.replace('lang="en" dir="ltr"', `lang="${language}" dir="${language === "he" ? "rtl" : "ltr"}"`),
      }));
      await page.goto(origin + "/manager-auth-fixture");
      await page.evaluate(async () => {
        const { requestMfaChallenge } = await import("/js/host-mfa-challenge.js");
        window.verifications = [];
        window.result = "pending";
        window.challenge = requestMfaChallenge({ hints: [{ factorId: "totp", uid: "fixture-factor" }] })
          .then(() => { window.result = "verified"; }, () => { window.result = "cancelled"; });
      });
      const code = page.locator('#mfa-challenge input[name="code"]');
      await code.waitFor({ state: "visible" });
      assert.equal(await code.evaluate((el) => document.activeElement === el), true);
      assert.equal(await code.evaluate((el) => getComputedStyle(el).direction), "ltr");
      const cells = page.locator(".mfa-dialog__cells");
      assert.equal(await cells.locator("> span").count(), 6);
      assert.equal(await cells.getAttribute("aria-hidden"), "true");
      assert.equal(await cells.evaluate((el) => getComputedStyle(el).direction), "ltr");
      assert.equal(await code.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2) === el;
      }), true);
      // No frame surrounds the code; a neutral border marks the typing position.
      const borders = () => cells.locator("> span").evaluateAll((items) => items.map((el) => getComputedStyle(el).borderTopColor));
      const plain = "rgb(203, 213, 225)", active = "rgb(82, 99, 122)";
      assert.equal(await page.locator(".mfa-dialog__entry").evaluate((el) => getComputedStyle(el).outlineStyle), "none");
      assert.deepEqual(await borders(), [active, plain, plain, plain, plain, plain]);
      assert.equal(await page.locator(".mfa-dialog__count").innerText(), "0 / 6");
      assert.match(await page.getByRole("timer").innerText(), /02:00|01:59/);
      assert.equal(await page.locator('#mfa-challenge button[type="submit"]').isDisabled(), true);
      assert.equal(await page.locator('#mfa-challenge select').isVisible(), false);
      assert.equal(await page.locator('.mfa-dialog__button--primary').evaluate((el) => getComputedStyle(el).backgroundColor), "rgb(0, 0, 0)");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await code.fill("000000");
      await page.locator('#mfa-challenge button[type="submit"]').click();
      await page.locator('#mfa-challenge [data-tone="error"]').waitFor();
      assert.equal(await code.inputValue(), "");
      assert.equal(await code.evaluate((el) => document.activeElement === el), true);
      assert.equal(await page.evaluate(() => window.result), "pending");
      await code.evaluate((el) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData("text", "123 456");
        el.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
      });
      assert.equal(await code.inputValue(), "123456");
      assert.deepEqual(await cells.locator("> span").allTextContents(), ["1", "2", "3", "4", "5", "6"]);
      assert.deepEqual(await borders(), [plain, plain, plain, plain, plain, active]);
      assert.equal(await page.locator(".mfa-dialog__count").innerText(), "6 / 6");
      assert.equal(await page.locator('#mfa-challenge button[type="submit"]').isEnabled(), true);
      // Paste prepares the code; only a deliberate submit verifies it.
      assert.equal(await page.evaluate(() => window.verifications.length), 1);
      await code.press("Enter");
      await page.locator('#mfa-challenge').waitFor({ state: "hidden" });
      assert.equal(await page.evaluate(() => window.result), "verified");
      assert.equal(await code.inputValue(), "");
      assert.equal(await page.locator(".mfa-dialog__count").innerText(), "0 / 6");
    });
  }
});

test("the generated Hebrew sign-in dialog fits a narrow screen in dark mode", async (t) => {
  const { origin, browser } = await startSite(t);
  const page = await browser.newPage({ viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  t.after(() => page.close());
  const source = (await readFile(new URL("../he/login/index.html", import.meta.url), "utf8"))
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  await page.route(origin + "/he/login/", (route) => route.fulfill({ contentType: "text/html; charset=utf-8", body: source }));
  await page.route(origin + "/js/site-auth.js*", (route) => route.fulfill({
    contentType: "application/javascript",
    body: "export const resolveTotp = () => Promise.reject(new Error('Verification is outside this display check'));",
  }));
  await page.goto(origin + "/he/login/");
  await page.evaluate(async () => {
    const { requestMfaChallenge } = await import("/js/host-mfa-challenge.js");
    void requestMfaChallenge({ hints: [{ factorId: "totp", uid: "fixture-factor" }] }).catch(() => {});
  });
  const dialog = page.locator("#mfa-challenge");
  const code = dialog.locator("input[name=code]");
  await code.fill("123");
  assert.equal(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor), "rgb(23, 32, 51)");
  assert.equal(await dialog.locator(".mfa-dialog__count").innerText(), "3 / 6");
  assert.equal(await dialog.locator(".mfa-dialog__cells").evaluate((el) => {
    const bounds = [...el.children].map((cell) => cell.getBoundingClientRect());
    return bounds.length === 6 && bounds[0].left >= 0 && bounds.at(-1).right <= innerWidth &&
      bounds.every((cell, index) => index === 0 || cell.left > bounds[index - 1].right);
  }), true);
  assert.match(await page.getByRole("timer").innerText(), /זמן להזנת הקוד:\s+0[12]:\d{2}/);
  assert.equal(await dialog.locator('button[type="submit"]').isDisabled(), true);
  assert.equal(await dialog.evaluate((el) => el.scrollWidth > el.clientWidth), false);
  await dialog.locator("[data-cancel]").click();
  await page.evaluate(async () => {
    const { requestMfaChallenge } = await import("/js/host-mfa-challenge.js");
    window.result = null;
    void requestMfaChallenge({ hints: [{ factorId: "totp", uid: "fixture-factor" }] }, {}, { timeoutMs: 1000 })
      .catch((error) => { window.result = error.code; });
  });
  const restart = dialog.getByRole("button", { name: "התחלת אימות חדש" });
  await restart.waitFor();
  assert.equal(await code.isDisabled(), true);
  assert.equal(await restart.isEnabled(), true);
  await restart.click();
  assert.equal(await page.evaluate(() => window.result), "mfa-restart-required");
});
