import { languageNameIn } from '../js/language-names.js';

// Published English videos in homepage order. Leave unpublished slots empty.
export const HOME_TUTORIALS = {
  playlistId: 'PLJLFNLMnopck',
  videoIds: [
    'O38ZMtxA5Ic', // 01 Getting started
    'se9-GbtKniI', // 02 Connect with a QR code
    'uPVkLfXppJ0', // 03 View the access history
    '0GIxaQzpZl4', // 04 Open an entrance
    'MZ9O-hkC4og', // 05 Pair an RF remote
    'JfVlzPoA318', // 06 Opening method
  ],
};

// Run after localization. Keep the template's translated placeholder until
// both IDs are available. Plain links load no third-party player on the site.
export function installHomeTutorials($, copy, locale, { playlistId, videoIds } = HOME_TUTORIALS) {
  const cards = $('#tutorial-videos .tutorial-card');
  if (cards.length !== 6 || videoIds.length !== cards.length) throw Error('Expected six homepage tutorials');
  if (playlistId !== '' && !/^[A-Za-z0-9_-]{10,100}$/.test(playlistId)) throw Error('Invalid YouTube playlist ID');
  const published = videoIds.filter(id => id !== '');
  if (published.some(id => !/^[A-Za-z0-9_-]{11}$/.test(id))) throw Error('Invalid YouTube video ID');
  if (new Set(published).size !== published.length) throw Error('Duplicate YouTube tutorial');
  if (!playlistId) return;

  cards.each((index, node) => {
    const videoId = videoIds[index];
    if (!videoId) return;
    const card = $(node);
    const title = card.find('.tutorial-card__title').text();
    const link = $('<a>').attr({
      class: 'tutorial-card',
      href: `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`,
      hreflang: 'en',
      target: '_blank',
      rel: 'noopener noreferrer',
      'aria-label': `${title} · ${copy.hero.media.play} · YouTube · ${languageNameIn(locale, 'en')}`,
    });
    card.find('.tutorial-card__status').removeAttr('data-i18n').attr({ dir: 'ltr', lang: 'en' })
      .text('YouTube · EN');
    card.replaceWith(link.append(card.contents()));
  });
}
