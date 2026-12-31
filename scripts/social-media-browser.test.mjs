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
        stagingEnabled: true, publishingEnabled: false, uploadLimit: 12582912, captionLimit: 2200, captionRequired: false,
        mediaTypes: ["image/jpeg", "image/png", "video/mp4"],
        selectablePlatforms: ["youtube", "facebook", "instagram", "tiktok"],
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
  const tile = page.locator("#founder-tile-social-media");
  await tile.waitFor();
  assert.equal(await tile.locator("strong").innerText(), "מדיה חברתית");
  assert.equal(await tile.evaluate(node => node.closest(".founder-topic").dataset.topic), "marketing");
  assert.equal(await page.locator('#product-grid [data-product="social-media"], .home-cost-plan[data-plan="social-media"]').count(), 0, "Social media is not a business plan");
  const columns = () => page.locator(".founder-topics").evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length);
  assert.equal(await columns(), 3);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await columns(), 1);
  await page.locator("#a11y-fab").click();
  await page.locator('[data-a11y-setting="underlineLinks"]').click();
  await page.keyboard.press("Escape");
  await tile.click();
  await page.locator("#social-loading").waitFor();
  assert.equal(await page.locator("#social-loading-progress").evaluate(el => getComputedStyle(el).accentColor), "rgb(20, 107, 255)");
  await page.waitForFunction(() => document.getElementById("social-loading-progress").value === 4);
  await page.clock.fastForward(7000);
  const form = page.locator("#social-form");
  await form.waitFor();
  assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
  assert.equal(await page.locator(".skip-link").textContent(), "דילוג לתוכן הראשי");
  assert.equal(await page.locator("#a11y-title").textContent(), "תפריט נגישות");
  for (const link of ["#a11y-statement", "[data-accessibility-statement]"]) {
    assert.equal(await page.locator(link).getAttribute("href"), "/he/accessibility/");
  }
  assert.equal(await page.locator('[data-a11y-setting="underlineLinks"]').getAttribute("aria-pressed"), "true");
  const header = page.locator(".platform-header");
  await header.locator("#product-switcher-button").waitFor();
  assert.equal(await header.locator(".product-switcher__name").textContent(), "מדיה חברתית");
  await header.locator("#platform-language").click();
  assert.equal(new URL(await header.locator('a[lang="en"]').getAttribute("href")).pathname, "/dashboard/social-media/");
  await page.keyboard.press("Escape");
  await header.locator("#manager-profile-button").click();
  await header.getByRole("dialog").waitFor();
  assert.ok(await header.locator("#platform-sign-out").isEnabled());
  await page.keyboard.press("Escape");
  await header.locator(".role-guide-trigger").click();
  await page.locator("dialog[open]").waitFor();
  await page.keyboard.press("Escape");
  const approve = page.locator("#social-approve");
  assert.match(await approve.innerText(), /אישור ושמירת הפוסט/);
  const readiness = page.locator("#social-brand-accounts li");
  assert.equal(await readiness.count(), 3);
  assert.match(await readiness.filter({hasText:"YouTube"}).innerText(), /@WIFIGATE.*טרם הופעל/s);
  const platforms = page.getByRole("checkbox");
  assert.equal(await platforms.count(), 7);
  for (const name of ["LinkedIn", "Threads", "X"]) {
    const channel = page.getByRole("checkbox", { name, exact: true });
    assert.equal(await channel.isDisabled(), true);
    assert.equal(await channel.isChecked(), false);
  }
  assert.equal(await page.locator("#social-time").isHidden(), true);
  assert.equal(await page.locator("#social-agenda").isHidden(), true);
  assert.equal(await page.locator("#social-tutorials").isHidden(), true);
  assert.equal(await page.locator("#social-platforms input:checked").count(), 3);
  assert.equal(await page.getByRole("checkbox", { name: "TikTok" }).isDisabled(), true);
  await page.locator("#social-caption").fill("Reset me");
  await page.locator("#social-cancel").click();
  assert.equal(await page.locator("#social-caption").inputValue(), "");
  assert.equal(await page.locator("#social-count").textContent(), "0 / 2,200");
  assert.equal(await approve.isDisabled(), true);
  const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPF8AAAAASUVORK5CYII=", "base64");
  await page.locator("#social-file").setInputFiles({ name: "test.png", mimeType: "image/png", buffer: image });
  await page.locator("#social-status").getByText("המדיה הועלתה.").waitFor();
  assert.equal(await approve.isDisabled(), true);
  await page.locator("#social-caption").fill("Test caption");
  await page.locator("#social-format-note").getByText(/YouTube מקבל סרטוני MP4/).waitFor();
  assert.equal(await approve.isDisabled(), true);
  const channels = form.getByRole("link", { name: "ערוצי הסושיאל של WIFIGATE (נפתח בלשונית חדשה)" });
  const opened = page.waitForEvent("popup");
  await channels.click();
  const channelsPage = await opened;
  await channelsPage.waitForURL(origin + "/he/social-media/");
  await channelsPage.close();
  assert.equal(await page.locator("#social-caption").inputValue(), "Test caption");
  assert.equal(await page.locator("#social-count").textContent(), "12 / 2,200");
  for (const option of await page.locator("#social-platforms input:enabled").all()) {
    await option.focus();
    await option.press("Space");
  }
  assert.equal(await approve.isDisabled(), true);
  await page.locator("#channel-instagram").click();
  assert.equal(await readiness.count(), 1);
  assert.match(await readiness.innerText(), /Instagram @wifigate.io.*Meta/s);
  await page.getByLabel("טקסט לפרסום (רשות)").fill("");
  assert.equal(await approve.isEnabled(), true);
  await approve.click();
  await page.getByText("הפוסט אושר ונשמר. הוא עדיין לא נשלח לסושיאל.").waitFor();
  assert.equal(calls.length, 2);
  assert.equal(calls[0].method, "PUT");
  assert.deepEqual(calls[0].body, image);
  assert.deepEqual(JSON.parse(calls[1].body), {
    uploadId: calls[0].path.split("/").at(-1),
    caption: "",
    platforms: ["instagram"],
  });
});

