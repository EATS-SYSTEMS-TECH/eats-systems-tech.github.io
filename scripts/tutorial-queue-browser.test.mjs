import assert from "node:assert/strict";
import test from "node:test";
import { scenario, startSite } from "./platform-test-fixtures.mjs";
import { HOME_TUTORIALS } from "./homepage-tutorials.mjs";

const headers = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, POST, OPTIONS",
  "access-control-allow-headers": "authorization,content-type,x-firebase-appcheck",
};

function staticLinks(locale) {
  const local = HOME_TUTORIALS[locale];
  return HOME_TUTORIALS.en.videoIds.map((_, index) => {
    const language = local?.playlistId && local.videoIds[index] ? locale : "en";
    const { videoIds, playlistId } = HOME_TUTORIALS[language];
    return [language, `https://www.youtube.com/watch?v=${videoIds[index]}&list=${playlistId}`];
  });
}

test("homepages use exact locale and episode, preserve static links and need no account", async t => {
  const { origin, browser } = await startSite(t);
  const page = await browser.newPage({ serviceWorkers: "block" });
  let enabled = false;
  const requests = [];
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin) {
      if (url.pathname === "/js/host-api-config.js") return route.fulfill({
        contentType: "application/javascript",
        body: `export const profileApiBaseUrl = "https://api.wifigate.io"; export const homeTutorialsEnabled = ${enabled};`,
      });
      return route.continue();
    }
    if (!url.pathname.startsWith("/api/v1/tutorials/")) return route.abort();
    requests.push([url.pathname, request.headers().authorization, request.headers().referer]);
    const language = url.pathname.split("/").at(-1);
    if (language === "fr") return route.fulfill({ status: 404, headers });
    if (language === "he") return route.abort();
    const playlistId = "PL_example_001";
    const items = [
      { language, episode: "05", videoId: "example_005", playlistId },
      { language, episode: "02", videoId: "example_002", playlistId },
    ];
    return route.fulfill({ headers, json: { language, items } });
  });
  await page.goto(origin + "/pt-br/");
  const cards = page.locator("#tutorial-videos a.tutorial-card");
  const links = () => cards.evaluateAll(nodes => nodes.map(node => [node.hreflang, node.href]));
  const expected = staticLinks("pt-BR");
  assert.deepEqual(requests, []);
  assert.deepEqual(await links(), expected);
  enabled = true;
  await page.reload();
  await page.locator('#tutorial-videos a[href*="v=example_002&"]').getByText("YouTube · PT-BR").waitFor();
  assert.deepEqual(requests, [["/api/v1/tutorials/pt-BR", undefined, undefined]]);
  expected[1] = ["pt-BR", "https://www.youtube.com/watch?v=example_002&list=PL_example_001"];
  expected[4] = ["pt-BR", "https://www.youtube.com/watch?v=example_005&list=PL_example_001"];
  assert.deepEqual(await links(), expected);
  assert.match(await cards.nth(1).getAttribute("aria-label"), /Reproduzir o vídeo · YouTube · português \(Brasil\)$/);
  for (const locale of ["fr", "he"]) {
    await page.goto(origin + "/" + locale + "/");
    assert.deepEqual(await links(), staticLinks(locale));
  }
  assert.equal(requests.length, 3);
});

const base = {
  enabled: false, version: 4, ready: true, total: 230, uploaded: 31, linked: 30,
  today: 3, dailyLimit: 10, next: {language: "pt-BR", episode: "02"}, issue: null,
};

async function founder(t, respond, options = {}) {
  const {origin, browser} = await startSite(t);
  const {page, context} = await scenario(browser, {
    admin: true, platformRole: "admin", enrolled: true, verified: true, mobile: true,
  });
  await context.route("https://accounts.google.com/gsi/client", route => route.fulfill({
    contentType: "application/javascript",
    body: `window.google = {accounts:{oauth2:{initCodeClient(options) {
      window.consentScope = options.scope;
      return {requestCode(){options.callback({code:"fixture"})}};
    }}}};`,
  }));
  await context.route("**/api/v1/social-media/**", route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (req.method() === "OPTIONS") return route.fulfill({headers, status:204});
    const reply = (json, status = 200) => route.fulfill({headers, status, json});
    if (path.endsWith("/availability")) return reply({
      stagingEnabled: true, tutorialQueueEnabled: true, youtubeConnectionEnabled: options.youtube,
      mediaTypes: ["video/mp4"], captionLimit: 2200, uploadLimit: 12582912,
    });
    assert.ok(req.headers().authorization);
    return respond(req, path, reply);
  });
  await page.goto(origin + "/dashboard/social-media/" + (options.hebrew ? "?lang=he" : ""));
  const root = page.locator("#social-tutorials");
  await root.waitFor();
  return {page, root};
}

test("founder queue uses server progress, versioned controls and reads back a conflict without replaying", async t => {
  const writes = [];
  let queue = {...base};
  const {root, page} = await founder(t, (req, path, reply) => {
    assert.equal(path, "/api/v1/social-media/tutorials");
    if (req.method() === "GET") return reply(queue);
    assert.equal(req.method(), "PUT");
    writes.push(req.postDataJSON());
    queue.version++;
    if (writes.length === 2) return reply({error:{code:"TUTORIAL_QUEUE_CHANGED"}},409);
    queue.enabled = req.postDataJSON().enabled;
    return reply(queue);
  });
  assert.deepEqual(await root.locator("dd").allTextContents(), ["3 / 10", "31 / 230", "30 / 230", "Brazilian Portuguese · 02"]);
  await root.getByRole("button", {name:"Resume queue"}).click();
  await root.getByText("Enabled", {exact:true}).waitFor();
  const pause = root.getByRole("button", {name:"Pause queue"});
  await pause.click();
  await root.getByText(/queue changed/).waitFor();
  await pause.click();
  await root.getByText("Paused", {exact:true}).waitFor();
  assert.deepEqual(writes, [{enabled:true,version:4}, {enabled:false,version:5}, {enabled:false,version:6}]);
  queue = {...base, ready:false, issue:"configuration"};
  await root.getByRole("button", {name:"Refresh"}).click();
  await root.getByText(/configuring tutorial/).waitFor();
  assert.equal(await root.getByRole("button", {name:"Resume queue"}).isDisabled(), true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});

test("Hebrew founder can authorize playlists on a connected account without disconnecting", async t => {
  const scope = "https://www.googleapis.com/auth/youtube.force-ssl";
  const writes = [];
  let approved = false;
  const {root, page} = await founder(t, (req, path, reply) => {
    if (path.endsWith("/tutorials")) return reply(approved ? base : {...base, ready:false, issue:"authorization"});
    if (req.method() === "POST") {
      writes.push([path, req.postDataJSON()]);
      approved = true;
    }
    return reply({status:"connected", tutorialsReady:approved, version:3, clientId:"fixture", scopes:[scope]});
  }, {hebrew:true, youtube:true});
  const resume = root.getByRole("button", {name:"הפעלת התור"});
  assert.equal(await resume.isDisabled(), true);
  await page.getByRole("button", {name:"אישור גישה לפלייליסטים"}).click();
  await root.locator("button:enabled").first().waitFor();
  await page.waitForFunction(() => document.querySelector("#social-tutorials button")?.disabled === false);
  assert.equal(await page.evaluate(() => window.consentScope), scope);
  assert.deepEqual(writes, [["/api/v1/social-media/accounts/youtube/connect", {version:3, code:"fixture"}]]);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});
