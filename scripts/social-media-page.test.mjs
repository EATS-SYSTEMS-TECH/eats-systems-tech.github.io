// The social media page in every language: the footer icons that lead to it,
// the profiles it links to, and a layout in which no text meets another.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { load } from 'cheerio';
import { chromium } from 'playwright-core';
import { sitePages } from './lib/accessibility-page-check.mjs';
import { RTL_LANGUAGES, SITE_LANGUAGES } from './site-languages.mjs';
import { hreflangCode, SITE_ORIGIN, SOCIAL_PROFILES, WHATSAPP_URL } from './seo.mjs';
import { getSocialMediaPageContent, SOCIAL_CHANNELS, validateSocialMediaLocales } from './social-media-page.mjs';

const root = path.resolve(import.meta.dirname, '..');
const codes = SITE_LANGUAGES.map(({ code }) => code);
const pagePath = (code, key) => `/${code === 'en' ? '' : code.toLowerCase() + '/'}${key}`;
const socialUrl = code => SITE_ORIGIN + pagePath(code, 'social-media/');
const footerChannels = ['Facebook', 'YouTube', 'LinkedIn', 'Instagram', 'TikTok', 'Threads', 'X'];
const routeKeys = SOCIAL_CHANNELS.map(({ key }) => key);

test('every site language has complete copy', () => {
  assert.deepEqual(SOCIAL_CHANNELS.map(({ name }) => name).sort(), [...footerChannels].sort());
  assert.deepEqual(validateSocialMediaLocales(codes), []);
  assert.equal(validateSocialMediaLocales(['xx']).length, 1);
});