test("an older staging service keeps the composer usable without a platform picker", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { admin: true, platformRole: "admin", enrolled: true, verified: true });
  await context.route("**/api/v1/social-media/**", route => route.fulfill({
    headers: { "access-control-allow-origin": "*" },
    json: { stagingEnabled: true, publishingEnabled: false, uploadLimit: 12582912, captionLimit: 2200, mediaTypes: ["image/png"] },
  }));
  await page.goto(origin + "/dashboard/social-media/");
  await page.locator("#social-form").waitFor();
  assert.equal(await page.locator("#social-platforms").isHidden(), true);
  assert.equal(await page.locator("#social-caption").evaluate(el => el.required), true);
  assert.equal(await page.locator("#social-youtube-connection").isHidden(), true);
  assert.equal(await page.locator("#social-history").isHidden(), true);
  assert.equal(await page.locator("#social-rows").isHidden(), true);
});

test("founder reviews YouTube metadata and sees the approved destinations after reload", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { admin: true, platformRole: "admin", enrolled: true, verified: true });
  let saved;
  await context.route("**/api/v1/social-media/**", async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const headers = {"access-control-allow-origin":"*", "access-control-allow-methods":"GET, PUT, POST, OPTIONS", "access-control-allow-headers":"authorization,content-type,x-firebase-appcheck"};
    if (req.method() === "OPTIONS") return route.fulfill({status:204,headers});
    let json;
    if (path.endsWith("/availability")) json = {stagingEnabled:true,publishingEnabled:false,postHistoryEnabled:true,selectablePlatforms:["youtube","instagram"],uploadLimit:12582912,captionLimit:2200,mediaTypes:["video/mp4"]};
    else if (req.method()==="PUT") json={uploadId:path.split("/").at(-1)};
    else if (req.method()==="POST") {
      const input=req.postDataJSON();
      saved={id:input.uploadId,caption:input.caption,mediaType:"video/mp4",approvedAt:"2026-12-22T10:00:00Z",platforms:input.platforms,
        targets: [{platform:"youtube",account:"@WIFIGATE",status:"staged",youtubeDetails:input.youtubeDetails},{platform:"instagram",account:"@wifigate.io",status:"staged"}]};
      json={post:{id:saved.id,status:"staged",publishingEnabled:false}};
    } else if (path.endsWith("/posts")) json={items:saved?[saved]:[],nextCursor:null};
    else if (path.endsWith("/"+saved?.id)) json={post:saved};
    else throw new Error("Unexpected social-media request");
    await route.fulfill({headers,json});
  });
  await page.goto(origin+"/dashboard/social-media/?lang=he");
  await page.getByText("טרם אושרו פוסטים.").waitFor();
  await page.locator("#social-file").setInputFiles({name:"brand.mp4",mimeType:"video/mp4",buffer:Buffer.from("0000ftypisom0000")});
  await page.locator("#social-caption").fill("Brand clip");
  await page.getByText("המדיה הועלתה.").waitFor();
  assert.equal(await page.locator("#social-approve").isDisabled(),true);
  await page.getByLabel("כותרת הסרטון").fill("WIFIGATE video");
  await page.getByLabel("רמת חשיפה").selectOption("unlisted");
  await page.locator("#social-approve").click();
  const detail=page.locator("[data-history-detail]");
  await detail.getByText(/WIFIGATE video/).waitFor();
  assert.deepEqual(saved.targets[0].youtubeDetails,{title:"WIFIGATE video",privacy:"unlisted"});
  assert.deepEqual(saved.platforms,["youtube","instagram"]);
  await page.reload();
  await page.getByRole("button",{name:/Brand clip/}).click();
  await detail.getByText(/לא רשום/).waitFor();
  assert.equal(await detail.locator("li").count(),2);
});

