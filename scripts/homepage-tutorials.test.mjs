import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'cheerio';
import { SITE_LANGUAGES, RTL_LANGUAGES } from './site-languages.mjs';
import { loadHomeCopy, readHtmlTemplate, setBodyDirection } from './localized-builder-document.mjs';
import { applyHomepageCopy } from './localized-builder-content.mjs';
import { installHomeFeatureCards } from './homepage-feature-grid.mjs';
import { HOME_TUTORIALS, installHomeTutorials } from './homepage-tutorials.mjs';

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

test('all localized homepages link the six titles to distinct English videos in playlist order', () => {
  assert.equal(copies.en.productGuide.items[5], 'Opening method');
  assert.equal(copies.he.productGuide.items[5], 'שיטת פתיחה');
  for (const { code } of SITE_LANGUAGES) {
    const copy = copies[code];
    const section = render(code, sample);
    assert.equal(section.find('iframe, video, [src]').length, 0, code);
    const links = section.find('a.tutorial-card');
    assert.equal(links.length, 6, code);
    for (const [i, id] of sample.videoIds.entries()) {
      const link = links.eq(i);
      assert.equal(link.attr('href'), `https://www.youtube.com/watch?v=${id}&list=${sample.playlistId}`, code);
      assert.equal(link.attr('hreflang'), 'en');
      assert.equal(link.attr('target'), '_blank');
      assert.equal(link.attr('rel'), 'noopener noreferrer');
      assert.equal(link.find('.tutorial-card__number').text(), `0${i + 1}`);
      const title = link.find('.tutorial-card__title');
      assert.equal(title.attr('dir'), RTL_LANGUAGES.has(code) ? 'rtl' : 'ltr');
      assert.equal(title.text(), copy.productGuide.items[i], code);
      assert.ok(link.attr('aria-label').startsWith(title.text()));
      assert.ok(link.attr('aria-label').includes(copy.hero.media.play));
      assert.equal(link.find('.tutorial-card__status[dir=ltr]').text(), 'YouTube · EN');
    }
  }
});

test('configured videos need a playlist and missing slots keep their localized placeholder', () => {
  const { videoIds, playlistId } = HOME_TUTORIALS;
  const ready = playlistId ? videoIds.filter(Boolean) : [];
  const configured = render('en').find('a.tutorial-card');
  assert.deepEqual(configured.map((_, a) => new URL(a.attribs.href).searchParams.get('v')).get(), ready);
  assert.equal(render('en', { ...sample, playlistId: '' }).find('a').length, 0);
  const videos = [...sample.videoIds];
  videos[1] = '';
  const cards = render('he', { ...sample, videoIds: videos }).find('.tutorial-card');
  assert.equal(cards.filter('a').length, 5);
  assert.equal(cards.eq(1).find('.tutorial-card__status').text(), copies.he.productGuide.status);
  assert.ok(cards.eq(2).attr('href').includes(videos[2]));
});

test('invalid and duplicate tutorial targets fail the build', () => {
  const bad = id => ({ ...sample, videoIds: [id, ...sample.videoIds.slice(1)] });
  assert.throws(() => render('en', bad('invalid&v=x')), /video ID/);
  assert.throws(() => render('en', bad(sample.videoIds[1])), /Duplicate/);
  assert.throws(() => render('en', { ...sample, playlistId: 'bad?list=abc' }), /playlist ID/);
  assert.throws(() => render('en', { ...sample, videoIds: [] }), /six/);
});
