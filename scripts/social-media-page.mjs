// The social media page (/social-media/, owner request 22 December 2026).
// The channels are new, so the footer icons of Facebook, YouTube, LinkedIn and
// Instagram lead here first: a town map whose route passes the four channels
// on the way to the WIFIGATE gate. The icon's #hash puts its channel first
// (js/social-media-page.js). WhatsApp stays a direct link everywhere, and the
// structured data keeps naming the profiles themselves (SOCIAL_PROFILES).
import { readFileSync } from 'node:fs';
import { SOCIAL_PROFILES, WHATSAPP_URL } from './seo.mjs';

export const SOCIAL_MEDIA_PAGE_KEY = 'social-media';
const COPY = JSON.parse(readFileSync(new URL('./social-media-copy.json', import.meta.url), 'utf8'));
const COPY_KEYS = Object.keys(COPY.en);
const profile = host => SOCIAL_PROFILES.find(url => new URL(url).hostname === `www.${host}`);

// The order of the stops along the route when no icon was pressed.
export const SOCIAL_CHANNELS = Object.freeze([
  { key: 'instagram', name: 'Instagram', href: profile('instagram.com'), action: 'follow', stroke: true,
    icon: '<rect rx="5" height="18" width="18" y="3" x="3"/><circle r="4" cy="12" cx="12"/><circle stroke="none" fill="#fff" r="1" cy="6.5" cx="17.5"/>' },
  { key: 'facebook', name: 'Facebook', href: profile('facebook.com'), action: 'follow',
    icon: '<path d="M14 8h3V4h-3c-3.3 0-5 2-5 5v2H6v4h3v7h4v-7h3l1-4h-4V9c0-.7.3-1 1-1Z"/>' },
  { key: 'youtube', name: 'YouTube', href: profile('youtube.com'), action: 'subscribe',
    icon: '<path d="M21.6 7.2a3 3 0 0 0-2.1-2.1C17.6 4.6 12 4.6 12 4.6s-5.6 0-7.5.5a3 3 0 0 0-2.1 2.1C2 9.1 2 12 2 12s0 2.9.4 4.8a3 3 0 0 0 2.1 2.1c1.9.5 7.5.5 7.5.5s5.6 0 7.5-.5a3 3 0 0 0 2.1-2.1c.4-1.9.4-4.8.4-4.8s0-2.9-.4-4.8ZM10 15.4V8.6l6 3.4-6 3.4Z"/>' },
  { key: 'linkedin', name: 'LinkedIn', href: profile('linkedin.com'), action: 'follow',
    icon: '<path d="M6.9 8.8H3.1V21h3.8V8.8ZM5 3a2.2 2.2 0 1 0 0 4.4A2.2 2.2 0 0 0 5 3Zm16 10.9c0-3.3-1.8-5.4-4.6-5.4-1.7 0-2.8.9-3.3 1.8V8.8H9.5V21h3.8v-6.1c0-1.6.3-3.1 2.2-3.1 1.9 0 1.9 1.8 1.9 3.2v6H21v-7.1Z"/>' },
]);

export function validateSocialMediaLocales(codes) {
  const problems = [];
  for (const code of codes) {
    const copy = COPY[code];
    if (!copy) { problems.push(`${code}: missing social media page copy`); continue; }
    if (Object.keys(copy).join() !== COPY_KEYS.join()) problems.push(`${code}: social media page copy must have the keys ${COPY_KEYS.join(', ')}`);
    for (const key of COPY_KEYS) if (typeof copy[key] !== 'string' || !copy[key].trim()) problems.push(`${code}: social media page copy ${key} is empty`);
    for (const key of ['follow', 'subscribe']) if (copy[key]?.split('{channel}').length !== 2) problems.push(`${code}: ${key} must name {channel} once`);
  }
  for (const channel of SOCIAL_CHANNELS) if (!channel.href) problems.push(`${channel.name}: no profile address in SOCIAL_PROFILES`);
  return problems;
}
export function getSocialMediaPageContent(locale) {
  const copy = COPY[locale];
  if (!copy) throw Error(`Missing social media page copy for ${locale}`);
  return copy;
}

