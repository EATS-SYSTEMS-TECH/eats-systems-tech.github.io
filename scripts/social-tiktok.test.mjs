import assert from "node:assert/strict";
import test from "node:test";
import { scenario, startSite } from "./platform-test-fixtures.mjs";
import { tiktokDestination } from "../js/social-tiktok.js";

const site = "https://wifigate.io";
const account = "@wifigate.io";
const redirectUri = site + "/dashboard/social-media/tiktok-callback/";
const scopes = ["user.info.basic", "user.info.profile", "video.upload"];
const accountPath = "/api/v1/social-media/accounts/tiktok";
const headers = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "authorization,content-type,x-firebase-appcheck",
};
const destination = { platform: "tiktok", account, connectionAvailable: true, publishingEnabled: true, draft: true, mediaTypes: ["video/mp4"], liveCaptionRequired: false };
const availability = {
  stagingEnabled: true, publishingEnabled: true, captionRequired: false, tiktokConnectionEnabled: true, postHistoryEnabled: true,
  mediaTypes: ["image/png", "video/mp4"], uploadLimit: 12582912, captionLimit: 2200,
  selectablePlatforms: ["tiktok"], destinations: [destination], delivery: { mode: "live", platforms: ["tiktok"] },
};

async function dashboard(t, { extra, connection, respond, query = "" }) {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { admin: true, platformRole: "admin", enrolled: true, verified: true, mobile: true });
  // The connection starts only from the public origin, so serve the files there.
  await context.route(site + "/**", async route => {
    const url = new URL(route.request().url());
    await route.fulfill({ response: await context.request.get(origin + url.pathname + url.search) });
  });
  await context.route("https://www.tiktok.com/**", route => route.fulfill({
    headers: { "cross-origin-opener-policy": "same-origin" }, contentType: "text/html", body: "<title>Mock consent</title>",
  }));
  const writes = [];
  await context.route("**/api/v1/social-media/**", route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const reply = (json, status = 200) => route.fulfill({ headers, json, status });
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (path.endsWith("/availability")) return reply({ ...availability, ...extra });
    if (request.method() === "GET" && path === accountPath) return reply({ account, clientId: "awfixture123", redirectUri, scopes, ...connection() });
    if (request.method() === "PUT") return reply({ uploadId: path.split("/").at(-1) });
    if (request.method() !== "GET") writes.push([request.method(), path, request.postDataJSON()]);
    return respond({ request, path, reply });
  });
  await page.goto(site + "/dashboard/social-media/" + query);
  await page.locator("#social-tiktok-connection button").first().waitFor();
  return { page, context, writes };
}

test("only the approved TikTok brand account that takes MP4 is a destination", () => {
  assert.equal(tiktokDestination([destination]), destination);
  assert.equal(tiktokDestination([{ ...destination, account: "@other" }]), undefined);
  assert.equal(tiktokDestination([{ ...destination, mediaTypes: ["image/jpeg"] }]), undefined);
  assert.equal(tiktokDestination(undefined), undefined);
});