test("founder consents to the designated YouTube channel, verifies and disconnects without publishing", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { admin: true, platformRole: "admin", enrolled: true, verified: true });
  const writes = [];
  let version = 0;
  const scope = ["https://www.googleapis.com/auth/youtube.readonly", "https://www.googleapis.com/auth/youtube.upload"];
  await context.route("https://accounts.google.com/gsi/client", route => route.fulfill({
    contentType:"application/javascript", body: `window.google={accounts:{oauth2:{initCodeClient:options=>({requestCode(){options.callback({code:"simulated-consent"})}})}}};`,
  }));
  await context.route("**/api/v1/social-media/**", async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const headers = {"access-control-allow-origin":"*", "access-control-allow-methods":"GET, POST, DELETE, OPTIONS", "access-control-allow-headers":"authorization,content-type,x-firebase-appcheck"};
    if(req.method()==="OPTIONS") return route.fulfill({status:204, headers});
    if(path.endsWith("/availability")) return route.fulfill({headers,json:{stagingEnabled:true, publishingEnabled:false, youtubeConnectionEnabled:true, selectablePlatforms:["youtube"], uploadLimit:12582912,captionLimit:2200,mediaTypes:["video/mp4"]}});
    const account = {status:"disconnected", version, handle:"@WIFIGATE", channelId:"UCE6XUdZRZKTpu8fXTiU6vMw"};
    if(req.method()==="GET") return route.fulfill({headers,json:{...account,clientId:"test.apps.googleusercontent.com",scopes:scope}});
    writes.push([req.method(),path,req.postDataJSON()]);
    version++;
    return route.fulfill({headers,json:{...account,version,status:req.method()==="DELETE"?"disconnected":"connected"}});
  });
  await page.goto(origin + "/dashboard/social-media/?lang=he");
  await page.getByRole("button",{name:"חיבור עם Google"}).click();
  await page.getByText("ערוץ @WIFIGATE מחובר. הפרסום כבוי.").waitFor();
  await page.getByRole("button",{name:"בדיקת החיבור"}).click();
  await page.getByRole("button",{name:"ניתוק מהדשבורד"}).click();
  await page.getByRole("button",{name:"חיבור עם Google"}).waitFor();
  const base = "/api/v1/social-media/accounts/youtube";
  assert.deepEqual(writes, [["POST",base+"/connect",{version:0,code:"simulated-consent"}],["POST",base+"/verify",{version:1}],["DELETE",base,{version:2}]]);
});

test("founder connects both linked Meta assets with a one-use code and can verify and disconnect without publishing", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { admin:true, platformRole:"admin", enrolled:true, verified:true });
  let version = 0;
  const writes = [];
  // Run the actual callback and opener under the registered origin with local files only.
  const site = "https://wifigate.io";
  const callback = site + "/dashboard/social-media/meta-callback/";
  await context.route(site + "/**", async route => {
    const url = new URL(route.request().url());
    const response = await context.request.get(origin + url.pathname + url.search);
    await route.fulfill({response});
  });
  await context.route("https://www.facebook.com/**", route => route.fulfill({
    headers: { "cross-origin-opener-policy": "same-origin" },
    contentType: "text/html", body: "<title>Simulated consent</title>",
  }));
  await context.route("**/api/v1/social-media/**", async route => {
    const req = route.request();
    const headers = {"access-control-allow-origin":"*","access-control-allow-methods":"GET, POST, DELETE, OPTIONS","access-control-allow-headers":"authorization,content-type,x-firebase-appcheck"};
    if(req.method()==="OPTIONS") return route.fulfill({status:204,headers});
    const path = new URL(req.url()).pathname;
    if(path.endsWith("/availability")) return route.fulfill({headers,json:{stagingEnabled:true,publishingEnabled:false,metaConnectionEnabled:true,selectablePlatforms:["facebook","instagram"],mediaTypes:["image/jpeg"],uploadLimit:12582912,captionLimit:2200}});
    if(req.method()==="GET") return route.fulfill({headers,json:{status:version ? "connected" : "disconnected",version,appId:"11",configId:"22",graphVersion:"v24.0",facebookPublishingReady:version >= 2}});
    writes.push([req.method(),path,req.postDataJSON()]);
    version++;
    return route.fulfill({headers,json:{status:req.method()==="DELETE"?"disconnected":"connected",version,facebookPublishingReady:version >= 2}});
  });
  await page.goto(site + "/dashboard/social-media/?lang=he");
  const connect = page.getByRole("button",{name:"חיבור עם Meta"});
  const states = new Set();
  async function consent(button = connect) {
    const opened = context.waitForEvent("page");
    await button.click();
    const popup = await opened;
    await popup.waitForURL("https://www.facebook.com/v24.0/dialog/oauth?*");
    const params = new URL(popup.url()).searchParams;
    assert.equal(params.get("client_id"), "11");
    assert.equal(params.get("config_id"), "22");
    assert.equal(params.get("response_type"), "code");
    assert.equal(params.get("redirect_uri"), callback);
    assert.equal(params.get("auth_type"), button === connect ? null : "rerequest");
    assert.equal(await popup.evaluate(() => window.opener), null);
    const state = params.get("state");
    assert.match(state, /^[a-f0-9-]{36}$/);
    assert.equal(states.has(state), false);
    states.add(state);
    return { popup, state };
  }
  const first = await consent();
  await first.popup.goto(callback + "?state=invalid&code=untrusted#_=_");
  assert.equal(first.popup.url(), callback);
  const closed = first.popup.waitForEvent("close");
  await first.popup.goto(callback + "?state=00000000-0000-4000-8000-000000000000&code=untrusted", {waitUntil:"commit"});
  await closed;
  await page.getByRole("button", { name: "ביטול החיבור" }).click();
  const denied = await consent();
  await denied.popup.goto(callback + "?state=" + denied.state + "&error=access_denied", {waitUntil:"commit"});
  await connect.waitFor();
  assert.deepEqual(writes, []);
  const accepted = await consent();
  await accepted.popup.goto(callback + "?state=" + accepted.state + "&code=fixture-code", {waitUntil:"commit"});
  await page.getByText("דף WIFIGATE וחשבון @wifigate.io מחוברים. הפרסום כבוי.").waitFor();
  const update = page.getByRole("button",{name:"עדכון הרשאות Meta"});
  const cancelled = await consent(update);
  await cancelled.popup.goto(callback + "?state=" + cancelled.state + "&error=access_denied", {waitUntil:"commit"});
  await update.waitFor();
  assert.equal(writes.length, 1);
  const renewed = await consent(update);
  await renewed.popup.goto(callback + "?state=" + renewed.state + "&code=renewed-code", {waitUntil:"commit"});
  const verifiedOff = page.getByText(/הרשאת הפרסום בדף Facebook אומתה. הפרסום בדף כבוי/);
  await verifiedOff.waitFor();
  await page.getByRole("button",{name:"בדיקת חיבור Meta"}).click();
  await verifiedOff.waitFor();
  await page.reload();
  await verifiedOff.waitFor();
  await page.getByRole("button",{name:"ניתוק Meta מהדשבורד"}).click();
  await connect.waitFor();
  const path = "/api/v1/social-media/accounts/meta";
  assert.deepEqual(writes,[["POST",path+"/connect",{version:0,code:"fixture-code"}],["POST",path+"/connect",{version:1,code:"renewed-code"}],["POST",path+"/verify",{version:2}],["DELETE",path,{version:3}]]);
});

