import test from "node:test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { startSite, scenario, openManagerExamples } from "./platform-test-fixtures.mjs";

test("the add-a-system guide opens in a dialog with six steps and a finish screen", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"])
    for (const width of [320, 390, 1440])
      await t.test(`${language} ${width}px`, async (t) => {
        const f = await scenario(browser, {
          manager: "active",
          enrolled: true,
          verified: true,
          viewport: { width, height: 1000 },
        });
        t.after(() => f.context.close());
        const calls = [];
        await f.context.route("**/api/v1/manager/**", (route) => {
          calls.push({
            path: new URL(route.request().url()).pathname,
            method: route.request().method(),
          });
          return route.fulfill({
            json: route.request().url().endsWith("/me")
              ? {
                  role: "user",
                  roles: ["user"],
                  account: { id: "personal" },
                  organizations: [],
                }
              : { items: [], nextCursor: null },
          });
        });
        const page = f.page;
        await page.goto(origin + "/dashboard/manager/?lang=" + language);
        const reject = page.locator("[data-cookie-reject]");
        if (await reject.isVisible()) await reject.click();
        const he = language === "he", copy = (h, e) => he ? h : e;
        const opener = page.locator(".wm-hero").getByRole("button", { name: copy("איך מוסיפים מערכת?", "How do I add a system?"), exact: true });
        const guide = page.locator("dialog.manager-guide-dialog .manager-setup-guide");
        await opener.waitFor();
        assert.equal(await page.locator(".manager-setup-guide, .manager-view > .manager-examples").count(), 0, "nothing is repeated on the page");
        const fits = () => page.evaluate(async () => {
          // The dialog slides in; measure it at rest.
          await Promise.all(document.querySelector(".manager-guide-dialog").getAnimations().map((animation) => animation.finished));
          const box = document.querySelector(".manager-guide-dialog").getBoundingClientRect();
          const controls = document.querySelector(".manager-guide-dialog .manager-setup-controls").getBoundingClientRect();
          return document.documentElement.scrollWidth <= innerWidth && box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight && controls.bottom <= box.bottom + 1;
        });
        const before = calls.length;
        // Closing in the middle returns the focus to the button that opened it.
        await opener.focus();
        await page.keyboard.press("Enter");
        await guide.waitFor();
        await page.keyboard.press("Escape");
        await guide.waitFor({ state: "detached" });
        assert.equal(await opener.evaluate((node) => node === document.activeElement), true);
        await page.emulateMedia({ reducedMotion: width === 390 ? "reduce" : "no-preference" });
        await opener.click();
        await guide.waitFor();
        assert.equal(await guide.locator("ol > li").count(), 6);
        const next = (name) => guide.getByRole("button", { name, exact: true }).click();
        const titles = [];
        let instructions = "";
        for (let step = 1; step <= 6; step++) {
          assert.equal(await guide.locator("ol > li:visible").count(), 1, "the guide presents one step at a time");
          assert.equal(await guide.locator(`ol > li[data-step="${step}"]`).isVisible(), true);
          assert.equal(await guide.locator("progress").getAttribute("value"), String(step));
          assert.equal(await fits(), true, `step ${step} fits`);
          titles.push(await guide.locator("ol > li:visible .manager-setup-step-copy > strong").innerText());
          instructions += await guide.innerText();
          if (step < 6) await next(copy("הבא", "Next"));
        }
        assert.deepEqual(titles.slice(0, 3), he
          ? ["לחצו על ״הפרופיל שלי״", "לחצו על WIFIGATE For Business", "בחרו WIFIGATE Manager"]
          : ["Tap My Profile", "Tap WIFIGATE For Business", "Choose WIFIGATE Manager"]);
        assert.match(instructions, /Export/);
        assert.match(instructions, /Sync/);
        assert.match(instructions, /Bluetooth/);
        assert.notEqual(await guide.getAttribute("data-guide-complete"), "true", "the last step is still a step");
        await next(copy("סיום המדריך", "Finish guide"));
        assert.equal(await guide.getAttribute("data-guide-complete"), "true");
        assert.equal(await guide.locator(".manager-setup-completion").isVisible(), true);
        assert.equal(await guide.locator("ol > li:visible").count(), 0);
        const confetti = page.locator(".manager-guide-dialog canvas.manager-confetti");
        assert.equal(await confetti.count(), width === 390 ? 0 : 1, "confetti respects reduced motion");
        assert.equal(await fits(), true, "the finish screen fits");
        if (process.env.MANAGER_GUIDE_SCREENSHOTS) {
          await mkdir(process.env.MANAGER_GUIDE_SCREENSHOTS, {
            recursive: true,
          });
          await page.screenshot({
            path: `${process.env.MANAGER_GUIDE_SCREENSHOTS}/guide-${language}-${width}.png`,
          });
        }
        await confetti.waitFor({ state: "detached" });
        // Back from the finish screen returns to the last step.
        await next(copy("הקודם", "Previous"));
        assert.equal(await guide.locator('ol > li[data-step="6"]').isVisible(), true);
        await next(copy("סיום המדריך", "Finish guide"));
        assert.equal(calls.length, before, "reading help makes no extra Manager API requests");
        await next(copy("רענון", "Refresh"));
        await guide.waitFor({ state: "detached" });
        await page.locator(".wm-hero").waitFor();
        await page.waitForFunction(() => document.querySelector(".manager-view")?.getAttribute("aria-busy") !== "true");
        assert.ok(calls.length > before, "the last button reloads My systems");
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
        // Every view reaches the same dialog from the Help part of the sidebar.
        await openManagerExamples(page);
        assert.equal(await page.getByRole("heading", { name: copy("מערכות לדוגמה", "Example systems"), exact: true }).isVisible(), true);
        const link = page.locator(".manager-help-navigation").getByRole("button", { name: copy("איך מוסיפים מערכת?", "How do I add a system?"), exact: true });
        if (!(await link.isVisible())) await page.locator(".manager-nav .wm-more").click();
        await link.click();
        await guide.waitFor();
        await page.locator(".manager-guide-dialog > .manager-confirm-actions button").click();
        await guide.waitFor({ state: "detached" });
        assert.equal(calls.some((call) => call.method !== "GET"), false);
        assert.deepEqual(f.errors, []);
      });
});

