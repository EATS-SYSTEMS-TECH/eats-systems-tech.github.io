import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { startSite, openManagerExamples } from "./platform-test-fixtures.mjs";

const evidence = process.env.WIFIGATE_MANAGER_CONTROL_EVIDENCE;
const types = ["gate", "dual", "group"];
const tabs = ["overview", "users", "admins", "guests", "auto", "events", "history", "settings", "override", "sensor", "rf", "firmware", "system", "qr", "reset"];
const mobileTabs = ["overview", "users", "guests", "events"];
const styles = ["host-portal", "platform", "manager-dashboard", "dashboard-header", "role-guide", "manager-site-theme", "manager-access", "manager-organizations", "manager-operations", "manager-dialogs"];
const styleProperties = ["display", "padding", "gap", "borderRadius", "backgroundColor", "color", "fontSize", "lineHeight", "minHeight"];

async function fixture(t, browser, origin, { language, width, type, real }) {
  const page = await browser.newPage({ viewport: { width, height: 1000 } });
  page.setDefaultTimeout(8000);
  t.after(() => page.close());
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(origin + "/manager-control-workspace-fixture", route => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><html lang="${language}" dir="${language === "he" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${styles.map(name => `<link rel="stylesheet" href="/css/${name}.css">`).join("")}</head><body data-product="manager" class="platform-page"><main class="platform-shell"><section class="portal-panel"><div id="manager-root"></div></section></main></body></html>`,
  }));
  await page.goto(origin + "/manager-control-workspace-fixture");
  await page.evaluate(async ({ language, type, real }) => {
    const { createManagerDashboard } = await import("/js/manager-dashboard.js");
    const { ManagerExampleConnection } = await import("/js/manager-example-connection.js");
    const { createManagerExampleData, managerExampleSystems } = await import("/js/manager-example-data.js");
    const template = managerExampleSystems.find(system => system.id === {
      gate: "example-manager-gate", dual: "example-manager-dual", roller: "example-manager-roller-shutter", group: "example-manager-group",
    }[type]);
    const data = createManagerExampleData();
    window.controlEvidence = { apiCalls: [], realConnections: 0, realOpenings: [], commands: [], authentications: 0, physicalConnections: 0 };
    window.WebSocket = class {
      constructor() {
        window.controlEvidence.physicalConnections++;
        throw new Error("Control fixtures never create a physical connection");
      }
    };
    class FixtureConnection extends ManagerExampleConnection {
      constructor(options) {
        super({ data, system: template, onState: options.onState });
        window.controlEvidence.realConnections++;
      }
      async open(gate) {
        window.controlEvidence.realOpenings.push(gate);
        return super.open(gate);
      }
      async command(command, payload) {
        window.controlEvidence.commands.push({ command, payload, gate: this.gateId });
        if(command === "ADMIN_FACTORY_RESET_COMMIT" && window.resetLoseAck) throw Error("RESPONSE_TIMEOUT");
        return super.command(command, payload);
      }
      async close() { window.controlEvidence.closes=(window.controlEvidence.closes||0)+1; return super.close(); }
    }
    const system = { ...template, ...real, id: "fixture-real-" + type, status: "active", version: 1 };
    window.dashboard = createManagerDashboard({
      root: document.querySelector("#manager-root"), user: { uid: "control-fixture" }, language,
      Connection: FixtureConnection,
      ensureRecent: async () => { window.controlEvidence.authentications++; },
      api: async (route, method = "GET") => {
        window.controlEvidence.apiCalls.push({ route, method });
        if (method !== "GET") throw new Error("Control fixtures never mutate a customer account");
        return route === "/me"
          ? { role: "user", account: { id: "control-account" }, organizations: [] }
          : { items: route.startsWith("/systems?") ? [system] : [], nextCursor: null };
      },
    });
    await window.dashboard.ready;
  }, { language, type, real });
  return { page, errors };
}

