import assert from "node:assert/strict";
import test from "node:test";
import {resumeSocialVideo} from "../js/social-resumable.js";
import {formatMediaBytes} from "../js/social-transfer.js";
import {startSite, scenario} from "./platform-test-fixtures.mjs";

const total = 20_000_000;
const chunk = 8 * 1024 * 1024;
const url = "https://storage.googleapis.com/fake/session";
const file = {size:total,type:"video/mp4",slice:(start,end)=>({start,end})};
const tick = () => new Promise(resolve => setImmediate(resolve));

function harness(t, mismatch = false) {
  const events = new EventTarget();
  const controls = [];
  const resumed = [];
  const requests = [];
  const source = new AbortController();
  let toggle;
  const globals = ["XMLHttpRequest","addEventListener","removeEventListener"].map(key=>[key,globalThis[key]]);
  t.after(()=>{
    for (const [name,value] of globals) {
      if (value === undefined) delete globalThis[name];
      else globalThis[name] = value;
    }
  });
  globalThis.addEventListener = events.addEventListener.bind(events);
  globalThis.removeEventListener = events.removeEventListener.bind(events);
  globalThis.XMLHttpRequest = class {
    upload = {};
    open(method, target) {
      assert.equal(method,"PUT");
      assert.equal(String(target),url);
    }
    setRequestHeader(name,value) {
      if (name==="Content-Range") this.range = value;
    }
    getResponseHeader(key) {
      assert.equal(key,"Range");
      return this.ack;
    }
    abort() {
      this.aborted = true;
      this.status = 0;
      this.onloadend();
    }
    send(body) {
      requests.push(this);
      if (requests.length === 2) return; // outstanding during the interruption
      if (body?.end === total) {
        this.status = 200;
        this.responseText = JSON.stringify({size:String(total+Number(mismatch)),crc32c:"AAAAAA==",name:"private",upload_id:"hidden"});
      } else {
        this.status = 308;
        this.ack = "bytes=0-" + ((body?.end ?? 12_000_000)-1);
      }
      this.onloadend();
    }
  };
  const promise = resumeSocialVideo(url,file,{
    signal:source.signal,
    onControl(fn,state) { toggle=fn;controls.push(state); },
    onResume(position) { resumed.push(position); },
    onRecover() {},
    onUploadProgress() {},
  });
  return {promise,source,requests,resumed,controls,toggle:()=>toggle(),network:name=>events.dispatchEvent(new Event(name))};
}

for (const reason of ["paused","offline"]) {
  test(reason+" interrupts the request, probes storage and resumes at its exact byte offset",async t=>{
    const h=harness(t);
    await tick();
    assert.equal(h.requests.length,2);
    if(reason==="offline") h.network("offline");
    else h.toggle();
    assert.equal(h.requests[1].aborted,true);
    assert.equal(h.controls.at(-1),reason);
    if(reason==="paused") h.network("online");
    await tick();
    assert.equal(h.requests.length,2);
    if(reason==="offline") h.network("online");
    else h.toggle();
    assert.deepEqual(await h.promise,{size:total,crc32c:"AAAAAA=="});
    assert.deepEqual(h.resumed,[12_000_000]);
    assert.deepEqual(h.requests.map(r=>r.range),[
      "bytes 0-"+(chunk-1)+"/"+total,
      "bytes "+chunk+"-"+(2*chunk-1)+"/"+total,
      "bytes */"+total,
      "bytes 12000000-19999999/"+total,
    ]);
  });
}

test("a removed file cannot resume after cancellation while offline",async t=>{
  const h=harness(t);
  await tick();
  h.network("offline");
  h.source.abort();
  await assert.rejects(h.promise,{name:"AbortError"});
  h.network("online");
  await tick();
  assert.equal(h.requests.length,2);
});

test("storage size mismatch cannot be reported as a finished upload",async t=>{
  const h=harness(t,true);
  await tick();
  h.toggle();
  h.toggle();
  await assert.rejects(h.promise,/social-upload-failed/);
});

