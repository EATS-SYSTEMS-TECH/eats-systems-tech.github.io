import assert from "node:assert/strict";
import test from "node:test";
import { scenario, startSite } from "./platform-test-fixtures.mjs";
import { scheduleInstant } from "../js/social-calendar.js";
import { formatMediaBytes, transferProgress } from "../js/social-transfer.js";
import { resumeSocialVideo } from "../js/social-resumable.js";
import { fileSizeIssues } from "../js/social-limits.js";
import { threadsCaption } from "../js/social-threads-caption.js";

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
  // Chrome rejects the placeholder bytes at once. Ignore that so a test can
  // report the video details itself.
  if (overrides.scriptedVideo) await context.addInitScript(() => {
    window.addEventListener("error", event => {
      if (event.target instanceof HTMLVideoElement) event.stopImmediatePropagation();
    }, true);
  });
  await page.clock.setFixedTime(new Date("2027-01-04T12:00:00Z"));
  await page.goto(origin + "/dashboard/social-media/");
  await page.locator("#social-form").waitFor();
  return {page, context};
}

test("preflight respects exact decimal Meta limits, tighter server caps and separate WIFIGATE limits", () => {
  const caps = {...availability,destinations:[
    {platform:"facebook",photoLimit:10*MiB,videoLimit:2_000_000_000},
    {platform:"instagram",photoLimit:8*MiB,videoLimit:300_000_000},
    {platform:"youtube",videoLimit:2_000_000_000},
  ]};
  const check = (type, size, ...channels) => fileSizeIssues({type,size},channels,caps);
  assert.deepEqual(check("image/jpeg",8_000_000,"instagram"),[]);
  assert.deepEqual(check("image/jpeg",8_000_001,"facebook","instagram"),[{platform:"instagram",limit:8_000_000}]);
  assert.deepEqual(check("image/jpeg",10_000_000,"facebook"),[]);
  assert.deepEqual(check("image/jpeg",10_000_001,"facebook","instagram"),[{platform:"facebook",limit:10_000_000},{platform:"instagram",limit:8_000_000}]);
  assert.deepEqual(check("video/mp4",300_000_000,"instagram"),[]);
  assert.deepEqual(check("video/mp4",300_000_001,"youtube","facebook"),[]);
  assert.deepEqual(check("video/mp4",2_000_000_000,"facebook"),[]);
  assert.deepEqual(check("video/mp4",2_000_000_001,"facebook","youtube"),[{platform:null,limit:2_000_000_000}]);
  assert.deepEqual(check("image/jpeg",12*MiB+1),[{platform:null,limit:12*MiB}]);
  caps.destinations[1].videoLimit = 200_000_000;
  assert.deepEqual(check("video/mp4",200_000_001,"instagram"),[{platform:"instagram",limit:200_000_000}]);
  assert.deepEqual(check("video/mp4",500_000_000,"linkedin"),[]);
  assert.deepEqual(check("video/mp4",500_000_001,"linkedin"),[{platform:"linkedin",limit:500_000_000}]);
  assert.deepEqual(check("video/mp4",1_000_000_001,"threads","linkedin","x"),[
    {platform:"threads",limit:1_000_000_000},{platform:"linkedin",limit:500_000_000},{platform:"x",limit:512_000_000},
  ]);
  assert.deepEqual(check("image/png",8_000_001,"x","threads","linkedin"),[
    {platform:"x",limit:5_000_000},{platform:"threads",limit:8_000_000},
  ]);
  assert.deepEqual(check("video/mp4",2_000_000_001,"tiktok"),[{platform:null,limit:2_000_000_000}]);
  caps.directUploadThreshold = 25_000_000;
  assert.deepEqual(check("image/png",20_000_001,"tiktok"),[{platform:"tiktok",limit:20_000_000}]);
});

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