test("Factory reset ends management after acknowledgement or an uncertain reply without reconnecting",async t=>{
  const {origin,browser}=await startSite(t);
  for(const language of ['he','en']) for(const uncertain of [false,true]) {
    const {page,errors}=await fixture(t,browser,origin,{language,width:390,type:'gate'});
    const he=language==='he',copy=(h,e)=>he?h:e;
    await page.locator(':is(.manager-view > .manager-grid, .manager-view > .manager-systems-row > .manager-grid, .manager-view > .pay-system-rows > .manager-systems-row > .manager-grid) .manager-system').getByRole('button',{name:copy('פתיחת סביבת ניהול','Open workspace'),exact:true}).click();
    await ready(page);
    await activateTab(page, "reset");
    const reset=page.getByRole('button',{name:copy('איפוס להגדרות יצרן','Factory reset'),exact:true});
    await page.mouse.move(0,0);
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.manager-reset-button')).backgroundColor==='rgb(180, 35, 24)');
    assert.equal(await reset.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(180, 35, 24)');
    await reset.click();
    const dialog=page.getByRole('dialog');
    const action=dialog.getByRole('button',{name:copy('איפוס ומחיקת נתוני המערכת','Reset and erase system data'),exact:true});
    await page.mouse.move(0,0);
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.manager-confirm-dialog .danger')).backgroundColor==='rgb(180, 35, 24)');
    assert.equal(await action.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(180, 35, 24)');
    assert.equal(await dialog.getByRole('button',{name:copy('ביטול','Cancel'),exact:true}).evaluate(el=>el===document.activeElement),true);
    await page.evaluate(uncertain=>window.resetLoseAck=uncertain,uncertain);
    const connections=await page.evaluate(()=>window.controlEvidence.realConnections);
    await action.click();
    await page.getByRole('heading',{name:copy('הגישה לבקר לאחר איפוס','Controller access after reset'),exact:true}).waitFor();
    const text=await page.locator('.manager-view').innerText();
    assert.match(text,uncertain?copy(/לא ניתן לוודא/,/could not be verified/):copy(/הבקר אישר/,/controller accepted/));
    assert.match(text,/Wi-Fi/);
    assert.equal(await page.getByRole('tab').count(),0);
    const result=await page.evaluate(()=>window.controlEvidence);
    assert.equal(result.realConnections,connections);
    assert.equal(result.commands.filter(c=>c.command==='ADMIN_FACTORY_RESET_COMMIT').length,1);
    assert.ok(result.closes>=1);assert.deepEqual(errors,[]);
  }
});

async function ready(page, tab = "overview") {
  // A mobile destination in More stays selected after the sheet closes.
  await page.locator(`#manager-tabs [data-tab="${tab}"][aria-selected="true"]`).waitFor({ state: "attached" });
  await page.waitForFunction(() =>
    document.querySelector(".manager-view")?.getAttribute("aria-busy") === "false" &&
    document.querySelector("#manager-content")?.getAttribute("aria-busy") !== "true" &&
    document.querySelector("#manager-content")?.childElementCount > 0 &&
    !document.querySelector(".manager-connection-dialog"),
  );
}

async function showAllTabs(page) {
  const rail = page.locator("#manager-tabs");
  const more = rail.locator(".wm-more");
  await more.click();
  assert.equal(await more.getAttribute("aria-expanded"), "true");
  assert.deepEqual(await rail.getByRole("tab").evaluateAll(nodes => nodes.map(node => node.dataset.tab)), tabs);
  await noPageOverflow(page, "the expanded navigation sheet fits");
}

async function activateTab(page, tab) {
  const target = page.locator(`#manager-tabs [data-tab="${tab}"]`);
  if (!await target.isVisible()) await showAllTabs(page);
  await target.click();
  await ready(page, tab);
  assert.equal(await page.locator("#manager-tabs .wm-more").getAttribute("aria-expanded"), "false");
}

async function noPageOverflow(page, label) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, label);
}

async function touchControl(control, width, label) {
  await control.scrollIntoViewIfNeeded();
  const box = await control.boundingBox();
  assert.ok(box && box.height >= 44 && box.width >= 44, `${label}: touch target at least 44 px`);
  assert.ok(box.x >= -1 && box.x + box.width <= width + 1, `${label}: fits the viewport`);
}

