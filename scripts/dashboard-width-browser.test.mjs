import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {startSite, scenario, openManagerExamples} from './platform-test-fixtures.mjs';
import {openWorkspace, loaded} from './lib/host-booking-site.mjs';

async function fitsWidth(page, width) {
  const boxes = await page.evaluate(() => {
    const rect = selector => { const b = document.querySelector(selector).getBoundingClientRect(); return {left:b.left,right:b.right,width:b.width}; };
    return {viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,header:rect('.platform-header, .host-topbar'),shell:rect('.platform-shell'),fullWidth:document.body.matches('.dashboard-home-page, .platform-management-page, .host-app.dashboard-bars, [data-product="manager"]:has(#manager-root .manager-shell)')};
  });
  assert.ok(boxes.scroll <= boxes.viewport + 1, `no page overflow at ${width}: ${JSON.stringify(boxes)}`);
  if (boxes.fullWidth) {
    assert.ok(Math.abs(boxes.header.left) < 1 && Math.abs(boxes.viewport - boxes.header.right) < 1, 'home, Founder tools, Host and Manager span the screen');
  } else {
    assert.ok(boxes.header.left >= 11 && boxes.header.left <= 25, `small leading gutter: ${JSON.stringify(boxes)}`);
    assert.ok(boxes.viewport - boxes.header.right >= 11 && boxes.viewport - boxes.header.right <= 25, 'matching trailing gutter');
  }
  assert.ok(boxes.header.width >= boxes.viewport - 50, 'header fills available width');
  assert.ok(Math.abs(boxes.shell.width - boxes.viewport) <= 1, 'page shell fills available width');
}

async function fitsDesktopWeek(page, width, language) {
  // Manager now shows seven parallel day columns beside the hours, with
  // a 1680px content cap. A day no longer spans a horizontal timeline.
  const week = page.locator('.manager-event-week');
  await week.locator('.manager-event-day-track').first().waitFor();
  const {main, grid, hours, days} = await week.evaluate(element => {
    const box = el => {
      const {left,right,width} = el.getBoundingClientRect();
      return {left,right,width};
    };
    return {
      main: box(element.closest('.manager-main')),
      grid: box(element),
      hours: box(element.querySelector('.manager-calendar-hours')),
      days: Array.from(element.querySelectorAll('.manager-event-day-track'), box),
    };
  });
  if (width === 2560) assert.equal(main.width, 1680, 'the wide workspace reaches its design cap');
  assert.ok(grid.width >= main.width * 0.88, 'the week uses the full content area after padding');
  assert.equal(days.length, 7);
  const expectedWidth = (grid.width - hours.width) / days.length;
  const rtl = language === 'he';
  const start = rtl ? 'right' : 'left';
  const end = rtl ? 'left' : 'right';
  assert.ok(Math.abs(hours[start] - grid[start]) < 1, 'hours start at the reading edge');
  for (const [i, day] of days.entries()) {
    const previous = i === 0 ? hours : days[i - 1];
    assert.ok(Math.abs(day[start] - previous[end]) <= 2, `day ${i + 1} follows its neighbour in ${language}`);
    assert.ok(day.width >= (width === 2560 ? 200 : 140), `day ${i + 1} expands at ${width}px`);
    assert.ok(Math.abs(day.width - expectedWidth) <= 2, 'each day fills its column up to the divider');
  }
  assert.ok(Math.abs(days.at(-1)[end] - grid[end]) <= 2, 'the last day reaches the opposite edge');
}

test('dashboard headers and workspaces use the viewport in both languages without horizontal overflow', async t => {
  const site = await startSite(t);
  for (const language of ['he','en']) for (const width of [320,390,1440,2560]) await t.test(`${language}/${width}`, async t => {
    const f = await scenario(site.browser,{platformRole:'admin',admin:true,enrolled:true,verified:true,manager:'active',pay:'active',viewport:{width,height:1000}});
    t.after(()=>f.context.close());
    await f.page.clock.install();
    for (const product of ['manager','pay']) await f.context.route(`**/api/v1/${product}/**`,r=>r.fulfill({json:new URL(r.request().url()).pathname.endsWith('/me')?{user:{uid:'fixture-user'},role:'user',account:{id:'fixture-account'},canManageSystems:true,organizations:[]}:{items:[],nextCursor:null}}));
    for (const path of ['/dashboard/','/dashboard/platform/','/dashboard/reservations/','/dashboard/manager/','/dashboard/pay/']) {
      await f.page.goto(site.origin+path+'?lang='+language);
      if (path.includes('/pay/')) await f.page.waitForURL(url=>url.pathname==='/dashboard/');
      // Wait for actual data and styles. Advance only the minimum loader duration.
      await f.page.waitForFunction(() => document.querySelector('#dashboard-loading-progress, #manager-loading-progress')?.value === 4 ||
        document.querySelector('.platform-shell')?.inert === false);
      await f.page.clock.fastForward(7000);
      await f.page.locator('.platform-header').waitFor();
      if(path.includes('/manager/')) await f.page.locator('#manager-root .manager-shell').waitFor();
      if(path.includes('/pay/')) {
        // Pay is currently closed. Its entry point returns to the localized dashboard.
        await f.page.locator('.dashboard-home-page #product-switcher-button').waitFor();
      }
      await fitsWidth(f.page,width);
      if(path.includes('/manager/') && width>=1440) {
        await openManagerExamples(f.page);
        await f.page.locator('[data-example-system="example-manager-gate"]').getByRole('button').click();
        await f.page.locator('.manager-simulation-note').waitFor();
        await f.page.locator('[data-tab="events"]').click();
        await fitsDesktopWeek(f.page,width,language);
        await fitsWidth(f.page,width);
        if(process.env.WIFIGATE_WIDTH_SCREENSHOTS){await mkdir(process.env.WIFIGATE_WIDTH_SCREENSHOTS,{recursive:true});await f.page.screenshot({path:`${process.env.WIFIGATE_WIDTH_SCREENSHOTS}/manager-events-${language}-${width}.png`,fullPage:true});}
      }
    }
    const host = await openWorkspace(t,site,{plan:'user',organizations:[],mySystems:[]},{query:'?lang='+language,viewport:{width,height:1000},real:true});
    await loaded(host.page,'my-systems');
    await fitsWidth(host.page,width);
    assert.deepEqual(f.errors,[]);
  });
});