test("TikTok consent is one-use, rejects foreign returns and controls whether TikTok can be selected", async t => {
  let version = 0, status = "disconnected";
  const errors = { "wrong-profile": "TIKTOK_WRONG_ACCOUNT", "partial": "TIKTOK_CONSENT_REQUIRED" };
  const { page, context, writes } = await dashboard(t, {
    query: "?lang=he",
    connection: () => ({ version, status }),
    respond({ request, path, reply }) {
      if (!path.startsWith(accountPath)) return reply({ items: [], nextCursor: null });
      const failure = errors[request.postDataJSON().code];
      if (failure) return reply({ error: { code: failure } }, 409);
      status = request.method() === "DELETE" ? "disconnected" : "connected";
      return reply({ account, status, version: ++version, verifiedAt: null, expiresAt: null });
    },
  });
  const tile = page.locator("input[value=tiktok]");
  const state = page.locator("#availability-tiktok");
  const connect = page.getByRole("button", { name: /^(חיבור עם|חידוש הרשאות) TikTok$/ });
  assert.equal(await tile.isDisabled(), true);
  assert.equal(await state.innerText(), "נדרש אישור");
  const used = new Set();
  async function consent() {
    const opened = context.waitForEvent("page");
    await connect.click();
    const popup = await opened;
    await popup.waitForURL("https://www.tiktok.com/v2/auth/authorize/?*");
    const params = Object.fromEntries(new URL(popup.url()).searchParams);
    assert.deepEqual({ ...params, state: "" }, { client_key: "awfixture123", response_type: "code", redirect_uri: redirectUri, scope: scopes.join(","), state: "" });
    assert.match(params.state, /^[a-f0-9-]{36}$/);
    assert.equal(used.has(params.state), false);
    used.add(params.state);
    assert.equal(await popup.evaluate(() => window.opener), null);
    return { popup, state: params.state };
  }
  const foreign = await consent();
  await foreign.popup.goto(redirectUri + "?state=bad&code=foreign");
  assert.equal(foreign.popup.url(), redirectUri);
  await foreign.popup.goto(redirectUri + "?state=00000000-0000-4000-8000-000000000000&code=foreign", { waitUntil: "commit" });
  await page.getByRole("button", { name: "ביטול החיבור" }).click();
  for (const suffix of ["&error=access_denied&error_description=x", "&code=a&code=b"]) {
    const denied = await consent();
    await denied.popup.goto(redirectUri + "?state=" + denied.state + suffix, { waitUntil: "commit" });
    await connect.waitFor();
  }
  assert.deepEqual(writes, []);
  for (const [code, message] of [["wrong-profile", /נבחר חשבון אחר/], ["partial", /אשרו את כל ההרשאות/]]) {
    const refused = await consent();
    await refused.popup.goto(redirectUri + "?state=" + refused.state + "&code=" + code, { waitUntil: "commit" });
    await page.getByText(message).waitFor();
    assert.equal(await tile.isDisabled(), true);
  }
  const accepted = await consent();
  await accepted.popup.goto(redirectUri + "?code=example*0%21&scopes=" + encodeURIComponent(scopes.join(",")) + "&state=" + accepted.state, { waitUntil: "commit" });
  await page.getByText(/כדי לשלוח טיוטה\. את הפרסום משלימים/).waitFor();
  assert.equal(await state.innerText(), "מוכן לשליחת טיוטה");
  assert.equal(await tile.isEnabled(), true);
  assert.equal(await tile.isChecked(), false);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.getByRole("button", { name: "בדיקת חיבור TikTok" }).click();
  await page.getByRole("button", { name: "ניתוק TikTok מהדשבורד" }).click();
  await page.getByRole("button", { name: "חיבור עם TikTok" }).waitFor();
  assert.equal(await tile.isDisabled(), true);
  assert.deepEqual(writes, [
    ["POST", accountPath + "/connect", { code: "wrong-profile", version: 0 }],
    ["POST", accountPath + "/connect", { code: "partial", version: 0 }],
    ["POST", accountPath + "/connect", { code: "example*0!", version: 0 }],
    ["POST", accountPath + "/verify", { version: 1 }],
    ["DELETE", accountPath, { version: 2 }],
  ]);
  const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, location.href]));
  assert.doesNotMatch(stored, /example\*0/);
});

test("a connected account with drafts turned off cannot be selected", async t => {
  const { page } = await dashboard(t, {
    extra: { destinations: [{ ...destination, publishingEnabled: false }], delivery: { mode: "live", platforms: [] } },
    connection: () => ({ version: 1, status: "connected" }),
    respond: ({ reply }) => reply({ items: [], nextCursor: null }),
  });
  await page.getByText("TikTok drafts are off.").waitFor();
  assert.equal(await page.locator("input[value=tiktok]").isDisabled(), true);
  assert.equal(await page.locator("#availability-tiktok").innerText(), "Drafts off");
});

test("approval sends one TikTok draft and says a person must finish it in the app", async t => {
  let post;
  const { page, writes } = await dashboard(t, {
    connection: () => ({ version: 4, status: "connected" }),
    respond({ request, path, reply }) {
      if (request.method() === "GET") return reply(path.endsWith("/posts") ? { items: post ? [post] : [], nextCursor: null } : { post });
      const data = request.postDataJSON();
      if (path.endsWith("/posts")) {
        post = { id: data.uploadId, caption: data.caption, platforms: data.platforms, mediaType: "video/mp4", approvedAt: "2026-12-31T10:00:00Z",
          targets: [{ platform: "tiktok", account, assetId: "fixture", status: "staged" }] };
      } else Object.assign(post.targets[0], { status: "awaiting_completion", deliveryMode: "live", attempt: 1 });
      return reply({ post });
    },
  });
  const approve = page.locator("#social-approve");
  await page.locator("#availability-tiktok").getByText("Ready for drafts").waitFor();
  await page.locator("label:has(input[value=tiktok])").click();
  assert.equal(await approve.innerText(), "Approve and send draft to TikTok");
  assert.match(await page.locator("#social-mode").innerText(), /draft only, without the text\. A person finishes it in the TikTok app/);
  await page.locator("#social-file").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from("image") });
  assert.match(await page.locator("#social-format-note").innerText(), /MP4/);
  assert.equal(await approve.isDisabled(), true);
  await page.locator("#social-file").setInputFiles({ name: "a.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(64) });
  await page.getByText("Media uploaded.").waitFor();
  await approve.click();
  await page.locator("#social-status").getByText("The draft is in the TikTok inbox. Open the app to finish publishing.").waitFor();
  assert.deepEqual(writes.map(([method, path]) => [method, path]), [
    ["POST", "/api/v1/social-media/posts"], ["POST", "/api/v1/social-media/posts/" + post.id + "/publish"],
  ]);
  assert.deepEqual(writes[1][2], { mode: "live", platforms: ["tiktok"] });
});