async function snapshotStyles(page) {
  // A pointer left over a tab would compare its hover color, not the layout.
  await page.mouse.move(0, 0);
  await page.waitForTimeout(250);
  return page.locator(".manager-workspace-head, #manager-tabs, #manager-content .manager-control-overview, #manager-content .manager-primary-control, #manager-content .manager-facts, #manager-content .manager-overview-details").evaluateAll(
    (elements, properties) => elements.map(element => {
      const css = getComputedStyle(element);
      return { className: element.className, styles: Object.fromEntries(properties.map(property => [property, css[property]])) };
    }), styleProperties,
  );
}

test("Manager Gate, Dual Control and group controls are responsive, deliberate and identical for real and sample workspaces", async t => {
  const { origin, browser } = await startSite(t);
  if (evidence) await mkdir(evidence, { recursive: true });
  const receipts = [];
  for (const language of ["he", "en"]) for (const width of [320, 390, 1440]) for (const type of types) {
    await t.test(`${type} ${language} ${width}px`, async t => {
      const { page, errors } = await fixture(t, browser, origin, { language, width, type });
      const he = language === "he";
      const copy = (h, e) => he ? h : e;
      const realCard = page.locator(":is(.manager-view > .manager-grid, .manager-view > .manager-systems-row > .manager-grid, .manager-view > .pay-system-rows > .manager-systems-row > .manager-grid) .manager-system");
      await realCard.getByRole("button", { name: copy("פתיחת סביבת ניהול", "Open workspace"), exact: true }).click();
      await ready(page);
      const workspace = page.locator(".manager-control-workspace");
      await workspace.waitFor();
      const content = page.locator("#manager-content");
      const finish = page.getByRole("button", { name: copy("סיום וחזרה", "End and return"), exact: true });
      const open = content.getByRole("button", { name: copy("פתיחה", "Open now"), exact: true });
      const mobile = width <= 1040;
      const more = workspace.locator("#manager-tabs .wm-more");
      assert.equal(await workspace.evaluate(element => getComputedStyle(element).direction), he ? "rtl" : "ltr");
      assert.deepEqual(await workspace.getByRole("tab").evaluateAll(nodes => nodes.map(node => node.dataset.tab)), mobile ? mobileTabs : tabs);
      assert.equal(await more.isVisible(), mobile);
      if (mobile) {
        await touchControl(more, width, "More");
        await showAllTabs(page);
        await page.keyboard.press("Escape");
        assert.equal(await more.getAttribute("aria-expanded"), "false");
        assert.equal(await more.evaluate(element => element === document.activeElement), true);
      } else {
        assert.equal(await page.locator("#manager-tabs").evaluate(element => element.scrollWidth <= element.clientWidth), true, "desktop shows every section without horizontal clipping");
        const navigation = await page.locator("#manager-tabs").boundingBox();
        for (const tab of tabs) {
          const bounds = await page.locator(`[data-tab="${tab}"]`).boundingBox();
          assert.ok(bounds && bounds.x >= navigation.x - 1 && bounds.x + bounds.width <= navigation.x + navigation.width + 1, `${tab} is fully visible in desktop navigation`);
        }
      }
      assert.equal(await open.count(), 1, "the currently selected gate has one deliberate primary opening action");
      await touchControl(finish, width, "End and return");
      await touchControl(open, width, "Open");
      await noPageOverflow(page, "the complete workspace fits the viewport");
      assert.doesNotMatch(await content.innerText(), /Flash|flashVariantMb|secret|privateKey|credentialNonce/);
      assert.equal(await content.locator(".manager-overview-metrics dt").count(), 4);
      assert.equal(await content.locator(".manager-overview-metrics dd").count(), 4);
      assert.deepEqual(await content.locator(".manager-overview-metric").evaluateAll(cards => cards.map(card => card.dataset.metric)), ["users", "admins", "guests", "events"]);
      for (const [metric, limit] of [["users", type === "dual" ? "1000" : "5000"], ["admins", "20"], ["events", "50"]]) {
        const card = content.locator(`[data-metric="${metric}"]`);
        assert.equal((await card.locator(".manager-metric-total").innerText()).replace(/\D/g, ""), limit, `${metric}: the total is the limit the gate reported`);
        assert.equal(await card.locator("progress").getAttribute("max"), limit);
        assert.match(await card.locator("dd").innerText(), /^\d[\d,.]*\/\d/, `${metric}: used, then total`);
      }
      assert.equal(await content.locator('[data-metric="guests"] progress').count(), 0, "guests have no limit to compare with");
      const arrow = page.locator(".wm-settings-toggle"), inside = page.locator("#manager-tab-qr"), phoneMore = page.locator("#manager-tabs .wm-more");
      if (await phoneMore.isVisible()) await phoneMore.click();
      assert.equal(await inside.isVisible(), true);
      await arrow.click();
      assert.equal(await arrow.getAttribute("aria-expanded"), "false");
      assert.equal(await inside.isVisible(), false, "the arrow closes what belongs to Settings");
      await arrow.click();
      assert.equal(await inside.isVisible(), true);
      if (await page.locator("#manager-tabs .wm-hide").isVisible()) await page.locator("#manager-tabs .wm-hide").click();
      const details = content.locator("button.manager-overview-details"), facts = page.locator("dialog[open] .manager-system-details");
      await touchControl(details, width, "System details");
      assert.equal(await page.locator(".manager-system-details").count(), 0, "technical system facts stay off the page");
      await details.focus();
      await page.keyboard.press("Enter");
      await facts.locator("dt").first().waitFor();
      assert.equal(await page.locator("dialog[open] h2").innerText(), copy("פרטי המערכת", "System details"));
      assert.doesNotMatch(await facts.textContent(), /Flash|flashVariantMb|secret|privateKey|credentialNonce/);
      await noPageOverflow(page, "the details window fits the viewport");
      await page.keyboard.press("Escape");
      await facts.waitFor({ state: "detached" });
      assert.equal(await details.evaluate(element => element === document.activeElement), true, "focus returns to the button");
      const reference = await snapshotStyles(page);
      assert.equal(reference.length, 6, "the comparison covers the header, tabs, opening panel, metrics and details");
      if (evidence) await page.screenshot({ path: path.join(evidence, `controls-${type}-${language}-${width}.png`), fullPage: true });
      const counts = type === "gate" ? 1 : type === "dual" ? 2 : 4;
      const gatePicker = page.getByLabel(copy("בחירת בקר", "Choose controller"), { exact: true });
      assert.equal(await gatePicker.count(), counts === 1 ? 0 : 1);
      if (counts > 1) {
        assert.equal(await gatePicker.locator("option").count(), counts);
        await touchControl(gatePicker, width, "Choose controller");
        const gate = await gatePicker.locator("option").last().getAttribute("value");
        await gatePicker.selectOption(gate);
        await ready(page);
        assert.equal(await page.evaluate(() => window.controlEvidence.realOpenings.at(-1)), gate);
        assert.equal(await gatePicker.inputValue(), gate, "gate selection and authenticated transport target agree");
        assert.equal((await content.locator('[data-metric="users"] .manager-metric-value').innerText()).replace(/\D/g, ""), type === "dual" ? "120" : "58", "visible summary belongs to the newly selected gate");
        await gatePicker.selectOption(await gatePicker.locator("option").first().getAttribute("value"));
        await ready(page);
      }
      assert.equal(await page.evaluate(() => window.controlEvidence.commands.filter(call => call.command === "ADMIN_REMOTE_OPEN").length), 0);
      await open.click();
      const dialog = page.getByRole("dialog");
      const cancel = dialog.getByRole("button", { name: copy("ביטול", "Cancel"), exact: true });
      await cancel.waitFor();
      assert.equal(await cancel.evaluate(element => document.activeElement === element), true, "confirmation defaults to the safe action");
      await cancel.click();
      await dialog.waitFor({ state: "detached" });
      assert.equal(await open.evaluate(element => document.activeElement === element), true, "cancelling restores the triggering control's focus");
      assert.equal(await page.evaluate(() => window.controlEvidence.commands.filter(call => call.command === "ADMIN_REMOTE_OPEN").length), 0);
      if (type === "gate") {
        const overview = page.locator('[data-tab="overview"]');
        if (mobile) await showAllTabs(page);
        assert.equal(await page.locator('[role="tab"][tabindex="0"]').count(), 1, "tabs provide a single keyboard entry point");
        await overview.focus();
        await page.keyboard.press("End");
        assert.equal(await page.locator(":focus").getAttribute("data-tab"), "reset");
        assert.equal(await overview.getAttribute("aria-selected"), "true", "moving tab focus does not fetch or activate a tab");
        await page.keyboard.press("Enter");
        await ready(page, "reset");
        if (mobile) {
          assert.equal(await content.evaluate(element => element === document.activeElement), true, "activation focuses the panel when its tab is hidden");
          await showAllTabs(page);
          await page.locator('[data-tab="reset"]').focus();
        } else {
          assert.equal(await page.locator(":focus").getAttribute("data-tab"), "reset", "activation restores focus after rendering");
        }
        await page.keyboard.press("Home");
        assert.equal(await page.locator(":focus").getAttribute("data-tab"), "overview");
        await page.keyboard.press("Space");
        await ready(page);
        await page.keyboard.press("ArrowRight");
        assert.equal(await page.locator(":focus").getAttribute("data-tab"), he ? (mobile ? "events" : "reset") : "users", "arrow navigation follows the reading direction and visible tabs");
        assert.equal(await overview.getAttribute("aria-selected"), "true");
      }
      // Reaching and leaving every data tab cannot issue a physical operation.
      for (const tab of tabs) {
        await activateTab(page, tab);
        await noPageOverflow(page, `${type} ${language} ${width}: ${tab} stays within the page`);
      }
      await activateTab(page, "overview");
      assert.equal(await page.evaluate(() => window.controlEvidence.commands.filter(call => call.command === "ADMIN_REMOTE_OPEN").length), 0);
      if (counts > 1) {
        await gatePicker.selectOption(await gatePicker.locator("option").last().getAttribute("value"));
        await ready(page);
      }
      await open.click();
      await page.getByRole("dialog").getByRole("button", { name: copy("אישור פתיחה", "Confirm opening"), exact: true }).click();
      await page.waitForFunction(() => window.controlEvidence.commands.some(call => call.command === "ADMIN_REMOTE_OPEN"));
      const operation = await page.evaluate(() => window.controlEvidence.commands.filter(call => call.command === "ADMIN_REMOTE_OPEN"));
      assert.equal(operation.length, 1, "confirmation sends one operation without replay");
      assert.equal(operation[0].gate, await page.evaluate(() => window.controlEvidence.realOpenings.at(-1)), "operation targets the selected gate");
      assert.deepEqual(operation[0].payload, { mode: "METHOD", expectedGateCommand: "PULSE_AFTER_PULSE" }, "the existing secure command contract is preserved");
      await page.locator('.manager-gate-action-dialog[data-state="success"] .manager-gate-action-footer').getByRole("button", { name: copy("סגירה", "Close"), exact: true }).click();
      await finish.click();
      await openManagerExamples(page);
      await page.locator(`[data-example-system="example-manager-${type}"]`).locator("button.primary").click();
      await ready(page);
      await page.locator(".manager-simulation-note").waitFor();
      assert.deepEqual(await snapshotStyles(page), reference, "sample controls use the exact real workspace layout and styling");
      const before = await page.evaluate(() => structuredClone(window.controlEvidence));
      await open.click();
      await page.getByRole("dialog").getByRole("button", { name: copy("אישור פתיחה", "Confirm opening"), exact: true }).click();
      await page.getByRole("heading", { name: copy("הפעולה הושלמה בסימולציה", "Simulation completed"), exact: true }).waitFor();
      await page.locator('.manager-gate-action-dialog[data-state="success"] .manager-gate-action-footer').getByRole("button", { name: copy("סגירה", "Close"), exact: true }).click();
      assert.deepEqual(await page.evaluate(() => window.controlEvidence), before, "sample operation cannot invoke real transport, account APIs or authentication");
      assert.equal(await page.evaluate(() => window.controlEvidence.physicalConnections), 0);
      await noPageOverflow(page, "sample controls fit the same viewport");
      if (evidence) await page.screenshot({ path: path.join(evidence, `controls-${type}-${language}-${width}.png`), fullPage: true });
      receipts.push({ type, language, width, tabs: tabs.length, sampleStyleParity: true, safeCancellation: true, physicalConnections: 0 });
      assert.deepEqual(errors, []);
      await page.evaluate(() => window.dashboard.close());
      assert.equal(await page.locator(".manager-control-workspace, dialog").count(), 0);
    });
  }
  if (evidence) await writeFile(path.join(evidence, "manager-controls-responsive-receipt.json"), JSON.stringify({ cases: receipts }, null, 2) + "\n");
});