test("how to assign a system to an organization opens in a dialog with four steps", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"])
    for (const width of [390, 1440])
      await t.test(`${language} ${width}px`, async (t) => {
        const f = await scenario(browser, { manager: "active", enrolled: true, verified: true, viewport: { width, height: 900 } });
        t.after(() => f.context.close());
        const writes = [];
        await f.context.route("**/api/v1/manager/**", (route) => {
          if (route.request().method() !== "GET") writes.push(route.request().url());
          return route.fulfill({
            json: route.request().url().endsWith("/me")
              ? { role: "user", roles: ["user"], account: { id: "personal" }, organizations: [] }
              : { items: [], nextCursor: null },
          });
        });
        const page = f.page;
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(origin + "/dashboard/manager/?lang=" + language);
        const reject = page.locator("[data-cookie-reject]");
        if (await reject.isVisible()) await reject.click();
        const he = language === "he", copy = (h, e) => he ? h : e;
        const help = page.locator(".manager-help-navigation");
        await page.locator(".wm-hero").waitFor();
        assert.equal(await help.locator(".manager-nav-title").textContent(), copy("הסבר", "Help"));
        assert.deepEqual(await help.getByRole("button", { includeHidden: true }).allTextContents(), he
          ? ["איך מוסיפים מערכת?", "איך משייכים לארגון?", "למה צריך ארגון?"]
          : ["How do I add a system?", "How do I assign a system to an organization?", "Why use an organization?"]);
        const title = copy("איך משייכים לארגון?", "How do I assign a system to an organization?");
        const link = help.getByRole("button", { name: title, exact: true });
        const more = page.locator(".manager-nav .wm-more");
        if (!(await link.isVisible())) await more.click();
        await link.click();
        const dialog = page.locator("dialog.manager-guide-dialog[open]"), guide = dialog.locator(".manager-assignment-guide");
        await guide.waitFor();
        assert.equal(await dialog.locator("h2").innerText(), title);
        const next = dialog.locator(".manager-setup-next"), titles = [];
        for (let step = 1; step <= 4; step++) {
          assert.equal(await guide.locator("ol > li:visible").count(), 1);
          titles.push(await guide.locator("ol > li:visible .manager-setup-step-copy > strong").innerText());
          await page.waitForFunction(() => [...document.querySelectorAll(".manager-assignment-guide ol > li img:not(.manager-guide-art)")].filter((image) => image.getClientRects().length).every((image) => image.complete && image.naturalWidth === 1280));
          assert.equal(await dialog.evaluate((box) => document.documentElement.scrollWidth <= innerWidth && box.scrollWidth <= box.clientWidth), true, `step ${step} fits`);
          await next.click();
        }
        assert.deepEqual(titles, he
          ? ["פתחו את ״המערכות שלי״", "גררו את המערכת לשורה של הארגון", "קראו את ההודעה ואשרו", "המערכת בשורה החדשה שלה"]
          : ["Open My systems", "Drag the system to the organization's row", "Review and confirm", "The system is in its new row"]);
        assert.equal(await guide.getAttribute("data-guide-complete"), "true");
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "detached" });
        // On a phone the link itself is folded away again, so More takes the focus.
        assert.equal(await (width < 768 ? more : link).evaluate((node) => node === document.activeElement), true);
        assert.deepEqual(writes, [], "reading the guide moves nothing");
        assert.deepEqual(f.errors, []);
      });
});