test("Threads has independent consent, rejects wrong profiles and never publishes when only account connection is enabled", async t => {
  const {origin,browser} = await startSite(t);
  const {page,context} = await scenario(browser,{admin:true,platformRole:"admin",enrolled:true,verified:true,mobile:true});
  const site = "https://wifigate.io";
  const redirectUri = site + "/dashboard/social-media/threads-callback/";
  const scopes = ["threads_basic","threads_content_publish"];
  const writes = [];
  const path = "/api/v1/social-media/accounts/threads";
  let version = 0;
  const account = "@wifigate.io";
  await context.route(site + "/**", async route => {
    const url = new URL(route.request().url());
    await route.fulfill({response:await context.request.get(origin + url.pathname + url.search)});
  });
  await context.route("https://threads.com/**", route => route.fulfill({
    headers:{"cross-origin-opener-policy":"same-origin"},
    contentType:"text/html",body:"<title>Mock consent</title>",
  }));
  await context.route("**/api/v1/social-media/**", async route => {
    const req = route.request();
    const target = new URL(req.url()).pathname;
    const headers = {"access-control-allow-origin":"*","access-control-allow-methods":"GET, PUT, POST, DELETE, OPTIONS","access-control-allow-headers":"authorization,content-type,x-firebase-appcheck"};
    if (req.method() === "OPTIONS") return route.fulfill({status:204,headers});
    if (target.endsWith("/availability")) return route.fulfill({headers,json:{
      stagingEnabled:true,publishingEnabled:true,metaConnectionEnabled:true,threadsConnectionEnabled:true,mediaTypes:["image/jpeg"],uploadLimit:12582912,captionLimit:2200,
      selectablePlatforms:["instagram","threads"],delivery:{mode:"live",platforms:["instagram"]},
      destinations:[{platform:"threads",account,publishingEnabled:false,mediaTypes:["image/jpeg"]},
        {platform:"instagram",account,publishingEnabled:true,mediaTypes:["image/jpeg"],liveCaptionRequired:false}],
    }});
    if (target.endsWith("/accounts/meta")) return route.fulfill({headers,json:{status:"connected",version:1}});
    if (req.method() === "GET" && target === path) return route.fulfill({headers,json:{account,version,status:"disconnected",clientId:"123456",redirectUri,scopes}});
    if (req.method() === "PUT") {
      writes.push(["PUT"]);
      return route.fulfill({headers,json:{uploadId:target.split("/").at(-1)}});
    }
    writes.push([req.method(),target,req.postDataJSON()]);
    if (target.endsWith("/posts")) return route.fulfill({headers,json:{post:{status:"staged"}}});
    const wrong = req.postDataJSON().code === "wrong-profile";
    return route.fulfill({headers,json:{version:++version,account:wrong ? "@other" : account,status:req.method()==="DELETE"?"disconnected":"connected"}});
  });
  await page.goto(site + "/dashboard/social-media/?lang=he");
  const connect = page.getByRole("button",{name:"חיבור עם Threads"});
  await connect.waitFor();
  assert.equal(await page.locator("#social-platforms input:checked").count(),0);
  await page.locator("label:has(input[value=threads])").click();
  await page.locator("#social-file").setInputFiles({name:"preview.jpg",mimeType:"image/jpeg",buffer:Buffer.from([255,216,255,217])});
  assert.equal(await page.locator("#social-approve").isDisabled(),true);
  assert.equal(await page.locator("#availability-threads").getAttribute("data-state"),"staged");
  const states = new Set();
  async function consent() {
    const opened = context.waitForEvent("page");
    await connect.click();
    const popup = await opened;
    await popup.waitForURL("https://threads.com/oauth/authorize?*");
    const params = new URL(popup.url()).searchParams;
    assert.equal(params.get("response_type"),"code");
    assert.equal(params.get("redirect_uri"),redirectUri);
    assert.equal(params.get("client_id"),"123456");
    assert.equal(params.get("scope"),scopes.join(","));
    assert.equal(await popup.evaluate(() => window.opener),null);
    const state = params.get("state");
    assert.match(state,/^[a-f0-9-]{36}$/);
    assert.equal(states.has(state),false);
    states.add(state);
    return {state,popup};
  }
  const invalid = await consent();
  await invalid.popup.goto(redirectUri+"?state=bad&code=wrong#_");
  assert.equal(invalid.popup.url(),redirectUri);
  await invalid.popup.goto(redirectUri+"?state=00000000-0000-4000-8000-000000000000&code=wrong",{waitUntil:"commit"});
  await page.getByRole("button",{name:"ביטול החיבור"}).click();
  for (const suffix of ["&error=access_denied","&code=a&code=b"]) {
    const denied = await consent();
    await denied.popup.goto(redirectUri+"?state="+denied.state+suffix,{waitUntil:"commit"});
    await connect.waitFor();
  }
  assert.deepEqual(writes,[]);
  const wrong = await consent();
  await wrong.popup.goto(redirectUri+"?state="+wrong.state+"&code=wrong-profile",{waitUntil:"commit"});
  await page.getByText(/לא ניתן לאמת את חשבון Threads/).waitFor();
  assert.equal(await page.locator("#social-approve").isDisabled(),true);
  await page.locator("#social-threads-connection button").click();
  const accepted = await consent();
  await accepted.popup.goto(redirectUri+"?state="+accepted.state+"&code=example-code#_",{waitUntil:"commit"});
  await page.getByText(/הפרסום ב־Threads כבוי/).first().waitFor();
  await page.getByText("המדיה הועלתה.").waitFor();
  assert.equal(await page.locator("#social-platforms input:checked").count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByRole("button",{name:"בדיקת חיבור Threads"}).click();
  await page.getByRole("button",{name:"אישור ושמירת הפוסט"}).click();
  await page.getByText(/הפוסט אושר ונשמר/).waitFor();
  await page.getByRole("button",{name:"ניתוק Threads מהדשבורד"}).click();
  await connect.waitFor();
  assert.deepEqual(writes.slice(0,4),[["POST",path+"/connect",{code:"wrong-profile",version:0}],["POST",path+"/connect",{code:"example-code",version:1}],["PUT"],["POST",path+"/verify",{version:2}]]);
  assert.equal(writes[4][1],"/api/v1/social-media/posts");
  assert.deepEqual(writes[4][2].platforms,["threads"]);
  assert.deepEqual(writes[5],["DELETE",path,{version:3}]);
  assert.equal(writes.length,6);
});

test("LinkedIn Page consent is versioned, scoped to the organization and never selects or dispatches a post", async t => {
  const {origin,browser} = await startSite(t);
  const {page,context} = await scenario(browser,{admin:true,platformRole:"admin",enrolled:true,verified:true,mobile:true});
  const site = "https://wifigate.io";
  const redirectUri = site + "/dashboard/social-media/linkedin-callback/";
  const scopes = ["w_organization_social","r_organization_social","rw_organization_admin"];
  const writes = [];
  const path = "/api/v1/social-media/accounts/linkedin";
  let version = 0;
  let account = "WIFIGATE";
  // Both origins are intercepted. Only the local static site and fixtures are used.
  await context.route(site + "/**", async route => {
    const url = new URL(route.request().url());
    await route.fulfill({response:await context.request.get(origin + url.pathname + url.search)});
  });
  await context.route("https://www.linkedin.com/**", route => route.fulfill({
    headers:{"cross-origin-opener-policy":"same-origin"},
    contentType:"text/html",body:"<title>Simulated consent</title>",
  }));
  await context.route("**/api/v1/social-media/**", async route => {
    const req = route.request();
    const target = new URL(req.url()).pathname;
    const headers = {"access-control-allow-origin":"*","access-control-allow-methods":"GET, POST, DELETE, OPTIONS","access-control-allow-headers":"authorization,content-type,x-firebase-appcheck"};
    if (req.method() === "OPTIONS") return route.fulfill({status:204,headers});
    if (target.endsWith("/availability")) return route.fulfill({headers,json:{
      stagingEnabled:true,publishingEnabled:true,linkedinConnectionEnabled:true,mediaTypes:["video/mp4"],uploadLimit:12582912,captionLimit:2200,
      selectablePlatforms:["facebook","instagram","linkedin"],delivery:{mode:"live",platforms:["facebook","instagram","linkedin"]},
      destinations:[{platform:"linkedin",account:"WIFIGATE",publishingEnabled:true,mediaTypes:["video/mp4"]}],
    }});
    if (req.method() === "GET" && target === path) return route.fulfill({headers,json:{account,version,status:"disconnected",clientId:"example-client",redirectUri,scopes}});
    writes.push([req.method(),target,req.postDataJSON()]);
    return route.fulfill({headers,json:{version:++version,account,status:req.method()==="DELETE"?"disconnected":"connected"}});
  });
  await page.goto(site + "/dashboard/social-media/?lang=he");
  const connect = page.getByRole("button",{name:"חיבור עם LinkedIn"});
  const states = new Set();
  async function consent() {
    const opened = context.waitForEvent("page");
    await connect.click();
    const popup = await opened;
    await popup.waitForURL("https://www.linkedin.com/oauth/v2/authorization?*");
    const params = new URL(popup.url()).searchParams;
    assert.equal(params.get("response_type"),"code");
    assert.equal(params.get("redirect_uri"),redirectUri);
    assert.equal(params.get("client_id"),"example-client");
    assert.equal(params.get("scope"),scopes.join(" "));
    assert.equal(await popup.evaluate(() => window.opener),null);
    const state = params.get("state");
    assert.match(state,/^[a-f0-9-]{36}$/);
    assert.equal(states.has(state),false);
    states.add(state);
    return {state,popup};
  }
  const wrong = await consent();
  await wrong.popup.goto(redirectUri+"?state=bad&code=wrong");
  assert.equal(wrong.popup.url(),redirectUri);
  await wrong.popup.goto(redirectUri+"?state=00000000-0000-4000-8000-000000000000&code=wrong",{waitUntil:"commit"});
  await page.getByRole("button",{name:"ביטול החיבור"}).click();
  for (const suffix of ["&error=access_denied","&code=a&code=b"]) {
    const denied = await consent();
    await denied.popup.goto(redirectUri+"?state="+denied.state+suffix,{waitUntil:"commit"});
    await connect.waitFor();
  }
  assert.deepEqual(writes,[]);
  const accepted = await consent();
  await accepted.popup.goto(redirectUri+"?state="+accepted.state+"&code=example-code",{waitUntil:"commit"});
  await page.getByText(/עמוד WIFIGATE מחובר/).waitFor();
  assert.equal(await page.locator("#social-platforms input:checked").count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByRole("button",{name:"בדיקת חיבור LinkedIn"}).click();
  await page.getByRole("button",{name:"ניתוק LinkedIn מהדשבורד"}).click();
  await connect.waitFor();
  assert.deepEqual(writes,[["POST",path+"/connect",{code:"example-code",version:0}],["POST",path+"/verify",{version:1}],["DELETE",path,{version:2}]]);
  account = "Personal profile";
  await page.reload();
  await page.getByText(/לא ניתן לאמת את עמוד החברה/).waitFor();
  assert.equal(await connect.count(),0);
  assert.equal(await page.locator("#availability-linkedin").getAttribute("data-state"),"staged");
});

test("live approval requires the connected brand, a caption and approved visibility, then sends explicit live consent", async (t) => {
  const { origin, browser } = await startSite(t);
  const {page, context} = await scenario(browser, {admin:true,platformRole:"admin",enrolled:true,verified:true});
  const writes = [];
  const headers = {"access-control-allow-origin":"*", "access-control-allow-methods":"GET, PUT, POST, OPTIONS", "access-control-allow-headers":"authorization,content-type,x-firebase-appcheck"};
  await context.route("**/api/v1/social-media/**", async route => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({status:204, headers});
    const path = new URL(req.url()).pathname;
    let json;
    if (path.endsWith("/availability")) json = {stagingEnabled:true,publishingEnabled:true,captionRequired:false,postHistoryEnabled:true,youtubeConnectionEnabled:true,
      selectablePlatforms:["youtube"],mediaTypes:["video/mp4"],captionLimit:2200,uploadLimit:12582912,
      destinations:[{platform:"youtube",account:"@WIFIGATE",mediaTypes:["video/mp4"],publishingEnabled:true,privacy:["private"]}],delivery:{mode:"live",platforms:["youtube"]}};
    else if (path.endsWith("/accounts/youtube")) json = {status:"connected",version:1};
    else if (req.method() === "PUT") json = {uploadId:path.split("/").at(-1)};
    else if (req.method() === "POST") {
      writes.push([path,req.postDataJSON()]);
      json = {post:{id:"fixture",status:"staged",publishingEnabled:false}};
    } else if (path.endsWith("/posts")) json = {items:[],nextCursor:null};
    else json = {post:{targets:[],platforms:[]}};
    await route.fulfill({headers,json});
  });
  await page.goto(origin+"/dashboard/social-media/?lang=he");
  const approve = page.getByRole("button",{name:"אישור והעלאה ל־YouTube"});
  await approve.waitFor();
  await page.locator("#social-file").setInputFiles({name:"video.mp4",mimeType:"video/mp4",buffer:Buffer.from("0000ftypisom0000")});
  await page.getByText("המדיה הועלתה.").waitFor();
  await page.locator("#social-video-title").fill("Brand video");
  assert.deepEqual(await page.locator("#social-video-privacy option:enabled").evaluateAll(options => options.map(o => o.value)), ["private"]);
  assert.equal(await approve.isDisabled(),true);
  await page.locator("#social-caption").fill("Description");
  assert.deepEqual(writes,[]);
  await approve.click();
  await page.getByText("תוצאת ההעלאה מופיעה בהיסטוריה.").waitFor();
  assert.equal(writes.length,2);
  assert.deepEqual(writes[0][1].youtubeDetails,{title:"Brand video",privacy:"private"});
  assert.deepEqual(writes[1],[writes[0][0]+"/"+writes[0][1].uploadId+"/publish",{mode:"live",platforms:["youtube"]}]);
});

test("Instagram live approval allows a captionless JPEG and dispatches only the selected Instagram account", async(t)=>{
  const {origin,browser}=await startSite(t);
  const {page,context}=await scenario(browser,{admin:true,platformRole:"admin",enrolled:true,verified:true});
  const writes=[];
  await context.route("**/api/v1/social-media/**",async route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    const headers={"access-control-allow-origin":"*","access-control-allow-methods":"GET, PUT, POST, OPTIONS","access-control-allow-headers":"authorization,content-type,x-firebase-appcheck"};
    if(req.method()==="OPTIONS") return route.fulfill({status:204,headers});
    let json;
    if(path.endsWith("/availability")) json={stagingEnabled:true,publishingEnabled:true,metaConnectionEnabled:true,postHistoryEnabled:true,mediaTypes:["image/jpeg","image/png","video/mp4"],uploadLimit:12582912,captionLimit:2200,
      selectablePlatforms:["instagram"],destinations:[{platform:"instagram",account:"@wifigate.io",publishingEnabled:true,mediaTypes:["image/jpeg","video/mp4"],photoLimit:8388608,liveCaptionRequired:false}],delivery:{mode:"live",platforms:["instagram"]}};
    else if(path.endsWith("/accounts/meta")) json={status:"connected",version:1};
    else if(req.method()==="PUT") json={uploadId:path.split("/").at(-1)};
    else if(req.method()==="POST"){writes.push(req.postDataJSON());json={post:{id:"fixture",targets:[]}};}
    else json={items:[],nextCursor:null};
    await route.fulfill({headers,json});
  });
  await page.goto(origin+"/dashboard/social-media/?lang=he");
  const approve=page.getByRole("button",{name:"אישור ופרסום ליעדים שנבחרו"});
  await approve.waitFor();
  const file=page.locator("#social-file");
  await file.setInputFiles({name:"preview.png",mimeType:"image/png",buffer:Buffer.from("preview")});
  await page.getByText(/ל־Instagram בחרו JPEG/).waitFor();
  assert.equal(await approve.isDisabled(),true);
  await file.setInputFiles({name:"photo.jpg",mimeType:"image/jpeg",buffer:Buffer.from([255,216,255,217])});
  await page.getByText("המדיה הועלתה.").waitFor();
  assert.equal(await page.locator("#social-caption").evaluate(el => el.required),false);
  assert.equal(await approve.isEnabled(),true);
  await approve.click();
  await page.getByText("תוצאת ההעלאה מופיעה בהיסטוריה.").waitFor();
  assert.equal(writes[0].caption,"");
  assert.deepEqual(writes.map(r=>r.platforms),[["instagram"],["instagram"]]);
  assert.equal(writes[1].mode,"live");
});

