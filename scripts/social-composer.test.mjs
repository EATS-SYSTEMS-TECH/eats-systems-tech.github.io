import assert from "node:assert/strict";
import test from "node:test";
import { scenario, startSite } from "./platform-test-fixtures.mjs";
import { scheduleInstant } from "../js/social-calendar.js";
import { formatMediaBytes, transferProgress } from "../js/social-transfer.js";
import { resumeSocialVideo } from "../js/social-resumable.js";

const MiB = 1024 * 1024;
const image = { name: "preview.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPF8AAAAASUVORK5CYII=", "base64") };
const headers = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "authorization,content-type,x-firebase-appcheck,content-range",
  "access-control-expose-headers": "Range",
};
const availability = {
  stagingEnabled: true, publishingEnabled: true, captionRequired: false, metaConnectionEnabled: true,
  selectablePlatforms: ["facebook", "x", "linkedin", "threads"],
  mediaTypes: ["image/png","video/mp4"], captionLimit: 2200, uploadLimit: 2_000_000_000,
  resumableUploadsEnabled: true, directUploadThreshold: 12 * MiB,
  destinations: [{platform: "facebook", account: "WIFIGATE.io", publishingEnabled: true, mediaTypes: ["image/png","video/mp4"], liveCaptionRequired: false}],
  delivery: {mode:"live", platforms:["facebook","x","linkedin","threads"]},
};
async function fixture(t, overrides, respond) {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, {
    admin:true, platformRole:"admin", enrolled:true, verified:true, timezoneId:"America/New_York",
    viewport: { width:390, height:844 },
  });
  await context.route("**/api/v1/social-media/**", async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "OPTIONS") return route.fulfill({status:204, headers});
    const reply = (json,status=200) => route.fulfill({headers,json,status});
    if (url.pathname.endsWith("/availability")) return reply({...availability,...overrides});
    if (url.pathname.endsWith("/accounts/meta")) return reply({status:"connected",version:1,facebookPublishingReady:true});
    if (req.method() === "PUT") return reply({uploadId:url.pathname.split("/").at(-1)});
    return respond({req,url,reply,path:url.pathname});
  });
  await page.clock.setFixedTime(new Date("2027-01-04T12:00:00Z"));
  await page.goto(origin + "/dashboard/social-media/");
  await page.locator("#social-form").waitFor();
  return {page, context};
}

test("only known, measured transport bytes produce a percentage", async () => {
  assert.equal(transferProgress({loaded:1,total:2,lengthComputable:false}),undefined);
  assert.equal(transferProgress({loaded:1,total:0,lengthComputable:true}),undefined);
  assert.equal(transferProgress({loaded:999,total:1000,lengthComputable:true}).percent,99);
  assert.deepEqual(transferProgress({loaded:7,total:7,lengthComputable:true}),{sent:7,total:7,percent:100,complete:true});
  assert.equal(formatMediaBytes(2_000_000_000,"en"),"2 GB");
  for (const url of ["https://storage.googleapis.com.example.test/session","https://storage.googleapis.com@example.test","http://storage.googleapis.com/path"]) {
    await assert.rejects(resumeSocialVideo(url, {}, {}), /social-upload-failed/);
  }
});

test("Israel calendar handles both offsets and rejects skipped, ambiguous and invalid minutes", () => {
  assert.equal(scheduleInstant("2027-01-05","08:15"),"2027-01-05T06:15:00.000Z");
  assert.equal(scheduleInstant("2027-06-05","08:15"),"2027-06-05T05:15:00.000Z");
  assert.equal(scheduleInstant("2027-03-26","02:15"), undefined);
  assert.equal(scheduleInstant("2027-10-31","01:15"), undefined);
  assert.equal(scheduleInstant("2027-02-31","00:00"), undefined);
});

test("chunk progress uses the confirmed byte offset after network interruption and never fabricates progress", async t => {
  const progress = [], ranges = [];
  let recoveries = 0;
  const total = 13 * MiB;
  const file = {size: total, type: "video/mp4", slice: (start,end) => ({size:end-start})};
  class ChunkRequest {
    upload = {};
    open() {}
    setRequestHeader(name, value) { if (name === "Content-Range") ranges.push(value); }
    getResponseHeader() { return "bytes=0-6291455"; }
    send(chunk) {
      if (chunk) {
        this.upload.onprogress({lengthComputable:true,total:chunk.size,loaded:chunk.size});
      }
      this.status = [0,308,201][ranges.length-1];
      this.onloadend();
    }
  }
  globalThis.XMLHttpRequest = ChunkRequest;
  t.after(() => { delete globalThis.XMLHttpRequest; });
  await resumeSocialVideo("https://storage.googleapis.com/fixture/session", file, {
    signal: new AbortController().signal,
    onRecover() { recoveries++; },
    onUploadProgress(event) { progress.push(transferProgress(event).percent); },
  });
  assert.equal(recoveries,1);
  assert.deepEqual(progress,[61,100]);
  assert.deepEqual(ranges,["bytes 0-8388607/13631488","bytes */13631488","bytes 6291456-13631487/13631488"]);
});

