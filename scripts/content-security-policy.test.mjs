import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { startSite } from "./platform-test-fixtures.mjs";
import {
  INLINE_SCRIPT,
  dashboardContentSecurityPolicy,
  documentContentSecurityPolicy,
  inlineScriptHash,
  withLocalSources,
} from "./lib/content-security-policy.mjs";
import { SITE_LANGUAGES } from "./site-languages.mjs";

// Include the closed Pay routes themselves, even though each only redirects.
const payRedirects = [
  ["/dashboard/pay/", "/dashboard/"],
  ["/dashboard/pay/platform/", "/dashboard/"],
  ["/pay/", "/"],
  ["/pay/point/", "/"],
];
const workspacePages = [
  "dashboard/index.html",
  "dashboard/host/index.html",
  "dashboard/host/overview/index.html",
  "dashboard/manager/index.html",
  "dashboard/manager/platform/index.html",
  "dashboard/platform/index.html",
  "dashboard/reservations/index.html",
  "dashboard/sales/index.html",
  "dashboard/reviews/index.html",
  "dashboard/cloud-profitability/index.html",
  "dashboard/factory/index.html",
  ...payRedirects.map(([path]) => path.slice(1) + "index.html"),
];
const loginPages = SITE_LANGUAGES.map(({ code }) =>
  code === "en" ? "login/index.html" : `${code.toLowerCase()}/login/index.html`,
);
const read = (page) => fs.readFile(new URL(`../${page}`, import.meta.url), "utf8");
const directive = (policy, name) =>
  policy.split(";").map((part) => part.trim().split(/\s+/)).find(([key]) => key === name)?.slice(1);