const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Keep each translated headline in the clearing above the first stop.
const HEADLINE_SCALE = { es: .82, fr: .75, de: .69, nl: .9, it: .89, pt: .79, 'pt-BR': .79, pl: .84, no: .9, cs: .89,
  ru: .68, uk: .66, tr: .64, hi: .88, bn: .67, mr: .78, te: .56, ja: .67, ko: .68, da: .72, sv: .92, el: .74, ro: .73,
  hr: .84, fi: .71, bg: .6, sr: .61, sk: .89, sl: .79, id: .82, vi: .66, ms: .66, fil: .65, hu: .83 };

// This list has no fixed order. A link from the footer moves one profile first.
export function socialMediaList(content) {
  return {
    '@type': 'ItemList', numberOfItems: SOCIAL_CHANNELS.length,
    itemListElement: SOCIAL_CHANNELS.map(({ key, name, href }) => ({
      '@type': 'WebPage', name, url: href, description: content[key],
    })),
  };
}

const artwork = file => readFileSync(new URL('../templates/partials/' + file, import.meta.url), 'utf8').trim();
const gate = artwork('social-gate.svg');
const streets = artwork('social-streets.html');
const arrow = '<svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M19 19 5 5M5 17V5h12"/></svg>';
const attribute = value => escape(value).replace(/"/g, '&quot;');

export function renderSocialMediaMain(locale, { assetPrefix, script, homePath, homeLabel, whatsappLabel, whatsappIcon, text }) {
  const copy = getSocialMediaPageContent(locale), line = value => escape(text(value));
  const stop = ({ key, name, href, action, icon, stroke }) => `
          <li class="sm-stop" data-channel="${key}"><a href="${href}" target="_blank" rel="me noopener noreferrer">
            <svg class="sm-pin" viewBox="0 0 76 96" aria-hidden="true" focusable="false">
              <path d="M38 92C32 82 3 63 3 38a35 35 0 0 1 70 0c0 25-29 44-35 54Z" fill="currentColor" stroke="white" stroke-width="4.5" stroke-linejoin="round"/>
              <g transform="translate(18.8 18.8) scale(1.6)" ${stroke ? 'fill="none" stroke="#fff" stroke-width="2"' : 'fill="#fff"'}>${icon}</g>
            </svg>
            <span class="sm-caption">
              <strong class="sm-stop__name"><bdi translate="no">${name}</bdi></strong>
              <span class="sm-stop__text">${line(copy[key])}</span>
              <span class="sm-stop__button"><span>${line(copy[action]).replace('{channel}', `<bdi translate="no">${name}</bdi>`)}</span>${arrow}</span>
            </span>
          </a></li>`;
  return `
    <section class="sm-town" aria-labelledby="sm-title">
      <div class="sm-stage">
        <div class="sm-map" aria-hidden="true">
          <img src="${assetPrefix}assets/img/social-neighborhood.webp" alt="" width="1586" height="992" decoding="async" fetchpriority="high">
          ${streets}
        </div>
        <div class="sm-copy" style="--sm-scale:${HEADLINE_SCALE[locale] ?? 1}">
          <p class="sm-eyebrow"><bdi translate="no"><b>WIFIGATE</b> Social Media</bdi></p>
          <h1 id="sm-title">${line(copy.h1a)}<br><span>${line(copy.h1b)}</span></h1>
          <p class="sm-lead">${line(copy.lead)}</p>
        </div>
        <button type="button" class="sm-motion" aria-label="${attribute(copy.pause)}" aria-pressed="false" data-pause="${attribute(copy.pause)}" data-resume="${attribute(copy.resume)}">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/><path d="M6 3 21 12 6 21Z"/></svg>
        </button>
        <a class="sm-gate" href="${homePath}" aria-label="${attribute(homeLabel)}">${gate}</a>
        <div class="sm-route">
          <div class="sm-origin"><p class="sm-here">${line(copy.here)}</p></div>
          <ol class="sm-stops">${SOCIAL_CHANNELS.map(stop).join('')}
          </ol>
          <script src="${script}"></script>
        </div>
      </div>
    </section>
    <section class="sm-question"><div class="sm-question__inner">
      <p><strong>${line(copy.question)}</strong> <span>${line(copy.whatsapp)}</span></p>
      <a href="${WHATSAPP_URL}" target="_blank" rel="noopener noreferrer">${whatsappIcon}<span>${line(whatsappLabel)}</span>${arrow}</a>
    </div></section>
  `;
}
