// The social media page in every language: the footer icons that lead to it,
// the profiles it links to, and a layout in which no text meets another.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { load } from 'cheerio';
import { chromium } from 'playwright-core';
import { SITE_LANGUAGES } from './site-languages.mjs';
import { SOCIAL_PROFILES, WHATSAPP_URL } from './seo.mjs';
import { SOCIAL_CHANNELS, validateSocialMediaLocales } from './social-media-page.mjs';

const root = path.resolve(import.meta.dirname, '..');
const codes = SITE_LANGUAGES.map(({ code }) => code);
const pagePath = (code, key) => `/${code === 'en' ? '' : code.toLowerCase() + '/'}${key}`;
const page = async (code, key = 'social-media/') => load(await readFile(path.join(root, pagePath(code, key), 'index.html'), 'utf8'));

test('every site language has complete copy', () => {
  assert.deepEqual(validateSocialMediaLocales(codes), []);
  assert.equal(validateSocialMediaLocales(['xx']).length, 1);
});
test('the footer icons lead to the page in the same language and WhatsApp stays direct', async () => {
  for (const code of codes) for (const key of ['', 'shop/', 'cookies/', 'private-homes/', 'social-media/']) {
    const $ = await page(code, key), links = $('.site-footer__social-link');
    assert.deepEqual(links.map((_, node) => $(node).attr('href')).get(), [
      ...['facebook', 'youtube', 'linkedin', 'instagram'].map(channel => `${pagePath(code, 'social-media/')}#${channel}`), WHATSAPP_URL], `${code} ${key}`);
    assert.equal(links.filter('[target="_blank"]').length, 1);
  }
});
test('the page links to the profiles and the structured data still names them', async () => {
  for (const code of codes) {
    const $ = await page(code);
    assert.deepEqual($('.sm-stop a').map((_, node) => $(node).attr('href')).get().sort(), [...SOCIAL_PROFILES].sort());
    assert.ok($('.sm-stop a').get().every(node => $(node).attr('rel') === 'me noopener noreferrer'));
    const graph = JSON.parse($('script[type="application/ld+json"]').text())['@graph'];
    assert.deepEqual(graph.find(node => node['@type'] === 'Organization').sameAs, SOCIAL_PROFILES);
    assert.equal($('h1').length, 1);
    assert.equal($('meta[name="robots"]').attr('content'), 'index, follow');
  }
  const sitemap = await readFile(path.join(root, 'sitemap.xml'), 'utf8');
  for (const code of codes) assert.ok(sitemap.includes(`<loc>https://wifigate.io${pagePath(code, 'social-media/')}</loc>`), code);
});

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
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
async function open(width, height = 900) {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.route(url => url.origin !== origin, route => route.abort());
  return context.newPage();
}

// Runs in the page: every text and control of the map must keep clear of the others and of the screen's edges.
function layoutProblems() {
  const problems = [], boxes = [];
  const add = (name, node) => { const range = document.createRange(); range.selectNodeContents(node); const box = node.matches('.sm-stop__button, .sm-pin') ? node.getBoundingClientRect() : range.getBoundingClientRect(); boxes.push({ name, left: box.left, right: box.right, top: box.top, bottom: box.bottom }); };
  add('copy', document.querySelector('.sm-copy')); add('here', document.querySelector('.sm-here'));
  document.querySelectorAll('.sm-stop').forEach((stop, index) => { for (const part of ['.sm-pin', '.sm-stop__name', '.sm-stop__text', '.sm-stop__button']) add(`stop ${index + 1} ${part}`, stop.querySelector(part)); });
  const width = document.documentElement.clientWidth, town = document.querySelector('.sm-town').getBoundingClientRect();
  if (document.documentElement.scrollWidth > width) problems.push(`page is ${document.documentElement.scrollWidth} px wide`);
  boxes.forEach((a, i) => {
    if (a.left < 0 || a.right > width + .5) problems.push(`${a.name} leaves the screen (${Math.round(a.left)} to ${Math.round(a.right)})`);
    if (a.bottom > town.bottom) problems.push(`${a.name} leaves the map`);
    for (const b of boxes.slice(i + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) problems.push(`${a.name} meets ${b.name}`);
  });
  document.querySelectorAll('.sm-stop__button').forEach(button => { if (button.scrollWidth > button.clientWidth + 1) problems.push(`button text is cut: ${button.textContent}`); });
  return problems;
}
for (const width of [1366, 1200, 1000, 390, 320]) test(`no text overlaps in any language at ${width} px`, async () => {
  const tab = await open(width), found = [];
  for (const code of codes) {
    await tab.goto(origin + pagePath(code, 'social-media/'), { waitUntil: 'load' });
    await tab.evaluate(() => document.fonts.ready);
    for (const problem of await tab.evaluate(layoutProblems)) found.push(`${code}: ${problem}`);
  }
  await tab.context().close();
  assert.deepEqual(found, []);
});
test('the pressed icon puts its channel first, from another page and from this one', async () => {
  const tab = await open(1366), first = () => tab.locator('.sm-stop').first().getAttribute('data-channel');
  await tab.goto(origin + '/he/social-media/');
  assert.equal(await first(), 'instagram');
  await tab.goto(origin + '/he/cookies/');
  await tab.locator('.site-footer__social-link[aria-label="YouTube"]').click();
  await tab.waitForURL('**/he/social-media/#youtube');
  assert.equal(await first(), 'youtube');
  assert.equal(await tab.evaluate(() => scrollY), 0);
  await tab.locator('.site-footer__social-link[aria-label="LinkedIn"]').click();
  assert.equal(await first(), 'linkedin');
  assert.equal(new URL(tab.url()).hash, '#linkedin');
  await tab.waitForFunction(() => scrollY === 0);
  assert.deepEqual(await tab.locator('.sm-stop').evaluateAll(stops => stops.map(stop => stop.dataset.channel)), ['linkedin', ...SOCIAL_CHANNELS.map(({ key }) => key).filter(key => key !== 'linkedin')]);
  await tab.context().close();
});
test('the map gives way to a plain list with enlarged text', async () => {
  const tab = await open(390);
  await tab.goto(origin + '/de/social-media/');
  await tab.evaluate(() => { document.documentElement.classList.add('a11y-text-scaled'); document.documentElement.style.setProperty('--a11y-text-scale', '1.6'); });
  assert.equal(await tab.locator('.sm-map').isVisible(), false);
  assert.deepEqual((await tab.evaluate(layoutProblems)).filter(problem => !problem.includes('here')), []);
  await tab.context().close();
});