test("provider byte ceilings are shown in decimal units",()=>{
  for (const value of [8,10,300]) assert.equal(formatMediaBytes(value*1e6,"en"),value+" MB");
  assert.equal(formatMediaBytes(12 * 1024 ** 2,"en"),"12 MiB");
});

test("Chrome offline mode stops the active PUT and the page resumes only from the confirmed offset",async t=>{
  const {origin,browser}=await startSite(t);
  const {page,context}=await scenario(browser,{admin:true,platformRole:"admin",enrolled:true,verified:true});
  const headers={
    "access-control-allow-origin":"*",
    "access-control-allow-methods":"GET, POST, PUT, OPTIONS",
    "access-control-allow-headers":"authorization,content-type,x-firebase-appcheck,content-range",
    "access-control-expose-headers":"Range",
  };
  const apiWrites=[];
  await context.route("**/api/v1/social-media/**",async route=>{
    const req=route.request();
    if(req.method()==="OPTIONS") return route.fulfill({headers,status:204});
    const path=new URL(req.url()).pathname;
    const reply=json=>route.fulfill({headers,json});
    if(path.endsWith("/availability")) return reply({
      stagingEnabled:true, publishingEnabled:true, captionRequired:false, metaConnectionEnabled:true,
      selectablePlatforms:["facebook"],mediaTypes:["video/mp4"],captionLimit:2200,uploadLimit:2_000_000_000,
      resumableUploadsEnabled:true,directUploadThreshold:12*1024*1024,
      destinations:[{platform:"facebook",account:"WIFIGATE.io",publishingEnabled:true,mediaTypes:["video/mp4"]}],
      delivery:{mode:"live",platforms:["facebook"]},
    });
    if(path.endsWith("/accounts/meta")) return reply({status:"connected",version:1,facebookPublishingReady:true});
    apiWrites.push(path);
    return reply({uploadUrl:url});
  });
  const ranges=[];
  let release,started;
  const wait=new Promise(resolve=>{release=resolve});
  const inFlight=new Promise(resolve=>{started=resolve});
  t.after(release);
  await context.route("https://storage.googleapis.com/**", async route=>{
    if(route.request().method()==="OPTIONS") return route.fulfill({headers,status:204});
    ranges.push(route.request().headers()["content-range"]);
    if(ranges.length===1) return route.fulfill({headers:{...headers,range:"bytes=0-8388607"},status:308});
    if(ranges.length===2) {
      started();
      await wait;
      return route.abort().catch(()=>{});
    }
    if(ranges.length===3) return route.fulfill({headers:{...headers,range:"bytes=0-11999999"},status:308});
    return route.fulfill({headers,status:200,json:{size:String(total),crc32c:"AAAAAA==",name:"sensitive-object-name"}});
  });
  await page.goto(origin+"/dashboard/social-media/");
  await page.getByText(/MP4 2 GB/).waitFor();
  await page.locator("#social-file").setInputFiles({name:"sample.mp4",mimeType:file.type,buffer:Buffer.alloc(total)});
  await inFlight;
  await context.setOffline(true);
  await page.getByText(/Offline\. The upload/).waitFor({timeout:5000});
  assert.equal(await page.locator("#social-approve").isDisabled(),true);
  release();
  await context.setOffline(false);
  await page.getByText("Media uploaded.").waitFor({timeout:8000});
  assert.match(await page.locator("#transfer-restart").innerText(),/12,000,000/);
  assert.match(await page.locator("#transfer-receipt").textContent(),/20,000,000 bytes · CRC32C AAAAAA==/);
  assert.doesNotMatch(await page.locator("#media-info").textContent(),/sensitive-object-name/);
  assert.deepEqual(ranges.slice(2),["bytes */20000000","bytes 12000000-19999999/20000000"]);
  assert.equal(apiWrites.length,1);
  assert.match(apiWrites[0],/\/resumable$/);
});