test("a Roller Shutter, or a Gate that is one of its sides, has no remote Open but keeps the rest of the workspace", async t => {
  const { origin, browser } = await startSite(t);
  const side = { type: "gate", systemIds: ["DEMO-24984"], name: "Shutter up", iconId: "roller-shutter-small" };
  for (const language of ["he", "en"]) for (const [variant, real] of [["roller", undefined], ["side", side]]) {
    await t.test(`${variant} ${language}`, async t => {
      const { page, errors } = await fixture(t, browser, origin, { language, width: 1440, type: "roller", real });
      const copy = (h, e) => language === "he" ? h : e;
      await page.locator(":is(.manager-view > .manager-grid, .manager-view > .manager-systems-row > .manager-grid, .manager-view > .pay-system-rows > .manager-systems-row > .manager-grid) .manager-system").getByRole("button", { name: copy("פתיחת סביבת ניהול", "Open workspace"), exact: true }).click();
      await ready(page);
      const content = page.locator("#manager-content");
      assert.deepEqual(
        await page.locator(".manager-workspace-context > span").allTextContents(),
        variant === "roller" ? ["Roller Shutter", copy("2 בקרים", "2 controllers")] : ["System", copy("1 בקר", "1 controller")],
      );
      if (variant === "roller")
        assert.equal(await page.locator(".manager-workspace-icon img").getAttribute("src"), "/assets/host-icons/dual-control-roller-shutter-small.svg");
      assert.equal(await content.getByRole("button", { name: copy("פתיחה", "Open now"), exact: true }).count(), 0, "no remote Open");
      assert.equal(
        await content.locator("[data-roller-shutter-app-only]").innerText(),
        copy("תריס חשמלי מופעל רק באפליקציית WIFIGATE, עם Safety והחזקת אצבע.", "Roller Shutter is operated only in the WIFIGATE app, with Safety and a finger hold."),
      );
      // The rest of the remote workspace stays: every tab still loads.
      assert.equal(await page.getByRole("tab").count(), tabs.length);
      for (const tab of tabs) await activateTab(page, tab);
      await activateTab(page, "settings");
      if (variant === "roller")
        assert.match(await content.innerText(), copy(/בתריס חשמלי אופן הפתיחה נקבע לפי ההגדרה המשותפת\./, /In a Roller Shutter, the opening method follows the shared configuration\./));
      assert.equal(await page.evaluate(() => window.controlEvidence.commands.filter(call => call.command === "ADMIN_REMOTE_OPEN").length), 0);
      assert.deepEqual(errors, []);
    });
  }
});

