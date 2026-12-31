import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'cheerio';
import { languageNameIn } from '../js/language-names.js';
import { SITE_LANGUAGES, RTL_LANGUAGES } from './site-languages.mjs';
import { loadHomeCopy, readHtmlTemplate, setBodyDirection } from './localized-builder-document.mjs';
import { applyHomepageCopy } from './localized-builder-content.mjs';
import { installHomeFeatureCards } from './homepage-feature-grid.mjs';
import { HOME_TUTORIALS, installHomeTutorials } from './homepage-tutorials.mjs';
import { publishedEpisodes } from '../js/home-tutorials.js';

const template = await readHtmlTemplate('templates/index.template.html');
const copies = await loadHomeCopy(SITE_LANGUAGES);
const sample = {
  playlistId: 'PL_Test-WIFIGATE',
  videoIds: ['sample_01-A', 'sample_02-B', 'sample_03-C', 'sample_04-D', 'sample_05-E', 'sample_06-F'],
};

function render(locale, tutorials) {
  const $ = load(template);
  installHomeFeatureCards($);
  setBodyDirection($, locale);
  applyHomepageCopy($, copies[locale], locale);
  installHomeTutorials($, copies[locale], locale, tutorials);
  return $('#tutorial-videos');
}

function checkCards(section, code, tutorials, expectedLanguages) {
  const copy = copies[code];
  assert.equal(section.attr('data-play-label'), `${copy.hero.media.play} · YouTube · ${languageNameIn(code, code)}`);
  assert.equal(section.find('iframe, video, [src]').length, 0, code);
  const cards = section.find('.tutorial-card');
  assert.equal(cards.length, 6, code);
  for (const [i, language] of expectedLanguages.entries()) {
    const card = cards.eq(i);
    assert.equal(card.find('.tutorial-card__number').text(), `0${i + 1}`);
    const title = card.find('.tutorial-card__title');
    assert.equal(title.attr('dir'), RTL_LANGUAGES.has(code) ? 'rtl' : 'ltr');
    assert.equal(title.text(), copy.productGuide.items[i], code);
    const status = card.find('.tutorial-card__status');
    if (!language) {
      assert.ok(card.is('article'));
      assert.equal(card.attr('href'), undefined);
      assert.equal(status.text(), copy.productGuide.status);
      assert.equal(status.attr('data-i18n'), 'tutorials.status');
      continue;
    }
    const { playlistId, videoIds } = tutorials[language];
    assert.ok(card.is('a'));
    assert.equal(card.attr('href'), `https://www.youtube.com/watch?v=${videoIds[i]}&list=${playlistId}`, code);
    assert.equal(card.attr('hreflang'), language);
    assert.equal(card.attr('target'), '_blank');
    assert.equal(card.attr('rel'), 'noopener noreferrer');
    assert.equal(card.attr('aria-label'), `${title.text()} · ${copy.hero.media.play} · YouTube · ${languageNameIn(code, language)}`);
    assert.equal(status.attr('data-i18n'), undefined);
    assert.equal(status.attr('dir'), 'ltr');
    assert.equal(status.attr('lang'), language);
    assert.equal(status.text(), `YouTube · ${language.toUpperCase()}`);
  }
}

test('the live catalog fails closed on mismatched scripts, ambiguous episodes or invalid YouTube IDs', () => {
  const language = 'zh-Hant';
  const first = { language, episode: '01', videoId: sample.videoIds[0], playlistId: sample.playlistId };
  const last = { ...first, episode: '06', videoId: sample.videoIds[5] };
  const parse = (...items) => publishedEpisodes({language, items}, language);
  assert.equal(parse(last, first).get('06'), last);
  assert.equal(publishedEpisodes({ language: 'zh-Hans', items: [first] }, language), undefined);
  for (const change of [
    {language: 'zh-Hans'}, {language: 'zh-hant'}, {episode: 6}, {episode: '07'}, {episode: '01'},
    {videoId: first.videoId}, {videoId: 'invalid&v=x'}, {videoId: 12345678901},
    {playlistId: 'PL?list=test'}, {playlistId: 'PL_other_list'},
  ]) assert.equal(parse(first, {...last, ...change}), undefined);
  assert.equal(parse(null), undefined);
});

test('published tutorials match each homepage language and fall back to English per slot', () => {
  assert.equal(copies.en.productGuide.items[5], 'Opening method');
  assert.equal(copies.he.productGuide.items[5], 'שיטת פתיחה');
  assert.ok(HOME_TUTORIALS.en.playlistId);
  assert.equal(HOME_TUTORIALS.en.videoIds.filter(Boolean).length, 6);
  for (const { code } of SITE_LANGUAGES) {
    const expected = Array(6).fill('en');
    const local = HOME_TUTORIALS[code];
    if (local?.playlistId) {
      local.videoIds.forEach((id, i) => { if (id) expected[i] = code; });
    }
    checkCards(render(code), code, HOME_TUTORIALS, expected);
  }
});

test('every language can publish just tutorial 04 without changing the other five links', () => {
  const tutorials = { en: sample };
  for (const [index, { code }] of SITE_LANGUAGES.entries()) {
    if (code === 'en') continue;
    tutorials[code] = {
      playlistId: `PL_Local_${code}`,
      videoIds: ['', '', '', `locale_${String(index).padStart(2, '0')}-4`, '', ''],
    };
  }
  for (const { code } of SITE_LANGUAGES) {
    checkCards(render(code, tutorials), code, tutorials, ['en', 'en', 'en', code, 'en', 'en']);
  }
});

test('missing playlists and videos leave translated placeholders only where both versions are unavailable', () => {
  const tutorials = {
    en: { ...sample, videoIds: ['', '', ...sample.videoIds.slice(2)] },
    he: { playlistId: 'PL_Local_he', videoIds: ['sample_he-A', '', '', '', '', 'sample_he-F'] },
    fr: { playlistId: '', videoIds: ['', '', 'sample_fr-C', '', '', ''] },
  };
  checkCards(render('he', tutorials), 'he', tutorials, ['he', null, 'en', 'en', 'en', 'he']);
  for (const code of ['fr', 'ar']) {
    checkCards(render(code, tutorials), code, tutorials, [null, null, 'en', 'en', 'en', 'en']);
  }
  const noEnglish = { he: tutorials.he };
  checkCards(render('he', noEnglish), 'he', noEnglish, ['he', null, null, null, null, 'he']);
  assert.equal(render('en', { en: { ...sample, playlistId: '' } }).find('a').length, 0);
});

test('invalid or duplicate targets fail even in an unselected or unpublished translation', () => {
  const bad = id => ({ ...sample, videoIds: [id, ...sample.videoIds.slice(1)] });
  for (const id of ['invalid&v=x', 'short', 12345678901, null]) {
    assert.throws(() => render('en', { fr: { ...bad(id), playlistId: '' } }), /video ID/);
  }
  for (const playlistId of ['bad?list=abc', 'short', 12345678901]) {
    assert.throws(() => render('en', { en: { ...sample, playlistId } }), /playlist ID/);
  }
  assert.throws(() => render('en', { en: bad(sample.videoIds[1]) }), /Duplicate/);
  assert.throws(() => render('en', { en: sample, he: { ...sample, playlistId: 'PL_Local_he' } }), /Duplicate/);
  assert.throws(() => render('en', { en: { ...sample, videoIds: [] } }), /six/);
  assert.throws(() => render('en', { unknown: sample }), /language/);
});
