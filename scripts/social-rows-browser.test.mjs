import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { scenario, startSite } from "./platform-test-fixtures.mjs";
import { calendarRange, scheduleInstant, scheduleZones } from "../js/social-calendar.js";
import { networkPermalink } from "../js/social-history.js";
import { rowCandidate } from "../js/social-rows.js";

const headers = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "authorization,content-type,x-firebase-appcheck",
};
const base = "/api/v1/social-media";
const english = (he, en) => en;

// The real page markup, styles and API bundle, without the page controller, so
// each module is mounted with the exact arguments under test.
async function modules(t, respond, { hebrew = false, stub = "", timezoneId = "America/New_York" } = {}) {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, {
    admin: true, platformRole: "admin", enrolled: true, verified: true, timezoneId, viewport: { width: 390, height: 844 },
  });
  const html = (await readFile(new URL("../dashboard/social-media/index.html", import.meta.url), "utf8"))
    .replace(/<script type="module" src="\/js\/social-media\.js[^>]*><\/script>/, "")
    .replace(/<script src="\/js\/manager-loading\.js[\s\S]*?<\/script>/, "")
    .replace(/<html lang="en" dir="ltr" data-social-loading>/, hebrew ? '<html lang="he" dir="rtl">' : '<html lang="en" dir="ltr">')
    .replaceAll('media="print" data-social-style', "")
    .replace(/ inert aria-busy="true"/, "")
    .replace("</head>", "<style>#social-loading { display: none !important; }</style></head>");
  await context.route(origin + "/dashboard/social-media/", route => route.fulfill({ contentType: "text/html; charset=utf-8", body: html }));
  if (stub) await context.route("**/js/api/index.js?v=20261231social2", route => route.fulfill({
    contentType: "application/javascript", body: 'export * from "/js/api/index.js?real";\n' + stub,
  }));
  const requests = [];
  await context.route("**" + base + "/**", async route => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const url = new URL(req.url());
    const path = url.pathname.slice(base.length);
    const body = req.postDataJSON();
    requests.push({ method: req.method(), path, body, query: Object.fromEntries(url.searchParams) });
    const reply = (json, status = 200) => route.fulfill({ status, headers, json });
    return respond({ method: req.method(), path, body, url, reply, route });
  });
  await page.clock.install({ time: new Date("2027-01-04T12:00:00Z") });
  await page.goto(origin + "/dashboard/social-media/");
  await page.evaluate(hebrew => {
    window.user = { uid: "fixture-user", getIdToken: async () => "isolated-token" };
    window.copy = (he, en) => hebrew ? he : en;
    window.changes = [];
    window.scheduled = [];
  }, hebrew);
  const fits = async () => {
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no overflow at " + width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  return { page, requests, fits };
}

const writesOf = requests => requests.filter(({ method }) => method !== "GET").map(({ method, path, body }) => [method, path, body]);

test("schedule times stay exact in every zone and refuse skipped or repeated minutes", () => {
  assert.equal(scheduleInstant("2027-01-05", "08:15"), "2027-01-05T06:15:00.000Z");
  assert.equal(scheduleInstant("2027-01-05", "08:15", "America/New_York"), "2027-01-05T13:15:00.000Z");
  assert.equal(scheduleInstant("2027-01-05", "08:15", "Asia/Kolkata"), "2027-01-05T02:45:00.000Z");
  assert.equal(scheduleInstant("2027-01-05", "08:15", "Pacific/Kiritimati"), "2027-01-04T18:15:00.000Z");
  assert.equal(scheduleInstant("2027-01-05", "08:15", "UTC"), "2027-01-05T08:15:00.000Z");
  // New York: 02:30 is skipped on 14 March and 01:30 happens twice on 7 November.
  assert.equal(scheduleInstant("2027-03-14", "02:30", "America/New_York"), undefined);
  assert.equal(scheduleInstant("2027-11-07", "01:30", "America/New_York"), undefined);
  assert.equal(scheduleInstant("2027-03-14", "02:30"), "2027-03-14T00:30:00.000Z");
  assert.equal(scheduleInstant("2027-03-14", "03:30", "America/New_York"), "2027-03-14T07:30:00.000Z");
});

test("a calendar range covers a day whose midnight does not exist", () => {
  assert.deepEqual(calendarRange("2027-01-01", "2027-02-01"), ["2026-12-31T22:00:00.000Z", "2027-01-31T22:00:00.000Z"]);
  // Cairo skips 00:00 to 01:00 on the last Friday of April.
  assert.equal(scheduleInstant("2027-04-30", "00:00", "Africa/Cairo"), undefined);
  const [from, to] = calendarRange("2027-04-30", "2027-05-01", "Africa/Cairo");
  assert.ok(Date.parse(from) <= Date.parse(scheduleInstant("2027-04-30", "01:00", "Africa/Cairo")));
  assert.equal(to, scheduleInstant("2027-05-01", "00:00", "Africa/Cairo"));
});

test("the zone list starts with Israel and adds the browser zone once", () => {
  assert.equal([...scheduleZones(english, "Europe/Paris").keys()][0], "Asia/Jerusalem");
  assert.match(scheduleZones(english, "Europe/Paris").get("Europe/Paris"), /This device · Europe\/Paris/);
  assert.equal(scheduleZones(english, "Asia/Jerusalem").size, scheduleZones(english, "").size);
  assert.equal(scheduleZones(english, "<b>").has("<b>"), false);
});

test("only https links on the network's own host are accepted", () => {
  assert.equal(networkPermalink("instagram", "https://www.instagram.com/reel/Abc/"), "https://www.instagram.com/reel/Abc/");
  assert.equal(networkPermalink("threads", "https://www.threads.net/@wifigate.io/post/a"), "https://www.threads.net/@wifigate.io/post/a");
  for (const value of ["http://www.instagram.com/reel/a/", "https://www.instagram.com.evil.test/a", "https://a@www.instagram.com/a",
    "https://www.facebook.com/reel/1/", "javascript:alert(1)", "not a link", null]) {
    assert.equal(networkPermalink("instagram", value), undefined);
  }
  assert.equal(networkPermalink("x", "https://x.com/a"), undefined);
});

const uuid = number => "00000000-0000-4000-8000-" + String(number).padStart(12, "0");
const video = (number, language, extra = {}, target = {}) => ({
  id: uuid(number), language, caption: "Clip " + number, platforms: ["instagram"], mediaType: "video/mp4", approvedAt: "2027-01-03T10:00:00Z", ...extra,
  targets: [{ platform: "instagram", account: "@wifigate.io", assetId: "17", status: "staged", ...target }],
});

test("a row candidate is an unsent, unscheduled Instagram-only MP4 with a language", () => {
  assert.equal(rowCandidate(video(1, "fr")), true);
  for (const post of [video(1), video(1, "fr", { platforms: ["instagram", "facebook"] }), video(1, "fr", { mediaType: "image/jpeg" }),
    video(1, "fr", { rowId: uuid(9) }), video(1, "fr", { scheduledAt: "2027-01-05T06:15:00.000Z", scheduleStatus: "scheduled" }),
    video(1, "fr", {}, { status: "failed", attempt: 1 }), video(1, "fr", {}, { assetId: undefined })]) {
    assert.equal(rowCandidate(post), false);
  }
});

async function mountCalendar(page) {
  await page.evaluate(async () => {
    const { mountSocialCalendar } = await import("/js/social-calendar.js");
    document.getElementById("social-form").hidden = false;
    window.calendar = mountSocialCalendar(user, "en", copy, () => { window.instant = calendar.sync(true, false); }, () => changes.push("history"));
  });
}

test("one time zone choice drives entry, display, the saved zone and the clock-change guard", async t => {
  const items = [{ id: uuid(1), caption: "Late clip", platforms: ["instagram"], scheduledAt: "2027-01-05T03:00:00.000Z", timeZone: "Asia/Jerusalem", status: "scheduled" }];
  const { page, requests, fits } = await modules(t, ({ path, reply }) => {
    assert.equal(path, "/schedules");
    return reply({ items });
  }, { stub: "export const scheduleSocialPost = async (...values) => { window.scheduled.push(values.slice(1)); return { post: {} }; };" });
  await mountCalendar(page);
  const agenda = page.locator("#social-agenda"), form = page.locator("#social-time");
  await agenda.getByText("No posts for this day.").waitFor();
  assert.equal(await agenda.getByLabel("Time zone").inputValue(), "Asia/Jerusalem");
  await agenda.getByRole("button", { name: /January 5/ }).click();
  await agenda.getByText("05:00 · Instagram").waitFor();
  await page.locator("#social-later").click();
  await page.locator("#schedule-day").fill("2027-01-05");
  await page.locator("#schedule-hour").fill("08:15");
  assert.equal(await page.evaluate(() => instant), "2027-01-05T06:15:00.000Z");
  await form.getByLabel("Time zone").selectOption("America/New_York");
  assert.equal(await agenda.getByLabel("Time zone").inputValue(), "America/New_York");
  assert.equal(await page.evaluate(() => instant), "2027-01-05T13:15:00.000Z");
  assert.equal(await page.evaluate(() => calendar.timeZone), "America/New_York");
  assert.match(await page.locator("#social-mode").textContent(), /8:15.*America\/New_York/);
  await page.locator("#schedule-day").fill("2027-03-14");
  await page.locator("#schedule-hour").fill("02:30");
  await page.getByText(/skipped or repeated/).waitFor();
  assert.equal(await page.evaluate(() => instant), null);
  await page.locator("#schedule-day").fill("2027-01-04");
  // The same post belongs to the evening before in New York.
  await agenda.getByText("22:00 · Instagram").waitFor();
  assert.deepEqual(requests.at(-1).query, { from: "2027-01-01T05:00:00.000Z", to: "2027-02-01T05:00:00.000Z" });
  await agenda.getByRole("button", { name: "Edit time" }).click();
  await agenda.locator('[type="time"]').fill("23:30");
  await agenda.getByRole("button", { name: "Save changes" }).click();
  await page.waitForFunction(() => changes.length === 1);
  await page.evaluate(() => calendar.scheduleApproved({ id: "approved", platforms: ["instagram"], caption: "Reuse me" }));
  await agenda.locator('[type="time"]').fill("23:45");
  await agenda.getByRole("button", { name: "Confirm schedule" }).click();
  await page.waitForFunction(() => changes.length === 2);
  assert.deepEqual(await page.evaluate(() => scheduled), [
    [uuid(1), ["instagram"], "2027-01-05T04:30:00.000Z", "2027-01-05T03:00:00.000Z", "America/New_York"],
    ["approved", ["instagram"], "2027-01-05T04:45:00.000Z", undefined, "America/New_York"],
  ]);
  await fits();
  await page.evaluate(() => calendar.dispose());
  assert.equal(await page.locator("#social-time select").count(), 0);
});

test("a crowded month suggests one day at a time and a stopped schedule names its reason", async t => {
  const { page, requests } = await modules(t, ({ url, reply }) => {
    if (Date.parse(url.searchParams.get("to")) - Date.parse(url.searchParams.get("from")) > 2 * 86400000) {
      return reply({ error: { code: "SOCIAL_MEDIA_CALENDAR_LIMIT" } }, 400);
    }
    return reply({ items: [{ id: uuid(1), caption: "Missed", platforms: ["tiktok"], scheduledAt: "2027-01-04T10:00:00.000Z", timeZone: "Asia/Jerusalem", status: "needs_attention", reason: "late" }] });
  });
  await mountCalendar(page);
  const agenda = page.locator("#social-agenda");
  await agenda.getByText(/too many posts to show at once.*narrower range/).waitFor();
  await agenda.getByRole("button", { name: "Show the selected day" }).click();
  await agenda.getByText(/did not start on time/).waitFor();
  await agenda.getByText("Needs review").waitFor();
  assert.deepEqual(requests.at(-1).query, { from: "2027-01-03T22:00:00.000Z", to: "2027-01-04T22:00:00.000Z" });
  await agenda.getByRole("button", { name: /January 6/ }).click();
  await agenda.getByText("No posts for this day.").waitFor();
  assert.deepEqual(requests.at(-1).query, { from: "2027-01-05T22:00:00.000Z", to: "2027-01-06T22:00:00.000Z" });
});

async function mountHistory(page, { releaseEnabled = true, platforms = ["instagram"], ready = true } = {}) {
  await page.evaluate(async ({ releaseEnabled, platforms, ready }) => {
    const { mountSocialHistory } = await import("/js/social-history.js");
    const destinations = platforms.map(platform => ({ platform, account: "@wifigate.io", publishingEnabled: true, mediaTypes: ["video/mp4"] }));
    window.view = mountSocialHistory(document.getElementById("social-history"), user, "en", copy, { mode: "live", platforms },
      undefined, () => ready, destinations, () => false, {
        releaseEnabled, calendar: () => ({ refresh: () => changes.push("refresh"), scheduleApproved: post => changes.push(post.id) }),
      });
  }, { releaseEnabled, platforms, ready });
}

test("history shows links, times, language, AI and network text, and every schedule state", async t => {
  const post = {
    ...video(1, "fr"), aiGenerated: true, platforms: ["instagram", "tiktok"], scheduledAt: "2027-01-04T06:15:00.000Z", timeZone: "Europe/London", scheduleStatus: "dispatching",
    targets: [
      { platform: "instagram", account: "@wifigate.io", status: "published", deliveryMode: "live", attempt: 1, caption: "Only for Instagram",
        permalink: "https://www.instagram.com/reel/Abc/", publishedAt: "2027-01-04T06:16:00.000Z" },
      { platform: "tiktok", account: "@wifigate.io", status: "awaiting_completion", deliveryMode: "live", attempt: 1, receipt: "v_inbox~1" },
    ],
  };
  const { page, requests, fits } = await modules(t, ({ path, method, reply }) => {
    if (method === "GET" && path === "/posts") return reply({ items: [post], nextCursor: null });
    if (method === "POST") post.targets[1] = { ...post.targets[1], status: "published", permalink: "https://evil.test/video" };
    return reply({ post });
  });
  await mountHistory(page, { platforms: ["instagram", "tiktok"] });
  await page.getByRole("button", { name: /Clip 1/ }).click();
  const detail = page.locator("[data-history-detail]");
  await detail.getByText(/scheduled send has started.*6:15.*Europe\/London/).waitFor();
  await detail.getByText("Language: French · Marked as AI-generated").waitFor();
  const rows = detail.locator("li");
  assert.match(await rows.first().innerText(), /Published.*View on Instagram.*Published at .*6:16.*Europe\/London/s);
  assert.match(await rows.first().innerText(), /Text for this network: Only for Instagram/);
  assert.equal(await detail.getByRole("link").getAttribute("href"), "https://www.instagram.com/reel/Abc/");
  assert.match(await rows.nth(1).innerText(), /waiting in the TikTok inbox/);
  await fits();
  await rows.nth(1).getByRole("button", { name: "Check status" }).click();
  await rows.nth(1).getByText(/Published/).waitFor();
  assert.deepEqual(writesOf(requests), [["POST", "/posts/" + uuid(1) + "/targets/tiktok/reconcile", { mode: "live", attempt: 1 }]]);
  assert.equal(await detail.getByRole("link").count(), 1);
  post.scheduleStatus = "completed";
  await page.getByRole("button", { name: /Clip 1/ }).click();
  await detail.getByText(/scheduled send is complete/).waitFor();
  assert.equal(await detail.getByRole("button").count(), 0);
});

test("a missed schedule is explained and released once, then the post can be published or scheduled", async t => {
  const missed = { scheduledAt: "2027-01-04T06:15:00.000Z", timeZone: "Asia/Jerusalem", scheduleStatus: "needs_attention", scheduleReason: "destination" };
  const plain = video(1, "fr");
  let post = { ...plain, ...missed };
  const { page, requests } = await modules(t, ({ path, method, reply }) => {
    if (method === "GET" && path === "/posts") return reply({ items: [post], nextCursor: null });
    if (path.endsWith("/schedule/release")) post = plain;
    return reply({ post });
  });
  await mountHistory(page);
  const detail = page.locator("[data-history-detail]"), select = page.getByRole("button", { name: /Clip 1/ });
  await select.click();
  await detail.getByText(/destination was not ready.*not sent anywhere/).waitFor();
  assert.equal(await detail.getByRole("button").count(), 1);
  await detail.getByRole("button", { name: "Remove the schedule and reuse this post" }).click();
  await detail.getByRole("button", { name: "Confirm publishing to the listed accounts" }).waitFor();
  await detail.getByRole("button", { name: "Schedule this post" }).click();
  assert.deepEqual(await page.evaluate(() => changes), ["refresh", uuid(1)]);
  assert.deepEqual(writesOf(requests), [["POST", "/posts/" + uuid(1) + "/schedule/release", { expectedScheduledAt: missed.scheduledAt }]]);
  // Once a destination was attempted, the schedule cannot be released.
  post = { ...video(1, "fr", { ...missed, scheduleReason: undefined }, { status: "failed", deliveryMode: "live", attempt: 1 }) };
  await select.click();
  await detail.getByRole("button", { name: "Retry" }).waitFor();
  assert.equal(await detail.getByRole("button").count(), 1);
  // Only its row may send or retry a member.
  post = video(1, "fr", { rowId: uuid(9) }, { status: "failed", deliveryMode: "live", attempt: 1 });
  await select.click();
  await detail.getByText(/belongs to an Instagram row/).waitFor();
  assert.equal(await detail.getByRole("button", { name: "Retry" }).count(), 0);
});

test("a post held by an Instagram row says so, and a mixed post explains the TikTok draft", async t => {
  const post = video(1, "fr", { platforms: ["instagram", "tiktok"] });
  post.targets = ["instagram", "tiktok"].map(platform => ({ platform, account: "@wifigate.io", assetId: "63", status: "staged", attempt: 0 }));
  const { page } = await modules(t, ({ path, method, reply }) => method === "POST"
    ? reply({ error: { code: "SOCIAL_MEDIA_ROW_PENDING", message: "Row pending" } }, 409)
    : reply(path === "/posts" ? { items: [post], nextCursor: null } : { post }));
  await mountHistory(page, { platforms: ["instagram", "tiktok"] });
  await page.getByRole("button", { name: /Clip 1/ }).click();
  const detail = page.locator("[data-history-detail]");
  await detail.getByText("TikTok receives a draft only, without the text. A person finishes it in the TikTok app.").waitFor();
  await detail.getByRole("button", { name: "Confirm publishing to the listed accounts" }).click();
  await detail.getByText(/Instagram row is in progress or stopped.*not sent anywhere/).waitFor();
});

test("an older server without the release flag offers no release", async t => {
  const post = video(1, "fr", { scheduledAt: "2027-01-04T06:15:00.000Z", timeZone: "Asia/Jerusalem", scheduleStatus: "needs_attention" });
  const { page } = await modules(t, ({ path, reply }) => reply(path === "/posts" ? { items: [post], nextCursor: null } : { post }));
  await mountHistory(page, { releaseEnabled: false });
  await page.getByRole("button", { name: /Clip 1/ }).click();
  const detail = page.locator("[data-history-detail]");
  await detail.getByText("The post was not sent anywhere.").waitFor();
  assert.equal(await detail.getByRole("button").count(), 0);
});

// A small in-memory row service with the contract's shapes.
function rowService() {
  const state = {
    posts: [video(1, "fr"), video(2, "en"), video(3, "de"), video(4, "es"), video(5, "en", { platforms: ["instagram", "facebook"] })],
    rows: [], rotation: { version: 3, priority: ["fr"], used: [], next: ["fr", "de"] }, fail: undefined,
  };
  const respond = ({ method, path, body, url, reply, route }) => {
    if (method === "GET" && path === "/rows") return reply({ rows: state.rows, rotation: state.rotation });
    if (method === "GET" && path === "/posts") {
      const second = url.searchParams.get("cursor");
      return reply({ items: second ? state.posts.slice(2) : state.posts.slice(0, 2), nextCursor: second ? null : uuid(2) });
    }
    if (method === "GET") return reply({ post: state.posts.find(post => path.endsWith(post.id)) });
    if (path === "/rows/rotation") {
      state.rotation = { ...state.rotation, version: body.version + 1, priority: body.priority };
      return reply({ rotation: state.rotation });
    }
    if (path === "/rows") {
      const failure = state.fail;
      state.fail = undefined;
      if (failure === "lost") return route.abort();
      if (failure) return reply({ error: { code: failure } }, 409);
      const row = { id: body.id, version: 1, status: "publishing", position: 0, reason: null, createdAt: "2027-01-04T12:00:00.000Z",
        posts: body.posts.map(id => ({ id, language: state.posts.find(post => post.id === id).language, status: "staged", permalink: null })) };
      state.rows = [row];
      return reply({ row });
    }
    const row = state.rows[0];
    row.version++;
    row.status = path.endsWith("/resume") ? "publishing" : "cancelled";
    row.reason = null;
    return reply({ row });
  };
  return { state, respond };
}

async function mountRows(page, language = "en") {
  await page.evaluate(async language => {
    const { mountSocialRows } = await import("/js/social-rows.js");
    const section = document.getElementById("social-rows");
    window.dispose = mountSocialRows(section, user, copy, { language, languages: ["en", "fr", "de", "es", "he"], onChange: () => changes.push("row") });
  }, language);
  return page.locator("#social-rows");
}

test("a row is prefilled from the rotation, needs the grid check, and a retry reuses its id", async t => {
  const { state, respond } = rowService();
  const { page, requests, fits } = await modules(t, respond);
  const root = await mountRows(page);
  await page.waitForFunction(() => [...document.querySelectorAll("#social-rows .date-fields select[required]")].every(select => select.value));
  const values = () => root.locator("select[required]").evaluateAll(nodes => nodes.map(node => node.value));
  assert.deepEqual(await values(), [uuid(1), uuid(2), uuid(3)]);
  assert.deepEqual(await root.locator("select[required]").nth(1).locator("option").evaluateAll(nodes => nodes.map(node => node.value)), ["", uuid(2)]);
  await root.getByText("Next languages: French · English · German").waitFor();
  const submit = root.getByRole("button", { name: "Approve and publish the row" });
  await submit.click();
  assert.deepEqual(writesOf(requests), [], "the grid confirmation is required");
  await fits();
  await root.getByRole("checkbox").check();
  state.fail = "lost";
  await submit.click();
  await root.getByText(/will not create a second row/).waitFor();
  state.fail = "SOCIAL_MEDIA_ROW_CONFLICT";
  await submit.click();
  await root.getByText(/no longer fits this row/).waitFor();
  // Different posts are a different request.
  await root.locator("select[required]").nth(2).selectOption(uuid(4));
  await submit.click();
  await root.getByText("Row approved.", { exact: false }).waitFor();
  const sent = writesOf(requests);
  assert.equal(sent.length, 3);
  assert.match(sent[0][2].id, /^[a-f0-9-]{36}$/);
  assert.equal(sent[1][2].id, sent[0][2].id);
  assert.notEqual(sent[2][2].id, sent[0][2].id);
  assert.deepEqual(sent[0][2], { id: sent[0][2].id, posts: [uuid(1), uuid(2), uuid(3)], gridConfirmed: true });
  assert.deepEqual(sent[2][2].posts, [uuid(1), uuid(2), uuid(4)]);
  assert.equal(await root.locator("form").isHidden(), true, "one row at a time");
  assert.deepEqual(await page.evaluate(() => changes), ["row", "row", "row"]);
});

test("a cancelled row seen in any list never blocks a new row with the same videos", async t => {
  const { state, respond } = rowService();
  let hideList = false;
  const { page, requests } = await modules(t, call => hideList && call.method === "GET" && call.path === "/rows"
    ? call.reply({ error: { code: "INTERNAL", message: "x" } }, 500) : respond(call));
  const root = await mountRows(page);
  const filled = () => page.waitForFunction(() => [...document.querySelectorAll("#social-rows .date-fields select[required]")].every(select => select.value));
  await filled();
  await root.getByRole("checkbox").check();
  hideList = true;
  await root.getByRole("button", { name: "Approve and publish the row" }).click();
  await root.getByText(/Could not load the rows/).waitFor();
  hideList = false;
  state.rows[0].status = "cancelled";
  await root.getByRole("button", { name: "Refresh rows" }).click();
  await filled();
  if (!await root.getByRole("checkbox").isChecked()) await root.getByRole("checkbox").check();
  await root.getByRole("button", { name: "Approve and publish the row" }).click();
  await root.getByText("Row approved.", { exact: false }).waitFor();
  const ids = writesOf(requests).map(([, , body]) => body.id);
  assert.equal(ids.length, 2);
  assert.notEqual(ids[0], ids[1]);
});

test("a publishing row polls only while visible, then a stopped row resumes or is cancelled after confirmation", async t => {
  const { state, respond } = rowService();
  state.rows = [{ id: uuid(20), version: 5, status: "publishing", position: 1, reason: null, createdAt: "2027-01-04T11:00:00.000Z", posts: [
    { id: uuid(1), language: "fr", status: "published", permalink: "https://www.instagram.com/reel/A/" },
    { id: uuid(2), language: "en", status: "provider_processing", permalink: null },
    { id: uuid(3), language: "de", status: "staged", permalink: null },
  ] }];
  const { page, requests } = await modules(t, respond);
  const root = await mountRows(page);
  const reads = () => requests.filter(({ method, path }) => method === "GET" && path === "/rows").length;
  const tiles = root.locator("article li");
  await tiles.first().waitFor();
  assert.deepEqual((await tiles.allInnerTexts()).map(text => text.split(/\s/)[0]), ["French", "English", "German"]);
  assert.equal(await tiles.first().getByRole("link").getAttribute("href"), "https://www.instagram.com/reel/A/");
  assert.equal(await tiles.nth(1).getAttribute("aria-current"), "step");
  assert.equal(reads(), 1);
  await page.clock.runFor(15_000);
  await page.waitForFunction(() => true);
  await assertEventually(() => reads() === 2);
  const visible = value => page.evaluate(value => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => !value });
    document.dispatchEvent(new Event("visibilitychange"));
  }, value);
  await visible(false);
  await page.clock.runFor(60_000);
  assert.equal(reads(), 2, "a hidden page does not poll");
  Object.assign(state.rows[0], { version: 6, status: "stopped", reason: "needs_reconnect" });
  state.rows[0].posts[1].status = "failed";
  await visible(true);
  await root.getByText("Renew authorization in the Meta connection.").waitFor();
  const settled = reads();
  await page.clock.runFor(60_000);
  assert.equal(reads(), settled, "a stopped row does not poll");
  await root.getByRole("button", { name: "Continue the row" }).click();
  await root.getByText(/· Publishing/).waitFor();
  Object.assign(state.rows[0], { status: "stopped", reason: "needs_attention" });
  state.rows[0].posts[1].status = "needs_attention";
  await root.getByRole("button", { name: "Refresh rows" }).click();
  await root.getByText("Check the video on the Instagram account.").waitFor();
  assert.equal(await root.getByRole("button", { name: "Continue the row" }).count(), 0);
  await root.getByRole("button", { name: "Cancel the row" }).click();
  await root.getByRole("button", { name: "Confirm cancellation" }).click();
  await root.getByText(/· Cancelled/).waitFor();
  await root.getByText("Not sent").waitFor();
  await root.locator("form").waitFor();
  assert.deepEqual(writesOf(requests), [
    ["POST", "/rows/" + uuid(20) + "/resume", { version: 6 }],
    ["POST", "/rows/" + uuid(20) + "/cancel", { version: 7 }],
  ]);
});

