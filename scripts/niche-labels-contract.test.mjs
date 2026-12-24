import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { load } from 'cheerio';
import { NICHE_CHROME } from './niche-content.mjs';
import { NICHE_DEFINITIONS, NICHE_PAGE_LOCALES, validateNichePageLocales } from './niche-pages/index.mjs';
import { shopHeaderCopy } from './shop-pages.mjs';
import { SITE_LANGUAGES } from './site-languages.mjs';

const frozen = JSON.parse(readFileSync(new URL('./niche-labels-contract.json', import.meta.url), 'utf8'));

test('every actual use-case locale label and its record ordering matches the complete baseline', () => {
  assert.equal(createHash('sha256').update(JSON.stringify(NICHE_CHROME)).digest('hex'), frozen.sha256);
  assert.deepEqual(Object.keys(NICHE_CHROME), frozen.locales);
  assert.deepEqual(Object.keys(NICHE_CHROME).sort(), SITE_LANGUAGES.map(locale => locale.code).sort());
  for (const [locale, labels] of Object.entries(NICHE_CHROME)) {
    assert.deepEqual(Object.keys(labels), frozen.fields, locale);
    assert.equal(Object.getPrototypeOf(labels), Object.prototype);
    for (const value of Object.values(labels)) assert.ok(typeof value === 'string' && value.length > 0, locale);
  }
  assert.equal(Object.getPrototypeOf(NICHE_CHROME), Object.prototype);
  assert.equal(Object.isFrozen(NICHE_CHROME), false);
});

test('the use-case pages carry the shop link and the cart in the page language', () => {
  for (const { code: locale } of SITE_LANGUAGES.filter(({ code }) => code !== 'en' && code !== 'he')) {
    const copy = shopHeaderCopy(locale);
    for (const { key } of NICHE_DEFINITIONS) {
      const $ = load(readFileSync(new URL(`../${locale.toLowerCase()}/${key}/index.html`, import.meta.url), 'utf8'));
      assert.equal($('#site-cart-title').text(), copy.cart[1], `${locale} ${key}`);
      assert.equal($('.nav__shop-link').text(), copy.shop, `${locale} ${key}`);
      assert.equal($('.site-cart__drawer').attr('lang'), undefined, `${locale} ${key}`);
    }
  }
});

test('a use-case page that drifts from the Hebrew fails the build', () => {
  const niche = NICHE_PAGE_LOCALES.fr.niches['roller-shutters'];
  const drifts = [
    [() => { niche.faq.pop(); }, /faq needs \d+ items/],
    [() => { delete niche.faq.find(({ note }) => note).note; }, /faq\[\d+\]\.note is missing/],
    [() => { niche.highlights[0].icon = 'other'; }, /highlights\[0\]\.icon must be/],
    [() => { niche.heroLead = ''; }, /heroLead is missing/],
  ];
  const original = structuredClone(niche);
  assert.deepEqual(validateNichePageLocales(['fr']), []);
  for (const [drift, message] of drifts) {
    drift();
    assert.match(validateNichePageLocales(['fr']).join('\n'), message);
    Object.assign(niche, structuredClone(original));
  }
  assert.deepEqual(validateNichePageLocales(['fr']), []);
});