test("founder schedules only live destinations, edits by expected timestamp, then cancels with no publish call", async t => {
  const writes = [], ranges = [];
  let post;
  const { page } = await fixture(t, {schedulingEnabled:true,postHistoryEnabled:true}, ({path,req,reply,url}) => {
    if (path.endsWith("/schedules")) {
      ranges.push(["from","to"].map(p=>url.searchParams.get(p)));
      return reply({items:post?.scheduledAt ? [{...post,status:"scheduled"}] : []});
    }
    if (req.method()==="GET") {
      if (path.endsWith("/posts")) return reply({items:post ? [post] : [],nextCursor:null});
      return reply({post});
    }
    const data = req.postDataJSON();
    writes.push({path,method:req.method(),data});
    if (path.endsWith("/posts")) {
      post = {id:data.uploadId,caption:data.caption,platforms:data.platforms,approvedAt:"2027-01-04T12:00:00Z",mediaType:"image/png",
        targets:[{platform:"facebook",account:"WIFIGATE.io",assetId:"fixture",status:"staged"}]};
    } else if (path.endsWith("/schedule")) {
      post.scheduledAt = data.scheduledAt ?? null;
      post.scheduleStatus = data.scheduledAt ? "scheduled" : undefined;
    }
    return reply({post});
  });
  for (const name of ["X","LinkedIn","Threads"]) {
    assert.equal(await page.getByRole("checkbox",{name,exact:true}).isDisabled(),true);
  }
  await page.locator("#social-file").setInputFiles(image);
  await page.getByText("Media uploaded.").waitFor();
  await page.getByText(/1 × 1/).waitFor();
  assert.equal(await page.locator("#media-name").innerText(),"preview.png");
  assert.equal(await page.locator("input[value=now]").isChecked(),true);
  await page.locator("#social-caption").fill("Launch preview");
  await page.locator("#social-later").click();
  const date = page.locator("#schedule-day"), time = page.locator("#schedule-hour");
  await date.fill("2027-03-26");
  await time.fill("02:15");
  await page.getByText(/skipped or repeated/).waitFor();
  assert.equal(await page.locator("#social-approve").isDisabled(),true);
  await date.fill("2027-01-05");
  await time.fill("08:15");
  await page.getByRole("button",{name:"Approve and schedule post"}).click();
  const agenda = page.locator("#social-agenda");
  await agenda.getByText("Launch preview").waitFor();
  assert.ok(ranges.some(([from,to])=>from==="2026-12-31T22:00:00.000Z" && to==="2027-01-31T22:00:00.000Z"));
  assert.deepEqual(writes[0].data.platforms,["facebook"]);
  assert.deepEqual(writes[1].data,{mode:"live",platforms:["facebook"],timeZone:"Asia/Jerusalem",scheduledAt:"2027-01-05T06:15:00.000Z"});
  await page.locator("[data-history-detail]").getByText(/Scheduled for/).waitFor();
  assert.equal(await page.locator("[data-history-detail] button").count(),0);
  await agenda.getByText("Edit time").click();
  await agenda.locator('[type="time"]').fill("09:30");
  await agenda.getByText("Save changes").click();
  await agenda.getByText(/09:30/).waitFor();
  assert.equal(writes[2].data.expectedScheduledAt,writes[1].data.scheduledAt);
  await agenda.getByText("Cancel schedule").click();
  await agenda.getByText("Confirm cancellation").click();
  await agenda.getByText("No posts for this day.").waitFor();
  assert.deepEqual(writes[3].data,{expectedScheduledAt:"2027-01-05T07:30:00.000Z"});
  assert.equal(writes[3].method,"DELETE");
  assert.ok(writes.slice(1).every(r=>r.path.endsWith("/posts/"+post.id+"/schedule")));
  assert.equal(writes.length,4);
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:860});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,"no overflow at "+width);
  }
});