async function exerciseTransfer(t, responses, total = 13 * MiB) {
  const progress = [], ranges = [];
  let recoveries = 0;
  const file = {
    size: total, type: "video/mp4",
    slice(start,end) {
      assert.ok(start >= 0 && end <= total && end > start && end-start <= 8*MiB);
      return {size:end-start};
    },
  };
  class ChunkRequest {
    upload = {};
    open() {}
    setRequestHeader(name, value) { if (name === "Content-Range") ranges.push(value); }
    getResponseHeader() { return this.range; }
    send(chunk) {
      if (chunk) {
        this.upload.onprogress({lengthComputable:true,total:chunk.size,loaded:chunk.size});
      }
      [this.status, this.range] = responses[ranges.length-1];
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
  return { progress, recoveries, ranges };
}

test("chunk progress uses the confirmed byte offset after network interruption and never fabricates progress", async t => {
  const {progress,recoveries,ranges} = await exerciseTransfer(t, [[0],[308,"bytes=0-6291455"],[201]]);
  assert.equal(recoveries,1);
  assert.deepEqual(progress,[61,100]);
  assert.deepEqual(ranges,["bytes 0-8388607/13631488","bytes */13631488","bytes 6291456-13631487/13631488"]);
});

test("the 2 GB ceiling produces 239 bounded chunks and 100% only on the last one", async t => {
  const total = 2_000_000_000;
  const responses = Array.from({length:239},(_,i) => i===238 ? [201] : [308,"bytes=0-"+((i+1)*8*MiB-1)]);
  const {ranges,progress,recoveries} = await exerciseTransfer(t,responses,total);
  assert.equal(recoveries,0);
  assert.equal(ranges.length,239);
  assert.equal(progress.length,239);
  for (const [i,range] of ranges.entries()) {
    const end = Math.min(total,(i+1)*8*MiB);
    assert.equal(range,"bytes "+(i*8*MiB)+"-"+(end-1)+"/"+total);
    assert.equal(progress[i],Math.floor(100*end/total));
  }
  assert.deepEqual(progress.slice(-2),[99,100]);
  assert.equal(formatMediaBytes(300_000_000,"en"),"300 MB");
});

test("a bare 308 probes the offset and a status response without Range restarts at zero", async t => {
  const {ranges} = await exerciseTransfer(t, [
    [308,"bytes=0-8388607"], [308], [308], [308,"bytes=0-8388607"], [200],
  ]);
  const first = "bytes 0-8388607/13631488", last = "bytes 8388608-13631487/13631488";
  assert.deepEqual(ranges, [first,last,"bytes */13631488",first,last]);
});

test("a lost final reply requires a terminal probe even if a 308 acknowledges all bytes", async t => {
  const {ranges} = await exerciseTransfer(t, [
    [308,"bytes=0-8388607"], [0], [308,"bytes=0-13631487"], [201],
  ]);
  assert.deepEqual(ranges,["bytes 0-8388607/13631488","bytes 8388608-13631487/13631488","bytes */13631488","bytes */13631488"]);
});

test("Save without sending approves a live destination without any delivery call", async t => {
  const writes = [];
  const { page } = await fixture(t, { schedulingEnabled:true, postHistoryEnabled:true }, ({path,req,reply}) => {
    if (req.method()==="GET") return reply(path.endsWith("/posts") ? {items:[],nextCursor:null} : {items:[]});
    writes.push(path);
    return reply({post:{}});
  });
  await page.locator("#social-approve").getByText(/Approve and publish/).waitFor();
  await page.locator("#social-file").setInputFiles(image);
  await page.getByText("Media uploaded.").waitFor();
  await page.locator("#social-caption").fill("Keep for later");
  await page.locator("#social-save").click();
  await page.locator("#social-approve").getByText("Approve and save post").waitFor();
  await page.getByText(/saved in history and not sent/).waitFor();
  assert.equal(await page.locator("#publish-at").isHidden(),true);
  await page.locator("#social-approve").click();
  await page.getByText("Post approved and saved. It has not been sent to social platforms.").waitFor();
  assert.deepEqual(writes.filter(path => !path.includes("/uploads")).map(path => path.split("/social-media")[1]),["/posts"]);
  assert.equal(await page.locator("input[value=now]").isChecked(),true);
});

test("founder schedules only live destinations, edits by expected timestamp, then cancels with no publish call", async t => {
  const writes = [], ranges = [];
  let post;
  const { page } = await fixture(t, {
    schedulingEnabled:true,postHistoryEnabled:true,
    selectablePlatforms:[...availability.selectablePlatforms,"youtube"],
    destinations:[...availability.destinations,{platform:"youtube",mediaTypes:["video/mp4"],publishingEnabled:false}],
  }, ({path,req,reply,url}) => {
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
  await page.locator("#social-approve").getByText(/Approve and publish/).waitFor();
  const youtube = page.getByRole("checkbox",{name:"YouTube"});
  assert.equal(await youtube.isChecked(),false);
  assert.equal(await page.locator("input[value=later]").isEnabled(),true);
  await page.locator("label:has(input[value=youtube])").click();
  await page.locator("#social-caption").fill("Save-only edit");
  assert.equal(await youtube.isChecked(),true);
  assert.equal(await page.locator("input[value=later]").isDisabled(),true);
  assert.match(await page.locator("#social-approve").innerText(),/Approve and save/);
  await page.locator("label:has(input[value=youtube])").click();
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

const threads = {platform:"threads", account:"@wifigate.io", publishingEnabled:true, mediaTypes:["image/jpeg","image/png","video/mp4"],
  liveCaptionRequired:false, captionLimit:500, maxVideoSeconds:300, photoLimit:8_000_000, videoLimit:1_000_000_000};

test("Threads caption counts Unicode text, emoji bytes and unique links and respects stricter limits", () => {
  assert.equal(threadsCaption("",threads).valid,true);
  assert.equal(threadsCaption("א".repeat(500),threads).count,500);
  assert.equal(threadsCaption("א".repeat(501),threads).valid,false);
  assert.equal(threadsCaption("🦋".repeat(125),threads).valid,true);
  assert.equal(threadsCaption("🦋".repeat(125)+"a",threads).valid,false);
  assert.equal(threadsCaption("abc",{captionLimit:2}).valid,false);
  const links = "https://a.test http://b.test www.c.test www.d.test www.e.test www.e.test.";
  assert.equal(threadsCaption(links,threads).valid,true);
  assert.equal(threadsCaption(links+" www.f.test",threads).valid,false);
  for (const [type,limit] of [["image/jpeg",8_000_000],["image/png",8_000_000],["video/mp4",1_000_000_000]]) {
    assert.deepEqual(fileSizeIssues({type,size:limit},["threads"],availability),[]);
    assert.deepEqual(fileSizeIssues({type,size:limit+1},["threads"],availability),[{platform:"threads",limit}]);
  }
});

test("Threads requires explicit targets, accepts a captionless PNG, retries one account and schedules a five-minute video", async t => {
  const writes = [];
  let post;
  const instagram = {platform:"instagram",account:"@wifigate.io",publishingEnabled:true,mediaTypes:["image/jpeg","video/mp4"],liveCaptionRequired:false};
  const {page,context} = await fixture(t,{
    scriptedVideo:true,threadsConnectionEnabled:true,postHistoryEnabled:true,schedulingEnabled:true,
    selectablePlatforms:["threads","facebook","instagram"],
    delivery:{mode:"live",platforms:["threads","facebook","instagram"]},
    destinations:[...availability.destinations,threads,instagram],
  },({req,path,reply}) => {
    if (path.endsWith("/accounts/threads")) return reply({status:"connected",account:"@wifigate.io",version:1});
    if (path.endsWith("/schedules")) return reply({items:post?.scheduledAt ? [{...post,status:"scheduled"}] : []});
    if (req.method()==="GET") return reply(path.endsWith("/posts") ? {items:post ? [post] : [],nextCursor:null} : {post});
    const data = req.postDataJSON();
    writes.push({path,data});
    if (path.endsWith("/posts")) {
      post = {id:data.uploadId,platforms:data.platforms,caption:data.caption,mediaType:"image/png",mediaSize:image.buffer.length,
        targets:[{platform:"threads",account:"@wifigate.io",assetId:"910",status:"staged"}]};
    } else if (path.endsWith("/publish")) {
      Object.assign(post.targets[0],{status:"failed",deliveryMode:"live",attempt:1});
    } else if (path.endsWith("/retry")) post.targets[0].status = "published";
    else if (path.endsWith("/schedule")) {
      post.scheduledAt = data.scheduledAt;
      post.scheduleStatus = "scheduled";
    }
    return reply({post});
  });
  let uploads = 0;
  await context.route("**/api/v1/social-media/uploads/**", route => {
    if (route.request().method() === "PUT") uploads++;
    return route.fallback();
  });
  await page.locator("#availability-threads").getByText("Ready to publish").waitFor();
  assert.equal(await page.locator("#social-platforms input:checked").count(),0);
  const select = () => page.locator("label:has(input[value=threads])").click();
  await select();
  const approve = page.locator("#social-approve");
  const file = page.locator("#social-file");
  const caption = page.locator("#social-caption");
  const instagramToggle = page.locator("label:has(input[value=instagram])");
  await instagramToggle.click();
  assert.equal(await caption.evaluate(el => el.required),false);
  await instagramToggle.click();
  await file.setInputFiles(image);
  await page.getByText("Media uploaded.").waitFor();
  await caption.fill("א".repeat(496)+"🦋");
  assert.equal(await page.locator("#social-count").innerText(),"500 / 500");
  assert.equal(await approve.isEnabled(),true);
  await caption.fill("א".repeat(497)+"🦋");
  assert.equal(await approve.isDisabled(),true);
  assert.equal(await caption.getAttribute("aria-invalid"),"true");
  await select();
  assert.equal(await page.locator("#social-count").innerText(),"499 / 2,200");
  await select();
  assert.equal(await caption.inputValue(),"א".repeat(497)+"🦋");
  await caption.fill("www.a.t www.b.t www.c.t www.d.t www.e.t www.f.t");
  assert.equal(await approve.isDisabled(),true);
  assert.match(await page.locator("#social-caption-warning").innerText(),/five distinct links/);
  await caption.fill("");
  await approve.click();
  const detail = page.locator("[data-history-detail]");
  await detail.getByRole("button",{name:"Retry"}).click();
  await detail.getByText(/Published/).waitFor();
  assert.equal(await page.locator("#social-platforms input:checked").count(),0);
  assert.deepEqual(writes[0].data.platforms,["threads"]);
  assert.equal(writes[0].data.caption,"");
  assert.deepEqual(writes[1].data,{platforms:["threads"],mode:"live"});
  assert.equal(writes[2].path,"/api/v1/social-media/posts/"+post.id+"/targets/threads/retry");
  assert.deepEqual(writes[2].data,{mode:"live",attempt:1});
  await select();
  const video = async duration => {
    await file.setInputFiles({name:"fixture.mp4",mimeType:"video/mp4",buffer:Buffer.alloc(100)});
    await page.locator("#social-preview video").evaluate((el,duration) => {
      Object.defineProperty(el,"duration",{value:duration});
      el.dispatchEvent(new Event("loadedmetadata"));
    },duration);
  };
  await video(300.01);
  assert.match(await page.locator("#social-media-checks").innerText(),/Threads.*up to 300 seconds/);
  assert.equal(uploads,1);
  await video(300);
  await page.getByText("Media uploaded.").waitFor();
  assert.equal(uploads,2);
  await page.locator("#social-later").click();
  await page.locator("#schedule-day").fill("2027-01-05");
  await page.locator("#schedule-hour").fill("08:15");
  await page.getByRole("button",{name:"Approve and schedule post"}).click();
  await page.locator("#social-agenda").getByText(/08:15.*Threads/).waitFor();
  assert.equal(writes.length,5);
  assert.deepEqual(writes[4].data,{mode:"live",platforms:["threads"],timeZone:"Asia/Jerusalem",scheduledAt:"2027-01-05T06:15:00.000Z"});
});

test("LinkedIn is opt-in, gates MP4 size, duration and caption, then publishes and retries only the company Page", async t => {
  const writes = [];
  let post;
  const {page,context} = await fixture(t,{
    scriptedVideo:true,linkedinConnectionEnabled:true,postHistoryEnabled:true,schedulingEnabled:true,
    destinations:[...availability.destinations,{platform:"linkedin",account:"WIFIGATE",publishingEnabled:true,mediaTypes:["video/mp4"],videoLimit:500_000_000}],
  },({req,path,reply}) => {
    if (path.endsWith("/accounts/linkedin")) return reply({status:"connected",account:"WIFIGATE",version:3});
    if (path.endsWith("/schedules")) return reply({items:post?.scheduledAt ? [{...post,status:"scheduled"}] : []});
    if (req.method()==="GET") return reply(path.endsWith("/posts") ? {items:post ? [post] : [],nextCursor:null} : {post});
    const data = req.postDataJSON();
    writes.push({path,data});
    if (path.endsWith("/posts")) {
      post = {id:data.uploadId,platforms:data.platforms,caption:data.caption,mediaType:"video/mp4",mediaSize:75_000,
        targets:[{platform:"linkedin",account:"WIFIGATE",assetId:"90936313",status:"staged"}]};
    } else if (path.endsWith("/publish")) {
      Object.assign(post.targets[0],{status:"failed",deliveryMode:"live",attempt:1});
    } else if (path.endsWith("/retry")) post.targets[0].status = "published";
    else if (path.endsWith("/schedule")) {
      post.scheduledAt = data.scheduledAt;
      post.scheduleStatus = "scheduled";
    }
    return reply({post});
  });
  let uploads = 0;
  await context.route("**/api/v1/social-media/uploads/**", route => {
    if (route.request().method() === "PUT") uploads++;
    return route.fallback();
  });
  await page.locator("#availability-linkedin").getByText("Ready to publish").waitFor();
  assert.equal(await page.locator("#social-platforms input:checked").count(),0);
  const select = () => page.locator("label:has(input[value=linkedin])").click();
  await select();
  const approve = page.locator("#social-approve");
  const file = page.locator("#social-file");
  const note = page.locator("#social-format-note");
  const checks = page.locator("#social-media-checks li[data-level=block]");
  assert.match(await page.locator("#social-mode").textContent(),/public on the WIFIGATE company Page/);
  await file.setInputFiles(image);
  assert.match(await note.textContent(),/MP4.*LinkedIn/);
  const video = async (size,duration) => {
    await file.setInputFiles({name:"fixture.mp4",mimeType:"video/mp4",buffer:Buffer.alloc(size)});
    await page.locator("#social-preview video").evaluate((el,duration) => {
      Object.defineProperty(el,"duration",{value:duration});
      el.dispatchEvent(new Event("loadedmetadata"));
    },duration);
  };
  await video(74_999,3);
  assert.match(await checks.textContent(),/LinkedIn.*at least 75 KB/);
  for (const duration of [2.99,1800.01]) {
    await video(75_000,duration);
    assert.match(await checks.textContent(),/3 seconds and 30 minutes/);
  }
  assert.equal(uploads,0);
  assert.equal(await approve.isDisabled(),true);
  await video(75_000,3);
  await page.getByText("Media uploaded.").waitFor();
  assert.equal(uploads,1);
  await page.locator("#social-caption").fill("   ");
  assert.equal(await approve.isDisabled(),true);
  await page.locator("#social-caption").fill("Page update");
  await approve.click();
  const detail = page.locator("[data-history-detail]");
  await detail.getByRole("button",{name:"Retry"}).click();
  await detail.getByText(/Published/).waitFor();
  assert.equal(await page.locator("#social-platforms input:checked").count(),0);
  assert.deepEqual(writes[0].data.platforms,["linkedin"]);
  assert.deepEqual(writes[1].data,{platforms:["linkedin"],mode:"live"});
  assert.equal(writes[2].path,"/api/v1/social-media/posts/"+post.id+"/targets/linkedin/retry");
  assert.deepEqual(writes[2].data,{mode:"live",attempt:1});
  // A historical record without the approved company ID must never be
  // retried or offered as a fresh publication to a member profile.
  Object.assign(post.targets[0],{status:"failed",assetId:"urn:li:person:other"});
  await page.locator("[data-history-list]").getByText("Page update").click();
  await detail.getByText(/Delivery failed/).waitFor();
  assert.equal(await detail.getByRole("button",{name:"Retry"}).count(),0);
  post.targets[0].status = "staged";
  await page.locator("[data-history-list]").getByText("Page update").click();
  await detail.getByText(/compatible media details/).waitFor();
  assert.equal(await detail.getByRole("button").count(),0);
  await select();
  await video(75_000,1800);
  await page.getByText("Media uploaded.").waitFor();
  await page.locator("#social-caption").fill("Future update");
  await page.locator("#social-later").click();
  await page.locator("#schedule-day").fill("2027-01-05");
  await page.locator("#schedule-hour").fill("08:15");
  await page.getByRole("button",{name:"Approve and schedule post"}).click();
  await page.locator("#social-agenda").getByText(/08:15.*LinkedIn/).waitFor();
  assert.equal(await page.locator("#social-agenda").getByText("Edit time").count(),1);
  assert.equal(writes.length,5);
  assert.deepEqual(writes[4].data,{mode:"live",platforms:["linkedin"],timeZone:"Asia/Jerusalem",scheduledAt:"2027-01-05T06:15:00.000Z"});
  assert.equal(writes[4].path,"/api/v1/social-media/posts/"+post.id+"/schedule");
});

test("Instagram size preflight retains only a local file until the selected destinations are compatible", async t => {
  const started = [];
  const {page} = await fixture(t, {
    selectablePlatforms:["instagram","facebook"],
    destinations:[availability.destinations[0],{platform:"instagram",mediaTypes:["video/mp4"],publishingEnabled:true,videoLimit:300000000}],
    delivery:{mode:"live",platforms:["instagram","facebook"]},
  }, ({req,reply}) => {
    started.push(req.postDataJSON());
    return reply({error:{code:"TEST_SESSION_REJECTED"}},409);
  });
  // Supply file metadata without allocating or transmitting a 300 MB payload.
  await page.locator("#media-surface").evaluate(node => {
    const file = new File(["test"], "local.mp4", {type:"video/mp4"});
    Object.defineProperty(file,"size",{value:300000001});
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);
    node.dispatchEvent(new DragEvent("drop",{bubbles:true,dataTransfer}));
  });
  await page.getByText(/Instagram · 300 MB.*still on your device/).waitFor();
  const dialog = page.getByRole("dialog",{name:"File too large"});
  await dialog.waitFor();
  assert.match(await dialog.innerText(),/Meta/);
  assert.match(await dialog.innerText(),/300,000,001 bytes/);
  assert.match(await dialog.innerText(),/300,000,000 bytes/);
  assert.equal(await dialog.locator("#social-size-limits li").count(),1);
  await dialog.getByRole("button",{name:"Change destinations"}).click();
  assert.equal(await page.locator("input[value=instagram]").evaluate(el=>el===document.activeElement),true);
  assert.equal(await page.locator("#transfer").isHidden(),true);
  assert.equal(await page.locator("#social-status").textContent(),"");
  assert.equal(await page.locator("#social-approve").isDisabled(),true);
  assert.equal(await page.locator("#media-name").textContent(),"local.mp4");
  await page.locator("label:has(input[value=facebook])").click();
  await page.locator("label:has(input[value=instagram])").click();
  assert.deepEqual(started,[]);
  await page.locator("label:has(input[value=facebook])").click();
  await page.getByText(/Upload failed/).waitFor();
  assert.deepEqual(started,[{mediaType:"video/mp4",size:300000001}]);
});

test("photo limits defer a direct PUT, allow keyboard recovery and reopen only for newly blocked targets", async t => {
  const {page} = await fixture(t,{
    selectablePlatforms:["facebook","instagram"],
    destinations:[
      {...availability.destinations[0],photoLimit:2048},
      {...availability.destinations[0],platform:"instagram",photoLimit:1024},
    ],
    delivery:{mode:"live",platforms:["facebook","instagram"]},
  }, () => assert.fail("No approval expected"));
  let transfers = 0;
  page.on("request",req=>{if (req.method()==="PUT") transfers++;});
  const file = page.locator("#social-file");
  const pick = size => file.setInputFiles({name:"photo.png",mimeType:"image/png",buffer:Buffer.alloc(size)});
  const dialog = page.getByRole("dialog",{name:"File too large"});
  const fb = page.locator("label:has(input[value=facebook])"), ig = page.locator("label:has(input[value=instagram])");
  await pick(2049);
  await dialog.waitFor();
  assert.equal(await dialog.locator("#social-size-limits li").count(),2);
  assert.equal(await dialog.locator("#social-size-close:focus").count(),1);
  await page.setViewportSize({width:320,height:580});
  assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  await page.keyboard.press("Escape");
  await ig.click();
  assert.equal(await dialog.isVisible(),false);
  assert.equal(transfers,0);
  await pick(2048);
  await page.getByText("Media uploaded.").waitFor();
  assert.equal(transfers,1);
  await ig.click();
  await dialog.waitFor();
  assert.equal(await dialog.locator("#social-size-limits li").count(),1);
  assert.equal(await page.locator("#social-approve").isDisabled(),true);
  await dialog.getByRole("button",{name:"Change destinations"}).click();
  await ig.click();
  assert.equal(await page.locator("#social-approve").isEnabled(),true);
  assert.equal(transfers,1);
  await ig.click();
  await dialog.getByRole("button",{name:"Close"}).click();
  await pick(1025);
  await dialog.getByRole("button",{name:"Change destinations"}).click();
  await ig.click();
  await page.getByText("Media uploaded.").waitFor();
  assert.equal(transfers,2);
  await fb.click();
  await page.locator("#media-surface").evaluate(node=>{
    const file = new File(["video"],"sample.mp4",{type:"video/mp4"});
    Object.defineProperty(file,"size",{value:2_000_000_001});
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);
    node.dispatchEvent(new DragEvent("drop",{bubbles:true,dataTransfer}));
  });
  await dialog.waitFor();
  assert.match(await dialog.innerText(),/WIFIGATE/);
  assert.match(await dialog.innerText(),/2,000,000,001 bytes/);
  assert.equal(await dialog.locator("#social-size-change").isHidden(),true);
  assert.equal(transfers,2);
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
