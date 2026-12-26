import { load } from 'cheerio';
import { chromium } from 'playwright-core';
import { versions } from './presentation-reference.mjs';

// The style sheets of a page in cascade order, at the reference and now. A
// template takes part through its own <style> element.
export async function styleStack(paths) {
  const files = await Promise.all(paths.map(async path => {
    const { then, now } = await versions(path);
    const styles = source => {
      if (!path.endsWith('.html')) return source;
      const $ = load(source);
      return $('style').map((_, node) => $(node).text()).get().join('\n');
    };
    return { path, then: styles(then), now: styles(now) };
  }));
  return {
    paths,
    changed: files.filter(({ then, now }) => then !== now).map(({ path }) => path),
    then: files.map(({ then }) => then),
    now: files.map(({ now }) => now),
  };
}

const timing = ['transition-property', 'transition-duration', 'transition-delay', 'transition-timing-function',
  'animation-name', 'animation-duration', 'animation-delay', 'animation-timing-function', 'animation-iteration-count',
  'animation-direction', 'animation-fill-mode', 'animation-play-state', 'scroll-behavior'];
const still = '*,*::before,*::after{transition:none!important;animation:none!important}html{scroll-behavior:auto!important}';

// The functions below run in the page. Its first <style> holds the sheets, the
// second one switches movement off for the measurement.
function applyStyles(texts) {
  texts.forEach((text, place) => {
    const style = document.querySelectorAll('style')[place] ?? document.head.appendChild(document.createElement('style'));
    if (style.textContent !== text) style.textContent = text;
  });
}

// Timing is read before movement is off, so it stays part of the comparison.
function readTiming({ selector, timing }) {
  window.declaredTiming = [...document.querySelectorAll(selector)].map(node => [null, '::before', '::after'].map(part => {
    const style = getComputedStyle(node, part);
    return timing.map(name => style.getPropertyValue(name));
  }));
}

// Every standard computed property of each element, of the ::before and
// ::after it shows, the public custom properties and the size of its box, and
// the rules that no computed value shows, such as font faces and keyframes.
// Whole values never leave the page: it keeps the first rendering and returns
// only what differs in the second.
function readRendering({ selector, timing, publicProperties, first }) {
  // Chrome may still give the margins of an earlier layout, so make a new one.
  const root = document.documentElement;
  for (const width of ['calc(100% - 1px)', '']) {
    root.style.width = width;
    root.getBoundingClientRect();
  }
  const nodes = [...document.querySelectorAll(selector)];
  const standard = [...getComputedStyle(root)].filter(name => !name.startsWith('--'));
  const names = ['box', ...timing.map(name => `${name} (declared)`), ...standard, ...publicProperties];
  const round = value => Math.round(value * 64) / 64;
  const rendering = nodes.map((node, index) => [null, '::before', '::after'].map((part, order) => {
    const style = getComputedStyle(node, part);
    if (part && style.content === 'none') return null;
    const { width, height } = part ? { width: 0, height: 0 } : node.getBoundingClientRect();
    return [`${round(width)} x ${round(height)}`, ...window.declaredTiming[index][order],
      ...standard.map(name => style.getPropertyValue(name)), ...publicProperties.map(name => style.getPropertyValue(name))];
  }));
  const rules = [];
  const collect = (list, conditions) => {
    for (const rule of list) {
      if (rule instanceof CSSStyleRule) continue;
      if (rule instanceof CSSGroupingRule && !(rule instanceof CSSPageRule)) collect(rule.cssRules, `${conditions}${rule.conditionText ?? ''} `);
      else rules.push(`${conditions}${rule.cssText}`);
    }
  };
  for (const sheet of document.styleSheets) collect(sheet.cssRules, '');
  if (first) {
    Object.assign(window, { firstRendering: rendering, firstRules: rules });
    return [];
  }
  const differences = new Set();
  const only = (list, others, was, is) => list.filter(rule => !others.includes(rule))
    .forEach(rule => differences.add(JSON.stringify([rule.slice(0, 200), 'present', was, is])));
  only(window.firstRules, rules, 'yes', 'no');
  only(rules, window.firstRules, 'no', 'yes');
  const add = (index, order, property, before, after) => {
    const node = nodes[index];
    const classes = [...node.classList].slice(0, 2).map(name => `.${name}`).join('');
    const element = `${node.localName}${node.id ? `#${node.id}` : ''}${classes}${['', '::before', '::after'][order]}`;
    differences.add(JSON.stringify([element, property, before, after]));
  };
  rendering.forEach((parts, index) => parts.forEach((values, order) => {
    const before = window.firstRendering[index][order];
    if (!before || !values) {
      if (before !== values) add(index, order, 'shown', String(Boolean(before)), String(Boolean(values)));
      return;
    }
    values.forEach((value, place) => {
      if (value !== before[place]) add(index, order, names[place], before[place], value);
    });
  }));
  return [...differences].map(key => JSON.parse(key));
}

