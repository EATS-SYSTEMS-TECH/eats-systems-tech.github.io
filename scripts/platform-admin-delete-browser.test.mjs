import test from "node:test";
import assert from "node:assert/strict";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

const people = [
  {name:"Example Admin",email:"admin@example.test",role:"admin",identityStatus:"verified",products:{host:{state:"blocked"},pay:{state:"no-plan"},manager:{state:"no-plan"}}},
  {name:"Example User",email:"user@example.test",role:"user",identityStatus:"unavailable",products:{}},
  {name:"Current Admin",email:"fixture@example.test",role:"admin",identityStatus:"verified",products:{host:{state:"blocked"},pay:{state:"no-plan"},manager:{state:"no-plan"}}},
];
const admin={platformRole:"admin",admin:true,enrolled:true,verified:true,authTime:Math.floor(Date.now()/1000)};

test("account deletion is available in admin/user details, readable on hover, confirmed explicitly and retryable",async t=>{
  const {origin,browser}=await startSite(t);
  for (const language of ["he","en"]) for (const width of [390,1440]) {
    const {page,context,errors}=await scenario(browser,admin);t.after(()=>context.close());
    await page.setViewportSize({width,height:950});
    const changes=[];let previewRelease, delayPreview=true;
    await context.route("**/api/v1/platform/directory?*",route=>{
      const role=new URL(route.request().url()).searchParams.get("role");
      return route.fulfill({json:{counts:{admins:2,users:1,total:3},productCounts:{host:3,pay:2,manager:3},items:people.filter(p=>role==="all"||p.role===role),nextCursor:null}});
    });
    await context.route("**/api/v1/platform/directory/financials?*",route=>route.fulfill({json:{totals:[],unknownAccounts:1,complete:false}}));
    await context.route("**/api/v1/platform/directory/account/deletion",async route=>{
      if(delayPreview) await new Promise(resolve=>previewRelease=resolve);
      return route.fulfill({json:{allowed:true,targetUid:"target-uid",subscriptions:[],closingOrganizations:[],memberships:1,mySystems:1}});
    });
    await context.route("**/api/v1/platform/directory/account/delete",route=>{
      changes.push({body:route.request().postDataJSON(),key:route.request().headers()["idempotency-key"]});
      return route.fulfill(changes.length===1?{status:503,json:{error:{code:"ACCOUNT_DELETION_INCOMPLETE"}}}:{json:{deleted:true}});
    });
    await page.goto(origin+"/dashboard/platform/"+(language==="he"?"?lang=he":""));
    const root=page.locator("#platform-admin-management");
    const rows = root.locator(".platform-admin-person-summary");
    await rows.first().waitFor();
    assert.equal(await rows.count(), 3);
    const drawer = root.locator(".directory-drawer");
    const trash = drawer.locator(".platform-admin-delete");
    for (const index of [2, 1, 0]) {
      const row = rows.nth(index);
      await row.hover();
      const readable = await row.evaluate(el => {
        const luminance = color => color.match(/\d+/g).slice(0, 3).reduce((sum, channel, i) => {
          const v = Number(channel) / 255;
          return sum + [0.2126, 0.7152, 0.0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
        }, 0);
        const bg = luminance(getComputedStyle(el).backgroundColor);
        return [...el.querySelectorAll("strong, small, .directory-role, .platform-admin-person-price")].every(node => {
          const fg = luminance(getComputedStyle(node).color);
          return (Math.max(bg, fg) + .05) / (Math.min(bg, fg) + .05) >= 4.5;
        });
      });
      assert.ok(readable, "identity, role and price are readable on hover");
      await row.click();
      assert.equal(await trash.isVisible(),false, "sensitive actions are collapsed");
      await drawer.locator(".directory-sensitive summary").click();
      assert.equal(await trash.isDisabled(), index === 2);
      if (index !== 0) await drawer.locator(".directory-dismiss").click();
    }
    assert.ok(await drawer.getByText("admin@example.test", { exact: true }).isVisible());
    await trash.click();
    const modal=page.locator(".platform-account-delete-dialog");await modal.waitFor();
    const submit=modal.locator("button[type=submit]");assert.equal(await submit.isDisabled(),true);
    await modal.locator("input[name=confirmEmail]").fill("admin@example.test");
    assert.equal(await submit.isDisabled(),true,"the server preview must finish first");
    previewRelease();delayPreview=false;await submit.waitFor({state:"visible"});
    await page.waitForFunction(()=>!document.querySelector(".platform-account-delete-dialog button[type=submit]").disabled);
    assert.match(await modal.textContent(),language==="he"?/המנויים השייכים לו יבוטלו/:/subscriptions will be cancelled/);
    await modal.locator("input[name=confirmEmail]").fill("wrong@example.test");assert.equal(await submit.isDisabled(),true);
    await modal.getByRole("button",{name:language==="he"?"ביטול":"Cancel",exact:true}).click();assert.equal(changes.length,0);
    await trash.click();await modal.waitFor();
    await modal.locator("input[name=confirmEmail]").fill("admin@example.test");
    await page.waitForFunction(()=>!document.querySelector(".platform-account-delete-dialog button[type=submit]").disabled);
    if(process.env.WIFIGATE_DELETE_SCREENSHOT_PREFIX) await page.screenshot({path:`${process.env.WIFIGATE_DELETE_SCREENSHOT_PREFIX}-${language}-${width}.png`,fullPage:true});
    await submit.click();await modal.getByText(language==="he"?/נסו שוב כדי להשלים/:/Retry to finish/).waitFor();
    await submit.click();await modal.waitFor({state:"hidden"});
    assert.equal(changes.length,2);assert.equal(changes[0].key,changes[1].key);
    assert.deepEqual(changes[0].body,{email:"admin@example.test",confirmEmail:"admin@example.test",targetUid:"target-uid"});
    assert.ok(await root.locator('[role="status"]').allTextContents().then(items=>items.some(v=>language==="he"?v.includes("החשבון הוסר"):v.includes("account was removed"))));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);await context.close();
  }
});