test("each covered page carries the shared policy before anything it loads", async () => {
  for (const page of [...workspacePages, ...loginPages]) {
    const html = await read(page);
    const policy = documentContentSecurityPolicy(html);
    assert.ok(policy, `${page} has a Content-Security-Policy meta`);
    // A meta policy does not apply to what precedes it.
    assert.match(html, /<head>\s*<meta charset="utf-8" \/>\s*<meta http-equiv="Content-Security-Policy"/, page);
    assert.equal(html.match(/http-equiv="Content-Security-Policy"/g).length, 1, page);
    const hashes = [...html.matchAll(INLINE_SCRIPT)].map((match) => inlineScriptHash(match[1]));
    const reviewPreviews = page === "dashboard/reviews/index.html";
    assert.equal(policy, dashboardContentSecurityPolicy({ scriptHashes: hashes, reviewPreviews }), page);
    assert.deepEqual(directive(policy, "media-src"), reviewPreviews ? ["blob:"] : undefined);
    if (!loginPages.includes(page)) assert.deepEqual(hashes, [], `${page} has no inline script`);
    const scripts = directive(policy, "script-src");
    assert.ok(!scripts.includes("'unsafe-inline'") && !scripts.includes("'unsafe-eval'"), page);
    assert.deepEqual(directive(policy, "object-src"), ["'none'"], page);
    assert.doesNotMatch(html, /<[a-z][^>]*\son[a-z]+\s*=/i, `${page} has no inline event handler`);
    assert.doesNotMatch(html, /href="javascript:/i, page);
  }
});

test("each sign-in page admits only its own cookie copy script by hash", async () => {
  for (const page of loginPages) {
    const html = await read(page);
    const inline = [...html.matchAll(INLINE_SCRIPT)].map((match) => match[1]);
    assert.equal(inline.length, 1, page);
    assert.match(inline[0], /^window\.WIFIGATE_COOKIE_COPY = /, page);
    assert.ok(documentContentSecurityPolicy(html).includes(inlineScriptHash(inline[0])), page);
  }
});

test("the local server adds loopback APIs only to connect-src and frame-src", () => {
  const policy = dashboardContentSecurityPolicy();
  const html = `<meta http-equiv="Content-Security-Policy" content="${policy}" />`;
  const local = documentContentSecurityPolicy(withLocalSources(html));
  assert.ok(directive(local, "connect-src").includes("http://127.0.0.1:8101"));
  assert.ok(directive(local, "connect-src").includes("http://127.0.0.1:9099"));
  assert.ok(directive(local, "frame-src").includes("http://127.0.0.1:9099"));
  for (const name of ["default-src", "script-src", "img-src", "style-src", "object-src", "base-uri", "form-action"])
    assert.deepEqual(directive(local, name), directive(policy, name), name);
  assert.ok(!directive(policy, "connect-src").some((source) => source.includes("127.0.0.1")));
});

test("covered pages load without policy violations and the policy blocks injected script", async (t) => {
  const { origin, browser } = await startSite(t);
  const context = await browser.newContext();
  t.after(() => context.close());
  // Nothing leaves the machine: the browser checks the policy before routing,
  // so a disallowed origin is still reported even though every request
  // outside the fixture site is aborted.
  await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.addInitScript(() => {
    window.cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.cspViolations.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  const pages = ["/login/", "/he/login/", "/dashboard/", "/dashboard/host/", "/dashboard/manager/", "/dashboard/platform/", "/dashboard/reservations/", "/dashboard/sales/", "/dashboard/reviews/", "/dashboard/cloud-profitability/", "/dashboard/factory/"];
  for (const path of [...pages, ...payRedirects.map(([path]) => path)]) {
    await t.test(path, async t => {
      const page = await context.newPage();
      t.after(() => page.close());
      const messages = [];
      page.on("console", (message) => {
        if (/Content Security Policy/i.test(message.text())) messages.push(message.text());
      });
      if (!pages.includes(path)) {
        // Hold the parser-blocking script until we check the original document.
        // Otherwise we would inspect the policy of the next page instead.
        const held = Promise.withResolvers();
        t.after(() => held.resolve());
        await page.route("**/js/pay-redirect.js*", async route => {
          await held.promise;
          await route.continue();
        });
        await page.goto(origin + path, { waitUntil: "commit" });
        await page.locator('script[src^="/js/pay-redirect.js"]').waitFor({ state: "attached" });
        assert.equal(page.url(), origin + path);
      } else {
        await page.goto(origin + path, { waitUntil: "load" });
        await page.waitForTimeout(500);
      }
      assert.deepEqual(await page.evaluate(() => window.cspViolations), [], path);
      assert.deepEqual(messages, [], path);
      const blocked = await page.evaluate(async () => {
        const script = document.createElement("script");
        script.textContent = "window.injectedRan = true";
        document.head.append(script);
        await new Promise((resolve) => setTimeout(resolve, 50));
        return { ran: window.injectedRan === true, violations: window.cspViolations };
      });
      assert.equal(blocked.ran, false, `${path} blocks an injected inline script`);
      assert.ok(blocked.violations.some((entry) => entry.startsWith("script-src-elem inline")), path);
    });
  }
});

test("closed Pay links reach only the intended destination with and without JavaScript", async t => {
  const { origin, browser } = await startSite(t);
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({ javaScriptEnabled });
    t.after(() => context.close());
    for (const [path, fallback] of payRedirects) {
      await t.test(path + (javaScriptEnabled ? " redirect" : " fallback"), async t => {
        const page = await context.newPage();
        t.after(() => page.close());
        const unexpected = [];
        // Stop at the destination without loading accounts or marketing code.
        await page.route("**/*", route => {
          const request = route.request();
          const url = new URL(request.url());
          if (url.origin === origin && (url.pathname === path || url.pathname === "/js/pay-redirect.js"))
            return route.continue();
          if (url.origin === origin && request.isNavigationRequest() && ["/dashboard/", "/", "/he/"].includes(url.pathname))
            return route.fulfill({ contentType: "text/html", body: "<title>Destination</title>" });
          if (url.pathname !== "/favicon.ico") unexpected.push(request.url());
          return route.abort();
        });
        for (const lang of javaScriptEnabled ? ["", "he", "pt-br"] : ["he"]) {
          const params = new URLSearchParams({ id: "a".repeat(64), next: "/dashboard/pay/" });
          if (lang) params.set("lang", lang);
          const target = !javaScriptEnabled || !lang ? fallback
            : fallback === "/dashboard/" ? fallback + "?lang=" + lang
            : lang === "he" ? "/he/" : "/";
          await page.goto(origin + path + "?" + params + "#payment", { waitUntil: "commit" });
          await page.waitForURL(origin + target, { timeout: 5000 });
          assert.equal(page.url(), origin + target);
          assert.equal(await page.evaluate(() => document.referrer), "");
        }
        assert.deepEqual(unexpected, []);
      });
    }
  }
});