async function open(page, { width, height, state, html, prepare, argument, focus }) {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({
    media: state === 'print' ? 'print' : 'screen',
    forcedColors: state === 'forced' ? 'active' : 'none',
    reducedMotion: state === 'reduced' ? 'reduce' : 'no-preference',
  });
  await page.setContent(html);
  await page.evaluate(prepare, argument);
  if (focus) await page.keyboard.press('Tab');
}

async function measure(page, { hover, focus }, sheets, options, first) {
  // Real pointer and keyboard input. A control that is hidden in this state is
  // still reached, without pretending that the page's scripts opened it.
  const interact = async () => {
    await page.mouse.move(0, 0);
    await page.evaluate(() => window.scrollTo(0, 0));
    if (hover) await page.locator(hover).first().hover({ force: true });
    if (focus) await page.locator(focus).first().focus();
  };
  await page.evaluate(applyStyles, [sheets, '']);
  await interact();
  await page.evaluate(readTiming, options);
  await page.evaluate(applyStyles, [sheets, still]);
  await interact();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return page.evaluate(readRendering, { ...options, first });
}

// Show every case with one group of sheets and then with the other, in several
// pages side by side.
// before(case) and after(case) name the sheets of a case.
export async function compareLook({ cases, before, after, selector, publicProperties = [], pages = 4, progress = () => {} }) {
  const options = { selector, timing, publicProperties };
  const waiting = [...cases];
  const found = new Map();
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    await Promise.all(Array.from({ length: Math.min(pages, cases.length) }, async () => {
      const page = await browser.newPage();
      await page.route('**/*', route => route.abort());
      for (let item = waiting.shift(); item; item = waiting.shift()) {
        await open(page, item);
        await measure(page, item, before(item).join('\n'), options, true);
        const differences = await measure(page, item, after(item).join('\n'), options, false);
        for (const [element, property, was, is] of differences) {
          const key = JSON.stringify([element, property, was, is]);
          if (!found.has(key)) found.set(key, { element, property, was, is, cases: [] });
          found.get(key).cases.push(item.name);
        }
        progress(item);
      }
    }));
  } finally {
    await browser.close();
  }
  return [...found.values()];
}

// Colours, type and spacing first: sizes mostly follow from them.
const follows = /^(?:box|width|height|(?:block|inline)-size|(?:perspective|transform)-origin|inset.*|top|left|right|bottom)$/;
export function differenceReport(differences, total, limit = 25) {
  const lines = [...differences]
    .sort((a, b) => follows.test(a.property) - follows.test(b.property) || b.cases.length - a.cases.length)
    .map(({ element, property, was, is, cases }) =>
      `  ${element} { ${property}: ${was.slice(0, 80)} -> ${is.slice(0, 80)} } in ${cases.length} of ${total} cases, first ${cases[0]}`);
  return [...lines.slice(0, limit), ...(lines.length > limit ? [`  and ${lines.length - limit} more`] : [])].join('\n');
}