test("product administrators have no global account deletion action",async t=>{
  const {origin,browser}=await startSite(t);
  const {page,context}=await scenario(browser,{...admin,platformRole:null});t.after(()=>context.close());
  await page.goto(origin+"/dashboard/platform/");
  await page.getByText("This page is for WIFIGATE Founders only.",{exact:true}).waitFor();
  assert.equal(await page.locator(".platform-admin-delete").count(),0);
});

test("a protected account cannot be deleted from current or stale directory rows", async t => {
  const { origin, browser } = await startSite(t);
  const protectedEmail = "protected@example.test";
  const previewDeniedEmail = "preview-denied@example.test";
  const commitDeniedEmail = "commit-denied@example.test";
  const items = [protectedEmail, previewDeniedEmail, commitDeniedEmail].map(email => ({
    ...people[0],
    email,
    ...(email === protectedEmail ? { deletionProtected: true } : {}),
  }));
  const denial = { status: 403, json: { error: { code: "PRIMARY_FOUNDER_DELETION_FORBIDDEN" } } };
  for (const [language, reason] of [
    ["en", "This account is protected from deletion."],
    ["he", "החשבון הזה מוגן מפני מחיקה."],
    ["fr", "Ce compte est protégé contre la suppression."],
  ]) {
    const { page, context, errors } = await scenario(browser, admin);
    t.after(() => context.close());
    const previewTargets = [], commitTargets = [];
    await context.route("**/api/v1/platform/directory?*", route => route.fulfill({
      json: { counts: { admins: 3, users: 0, total: 3 }, items, nextCursor: null },
    }));
    await context.route("**/api/v1/platform/directory/financials?*", route => route.fulfill({
      json: { totals: [], unknownAccounts: 0, complete: true },
    }));
    await context.route("**/api/v1/platform/directory/account/deletion", route => {
      const { email } = route.request().postDataJSON();
      previewTargets.push(email);
      return route.fulfill(email === previewDeniedEmail ? denial : {
        json: { allowed: true, targetUid: "protected-fixture", subscriptions: [], closingOrganizations: [], memberships: 0 },
      });
    });
    await context.route("**/api/v1/platform/directory/account/delete", route => {
      commitTargets.push(route.request().postDataJSON().email);
      return route.fulfill(denial);
    });

    await page.goto(origin + "/dashboard/platform/?lang=" + language);
    const row = email => page.locator(".platform-admin-person-summary").filter({ hasText: email });
    const drawer = page.locator(".directory-drawer");
    const trash = drawer.locator(".platform-admin-delete");
    async function openSensitive(email) {
      await row(email).press("Enter");
      await drawer.locator(".directory-sensitive summary").click();
      assert.ok(await drawer.getByText(email, { exact: true }).isVisible());
    }
    await openSensitive(protectedEmail);
    assert.equal(await trash.isDisabled(), true);
    assert.equal(await row(protectedEmail).getAttribute("aria-description"), reason);
    assert.equal(await trash.getAttribute("title"), reason);
    assert.ok(await drawer.getByText(reason, { exact: true }).isVisible());
    await drawer.locator(".directory-dismiss").click();

    const modal = page.locator(".platform-account-delete-dialog");
    const submit = modal.locator("button[type=submit]");
    const input = modal.locator("input[name=confirmEmail]");
    await openSensitive(previewDeniedEmail);
    await trash.click();
    await modal.getByText(reason, { exact: true }).waitFor();
    assert.equal(await input.isDisabled(), true);
    assert.equal(await submit.isDisabled(), true);
    await modal.locator("button[type=button]").click();

    await drawer.locator(".directory-dismiss").click();
    await openSensitive(commitDeniedEmail);
    await trash.click();
    await input.fill(commitDeniedEmail);
    await submit.click();
    await modal.getByText(reason, { exact: true }).waitFor();
    assert.equal(await input.isDisabled(), true);
    assert.equal(await submit.isDisabled(), true);
    assert.deepEqual(previewTargets, [previewDeniedEmail, commitDeniedEmail]);
    assert.deepEqual(commitTargets, [commitDeniedEmail]);
    assert.deepEqual(errors, []);
    await context.close();
  }
});
