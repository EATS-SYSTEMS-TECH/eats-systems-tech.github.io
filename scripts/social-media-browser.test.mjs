import assert from "node:assert/strict";
import test from "node:test";
import { scenario, startSite } from "./platform-test-fixtures.mjs";

test("founder opens Social Media and approves a staged image from the dashboard", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, {
    admin: true, platformRole: "admin", enrolled: true, verified: true,
  });
  const calls = [];
  await context.route("**/api/v1/social-media/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const headers = { "access-control-allow-origin": "*" };
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: {
        ...headers,
        "access-control-allow-methods": "GET, PUT, POST",
        "access-control-allow-headers": "authorization, content-type, x-firebase-appcheck",
      } });
    }
    if (path.endsWith("/availability")) {
      return route.fulfill({ headers, json: {
        stagingEnabled: true, publishingEnabled: false, uploadLimit: 12582912, captionLimit: 2200,
        mediaTypes: ["image/jpeg", "image/png", "video/mp4"],
      } });
    }
    calls.push({ path, method: request.method(), body: request.postDataBuffer() });
    return route.fulfill({ headers, json: path.endsWith("/posts")
      ? { post: { status: "staged", publishingEnabled: false } }
      : { uploadId: path.split("/").at(-1) } });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto(origin + "/dashboard/?lang=he");
  await page.waitForFunction(() => document.querySelector("#dashboard-loading-progress")?.value === 4);
  await page.clock.fastForward(7000);
  await page.locator(".platform-admin-tools-toggle").click();
  await page.locator("#platform-social-media-entry").click();
  const form = page.locator("#social-form");
  await form.waitFor();
  assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
  const approve = page.locator("#social-approve");
  assert.equal(await approve.isDisabled(), true);
  const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPF8AAAAASUVORK5CYII=", "base64");
  await page.locator("#social-file").setInputFiles({ name: "test.png", mimeType: "image/png", buffer: image });
  await page.locator("#social-status").getByText("המדיה הועלתה.").waitFor();
  assert.equal(await approve.isDisabled(), true);
  await page.locator("#social-caption").fill("Test caption");
  await approve.click();
  await page.getByText("הפוסט אושר ונשמר. הוא עדיין לא נשלח לסושיאל.").waitFor();
  assert.equal(calls.length, 2);
  assert.equal(calls[0].method, "PUT");
  assert.deepEqual(calls[0].body, image);
  assert.deepEqual(JSON.parse(calls[1].body), {
    uploadId: calls[0].path.split("/").at(-1),
    caption: "Test caption",
  });
});

test("an account without founder access cannot open the direct page", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { admin: true, enrolled: true, verified: true });
  await context.route("**/api/v1/social-media/availability", (route) => route.fulfill({
    status: 403,
    headers: { "access-control-allow-origin": "*" },
    json: { error: { code: "SOCIAL_MEDIA_FOUNDER_REQUIRED" } },
  }));
  await page.goto(origin + "/dashboard/social-media/");
  await page.getByText("Access is restricted to authorized founders.").waitFor();
  assert.equal(await page.locator("#social-form").isHidden(), true);
});