test("private 13 MiB upload resumes from the storage offset without passing user credentials", async t => {
  const session = "https://storage.googleapis.com/fixture/upload?upload_id=local-only";
  const started = [], chunks = [];
  const {page,context} = await fixture(t, {}, ({path,req,reply})=>{
    started.push({path,data:req.postDataJSON()});
    return reply({uploadUrl:session});
  });
  let release, received;
  const pause = new Promise(resolve=>{release=resolve});
  const onChunk = new Promise(resolve=>{received=resolve});
  t.after(release);
  await context.route("https://storage.googleapis.com/**",async route=>{
    const req=route.request();
    if (req.method()==="OPTIONS") return route.fulfill({headers,status:204});
    const head = req.headers();
    chunks.push([req.method(),head["content-range"],head.authorization,head["x-firebase-appcheck"],req.postDataBuffer()?.length ?? 0]);
    if (chunks.length === 1) {
      received();
      await pause;
      return route.fulfill({headers,status:503});
    }
    if (chunks.length === 2) return route.fulfill({headers:{...headers,range:"bytes=0-6291455"},status:308});
    return route.fulfill({headers,status:200,json:{}});
  });
  await page.getByText(/MP4 2 GB/).waitFor();
  const input=page.locator("#social-file");
  await input.setInputFiles({name:"video.mp4",mimeType:"video/mp4",buffer:Buffer.alloc(13*MiB)});
  await onChunk;
  // Playwright may fulfill the request before Chrome receives any byte
  // progress. An indeterminate native bar is the only safe fallback.
  assert.equal(await page.locator("#transfer").isVisible(),true);
  const measured = await page.locator("#transfer-bar").getAttribute("value");
  if (measured === null) assert.equal(await page.locator("#transfer-amount").innerText(),"");
  else assert.ok(Number(measured) <= 8 * MiB);
  assert.equal(await page.locator("#social-approve").isDisabled(),true);
  release();
  await page.getByText("Media uploaded.").waitFor();
  assert.equal(await page.locator("#social-approve").isEnabled(),true);
  assert.match(await page.locator("#social-mode").textContent(),/Facebook Page Reel will be public/);
  assert.equal(started.length,1);
  assert.match(started[0].path,/\/uploads\/[a-f0-9-]+\/resumable$/);
  assert.deepEqual(started[0].data,{mediaType:"video/mp4",size:13*MiB});
  assert.deepEqual(chunks,[
    ["PUT","bytes 0-8388607/13631488",undefined,undefined,8*MiB],
    ["PUT","bytes */13631488",undefined,undefined,0],
    ["PUT","bytes 6291456-13631487/13631488",undefined,undefined,7*MiB],
  ]);
  assert.equal(await page.evaluate(()=>[document.documentElement.innerHTML,JSON.stringify(localStorage),JSON.stringify(sessionStorage)].some(x=>x.includes("local-only"))),false);
  await page.locator("#social-remove").click();
  assert.equal(await page.locator("#social-preview video").count(),0);
  assert.equal(await page.locator("#social-approve").isDisabled(),true);
});

test("a failed schedule never falls back to immediate delivery, including when the provider enforces a smaller limit", async t => {
  const requests = [];
  const {page} = await fixture(t, {
    schedulingEnabled:true,
    destinations:[{...availability.destinations[0],videoLimit:300_000_000}],
  }, ({path,req,reply}) => {
    if (req.method()==="GET") return reply({items:[]});
    requests.push(path);
    if (path.endsWith("/schedule")) return reply({error:{code:"SCHEDULE_CONFLICT"}},409);
    return reply({post:{id:"fixture",platforms:["facebook"]}});
  });
  await page.getByText(/Video limit 300 MB/).waitFor();
  await page.locator("#social-file").setInputFiles(image);
  await page.getByText("Media uploaded.").waitFor();
  await page.locator("#social-later").click();
  await page.locator("#schedule-day").fill("2027-01-05");
  await page.locator("#schedule-hour").fill("08:15");
  await page.locator("#social-approve").click();
  await page.getByText(/Schedule unconfirmed/).waitFor();
  assert.equal(requests.length,2);
  assert.ok(requests[0].endsWith("/posts"));
  assert.ok(requests[1].endsWith("/schedule"));
});

test("only externally confirmed Facebook Reel URLs become links, never retry controls", async t => {
  const permalink = "https://www.facebook.com/reel/123456/";
  const {page} = await fixture(t,{postHistoryEnabled:true},({path,reply})=> {
    if (path.endsWith("/posts")) return reply({items:[{id:"fixture",caption:"See delivery"}],nextCursor:null});
    const target = {platform:"facebook",account:"WIFIGATE.io",deliveryMode:"live",publishedExternally:true,status:"published",permalink};
    return reply({post:{platforms:["facebook"],targets:[target,{...target,permalink:"https://www.facebook.com.evil.test/reel/1/"},{...target,status:"failed"}]}});
  });
  await page.getByText("See delivery").click();
  const detail = page.locator("[data-history-detail]");
  await detail.getByText("Published outside the dashboard").first().waitFor();
  assert.equal(await detail.locator("a").count(),1);
  assert.equal(await detail.locator("a").getAttribute("href"),permalink);
  assert.equal(await detail.locator("a").getAttribute("rel"),"noopener noreferrer");
  assert.equal(await detail.locator("button").count(),0);
});
