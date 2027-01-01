import { languageNameIn } from '../js/language-names.js';
import { SITE_LANGUAGES } from './site-languages.mjs';

// Key each published playlist by its exact website language code. Keep all
// six slots in homepage order. Use '' until a video is published.
export const HOME_TUTORIALS = {
  en: {
    playlistId: 'PLJLFNLMnopck',
    videoIds: [
      'O38ZMtxA5Ic', // 01 Getting started
      'se9-GbtKniI', // 02 Connect with a QR code
      'uPVkLfXppJ0', // 03 View the access history
      '0GIxaQzpZl4', // 04 Open an entrance
      'MZ9O-hkC4og', // 05 Pair an RF remote
      'JfVlzPoA318', // 06 Opening method
    ],
  },
  he: {
    playlistId: 'PLWW_i-IkKDQg',
    videoIds: ['nbS8RYbvnkE', 'GqmUbazDe2A', 'CbbSuP6fQY4', 'h58B8JzSgg0', 'vQV_cf-rpF4', 'NG-fELK5jB0'],
  },
  ar: {
    playlistId: 'PLacz5w2BoXvw',
    videoIds: ['elVFIEH_MjY', 'lwZMGHBGQAk', 'WFmvLsjYuic', 'LmjgZNS3sDE', 'vo7A3wIKS_w', 'y-y6TrG2KFQ'],
  },
  fr: {
    playlistId: 'PLQRXv03XFrUk',
    videoIds: ['hYHFv5w0NPw', 'YnTTi1IGRhs', 'c_s8q9cI2OI', 'q_SR6AYB3Po', 'Khaj8gGNReM', 'Wr20Pv06k90'],
  },
  ja: {
    playlistId: 'PLaMWeIVloVvg',
    videoIds: ['EieurMGGAP4', 'tUrl-g0ilU8', 'yUMNEUJsYTA', 'Z29qK9F9LtY', 'y97sfUftdDM', 'S9Ep0JDMGl0'],
  },
};

const siteCodes = new Set(SITE_LANGUAGES.map(({ code }) => code));

function validateTutorials(tutorials) {
  const seen = new Set();
  for (const [code, series] of Object.entries(tutorials)) {
    if (!siteCodes.has(code)) throw Error(`Unknown tutorial language: ${code}`);
    const { playlistId, videoIds } = series;
    if (!Array.isArray(videoIds) || videoIds.length !== 6) throw Error(`Expected six homepage tutorials for ${code}`);
    if (playlistId !== '' && (typeof playlistId !== 'string' || !/^[A-Za-z0-9_-]{10,100}$/.test(playlistId))) {
      throw Error(`Invalid YouTube playlist ID for ${code}`);
    }
    for (const [index, id] of videoIds.entries()) {
      if (id === '') continue;
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(id)) {
        throw Error(`Invalid YouTube video ID for ${code} tutorial ${index + 1}`);
      }
      if (seen.has(id)) throw Error(`Duplicate YouTube tutorial for ${code} tutorial ${index + 1}`);
      seen.add(id);
    }
  }
}

// Run after localization. Each link uses the video and playlist of one
// language. Keep the translated placeholder when neither version is ready.
export function installHomeTutorials($, copy, locale, tutorials = HOME_TUTORIALS) {
  const cards = $('#tutorial-videos .tutorial-card');
  if (cards.length !== 6) throw Error('Expected six homepage tutorials');
  validateTutorials(tutorials);

  // The optional live catalog changes only the destination and language.
  // Keep the accessible playback label in the language of this page.
  $('#tutorial-videos').attr('data-play-label', `${copy.hero.media.play} · YouTube · ${languageNameIn(locale, locale)}`);
  const local = tutorials[locale];
  cards.each((index, node) => {
    const language = local?.playlistId && local.videoIds[index] ? locale : 'en';
    const series = tutorials[language];
    if (!series?.playlistId || !series.videoIds[index]) return;
    const card = $(node);
    const title = card.find('.tutorial-card__title').text();
    const link = $('<a>').attr({
      class: 'tutorial-card',
      href: `https://www.youtube.com/watch?v=${series.videoIds[index]}&list=${series.playlistId}`,
      hreflang: language,
      target: '_blank',
      rel: 'noopener noreferrer',
      'aria-label': `${title} · ${copy.hero.media.play} · YouTube · ${languageNameIn(locale, language)}`,
    });
    card.find('.tutorial-card__status').removeAttr('data-i18n').attr({ dir: 'ltr', lang: language })
      .text(`YouTube · ${language.toUpperCase()}`);
    card.replaceWith(link.append(card.contents()));
  });
}
