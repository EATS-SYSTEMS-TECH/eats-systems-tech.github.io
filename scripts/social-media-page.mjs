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
const profile = host => SOCIAL_PROFILES.find(url => new URL(url).hostname.replace(/^www\./, '') === host);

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

// The newer channels, a plain row below the map. The route keeps its four
// stops, and these reuse its translated "Follow on" text.
export const MORE_CHANNELS = Object.freeze([
  { key: 'tiktok', name: 'TikTok', href: profile('tiktok.com'),
    icon: '<path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>' },
  { key: 'threads', name: 'Threads', href: profile('threads.com'),
    icon: '<path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z"/>' },
  { key: 'x', name: 'X', href: profile('x.com'),
    icon: '<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>' },
]);
const ALL_CHANNELS = [...SOCIAL_CHANNELS, ...MORE_CHANNELS];

export function validateSocialMediaLocales(codes) {
  const problems = [];
  for (const code of codes) {
    const copy = COPY[code];
    if (!copy) { problems.push(`${code}: missing social media page copy`); continue; }
    if (Object.keys(copy).join() !== COPY_KEYS.join()) problems.push(`${code}: social media page copy must have the keys ${COPY_KEYS.join(', ')}`);
    for (const key of COPY_KEYS) if (typeof copy[key] !== 'string' || !copy[key].trim()) problems.push(`${code}: social media page copy ${key} is empty`);
    for (const key of ['follow', 'subscribe']) if (copy[key]?.split('{channel}').length !== 2) problems.push(`${code}: ${key} must name {channel} once`);
  }
  for (const channel of ALL_CHANNELS) if (!channel.href) problems.push(`${channel.name}: no profile address in SOCIAL_PROFILES`);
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
    '@type': 'ItemList', numberOfItems: ALL_CHANNELS.length,
    itemListElement: ALL_CHANNELS.map(({ key, name, href }) => ({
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
  const more = ({ key, name, href, icon }) => `
      <li><a href="${href}" data-channel="${key}" target="_blank" rel="me noopener noreferrer"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor">${icon}</svg><span>${line(copy.follow).replace('{channel}', `<bdi translate="no">${name}</bdi>`)}</span></a></li>`;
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
    <ul class="sm-more">${MORE_CHANNELS.map(more).join('')}
    </ul>
    <section class="sm-question"><div class="sm-question__inner">
      <p><strong>${line(copy.question)}</strong> <span>${line(copy.whatsapp)}</span></p>
      <a href="${WHATSAPP_URL}" target="_blank" rel="noopener noreferrer">${whatsappIcon}<span>${line(whatsappLabel)}</span>${arrow}</a>
    </div></section>
  `;
}