test('all published footer icons select the right locale and channel, with direct WhatsApp links', async t => {
  const locales = new Map(codes.map(code => [code.toLowerCase(), code]));
  const routes = new Map(codes.map(code => [code, new Set()]));
  const files = sitePages(root);
  const check = async file => {
    const html = await readFile(path.join(root, file), 'utf8');
    if (!html.includes('class="site-footer"') && !html.includes('site-footer__social-link')) return;
    const code = locales.get(file.split('/')[0]) || 'en';
    routes.get(code).add(code === 'en' ? file : file.slice(file.indexOf('/') + 1));
    // Only parse the shared footer, not thousands of whole pages with embedded data.
    const footer = html.match(/<footer\b[^>]*class="site-footer"[^>]*>[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer, file);
    const $ = load(footer, null, false);
    const links = $('.site-footer__socials a.site-footer__social-link');
    assert.deepEqual(links.get().map(link => $(link).attr('aria-label')), [...footerChannels, 'WhatsApp'], file);
    for (const name of footerChannels) {
      const link = links.filter(`[aria-label="${name}"]`);
      assert.equal(link.attr('href'), `${pagePath(code, 'social-media/')}#${name.toLowerCase()}`, `${file}: ${name}`);
      assert.equal(link.find('svg').length, 1, file);
    }
    assert.equal(links.filter('[target="_blank"]').length, 1, file);
    assert.equal(links.filter('[aria-label="WhatsApp"][target="_blank"]').attr('href'), WHATSAPP_URL, file);
  };
  for (let i = 0; i < files.length; i += 16) await Promise.all(files.slice(i, i + 16).map(check));
  for (const key of ['', 'shop/', 'cookies/', 'private-homes/', 'social-media/']) {
    assert.ok(routes.get('en').has(key + 'index.html'), key);
  }
  for (const code of codes) assert.deepEqual(routes.get(code), routes.get('en'), code);
  t.diagnostic(`Checked ${routes.get('en').size} routes in ${codes.length} languages.`);
});

test('localized canonical URLs, alternate links and structured data agree with the rendered page', async () => {
  const alternates = new Map(codes.map(code => [hreflangCode(code), socialUrl(code)]));
  alternates.set('x-default', socialUrl('en'));
  const sitemap = await readFile(path.join(root, 'sitemap.xml'), 'utf8');
  const llms = await readFile(path.join(root, 'llms.txt'), 'utf8');
  assert.ok(llms.includes(socialUrl('en')));
  for (const code of codes) {
    const file = path.join(root, pagePath(code, 'social-media/'), 'index.html');
    const $ = load(await readFile(file, 'utf8')), url = socialUrl(code), copy = getSocialMediaPageContent(code);
    assert.equal($('html').attr('lang'), code);
    assert.equal($('html').attr('dir'), RTL_LANGUAGES.has(code) ? 'rtl' : 'ltr', code);
    assert.equal($('title').text(), copy.seoTitle, code);
    assert.equal($('meta[name="description"]').attr('content'), copy.seoDescription, code);
    assert.equal($('link[rel="canonical"]').length, 1, code);
    assert.equal($('link[rel="canonical"]').attr('href'), url, code);
    assert.equal($('meta[property="og:url"]').attr('content'), url, code);
    const translations = $('link[rel="alternate"][hreflang]');
    assert.equal(translations.length, alternates.size, code);
    assert.deepEqual(new Map(translations.get().map(el => [$(el).attr('hreflang'), $(el).attr('href')])), alternates, code);
    assert.equal($('.sm-more').length, 0, code);
    assert.deepEqual($('.sm-stops > .sm-stop').map((_, stop) => $(stop).attr('data-channel')).get(), routeKeys, code);
    assert.deepEqual($('.sm-town a').map((_, node) => $(node).attr('href')).get().sort(), [...SOCIAL_PROFILES].sort(), code);
    for (const { key, name, href, action } of SOCIAL_CHANNELS) {
      const stop = $(`.sm-stop[data-channel="${key}"]`);
      const link = stop.find('a.sm-stop__button');
      assert.equal(link.attr('href'), href, code);
      assert.equal(link.attr('target'), '_blank', code);
      assert.equal(link.attr('rel'), 'me noopener noreferrer', code);
      assert.equal(link.find('.sm-pin, .sm-stop__name, .sm-stop__text').length, 0, code);
      assert.equal(stop.find('svg.sm-pin').length, 1, code);
      assert.equal(stop.find('.sm-stop__name').text(), name, code);
      assert.equal(stop.find('.sm-stop__text').text(), copy[key], code);
      assert.equal(link.text(), copy[action].replace('{channel}', name), code);
    }
    assert.equal($('.sm-question a').attr('href'), WHATSAPP_URL, code);
    assert.equal($('.sm-gate').attr('aria-hidden'), 'true', code);
    assert.equal($('.sm-motion').attr('aria-label'), copy.pause, code);
    assert.equal($('.sm-motion').attr('data-resume'), copy.resume, code);
    assert.notEqual(copy.pause, copy.resume, code);
    const graph = JSON.parse($('script[type="application/ld+json"]').text())['@graph'];
    const organization = graph.find(node => node['@type'] === 'Organization');
    const collection = graph.find(node => node['@type'] === 'CollectionPage');
    const breadcrumb = graph.find(node => node['@type'] === 'BreadcrumbList');
    assert.deepEqual(organization.sameAs, SOCIAL_PROFILES, code);
    assert.equal(collection.publisher['@id'], organization['@id'], code);
    assert.equal(collection.url, url, code);
    assert.equal(collection.inLanguage, code, code);
    assert.equal(collection.name, copy.seoTitle, code);
    assert.equal(collection.description, copy.seoDescription, code);
    const list = collection.mainEntity;
    assert.equal(list['@type'], 'ItemList', code);
    assert.equal(list.numberOfItems, SOCIAL_PROFILES.length, code);
    assert.deepEqual(list.itemListElement.map(item => item.url).sort(), [...SOCIAL_PROFILES].sort(), code);
    for (const { name, key, href } of SOCIAL_CHANNELS) {
      const item = list.itemListElement.find(entry => entry.url === href);
      assert.equal(item.name, name, code);
      assert.equal(item.description, copy[key], code);
    }
    assert.equal(collection.breadcrumb['@id'], breadcrumb['@id'], code);
    assert.equal(breadcrumb.itemListElement.at(-1).item, url, code);
    assert.equal($('h1').length, 1, code);
    for (const name of ['robots', 'googlebot']) assert.equal($(`meta[name="${name}"]`).attr('content'), 'index, follow', code);
    assert.ok(sitemap.includes(`<loc>${url}</loc>`), code);
  }
});

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.avif': 'image/avif', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
let browser, server, origin;
before(async () => {
  server = createServer(async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    const file = path.join(root, pathname.endsWith('/') ? pathname + 'index.html' : pathname);
    try { const body = await readFile(file); response.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(body); }
    catch { response.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });
});
after(async () => { await browser?.close(); server?.close(); });
async function open(width, height = 900, options = {}) {
  const context = await browser.newContext({ viewport: { width, height }, ...options });
  await context.route(url => url.origin !== origin, route => route.abort());
  return context.newPage();
}

// Runs in the page: every text and control of the map must keep clear of the others and of the screen's edges.
function layoutProblems(atPeak = false) {
  // Sample every pin at its own peak to catch clipped jumps, even in locales
  // where multi-line captions leave less vertical clearance.
  if (atPeak) for (const pin of document.querySelectorAll('.sm-pin')) {
    const hop = pin.getAnimations().find(a => a.animationName === 'sm-hop');
    hop.pause();
    hop.currentTime = hop.effect.getTiming().duration * Number(getComputedStyle(pin).getPropertyValue('--arrival'));
  }
  const problems = [], boxes = [];
  const add = (name, node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = node.matches('.sm-stop__button, .sm-pin, .sm-gate, .sm-motion') ? node.getBoundingClientRect() : range.getBoundingClientRect();
    boxes.push({ name, left: box.left, right: box.right, top: box.top, bottom: box.bottom });
  };
  add('copy', document.querySelector('.sm-copy')); add('here', document.querySelector('.sm-here'));
  for (const control of document.querySelectorAll('.sm-gate, .sm-motion')) {
    if (control.getClientRects().length) add(control.className, control);
  }
  document.querySelectorAll('.sm-stop').forEach((stop, index) => { for (const part of ['.sm-pin', '.sm-stop__name', '.sm-stop__text', '.sm-stop__button']) add(`stop ${index + 1} ${part}`, stop.querySelector(part)); });
  const width = document.documentElement.clientWidth, town = document.querySelector('.sm-town').getBoundingClientRect();
  if (document.documentElement.scrollWidth > width) problems.push(`page is ${document.documentElement.scrollWidth} px wide`);
  boxes.forEach((a, i) => {
    if (a.left < 0 || a.right > width + .5) problems.push(`${a.name} leaves the screen (${Math.round(a.left)} to ${Math.round(a.right)})`);
    if (a.top < town.top - .5 || a.bottom > town.bottom) problems.push(`${a.name} leaves the map`);
    for (const b of boxes.slice(i + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) problems.push(`${a.name} meets ${b.name}`);
  });
  document.querySelectorAll('.sm-stop__button').forEach(button => { if (button.scrollWidth > button.clientWidth + 1) problems.push(`button text is cut: ${button.textContent}`); });
  return problems;
}
for (const width of [1366, 1200, 1000, 901, 390, 320]) test(`no text overlaps in any language at ${width} px`, async () => {
  const tab = await open(width), found = [];
  await tab.emulateMedia({ reducedMotion: 'no-preference' });
  for (const code of codes) {
    await tab.goto(origin + pagePath(code, 'social-media/'), { waitUntil: 'load' });
    await tab.evaluate(() => document.fonts.ready);
    for (const problem of await tab.evaluate(layoutProblems)) found.push(`${code}: ${problem}`);
    for (const problem of await tab.evaluate(layoutProblems, true)) found.push(`${code} at peak: ${problem}`);
  }
  await tab.context().close();
  assert.deepEqual(found, []);
});
test('a cold visit fetches one map background for the viewport and reuses the preloaded fonts', async t => {
  for (const [locale, width, suffix] of [['he', 390, '-mobile'], ['en', 1440, '']]) {
    const tab = await open(width);
    t.after(() => tab.context().close());
    const requested = [];
    tab.on('request', request => requested.push(new URL(request.url()).pathname));
    await tab.goto(origin + pagePath(locale, 'social-media/'));
    await tab.evaluate(() => document.fonts.ready);
    await tab.locator('.sm-map img').evaluate(image => image.decode());
    assert.deepEqual(requested.filter(url => url.includes('social-neighborhood')),
      [`/assets/img/social-neighborhood${suffix}.avif`]);
    const fonts = await tab.locator('link[rel="preload"][as="font"]').evaluateAll(links => links.map(link => new URL(link.href).pathname));
    assert.ok(fonts.includes('/assets/fonts/dm-sans-latin-wght-normal.woff2'));
    assert.equal(fonts.includes('/assets/fonts/heebo-hebrew-wght-normal.woff2'), locale === 'he');
    for (const font of fonts) assert.equal(requested.filter(url => url === font).length, 1, font);
  }
});
test('only the visible profile buttons accept clicks, hover and keyboard activation', async t => {
  const tab = await open(1366);
  t.after(() => tab.context().close());
  await tab.emulateMedia({ reducedMotion: 'reduce' });
  await tab.addInitScript(() => localStorage.setItem('wifigate-cookie-consent-v1',
    JSON.stringify({ version: 1, analytics: false, savedAt: Date.now() })));
  for (const [code, width, height] of [['en', 1366, 1100], ['he', 390, 1600]]) {
    await tab.setViewportSize({ width, height });
    await tab.goto(origin + pagePath(code, 'social-media/'));
    await tab.evaluate(() => document.fonts.ready);
    // Record native link activations without opening third-party tabs.
    await tab.evaluate(() => {
      window.profileClicks = [];
      document.querySelector('.sm-town').addEventListener('click', event => {
        const link = event.target.closest('a');
        if (link) {
          event.preventDefault();
          window.profileClicks.push(link.href);
        }
      });
    });
    const stop = tab.locator('.sm-stop').nth(1), button = stop.locator('a.sm-stop__button');
    const background = () => button.evaluate(el => getComputedStyle(el).backgroundColor);
    const resting = await background();
    for (const part of [tab.locator('.sm-gate'), stop.locator('.sm-pin'), stop.locator('.sm-stop__name'), stop.locator('.sm-stop__text')]) {
      const box = await part.boundingBox();
      await tab.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      assert.equal(await background(), resting, `${width}px ${part} should not highlight the button`);
    }
    const box = await button.boundingBox();
    const x = box.x + box.width / 2;
    await tab.mouse.click(x, box.y - 3);
    assert.deepEqual(await tab.evaluate(() => window.profileClicks), []);
    await tab.mouse.move(x, box.y + box.height / 2);
    assert.notEqual(await background(), resting);
    await tab.mouse.click(x, box.y + box.height / 2);
    await tab.mouse.move(0, 0);
    await tab.locator('.sm-stop__button').first().focus();
    await tab.keyboard.press('Tab');
    assert.ok(await button.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'));
    await tab.keyboard.press('Enter');
    assert.deepEqual(await tab.evaluate(() => window.profileClicks), [SOCIAL_CHANNELS[1].href, SOCIAL_CHANNELS[1].href]);
  }
});
test('a touch just outside a button does not activate the nearby profile', async t => {
  const tab = await open(390, 844, { isMobile: true, hasTouch: true });
  t.after(() => tab.context().close());
  await tab.goto(origin + '/he/social-media/#threads');
  await tab.evaluate(async () => {
    await document.fonts.ready;
    window.profileClicks = [];
    document.querySelector('.sm-town').addEventListener('click', event => {
      const link = event.target.closest('a');
      if (link && !event.defaultPrevented) {
        event.preventDefault();
        window.profileClicks.push(link.href);
      }
    });
  });
  const button = tab.locator('.sm-stop__button').first();
  const box = await button.boundingBox(), x = box.x + box.width / 2;
  await tab.touchscreen.tap(x, box.y - 5);
  await tab.touchscreen.tap(x, box.y + box.height + 5);
  assert.deepEqual(await tab.evaluate(() => window.profileClicks), []);
  await tab.touchscreen.tap(x, box.y + box.height / 2);
  assert.deepEqual(await tab.evaluate(() => window.profileClicks), [await button.getAttribute('href')]);
});
for (const [code, width, hash] of [['he', 390, ''], ['en', 1366, '#threads']]) {
  test(`returning from a profile keeps the last channel marked in place at ${width} px`, async t => {
    const mobile = width === 390;
    const tab = await open(width, 844, { isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
    t.after(() => tab.context().close());
    await tab.addInitScript(() => localStorage.setItem('wifigate-cookie-consent-v1',
      JSON.stringify({ version: 1, analytics: false, savedAt: Date.now() })));
    // Keep native new-tab navigation, but answer every profile request locally.
    await tab.context().route(url => SOCIAL_PROFILES.includes(url.href), route =>
      route.fulfill({ contentType: 'text/html', body: '<title>Profile fixture</title>' }));
    await tab.goto(origin + pagePath(code, 'social-media/') + hash);
    const order = () => tab.locator('.sm-stop').evaluateAll(nodes => nodes.map(node => node.dataset.channel));
    const initial = await order();
    const current = tab.locator('.sm-stop__button[aria-current="step"]');
    const checkOtherButtons = async () => {
      assert.ok(await tab.locator('.sm-stop__button:not([aria-current="step"])').evaluateAll(links =>
        links.every(link => getComputedStyle(link).backgroundColor === 'rgb(255, 255, 255)')));
    };
    if (!hash) {
      await tab.evaluate(() => document.fonts.ready);
      assert.equal(await current.count(), 0);
      await checkOtherButtons();
      const box = await tab.locator('.sm-stop__button').nth(1).boundingBox();
      await tab.touchscreen.tap(box.x + box.width / 2, box.y - 5);
      assert.equal(await current.count(), 0, 'a near miss must not advance the marker');
      assert.equal(await tab.locator('.sm-stop .sm-here').count(), 0);
    }
    const checkProgress = async key => {
      await tab.evaluate(() => document.fonts.ready);
      assert.deepEqual(await order(), initial);
      assert.equal(await current.count(), 1);
      assert.equal(await current.evaluate(link => link.closest('.sm-stop').dataset.channel), key);
      const stop = tab.locator(`.sm-stop[data-channel="${key}"]`);
      assert.equal(await current.evaluate(link => getComputedStyle(link).backgroundColor), 'rgb(9, 95, 246)');
      assert.equal(await stop.locator('.sm-pin').evaluate(pin => getComputedStyle(pin).color), 'rgb(9, 95, 246)');
      await checkOtherButtons();
      assert.ok(await stop.locator('.sm-origin .sm-here').isVisible(), `the location label follows ${key}`);
      assert.deepEqual(await tab.evaluate(layoutProblems), []);
    };
    for (const key of ['facebook', 'youtube']) {
      const button = tab.locator(`.sm-stop[data-channel="${key}"] .sm-stop__button`);
      const opened = tab.context().waitForEvent('page');
      if (mobile) await button.tap();
      else await button.press('Enter');
      const profile = await opened;
      await profile.waitForURL(SOCIAL_CHANNELS.find(channel => channel.key === key).href);
      await profile.close();
      await tab.bringToFront();
      // The highlight must outlive hover and focus on the link.
      await tab.mouse.move(0, 0);
      await tab.evaluate(() => document.activeElement.blur());
      await checkProgress(key);
      await tab.reload();
      await checkProgress(key);
    }
    await tab.goto(origin + pagePath(code, 'cookies/'));
    await tab.goBack();
    await checkProgress('youtube');
    // Restoring motion and changing the route's orientation must not restart
    // the tour or move the end of the progress line away from the selection.
    await tab.emulateMedia({ reducedMotion: 'no-preference' });
    await tab.setViewportSize({ width: mobile ? 1366 : 390, height: 844 });
    await tab.waitForFunction(() => {
      const path = [...document.querySelectorAll('.sm-streets path[pathLength]')]
        .find(node => node.closest('svg').getBoundingClientRect().width);
      const trail = path.closest('svg').querySelector('.sm-pulse');
      const length = Number(getComputedStyle(trail).strokeDasharray.match(/[\d.]+/)[0]);
      const end = path.getPointAtLength(length / Number(path.getAttribute('pathLength')) * path.getTotalLength())
        .matrixTransform(path.getScreenCTM());
      const marker = document.querySelector('.sm-origin').getBoundingClientRect();
      return Math.hypot(end.x - marker.x - marker.width / 2, end.y - marker.y - marker.height / 2) < 2;
    }, null, { timeout: 3000 });
    assert.equal(await tab.locator('.sm-town').evaluate(town => town.getAnimations({ subtree: true })
      .some(animation => ['sm-journey', 'sm-hop'].includes(animation.animationName))), false);
    await checkProgress('youtube');
  });
}
test('the pressed icon puts its channel first, from another page and from this one', async t => {
  const tab = await open(1366);
  t.after(() => tab.context().close());
  await tab.emulateMedia({ reducedMotion: 'reduce' });
  await tab.addInitScript(() => localStorage.setItem('wifigate-cookie-consent-v1',
    JSON.stringify({ version: 1, analytics: false, savedAt: Date.now() })));
  const order = () => tab.locator('.sm-stop').evaluateAll(stops => stops.map(stop => stop.dataset.channel));
  const selectFromFooter = async (code, name) => {
    const picked = name.toLowerCase();
    await tab.locator(`.site-footer__social-link[aria-label="${name}"]`).click();
    await tab.waitForURL(origin + pagePath(code, 'social-media/#' + picked));
    await tab.mouse.move(0, 0);
    await tab.waitForFunction(() => scrollY === 0);
    assert.deepEqual(await order(), [picked, ...routeKeys.filter(key => key !== picked)]);
    assert.equal(await tab.locator('.sm-pin').first().evaluate(el => getComputedStyle(el).color), 'rgb(9, 95, 246)');
  };
  await tab.goto(origin + '/he/social-media/');
  assert.equal((await order())[0], 'instagram');
  await tab.goto(origin + '/he/cookies/');
  await selectFromFooter('he', 'YouTube');
  await selectFromFooter('he', 'LinkedIn');
  // Exercise real links in each direction, including the map's own footer
  // which reorders existing nodes rather than navigating to another document.
  for (const [code, width] of [['en', 1366], ['he', 390]]) {
    await tab.setViewportSize({ width, height: 900 });
    for (const [fromPage, fromMap] of [['TikTok', 'Threads'], ['Threads', 'X'], ['X', 'TikTok']]) {
      await tab.goto(origin + pagePath(code, 'cookies/'));
      await selectFromFooter(code, fromPage);
      await selectFromFooter(code, fromMap);
    }
  }
  for (const picked of ['threads', 'x', 'tiktok']) {
    await tab.evaluate(key => { location.hash = key; }, picked);
    await tab.waitForFunction(key => document.querySelector('.sm-stop').dataset.channel === key, picked);
    assert.deepEqual(await order(), [picked, ...routeKeys.filter(key => key !== picked)]);
  }
  await tab.evaluate(() => { location.hash = ''; });
  await tab.waitForFunction(() => document.querySelector('.sm-stop').dataset.channel === 'instagram');
  assert.deepEqual(await order(), routeKeys);
});
for (const [locale, width] of [['he', 1366], ['en', 390]]) test(`route animation can be paused, resumed and disabled at ${width} px`, async t => {
  const tab = await open(width), copy = getSocialMediaPageContent(locale);
  t.after(() => tab.context().close());
  await tab.emulateMedia({ reducedMotion: 'no-preference' });
  await tab.goto(origin + pagePath(locale, 'social-media/'));
  const button = tab.locator('.sm-motion'), trail = tab.locator('.sm-trail:visible');
  assert.equal(await trail.count(), 1);
  const animation = () => trail.evaluate(el => {
    const style = getComputedStyle(el);
    return { name: style.animationName, iterations: style.animationIterationCount, state: style.animationPlayState };
  });
  const highlights = () => tab.locator('.sm-town').evaluate(town =>
    town.getAnimations({ subtree: true })
      .filter(a => ['sm-hop', 'sm-highlight', 'sm-journey'].includes(a.animationName))
      .map(a => ({ name: a.animationName, state: a.playState, duration: a.effect.getTiming().duration })));
  const checkPlayback = async paused => {
    assert.equal(await button.isVisible(), true);
    assert.equal(await button.getAttribute('aria-pressed'), String(paused));
    assert.equal(await button.getAttribute('aria-label'), paused ? copy.resume : copy.pause);
    assert.equal(await tab.locator('.sm-town.sm-paused').count(), Number(paused));
    const { name, iterations, state } = await animation();
    assert.notEqual(name, 'none');
    assert.equal(iterations, 'infinite');
    assert.equal(state, paused ? 'paused' : 'running');
    const tracks = await highlights();
    assert.equal(tracks.filter(a => a.name === 'sm-journey').length, 1);
    assert.equal(tracks.filter(a => a.name === 'sm-hop').length, routeKeys.length);
    assert.equal(tracks.filter(a => a.name === 'sm-highlight').length, 0);
    assert.ok(tracks.every(a => a.state === state && a.duration === tracks[0].duration));
  };
  await checkPlayback(false);
  await button.click();
  await checkPlayback(true);
  await button.press('Enter');
  await checkPlayback(false);

  await tab.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal((await animation()).name, 'none');
  assert.deepEqual(await highlights(), []);
  assert.equal(await button.isVisible(), false);
  await tab.emulateMedia({ reducedMotion: 'no-preference' });
  await checkPlayback(false);
  await tab.evaluate(() => document.documentElement.classList.add('a11y-reduced-motion'));
  assert.equal((await animation()).name, 'none');
  assert.deepEqual(await highlights(), []);
  assert.equal(await button.isVisible(), false);
});
test('only the reached pin jumps blue and every button keeps its resting style on both routes', async t => {
  const tab = await open(1366);
  t.after(() => tab.context().close());
  for (const [locale, width, first] of [
    ['he', 1366, 'facebook'], ['en', 390, 'tiktok'], ['en', 901, 'threads'], ['he', 900, 'x'],
    ['he', 2256, 'threads'], ['en', 2560, 'x'],
  ]) {
    await tab.emulateMedia({ reducedMotion: 'no-preference' });
    await tab.setViewportSize({ width, height: 900 });
    await tab.goto(origin + pagePath(locale, 'social-media/#' + first));
    assert.equal(await tab.locator('.sm-stop').first().getAttribute('data-channel'), first);
    if (width > 1880) {
      const fullWidth = await tab.evaluate(() => {
        const viewport = document.documentElement.clientWidth;
        const coversScreen = selector => {
          const box = document.querySelector(selector).getBoundingClientRect();
          return box.left <= 0 && box.right >= viewport;
        };
        return document.documentElement.scrollWidth === viewport &&
          ['.sm-map', '.sm-map img', '.sm-wide rect[fill="url(#sm-plot)"]'].every(coversScreen) &&
          getComputedStyle(document.querySelector('.sm-wide')).overflow === 'visible';
      });
      assert.ok(fullWidth, `${width}px neighborhood and backdrop must reach both edges without scrolling`);
    }
    await tab.locator('.sm-motion').click();
    const results = await tab.evaluate(async () => {
      const town = document.querySelector('.sm-town');
      const route = [...town.querySelectorAll('path[pathLength]')].find(el => el.closest('svg').getBoundingClientRect().width);
      const pulse = route.closest('svg').querySelector('.sm-pulse');
      const journey = pulse.getAnimations()[0], cycle = journey.effect.getTiming().duration;
      const stops = [...document.querySelectorAll('.sm-stop')];
      const animations = town.getAnimations({ subtree: true }).filter(a => a.animationName?.startsWith('sm-'));
      await Promise.all(animations.map(a => a.ready));
      const seek = fraction => { for (const a of animations) a.currentTime = cycle * fraction; };
      const pinStyles = () => stops.map(stop => {
        const pin = stop.querySelector('.sm-pin'), style = getComputedStyle(pin);
        const button = getComputedStyle(stop.querySelector('.sm-stop__button'));
        return { height: pin.getBoundingClientRect().height, color: style.color,
          button: [button.color, button.backgroundColor, button.borderTopColor, button.boxShadow, button.transform] };
      });
      seek(0);
      const rest = pinStyles();
      return stops.map((stop, i) => {
        const arrival = Number(getComputedStyle(stop).getPropertyValue('--arrival'));
        seek(arrival);
        const progress = -parseFloat(getComputedStyle(pulse).strokeDashoffset) / Number(route.getAttribute('pathLength'));
        const dot = route.getPointAtLength(route.getTotalLength() * progress).matrixTransform(route.getScreenCTM());
        const box = stop.getBoundingClientRect();
        const marker = getComputedStyle(stop, '::after');
        const transform = new DOMMatrix(marker.transform);
        const x = box.left + parseFloat(marker.left) + parseFloat(marker.width) / 2 + transform.e;
        const y = box.top + parseFloat(marker.top) + parseFloat(marker.height) / 2 + transform.f;
        const at = pinStyles();
        seek(arrival + .08);
        return { arrival, distance: Math.hypot(dot.x - x, dot.y - y), active: at[i],
          buttonChanges: at.flatMap((s, j) => s.button.some((v, k) => v !== rest[j].button[k]) ? [stops[j].dataset.channel] : []),
          jumps: at.map((s,j) => s.height > rest[j].height * 1.06), settled: pinStyles()[i].height === rest[i].height };
      });
    });
    assert.equal(results.length, routeKeys.length);
    results.forEach(({ arrival, distance, active, jumps, settled, buttonChanges }, i) => {
      assert.ok(arrival > (results[i - 1]?.arrival ?? 0) && arrival < 1, `${width}px pin ${i} out of route order`);
      assert.ok(distance < 2, `${width}px pin ${i} missed the dot by ${distance}px`);
      assert.deepEqual(jumps, results.map((_, j) => j === i));
      assert.equal(active.color, 'rgb(9, 95, 246)');
      assert.deepEqual(buttonChanges, [], `${width}px button style changed at stop ${i + 1}`);
      assert.ok(settled);
    });
    await tab.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await tab.locator('.sm-pin,.sm-stop__button').evaluateAll(nodes => nodes.flatMap(n => n.getAnimations()).length), 0);
  }
});
test('the map gives way to a plain list with enlarged text', async () => {
  const tab = await open(390);
  await tab.goto(origin + '/de/social-media/');
  await tab.evaluate(() => { document.documentElement.classList.add('a11y-text-scaled'); document.documentElement.style.setProperty('--a11y-text-scale', '1.6'); });
  assert.equal(await tab.locator('.sm-map').isVisible(), false);
  assert.equal(await tab.locator('.sm-motion').isVisible(), false);
  await tab.locator('.sm-stop a').first().focus();
  assert.deepEqual(await tab.locator('.sm-pin').first().evaluate(node => {
    const style = getComputedStyle(node);
    return [style.animationName, style.transform];
  }), ['none', 'none']);
  assert.deepEqual((await tab.evaluate(layoutProblems)).filter(problem => !problem.includes('here')), []);
  await tab.context().close();
});