test("Facebook Page publishing accepts PNG, applies the Page photo limit and sends only the selected Page", async (t) => {
  const {origin,browser}=await startSite(t);
  const {page,context}=await scenario(browser,{admin:true,platformRole:"admin",enrolled:true,verified:true});
  const writes=[];
  await context.route("**/api/v1/social-media/**",async route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    const headers={"access-control-allow-origin":"*","access-control-allow-methods":"GET, PUT, POST, OPTIONS","access-control-allow-headers":"authorization,content-type,x-firebase-appcheck"};
    if(req.method()==="OPTIONS") return route.fulfill({status:204,headers});
    let json;
    if(path.endsWith("/availability")) json={stagingEnabled:true,publishingEnabled:true,metaConnectionEnabled:true,postHistoryEnabled:true,mediaTypes:["image/jpeg","image/png","video/mp4"],uploadLimit:12582912,captionLimit:2200,
      selectablePlatforms:["facebook","instagram"],destinations:[
        {platform:"facebook",account:"WIFIGATE.io",publishingEnabled:true,mediaTypes:["image/jpeg","image/png","video/mp4"],photoLimit:10},
        {platform:"instagram",account:"@wifigate.io",publishingEnabled:true,mediaTypes:["image/jpeg","video/mp4"]}],delivery:{mode:"live",platforms:["facebook","instagram"]}};
    else if(path.endsWith("/accounts/meta")) json={status:"connected",version:1};
    else if(path.endsWith("/accounts/meta/verify")) json={status:"connected",version:2,facebookPublishingReady:true};
    else if(req.method()==="PUT") json={uploadId:path.split("/").at(-1)};
    else if(req.method()==="POST"){writes.push(req.postDataJSON());json={post:{id:"fixture",targets:[]}};}
    else json={items:[],nextCursor:null};
    await route.fulfill({headers,json});
  });
  await page.goto(origin+"/dashboard/social-media/?lang=he");
  await page.getByText(/הרשאת הפרסום בדף טרם אומתה/).waitFor();
  const save=page.getByRole("button",{name:"אישור ושמירת הפוסט"});
  await save.waitFor();
  const approve=page.getByRole("button",{name:"אישור ופרסום ליעדים שנבחרו"});
  const facebook=page.locator('label:has(input[value="facebook"])');
  await facebook.click();
  await approve.waitFor();
  await facebook.click();
  await page.locator('label:has(input[value="instagram"])').click();
  await save.waitFor();
  await page.getByRole("button",{name:"בדיקת חיבור Meta"}).click();
  await approve.waitFor();
  const file=page.locator("#social-file");
  await file.setInputFiles({name:"large.png",mimeType:"image/png",buffer:Buffer.alloc(11)});
  const size = page.getByRole("dialog", {name:"הקובץ גדול מדי"});
  await size.waitFor();
  assert.match(await size.innerText(),/Facebook/);
  assert.match(await size.innerText(),/Meta/);
  assert.match(await size.innerText(),/10 B/);
  assert.match(await size.innerText(),/11 B/);
  await size.getByRole("button",{name:"סגירה"}).click();
  assert.equal(await approve.isDisabled(),true);
  await file.setInputFiles({name:"photo.png",mimeType:"image/png",buffer:Buffer.alloc(10)});
  assert.equal(await size.isVisible(),false);
  await page.getByText("המדיה הועלתה.").waitFor();
  await page.locator("#social-caption").fill("Page update");
  await approve.click();
  await page.getByText("תוצאת ההעלאה מופיעה בהיסטוריה.").waitFor();
  assert.deepEqual(writes.map(r=>r.platforms),[["facebook"],["facebook"]]);
  assert.equal(writes[1].mode,"live");
});