async function assertEventually(check) {
  for (let tries = 0; tries < 100 && !check(); tries++) await new Promise(resolve => setTimeout(resolve, 50));
  assert.ok(check());
}

test("Hebrew rows stay right to left on a phone, name a missing language and save priority languages by version", async t => {
  const { state, respond } = rowService();
  state.rotation.next = ["he", "de"];
  const { page, requests, fits } = await modules(t, respond, { hebrew: true });
  const root = await mountRows(page, "he");
  await root.getByText(/אין סרטון מאושר בשפה: עברית/).waitFor();
  assert.equal(await root.getByRole("button", { name: "אישור ופרסום השורה" }).isDisabled(), true);
  await root.getByText("טרם פורסמו שורות.").waitFor();
  await root.getByText("שפות מועדפות", { exact: true }).click();
  const save = root.getByRole("button", { name: "שמירת השפות המועדפות" });
  assert.equal(await save.isDisabled(), true);
  await root.getByRole("button", { name: "הסרת צרפתית" }).click();
  await root.getByLabel("הוספת שפה").selectOption("es");
  await root.getByRole("button", { name: "הוספה", exact: true }).click();
  await fits();
  await save.click();
  await assertEventually(() => writesOf(requests).length === 1);
  assert.deepEqual(writesOf(requests), [["PUT", "/rows/rotation", { version: 3, priority: ["es"] }]]);
  await root.getByRole("button", { name: "הסרת ספרדית" }).waitFor();
  assert.equal(await save.isDisabled(), true);
  await page.evaluate(() => dispose());
  assert.equal(await root.isHidden(), true);
  assert.equal(await root.locator("*").count(), 0);
});