test("a Roller Shutter exported only inside a Group has no remote Open on its sides", async t => {
  const { origin, browser } = await startSite(t);
  const gates = ["DEMO-24981", "DEMO-24982"];
  const dual = category => ({ id: "local-dual", gates, ...(category ? { category } : {}) });
  const empty = { direct: [], duals: [], groups: [] };
  for (const [name, structure, locked] of [
    ["direct", { ...empty, duals: [dual("ROLLER_SHUTTER")] }, true],
    ["nested", { ...empty, groups: [{ id: "floor", gates: [], duals: [dual("ROLLER_SHUTTER")] }] }, true],
    ["ordinary Dual Control", { ...empty, duals: [dual()] }, false],
  ]) await t.test(name, async t => {
    const real = { type: "group", category: undefined, name: "Building", systemIds: gates, structure };
    const { page, errors } = await fixture(t, browser, origin, { language: "en", width: 1440, type: "group", real });
    await page.locator(":is(.manager-view > .manager-grid, .manager-view > .manager-systems-row > .manager-grid, .manager-view > .pay-system-rows > .manager-systems-row > .manager-grid) .manager-system").getByRole("button", { name: "Open workspace", exact: true }).click();
    await ready(page);
    const content = page.locator("#manager-content");
    assert.equal(await content.getByRole("button", { name: "Open now", exact: true }).count(), locked ? 0 : 1);
    assert.equal(await content.locator("[data-roller-shutter-app-only]").count(), locked ? 1 : 0);
    assert.deepEqual(errors, []);
  });
});