test("rows and schedule release appear on the page only when the server offers them", async t => {
  const {origin,browser} = await startSite(t);
  const {page,context} = await scenario(browser,{admin:true,platformRole:"admin",enrolled:true,verified:true,mobile:true});
  const headers = {"access-control-allow-origin":"*","access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"authorization,content-type,x-firebase-appcheck"};
  const id = "00000000-0000-4000-8000-000000000001";
  const missed = {id,caption:"Missed clip",platforms:["instagram"],mediaType:"video/mp4",approvedAt:"2026-12-22T10:00:00Z",
    scheduledAt:"2026-12-23T10:00:00.000Z",timeZone:"Asia/Jerusalem",scheduleStatus:"needs_attention",scheduleReason:"late",
    targets:[{platform:"instagram",account:"@wifigate.io",assetId:"17",status:"staged"}]};
  let offered = false;
  const reads = [];
  await context.route("**/api/v1/social-media/**", async route => {
    const req = route.request();
    if (req.method()==="OPTIONS") return route.fulfill({status:204,headers});
    const path = new URL(req.url()).pathname.replace("/api/v1/social-media","");
    assert.equal(req.method(),"GET");
    reads.push(path);
    const json = {
      "/availability": {stagingEnabled:true,publishingEnabled:true,metaConnectionEnabled:true,postHistoryEnabled:true,mediaTypes:["video/mp4"],uploadLimit:12582912,captionLimit:2200,
        selectablePlatforms:["instagram"],delivery:{mode:"live",platforms:["instagram"]},
        destinations:[{platform:"instagram",account:"@wifigate.io",publishingEnabled:true,mediaTypes:["video/mp4"]}],
        ...(offered ? {rowsEnabled:true,scheduleReleaseEnabled:true,languages:["en","fr","de"]} : {})},
      "/accounts/meta": {status:"connected",version:1},
      "/posts": {items:[missed],nextCursor:null},
      "/rows": {rows:[],rotation:{version:0,priority:[],used:[],next:["fr","de"]}},
    }[path] ?? {post:missed};
    return route.fulfill({headers,json});
  });
  const detail = page.locator("[data-history-detail]");
  const openPost = async () => {
    await page.goto(origin+"/dashboard/social-media/");
    await page.getByRole("button",{name:/Missed clip/}).click();
    await detail.getByText(/did not start on time/).waitFor();
  };
  await openPost();
  assert.equal(await detail.getByRole("button").count(),0);
  assert.equal(await page.locator("#social-rows").isHidden(),true);
  assert.equal(reads.includes("/rows"),false);
  offered = true;
  await openPost();
  await detail.getByRole("button",{name:"Remove the schedule and reuse this post"}).waitFor();
  await page.locator("#social-rows").getByText("Next languages: French · English · German").waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
});

test("an account without founder access cannot open the direct page", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { admin: true, platformRole: "admin", enrolled: true, verified: true });
  await context.route("**/api/v1/social-media/availability", (route) => route.fulfill({
    status: 403,
    headers: { "access-control-allow-origin": "*" },
    json: { error: { code: "SOCIAL_MEDIA_FOUNDER_REQUIRED" } },
  }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto(origin + "/dashboard/social-media/");
  await page.getByText("Access is restricted to authorized founders.").waitFor();
  assert.equal(await page.locator("#social-form").isHidden(), true);
});

test("the signed-out social dashboard supports keyboard navigation and enlarged text on a phone", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page } = await scenario(browser, { signedIn: false, viewport: { width: 320, height: 700 } });
  const blockedImages = [];
  page.on("console", message => {
    if (message.type() === "error" && message.text().includes("img-src")) blockedImages.push(message.text());
  });
  await page.goto(origin + "/dashboard/social-media/");
  await page.getByText("Sign in from the dashboard to continue.").waitFor();
  const focused = (selector) => page.locator(selector + ":focus").waitFor();
  await page.keyboard.press("Tab");
  await focused(".skip-link");
  await page.keyboard.press("Enter");
  await focused("main#main-content");
  await page.keyboard.press("Tab");
  await focused("[data-accessibility-statement]");
  await page.keyboard.press("Tab");
  await focused("#a11y-fab");
  await page.keyboard.press("Enter");
  await focused("#a11y-close");
  assert.equal(await page.locator("#a11y-fab").isHidden(), true);
  await page.keyboard.press("Shift+Tab");
  await focused("#a11y-statement");
  await page.locator('[data-a11y-setting="bigCursor"]').click();
  for (let i = 0; i < 3; i++) await page.locator("#a11y-text-larger").click();
  assert.equal(await page.locator("#a11y-text-size-value").textContent(), "150%");
  assert.equal(await page.locator("#a11y-panel").evaluate(el => el.scrollWidth <= el.clientWidth), true);
  await page.keyboard.press("Escape");
  await focused("#a11y-fab");
  assert.equal(await page.locator("#a11y-panel").getAttribute("aria-hidden"), "true");
  assert.equal(await page.locator("#social-form").isHidden(), true);
  assert.deepEqual(blockedImages, []);
});