test("My organizations explains purpose and team permissions directly below Examples without requests", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"])
    for (const width of [320, 390, 1440])
      await t.test(`${language} ${width}px`, async (t) => {
        const f = await scenario(browser, {
          manager: "active",
          enrolled: true,
          verified: true,
          viewport: { width, height: 1100 },
        });
        t.after(() => f.context.close());
        const calls = [];
        await f.context.route("**/api/v1/manager/**", (route) => {
          calls.push({
            path: new URL(route.request().url()).pathname,
            method: route.request().method(),
          });
          return route.fulfill({
            json: route.request().url().endsWith("/me")
              ? {
                  role: "user",
                  roles: ["user"],
                  account: { id: "personal" },
                  organizations: [],
                }
              : { items: [], nextCursor: null },
          });
        });
        const page = f.page;
        await page.goto(origin + "/dashboard/manager/?lang=" + language);
        const reject = page.locator("[data-cookie-reject]");
        if (await reject.isVisible()) await reject.click();
        await page
          .getByRole("button", {
            name: language === "he" ? "הארגונים שלי" : "My organizations",
            exact: true,
          })
          .click();
        assert.equal(await page.locator(".manager-organization-guide, .manager-organization-examples").count(), 0, "the page holds organizations only");
        const title = language === "he" ? "למה צריך ארגון?" : "Why use an organization?";
        const link = page.locator(".manager-help-navigation").getByRole("button", { name: title, exact: true });
        if (!(await link.isVisible())) await page.locator(".manager-nav .wm-more").click();
        const before = calls.length;
        await link.focus();
        await page.keyboard.press("Enter");
        const dialog = page.locator("dialog.manager-guide-dialog[open]"), guide = dialog.locator(".manager-organization-guide");
        await guide.waitFor();
        assert.equal(await dialog.locator("h2").innerText(), title);
        assert.equal(await guide.locator("ul > li:visible").count(), 3);
        assert.equal(await guide.locator("li img.manager-guide-art[alt='']").count(), 3);
        assert.match(
          await guide.innerText(),
          language === "he" ? /מהחשבון שלו/ : /their own account/,
        );
        assert.match(
          await guide.innerText(),
          language === "he"
            ? /צופים רואים בלי לשנות דבר/
            : /viewers look without changing anything/,
        );
        assert.equal(await guide.getByRole("button").count(), 0);
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
        );
        if (process.env.MANAGER_GUIDE_SCREENSHOTS) {
          await mkdir(process.env.MANAGER_GUIDE_SCREENSHOTS, {
            recursive: true,
          });
          await page.screenshot({
            path: `${process.env.MANAGER_GUIDE_SCREENSHOTS}/organization-guide-${language}-${width}.png`,
            fullPage: true,
          });
        }
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "detached" });
        assert.equal(calls.length, before);
        assert.equal(
          calls.some((call) => call.method !== "GET"),
          false,
        );
        assert.deepEqual(f.errors, []);
      });
});
