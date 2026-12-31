import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as cheerio from 'cheerio';
import { repoRoot, defaultLocale, siteOrigin, nowDate, changedFiles, COOKIE_CONSENT_VERSION, getBundle, getNestedValue, loadHomeCopy, readWindowGlobal, readHtmlTemplate, buildPagePath, buildPageUrl, buildOutputFilePath, buildAssetPrefix, rewriteStaticAssets, removeScripts, appendScripts, alternatesFor, applyDataI18nTranslations, setBodyDirection, updateFooterStaticUi, rewriteFooterLegalLinks, updateAccessibilityMarkup, insertPageDataScript, formatTextForLocaleDirection, isRtl, serialize } from './localized-builder-document.mjs';
import { getNichePageContent, getNicheChrome, buildNicheContext, applyHomepageCopy, updateHomeStaticUi, updateHomeWhereLinks, fillUseCaseBody, fillLandingSections, installUseCaseShopLink, installHighlightNote } from './localized-builder-content.mjs';
import { SITE_LANGUAGES } from './site-languages.mjs';
import { LOCAL_CURRENCY, VISIBLE_CURRENCIES, defaultPricingCurrency } from './pricing-currencies.mjs';
import { NICHE_DEFINITIONS, validateNichePageLocales } from './niche-pages/index.mjs';
import { LANDING_PAGES, LANDING_PAGE_LOCALES, validateLandingPageLocales } from './landing-pages/index.mjs';
import { AUTO_OPEN_PAGE_KEY, getAutoOpenPageContent, validateAutoOpenPageLocales } from './auto-open-page.mjs';
import { FEATURE_PAGES, featureCardPages, getFeaturePageContent, validateFeaturePageLocales } from './feature-pages.mjs';
import { installSecurityProof, securityProofCopy, SECURITY_PROOF_PAGE_KEY } from './security-proof.mjs';
import { HOST_PAGE_KEY, MANAGER_PAGE_KEY, getHostPageContent, installHostDetailShells, installManagerHierarchy, installManagerCalculator, installSubscriptionFlow, installAudienceList, appendHostMarketingDetails, installSpotlights } from './host-marketing-page.mjs';
import { installHomeFeatureCards, installFeatureArrows } from './homepage-feature-grid.mjs';
import { installHomeTutorials } from './homepage-tutorials.mjs';
import { LEGAL_PAGES, legalBundles, renderLegalMain } from './legal/legal-pages.mjs';
import { wifigateLinkLocales, invitationCopyErrors } from './wifigate-link-locales.mjs';
import { SHOP_PAGE_KEYS, RETIRED_SHOP_PAGES, SHOP_ORDER_PAGE_KEY, getShopPageContent, getShopOrderPageContent, businessArtworkTag, shopHeaderCopy, validateShopLocales, validateShopOrderLocales } from './shop-pages.mjs';
import { BRAND_ID, ORGANIZATION_ID, SHARE_IMAGE, setPageMeta, webPageNode, breadcrumbNode, faqNode } from './seo.mjs';
import { readSceneManifest, applyHomeSceneMedia, applyNicheSceneMedia } from './scene-media.mjs';
import { readLineHeroFrames } from './line-hero-frames.mjs';
import { applyLineHero } from './line-hero.mjs';
import { rewriteNicheHomeAnchors } from "./niche-links.mjs";
import { circularNiches, setNichePager, installUseCasePagerShells } from "./niche-navigation.mjs";
import { publishNicheVariant } from "./niche-publication.mjs";
import { buildRedirectPage } from "./redirect-page.mjs";
import { isPageHidden } from "../js/hidden-pages.js";
import { SOCIAL_MEDIA_PAGE_KEY, getSocialMediaPageContent, renderSocialMediaMain, socialMediaList, validateSocialMediaLocales } from './social-media-page.mjs';
import { previousSitemapDates, sitemapDocument } from "./sitemap.mjs";
import { buildLlmsTxt } from './llms-txt.mjs';
import { buildNotFoundPage } from './not-found-page.mjs';
import { buildLoginPages } from './login-pages.mjs';
import { accessibilityComponents, accessibilityStatementLabel, accessibilityStatementPath } from './lib/accessibility-components.mjs';

// The CLI coordinates immutable content renderers; it never publishes a website.
const template = name => path.join(repoRoot, 'templates', `${name}.template.html`);
const nicheTemplatePath = template('niche');
const guestInvitesTemplatePath = template('guest-invites-api');
const guestInvitesPageKey = HOST_PAGE_KEY;
const nicheRuntimeScriptsToAdd = ['/js/language-selector.js?v=20261109flags1'];
const hostPageCopyCache = new Map();

// Metadata remains delegated to the existing canonical graph implementation.
function setHomeMeta($, locale, localeOptions, copy) {
  const home = getNichePageContent(locale).home, url = buildPageUrl(locale);
  const keywords = home.keywords || getNichePageContent('en').home.keywords;
  $("meta[name='keywords']").remove();
  if (keywords) $('head').append(`\n  <meta name="keywords" content="${keywords}" />`);
  setPageMeta($, { locale, url, title: home.seoTitle, description: home.seoDescription, alternates: alternatesFor(localeOptions, 'home'), image: SHARE_IMAGE,
    brand: { description: home.seoDescription, slogan: copy.footer.tagline },
    graph: [webPageNode({ url, title: home.seoTitle, description: home.seoDescription, locale, image: SHARE_IMAGE }), faqNode(url, locale, copy.faq.items)] });
}
function setLegalMeta($, locale, key, localeOptions, bundle) {
  const metadata = bundle.legal?.metaTags || {}, title = metadata.title || 'WIFIGATE', description = metadata.description || '', url = buildPageUrl(locale, key);
  setPageMeta($, { locale, url, title, description, robots: 'index, follow',
    alternates: ['en', 'he'].includes(locale) ? alternatesFor(localeOptions.filter(item => ['en', 'he'].includes(item.code)), key) : [],
    ogType: 'article', image: SHARE_IMAGE, graph: [webPageNode({ type: 'WebPage', url, title, description, locale })] });
}
function setUseCaseMeta($, { pageKey, content, chrome, image: pageImage, locale, localeOptions, published, modified, about, mentions, service }) {
  const url = buildPageUrl(locale, pageKey), image = { url: `${siteOrigin}/${pageImage.og}`, width: pageImage.ogWidth || 1200, height: pageImage.ogHeight || 630, alt: content.imageAlt };
  const breadcrumb = breadcrumbNode(url, [{ name: chrome.homeLabel, url: buildPageUrl(locale) }, { name: content.label, url }]);
  setPageMeta($, { locale, url, title: content.seoTitle, description: content.seoDescription, alternates: alternatesFor(localeOptions, pageKey), ogType: 'article', published, modified, image,
    graph: [webPageNode({ url, title: content.seoTitle, description: content.seoDescription, locale, image, breadcrumbId: breadcrumb['@id'], about, mentions, datePublished: published, dateModified: modified }), breadcrumb,
      ...(content.faq.length ? [faqNode(url, locale, content.faq)] : []), ...(service ? [service] : [])] });
}

// Preserve ordered link mutations and their failure boundaries for existing copy.
function rewriteLegalInternalLinks($, locale, pageKey) {
  const home = buildPagePath(locale, 'home');
  $("a[href='../index.html']").attr('href', home);
  rewriteNicheHomeAnchors($, home);
  rewriteFooterLegalLinks($, locale);
  for (const key of ['terms-and-conditions', 'privacy-policy', 'cookies']) $(`a[href='../${key}/']`).attr('href', buildPagePath(locale, key));
  $('.btn.btn--ghost').each((_, node) => { if ($(node).attr('href') === '../index.html') $(node).attr('href', buildPagePath(locale, 'home')); });
}
function rewriteNicheInternalLinks($, locale) {
  const home = buildPagePath(locale, 'home');
  rewriteNicheHomeAnchors($, home);
  rewriteFooterLegalLinks($, locale);
  const host = buildPagePath(locale, HOST_PAGE_KEY), automation = buildPagePath(locale, 'automation');
  $('a[href]').each((_, node) => {
    const link = $(node), href = link.attr('href');
    if (href !== automation && href !== host) return;
    if (!isPageHidden(HOST_PAGE_KEY)) { link.attr('href', host); return; }
    // While the WIFIGATE Host page is hidden, a button to it goes and a text link keeps only its words.
    if (link.is('.btn')) link.remove(); else link.replaceWith(link.contents());
  });
}
// While the WIFIGATE Host page is hidden, the homepage shows WIFIGATE Manager
// alone (owner request, 3 December 2026): the Host plan card goes in every
// language and the plans list switches to its single-plan layout.
function hideHomeHostPlan($) {
  $('.business-plan--host, .guest-invites__cta').remove();
  $('.business-plans').addClass('business-plans--single');
}
function getCircularAdjacentNiches(currentKey) {
  return circularNiches(NICHE_DEFINITIONS, currentKey);
}
function setUseCaseNavigation($, { chrome, content }) {
  $('#niche-breadcrumb-home').text(chrome.homeLabel);
  $('#niche-breadcrumb-current').text(content.label);
}
function updateNicheStaticUi($, ctx, niche, locale, accessibilityBundle) {
  const { chrome, content } = ctx;
  const localeNicheContent = getNichePageContent(locale), defaultNicheContent = getNichePageContent(defaultLocale);
  fillUseCaseBody($, { chrome, content, image: niche.image, locale, pageKey: niche.key, accessibilityBundle, benefitArt: true });
  setUseCaseNavigation($, { chrome, content });
  setNichePager($, getCircularAdjacentNiches(niche.key), { localeNicheContent, defaultNicheContent, locale, buildPagePath });
}
function prepareUseCaseShell($, locale, pageKey, bodyClass = '') {
  setBodyDirection($, locale);
  if (bodyClass) $('body').addClass(bodyClass);
  rewriteStaticAssets($, locale, pageKey);
  appendScripts($, nicheRuntimeScriptsToAdd, "script[src*='js/accessibility.js']", locale, pageKey);
  installUseCasePagerShells($);
}

// Writes retain LF-equivalence, changed-path evidence and bounded Windows retries.
async function writeOutputFile(filePath, content) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const old = await fs.readFile(filePath, 'utf8').catch(() => null);
  if (old !== null && old.replace(/\r\n/g, '\n') === content.replace(/\r\n/g, '\n')) return;
  changedFiles.add(path.resolve(filePath));
  for (let attempt = 0; attempt < 5; attempt++) {
    try { await fs.writeFile(filePath, content, 'utf8'); return; }
    catch (error) {
      if (attempt === 4 || !['EACCES', 'EBUSY', 'EPERM', 'UNKNOWN'].includes(error?.code)) throw error;
      await new Promise(resolve => setTimeout(resolve, 100 * 2 ** attempt));
    }
  }
}
async function readPreviousLastmods() {
  const previous = await fs.readFile(path.join(repoRoot, 'sitemap.xml'), 'utf8').catch(() => '');
  return previousSitemapDates(previous);
}
function buildSitemap(urlEntries, previousLastmods) {
  return sitemapDocument(urlEntries, previousLastmods, { repoRoot, changedFiles, nowDate });
}

async function versionedPageAsset(file) {
  const content = await fs.readFile(path.join(repoRoot, file), 'utf8');
  return `${file}?v=${createHash('sha256').update(content.replace(/\r\n/g, '\n')).digest('hex').slice(0, 12)}`;
}

// Home translations run after their feature shells and before scene/SEO assembly.
async function buildHomePages(homeData) {
  const source = await readHtmlTemplate(template('index')), entries = [];
  const stylesheet = await versionedPageAsset('css/home-en.css');
  const tutorialScript = await versionedPageAsset('js/home-tutorials.js');
  for (const { code: locale } of homeData.localeOptions) {
    const $ = cheerio.load(source, { decodeEntities: false }), copy = homeData.homepageCopies[locale];
    $('head > link[href*="css/home-en.css"]').attr('href', stylesheet);
    installHomeFeatureCards($);
    setBodyDirection($, locale); rewriteStaticAssets($, locale, 'home');
    removeScripts($, ['js/language-selector.js']); appendScripts($, nicheRuntimeScriptsToAdd, "script[src*='js/main.js']", locale, 'home');
    updateFooterStaticUi($, locale, copy.footer); updateHomeStaticUi($, copy, getBundle(homeData.accessibilityCopy, locale), locale);
    rewriteFooterLegalLinks($, locale); updateHomeWhereLinks($, locale); applyHomepageCopy($, copy, locale);
    installHomeTutorials($, copy, locale);
    $('body').append($('<script>').attr({ type: 'module', src: buildAssetPrefix(locale, 'home') + tutorialScript }));
    // Each feature card links to its own page through its small arrow only.
    installFeatureArrows($, { pages: Object.fromEntries(Object.entries(featureCardPages(AUTO_OPEN_PAGE_KEY)).map(([card, key]) => [card, buildPagePath(locale, key)])) });
    applyHomeSceneMedia($, { scene: homeData.sceneMedia.get('homepage-montage'), assetPrefix: buildAssetPrefix(locale, 'home'), copy: copy.hero.media });
    if (isPageHidden(guestInvitesPageKey)) hideHomeHostPlan($);
    else $('.guest-invites__cta, .business-plan--host .business-plan__media').attr('href', buildPagePath(locale, guestInvitesPageKey));
    $('.business-plan__cta, .business-plan--manager .business-plan__media').attr('href', buildPagePath(locale, MANAGER_PAGE_KEY));
    for (const id of ['host', 'manager']) {
      $(`.business-plan--${id} .business-plan__art-tag`).text(businessArtworkTag(locale, id));
    }
    const main = $('#main-content');
    for (const id of ['home', 'advantages', 'private-access', 'where', 'guest-invites-api', 'tutorials', 'one-tap-invite', 'wifi-gate-faq', 'why-wifigate', 'system-overview', 'contact']) {
      const section = main.children('#' + id); if (section.length) main.append(section);
    }
    setHomeMeta($, locale, homeData.localeOptions, copy);
    insertPageDataScript($, 'hero-locale-data', { media: copy.hero.media }, "script[src*='js/main.js']");
    await writeOutputFile(buildOutputFilePath(locale), serialize($, homeData, locale));
    entries.push({ loc: buildPageUrl(locale), changefreq: 'monthly', priority: '1.0' });
  }
  return entries;
}

// Legal bodies retain the explicit English governing-language presentation.
function applyLegalContentLanguage($, bundle, locale) {
  const legal = bundle.legal || {}, note = $('[data-i18n="legal.hero.languageNote"]');
  if (!legal.hero?.languageNote) note.remove(); else note.attr('lang', locale).attr('role', 'note');
  if (legal.contentLang !== 'en') return;
  $('[data-i18n^="legal.s."], [data-i18n^="legal.company."], [data-i18n="legal.contents"], [data-i18n^="legal.hero."]').each((_, node) => {
    const key = $(node).attr('data-i18n');
    if (['legal.hero.languageNote', 'legal.hero.eyebrow'].includes(key)) return;
    const value = getNestedValue(bundle, key);
    if (typeof value === 'string') $(node).attr('lang', 'en').attr('dir', 'ltr').text(value);
  });
  $('.legal-card .legal-company, .legal-card .legal-toc, .legal-card .legal-section').attr('lang', 'en').attr('dir', 'ltr');
}
// Keep a numeric label's digits and trailing period in their written order in RTL.
function alignLegalNumberedLabels($) {
  $('.legal-section__title, .legal-toc a[data-i18n^="legal.s."]').each((_, element) => {
    const heading = $(element), first = heading.contents().first()[0];
    if (first?.type !== 'text') return;
    const match = /^(\d+\.)\s+/u.exec(first.data);
    if (!match) return;
    first.data = first.data.slice(match[0].length);
    const label = $('<span class="legal-section__label"></span>').append(heading.contents());
    const number = $('<bdi class="legal-section__number" dir="ltr"></bdi>')
      .append($('<span></span>').text(match[1].slice(0, -1)), $('<span></span>').text('.'));
    heading.append(number, ' ', label);
  });
}
async function buildLegalPages(homeData, legalCollections) {
  const shell = await readHtmlTemplate(template('legal'));
  for (const key of LEGAL_PAGES) {
    const markup = shell.replace('  <main class="legal-main" id="main-content"></main>', renderLegalMain(key));
    for (const { code: locale } of homeData.localeOptions) {
      const $ = cheerio.load(markup, { decodeEntities: false }), bundle = legalCollections[key][locale];
      // The skip link's target takes focus (the frozen legal body stays as approved).
      $('#main-content').attr('tabindex', '-1');
      setBodyDirection($, locale); rewriteStaticAssets($, locale, key); appendScripts($, nicheRuntimeScriptsToAdd, "script[src*='js/legal-page.js']", locale, key);
      applyDataI18nTranslations($, bundle, locale); applyLegalContentLanguage($, bundle, locale); alignLegalNumberedLabels($);
      updateFooterStaticUi($, locale, homeData.homepageCopies[locale].footer); updateAccessibilityMarkup($, getBundle(homeData.accessibilityCopy, locale), locale);
      rewriteLegalInternalLinks($, locale, key); setLegalMeta($, locale, key, homeData.localeOptions, bundle);
      await writeOutputFile(buildOutputFilePath(locale, key), serialize($, homeData, locale, key));
    }
  }
  return LEGAL_PAGES.flatMap(key => homeData.localeOptions.map(({ code }) => ({ loc: buildPageUrl(code, key), changefreq: 'yearly', priority: '0.3' })));
}

async function buildContactPages(homeData) {
  const key = 'contact-us', source = await readHtmlTemplate(template(key)), entries = [];
  for (const { code: locale } of homeData.localeOptions) {
    const $ = cheerio.load(source, { decodeEntities: false });
    const { contact, footer, navigation } = homeData.homepageCopies[locale];
    setBodyDirection($, locale); rewriteStaticAssets($, locale, key);
    updateAccessibilityMarkup($, getBundle(homeData.accessibilityCopy, locale), locale);
    $('#contact-page-title').text(navigation.contact);
    $('.contact-page__subtitle').text(contact.subtitle);
    $('.contact-cards').attr('aria-label', navigation.contact);
    $('.contact-card__title').each((index, node) => $(node).text([contact.distributorTitle, contact.supportTitle, contact.interestTitle][index]));
    $('.contact-card__description').each((index, node) => $(node).text([contact.distributorText, contact.supportText, contact.interestText][index]));
    $('.contact-card__action--gray').text(contact.distributorButton);
    const legal = $('.contact-page__legal').attr('aria-label', footer.legalTitle);
    const legalLinks = [['terms-and-conditions', footer.terms], ['privacy-policy', footer.privacy], ['cookies', footer.cookies], ['accessibility', accessibilityStatementLabel(locale)]];
    legal.children('a').each((index, node) => {
      const [destination, label] = legalLinks[index];
      $(node).attr('href', buildPagePath(locale, destination)).text(label);
    });
    $('.contact-page__brand').attr({ href: buildPagePath(locale, 'home'), 'aria-label': `WIFIGATE · ${getNicheChrome(locale).homeLabel}` });
    const url = buildPageUrl(locale, key), title = navigation.contact + ' | WIFIGATE';
    const description = contact.subtitle.replace(/\n/g, ' ');
    setPageMeta($, { locale, url, title, description, alternates: alternatesFor(homeData.localeOptions, key), image: SHARE_IMAGE,
      graph: [webPageNode({ type: 'ContactPage', url, title, description, locale })] });
    await writeOutputFile(buildOutputFilePath(locale, key), serialize($, homeData, locale, key));
    entries.push({ loc: url, changefreq: 'yearly', priority: '0.5' });
  }
  return entries;
}

// The footer's channel icons lead to this page; it links to the profiles.
async function buildSocialMediaPages(homeData) {
  const key = SOCIAL_MEDIA_PAGE_KEY, source = await readHtmlTemplate(template(key)), entries = [];
  const [stylesheet, script] = await Promise.all(['css/social-media.css', 'js/social-media-page.js'].map(versionedPageAsset));
  for (const { code: locale } of homeData.localeOptions) {
    const $ = cheerio.load(source, { decodeEntities: false }), content = getSocialMediaPageContent(locale), assetPrefix = buildAssetPrefix(locale, key);
    const { contact, footer } = homeData.homepageCopies[locale];
    $('head > link[href*="css/social-media.css"]').attr('href', `../${stylesheet}`);
    const fonts = ['dm-sans-latin-wght-normal'];
    if (locale === 'he') fonts.push('heebo-hebrew-wght-normal');
    for (const font of fonts) {
      $('head > link[href*="css/fonts.css"]').before(`<link rel="preload" href="../assets/fonts/${font}.woff2" as="font" type="font/woff2" crossorigin>\n  `);
    }
    const homeLabel = getNicheChrome(locale).homeLabel;
    $('.sm').html(renderSocialMediaMain(locale, {
      assetPrefix, script: assetPrefix + script,
      whatsappLabel: contact.whatsappButton, whatsappIcon: $('.site-footer__social-link[aria-label="WhatsApp"]').html(),
      text: value => formatTextForLocaleDirection(value, locale),
    }));
    setBodyDirection($, locale); rewriteStaticAssets($, locale, key);
    updateFooterStaticUi($, locale, footer); updateAccessibilityMarkup($, getBundle(homeData.accessibilityCopy, locale), locale); rewriteFooterLegalLinks($, locale);
    const url = buildPageUrl(locale, key), title = content.seoTitle, description = content.seoDescription;
    setPageMeta($, { locale, url, title, description, alternates: alternatesFor(homeData.localeOptions, key), image: SHARE_IMAGE,
      graph: [{ ...webPageNode({ type: 'CollectionPage', url, title, description, locale, breadcrumbId: url + '#breadcrumb' }),
        mainEntity: socialMediaList(content) },
        breadcrumbNode(url, [{ name: homeLabel, url: buildPageUrl(locale) }, { name: 'WIFIGATE Social Media', url }])] });
    await writeOutputFile(buildOutputFilePath(locale, key), serialize($, homeData, locale, key));
    entries.push({ loc: url, changefreq: 'monthly', priority: '0.5' });
  }
  return entries;
}

// Utilities keep their existing copy JSON, metadata and exclusion from sitemap.
async function buildUtilityPages(homeData) {
  const source = await readHtmlTemplate(template('wifigate-link'));
  for (const { code: locale } of homeData.localeOptions) {
    const copy = wifigateLinkLocales[locale];
    const copyError = copy?.copyError ?? invitationCopyErrors[locale];
    if (!copy || !copyError) throw Error(`Missing invitation page copy for ${locale}`);
    for (const key of ['wifigate-link', 'wifigate-api']) {
      const $ = cheerio.load(source, { decodeEntities: false });
      setBodyDirection($, locale); rewriteStaticAssets($, locale, key);
      for (const [selector, value] of [['#page-title', copy.heading], ['#status', copy.statusOpening], ['#open-app', copy.openButton], ['#copy-link', copy.copyButton]]) $(selector).text(value);
      updateAccessibilityMarkup($, getBundle(homeData.accessibilityCopy, locale), locale);
      $('#accessibility-statement-link').attr('href', accessibilityStatementPath(locale)).text(accessibilityStatementLabel(locale));
      $('#wifigate-link-copy').text(JSON.stringify({ headingFallback: copy.headingFallback || copy.openButton, headingMissing: copy.headingMissing || copy.openButton, statusMissing: copy.statusMissing, statusFallback: copy.statusFallback, copyButton: copy.copyButton, copiedButton: copy.copiedButton, copyError }));
      const url = buildPageUrl(locale, key), title = copy.socialTitle || copy.pageTitle;
      setPageMeta($, { locale, url, title, description: copy.description, robots: 'noindex, follow', image: SHARE_IMAGE, graph: [webPageNode({ url, title, description: copy.description, locale })] });
      await writeOutputFile(buildOutputFilePath(locale, key), serialize($, homeData, locale, key));
    }
  }
  return [];
}

// Canonical niche publication awaits each alias before the next locale begins.
async function buildNichePages(homeData) {
  const source = await readHtmlTemplate(nicheTemplatePath), entries = [];
  for (const niche of NICHE_DEFINITIONS) for (const { code: locale } of homeData.localeOptions) {
    const ctx = buildNicheContext(homeData, niche, locale), accessibilityBundle = getBundle(homeData.accessibilityCopy, locale);
    const $ = cheerio.load(source, { decodeEntities: false });
    prepareUseCaseShell($, locale, niche.key); updateNicheStaticUi($, ctx, niche, locale, accessibilityBundle);
    applyNicheSceneMedia($, { scene: homeData.sceneMedia.get(niche.key === 'electric-gates' ? 'electric-gates-barrier' : niche.key), assetPrefix: buildAssetPrefix(locale, niche.key), copy: homeData.homepageCopies[locale].hero.media });
    // The hero offers talk to us and the shop; the shop label is the shop button of the WIFIGATE Host page.
    installUseCaseShopLink($, { locale, pageKey: niche.key, label: (await loadSubscriptionCopy('host-page-copy', locale)).marketing?.shop?.button, contactLabel: homeData.homepageCopies[locale]?.navigation?.contact });
    updateFooterStaticUi($, locale, homeData.homepageCopies[locale].footer); rewriteNicheInternalLinks($, locale);
    setUseCaseMeta($, { pageKey: niche.key, content: ctx.content, chrome: ctx.chrome, image: niche.image, locale, localeOptions: homeData.localeOptions });
    await publishNicheVariant({ locale, pageKey: niche.key, render: () => serialize($, homeData, locale, niche.key), legacyKeys: () => niche.legacyKeys || [] }, { buildOutputFilePath, writeOutputFile, buildPagePath, buildPageUrl, buildRedirectPage });
    entries.push({ loc: buildPageUrl(locale, niche.key), changefreq: 'monthly', priority: '0.8' });
  }
  return entries;
}

// Landing and Auto Open preserve their page-specific additions to the same shell.
async function buildLandingPages(homeData) {
  const source = await readHtmlTemplate(nicheTemplatePath), entries = [];
  for (const { key, image, published, modified, about, mentions } of LANDING_PAGES) for (const { code: locale } of homeData.localeOptions) {
    const chrome = getNicheChrome(locale), content = LANDING_PAGE_LOCALES[locale][key], $ = cheerio.load(source, { decodeEntities: false });
    prepareUseCaseShell($, locale, key);
    $("link[href*='css/niche.css']").after(`\n  <link rel="stylesheet" href="${buildAssetPrefix(locale, key)}css/landing.css?v=20261016a" />`);
    fillUseCaseBody($, { chrome, content, image, locale, pageKey: key, accessibilityBundle: getBundle(homeData.accessibilityCopy, locale), benefitArt: true });
    fillLandingSections($, { content, locale, modified }); setUseCaseNavigation($, { chrome, content }); $('.niche-hero__pager').remove();
    updateFooterStaticUi($, locale, homeData.homepageCopies[locale].footer); rewriteNicheInternalLinks($, locale);
    setUseCaseMeta($, { pageKey: key, content, chrome, image, locale, localeOptions: homeData.localeOptions, published, modified,
      about: [{ '@type': 'Thing', name: content.aboutName, sameAs: about }], mentions: [{ '@type': 'Thing', name: content.mentionsName, sameAs: mentions }] });
    await writeOutputFile(buildOutputFilePath(locale, key), serialize($, homeData, locale, key));
    entries.push({ loc: buildPageUrl(locale, key), lastmod: modified, changefreq: 'monthly', priority: '0.8' });
  }
  return entries;
}
async function buildAutoOpenPages(homeData) {
  const source = await readHtmlTemplate(nicheTemplatePath), scene = homeData.sceneMedia.get('auto-open-futuristic'), entries = [];
  if (!scene) throw Error('Accepted Auto Open scene is required');
  const image = { hero: scene.poster.path, og: scene.poster.path, heroWidth: scene.width, heroHeight: scene.height, ogWidth: scene.width, ogHeight: scene.height };
  for (const { code: locale } of homeData.localeOptions) {
    const content = getAutoOpenPageContent(locale, homeData.homepageCopies[locale]), chrome = getNicheChrome(locale), $ = cheerio.load(source, { decodeEntities: false });
    prepareUseCaseShell($, locale, AUTO_OPEN_PAGE_KEY, 'auto-open-page');
    fillUseCaseBody($, { chrome, content, image, locale, pageKey: AUTO_OPEN_PAGE_KEY, accessibilityBundle: getBundle(homeData.accessibilityCopy, locale) });
    // Since 13 Nov 2026 (owner request) the page is built like every feature page: three points on the highlights wave, no Key benefits cards.
    $('#niche-benefits, #niche-prev-link, #niche-next-link').remove();
    setUseCaseNavigation($, { chrome, content });
    // Since 12 Nov 2026 (owner request) the hero is the Auto Open line animation, not a video; the accepted poster stays the share image.
    applyLineHero($, { scene: 'autoopen', frames: homeData.lineHeroFrames, assetPrefix: buildAssetPrefix(locale, AUTO_OPEN_PAGE_KEY), copy: { ...homeData.homepageCopies[locale].hero.media, hideText: homeData.homepageCopies[locale].hero.textToggle?.hide, showText: homeData.homepageCopies[locale].hero.textToggle?.show } });
    installUseCaseShopLink($, { locale, pageKey: AUTO_OPEN_PAGE_KEY, label: (await loadSubscriptionCopy('host-page-copy', locale)).marketing?.shop?.button, contactLabel: homeData.homepageCopies[locale]?.navigation?.contact });
    updateFooterStaticUi($, locale, homeData.homepageCopies[locale].footer); rewriteNicheInternalLinks($, locale);
    setUseCaseMeta($, { pageKey: AUTO_OPEN_PAGE_KEY, content, chrome, image, locale, localeOptions: homeData.localeOptions });
    await writeOutputFile(buildOutputFilePath(locale, AUTO_OPEN_PAGE_KEY), serialize($, homeData, locale, AUTO_OPEN_PAGE_KEY));
    entries.push({ loc: buildPageUrl(locale, AUTO_OPEN_PAGE_KEY), changefreq: 'monthly', priority: '0.8' });
  }
  return entries;
}

// A feature page says a little more than its homepage card: the card's title and text lead,
// a line animation replaces the video, and three points ride the highlights wave.
async function buildFeaturePages(homeData) {
  const source = await readHtmlTemplate(nicheTemplatePath), entries = [];
  for (const page of FEATURE_PAGES) {
    const scene = homeData.sceneMedia.get(page.poster);
    if (!scene) throw Error(`Accepted ${page.poster} media is required for ${page.key}`);
    const image = { hero: scene.poster.path, og: scene.poster.path, heroWidth: scene.width, heroHeight: scene.height, ogWidth: scene.width, ogHeight: scene.height };
    for (const { code: locale } of homeData.localeOptions) {
      const content = getFeaturePageContent(page, locale, homeData.homepageCopies[locale]), chrome = getNicheChrome(locale), $ = cheerio.load(source, { decodeEntities: false });
      prepareUseCaseShell($, locale, page.key, page.bodyClass);
      fillUseCaseBody($, { chrome, content, image, locale, pageKey: page.key, accessibilityBundle: getBundle(homeData.accessibilityCopy, locale) });
      $('#niche-benefits, #niche-prev-link, #niche-next-link').remove();
      installHighlightNote($, content.note, locale);
      installSecurityProof($, { pageKey: page.key, locale, assetPrefix: buildAssetPrefix(locale, page.key) });
      setUseCaseNavigation($, { chrome, content });
      applyLineHero($, { scene: page.scene, frames: homeData.lineHeroFrames, assetPrefix: buildAssetPrefix(locale, page.key), copy: { ...homeData.homepageCopies[locale].hero.media, hideText: homeData.homepageCopies[locale].hero.textToggle?.hide, showText: homeData.homepageCopies[locale].hero.textToggle?.show } });
      installUseCaseShopLink($, { locale, pageKey: page.key, label: (await loadSubscriptionCopy('host-page-copy', locale)).marketing?.shop?.button, contactLabel: homeData.homepageCopies[locale]?.navigation?.contact });
      updateFooterStaticUi($, locale, homeData.homepageCopies[locale].footer); rewriteNicheInternalLinks($, locale);
      setUseCaseMeta($, { pageKey: page.key, content, chrome, image, locale, localeOptions: homeData.localeOptions });
      await writeOutputFile(buildOutputFilePath(locale, page.key), serialize($, homeData, locale, page.key));
      entries.push({ loc: buildPageUrl(locale, page.key), changefreq: 'monthly', priority: '0.8' });
    }
  }
  return entries;
}

// The WIFIGATE Host and WIFIGATE Manager pages share one layout and builder.
const SUBSCRIPTION_PAGES = [
  { product: 'host', pageKey: guestInvitesPageKey, copyDir: 'host-page-copy', scene: 'hotels-airbnb', bodyClass: 'wifigate-host-page',
    serviceType: 'Automated guest access for hospitality', legacyKeys: ['automation', 'Automated-Guest-Invites-API'] },
  { product: 'manager', pageKey: MANAGER_PAGE_KEY, copyDir: 'manager-page-copy', scene: 'residential-buildings', bodyClass: 'wifigate-manager-page',
    serviceType: 'Web management of access control systems for organizations', legacyKeys: [] },
];

// Optional page copy files are cached; missing locales retain the English fallback.
async function loadSubscriptionCopy(copyDir, locale) {
  const cacheKey = `${copyDir}/${locale}`;
  if (!hostPageCopyCache.has(cacheKey)) {
    const filename = path.join(repoRoot, 'scripts', copyDir, locale + '.mjs');
    hostPageCopyCache.set(cacheKey, await fs.access(filename).then(() => import(pathToFileURL(filename).href).then(module => module.default), () => null));
  }
  return hostPageCopyCache.get(cacheKey) || loadSubscriptionCopy(copyDir, defaultLocale);
}
async function buildSubscriptionPages(homeData) {
  const entries = [];
  for (const page of SUBSCRIPTION_PAGES) entries.push(...await buildSubscriptionPage(homeData, page));
  return entries;
}
// A hidden page (js/hidden-pages.js) is not built: its address and its
// old aliases, in every language, forward to the home page in that language,
// and none of them enters the sitemap.
async function hideSubscriptionPage(homeData, { pageKey, legacyKeys }) {
  for (const { code: locale } of homeData.localeOptions) for (const key of [pageKey, ...legacyKeys]) {
    await writeOutputFile(buildOutputFilePath(locale, key), buildRedirectPage(buildPagePath(locale, 'home'), buildPageUrl(locale, 'home')));
  }
  return [];
}
async function buildSubscriptionPage(homeData, { product, pageKey, copyDir, scene: sceneKey, bodyClass, serviceType, legacyKeys }) {
  if (isPageHidden(pageKey)) return hideSubscriptionPage(homeData, { pageKey, legacyKeys });
  const source = await readHtmlTemplate(nicheTemplatePath), details = await readHtmlTemplate(guestInvitesTemplatePath);
  const scene = homeData.sceneMedia.get(sceneKey);
  if (!scene) throw Error(`Accepted ${sceneKey} media is required for ${pageKey}`);
  const image = { hero: scene.poster.path, og: scene.poster.path, heroWidth: scene.width, heroHeight: scene.height, ogWidth: scene.width, ogHeight: scene.height }, entries = [];
  for (const { code: locale } of homeData.localeOptions) {
    const accessibilityBundle = getBundle(homeData.accessibilityCopy, locale), hostCopy = await loadSubscriptionCopy(copyDir, locale);
    const $ = cheerio.load(source, { decodeEntities: false }), legacy = cheerio.load(details, { decodeEntities: false });
    installHostDetailShells(legacy, product, hostCopy.marketing?.pricing);
    const content = getHostPageContent(hostCopy, homeData.homepageCopies[locale], product), chrome = getNicheChrome(locale);
    prepareUseCaseShell($, locale, pageKey, bodyClass);
    fillUseCaseBody($, { chrome, content, image, locale, pageKey, accessibilityBundle, benefitArt: true });
    // The shared questions section stays: its answers restate the page's own copy.
    $('#niche-prev-link, #niche-next-link').remove();
    installSubscriptionFlow($, { content, productName: product, assetPrefix: buildAssetPrefix(locale, pageKey), loginHref: buildPagePath(locale, 'login') });
    setUseCaseNavigation($, { chrome, content });
    // The hero shows the product's line animation; the accepted scene poster stays the structured-data image.
    // Its controls: the shared media labels plus the hero text toggle.
    applyLineHero($, { scene: product, frames: homeData.lineHeroFrames, assetPrefix: buildAssetPrefix(locale, pageKey), copy: { ...homeData.homepageCopies[locale].hero.media, hideText: homeData.homepageCopies[locale].hero.textToggle?.hide, showText: homeData.homepageCopies[locale].hero.textToggle?.show } });
    // Talk to us and shop buttons, as on the use-case and feature pages.
    installUseCaseShopLink($, { locale, pageKey, label: hostCopy.marketing?.shop?.button, contactLabel: homeData.homepageCopies[locale]?.navigation?.contact });
    rewriteStaticAssets(legacy, locale, pageKey);
    applyDataI18nTranslations(legacy, { nav: { home: chrome.homeLabel }, guestInvites: { marketing: hostCopy.marketing } }, locale);
    appendHostMarketingDetails($, { legacyTemplate: legacy, shopHref: buildPagePath(locale, 'shop') });
    const pricing = $('section.wa-pricing');
    // Owner decision 2026-11-15: show prices in US dollars only for now. The
    // selector and its script return once VISIBLE_CURRENCIES lists another currency.
    if (VISIBLE_CURRENCIES.length > 1) {
      const control = $('<div class="wa-pricing__currency-control"></div>');
      const select = $('<select class="wa-pricing__currency-select" data-pricing-currency></select>')
        .attr('aria-label', locale === 'he' ? 'בחירת מטבע להצגת מחירים' : 'Display currency');
      for (const currency of VISIBLE_CURRENCIES) select.append($('<option></option>').attr('value', currency).text(currency === 'ILS' ? '₪ ILS' : '$ USD'));
      select.val(defaultPricingCurrency(locale));
      control.append($('<label class="wa-pricing__currency-label"></label>').text(locale === 'he' ? 'מטבע להצגת מחירים' : 'Display currency').append(select));
      pricing.find('.wa-head').append(control);
      pricing.find('.wa-pricing__note').after('<p class="wa-pricing__currency-status" data-pricing-status aria-live="polite"></p>');
      pricing.attr('data-local-currency', LOCAL_CURRENCY[locale]);
      appendScripts($, ['/js/pricing-currency.js?v=20261114a'], "script[src*='js/accessibility.js']", locale, pageKey);
      $("script[src*='js/pricing-currency.js']").attr('type', 'module');
    }
    installAudienceList($, { items: content.audiences, productName: product, assetPrefix: buildAssetPrefix(locale, pageKey) });
    installSpotlights($, { spotlights: hostCopy.marketing?.spotlights, assetPrefix: buildAssetPrefix(locale, pageKey), hrefFor: key => buildPagePath(locale, key),
      frames: homeData.lineHeroFrames, controls: homeData.homepageCopies[locale].hero.media });
    // Directly under the price list, above the spotlights.
    if (product === 'manager') installManagerHierarchy($, hostCopy.marketing?.hierarchy);
    if (product === 'manager') installManagerCalculator($, hostCopy.marketing?.calculator, { contactHref: buildPagePath(locale) + '#contact', assetPrefix: buildAssetPrefix(locale, pageKey) });
    let automationVersion = pageKey === HOST_PAGE_KEY ? '20261207a11yhost' : '20261207a11yflow';
    if (pageKey === MANAGER_PAGE_KEY) automationVersion = '20261207a11ymanager';
    $("link[href*='css/niche.css']").after(`<link rel="stylesheet" href="${buildAssetPrefix(locale, pageKey)}css/automation.css?v=${automationVersion}" />`);
    updateFooterStaticUi($, locale, homeData.homepageCopies[locale].footer); rewriteNicheInternalLinks($, locale);
    setUseCaseMeta($, { pageKey, content, chrome, image, locale, localeOptions: homeData.localeOptions,
      service: { '@type': 'Service', '@id': `${siteOrigin}/${pageKey}/#service`, name: content.label, serviceType, provider: { '@id': ORGANIZATION_ID }, brand: { '@id': BRAND_ID }, url: buildPageUrl(defaultLocale, pageKey), description: hostCopy.metaDescription } });
    await publishNicheVariant({ locale, pageKey, render: () => serialize($, homeData, locale, pageKey), legacyKeys: () => legacyKeys }, { buildOutputFilePath, writeOutputFile, buildPagePath, buildPageUrl, buildRedirectPage });
    entries.push({ loc: buildPageUrl(locale, pageKey), changefreq: 'monthly', priority: '0.9' });
  }
  return entries;
}

// Each translated shop document is canonical in its own language.
async function buildShopPages(homeData) {
  const source = await readHtmlTemplate(template('shop'));
  const [shopStylesheet, coverStylesheet, catalogScript] = await Promise.all(['css/shop.css', 'css/shop-catalog-covers.css', 'js/shop-page.js'].map(async file => {
    const source = await fs.readFile(path.join(repoRoot, file), 'utf8');
    const version = createHash('sha256').update(source.replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
    return `../${file}?v=${version}`;
  }));
  for (const { code: locale } of homeData.localeOptions) for (const key of SHOP_PAGE_KEYS) {
    const $ = cheerio.load(source, { decodeEntities: false }), content = getShopPageContent(locale, key.startsWith('shop/') ? key.slice(5) : null);
    const direction = isRtl(content.contentLang) ? 'rtl' : 'ltr';
    $('.shop-main__content').attr({ lang: content.contentLang, dir: direction }).html(content.main);
    $('.shop-main, .shop-product-detail').attr({ lang: content.contentLang, dir: direction });
    const stylesheet = $('head > link[href*="/css/shop.css"]').attr('href', shopStylesheet);
    if (key === 'shop') stylesheet.after(`\n  <link rel="stylesheet" href="${coverStylesheet}">`);
    $('head > script[src*="/js/shop-page.js"]').attr('src', catalogScript);
    setBodyDirection($, locale); rewriteStaticAssets($, locale, key);
    updateFooterStaticUi($, locale, homeData.homepageCopies[locale].footer); updateAccessibilityMarkup($, getBundle(homeData.accessibilityCopy, locale), locale); rewriteFooterLegalLinks($, locale);
    const contentLocale = content.contentLang, url = buildPageUrl(contentLocale, key);
    const crumbs = [{ name: content.breadcrumbs[0], url: buildPageUrl(contentLocale) }, { name: content.breadcrumbs[1], url: buildPageUrl(contentLocale, 'shop') }];
    if (content.product) crumbs.push({ name: content.product.name, url });
    const image = content.product?.image ? { url: siteOrigin + content.product.image, width: content.product.width, height: content.product.height, alt: content.product.name } : undefined;
    setPageMeta($, { url, title: content.title, description: content.description, locale: contentLocale, robots: 'index, follow',
      alternates: alternatesFor(homeData.localeOptions, key), image,
      graph: [webPageNode({ url, title: content.title, description: content.description, locale: content.contentLang, image, breadcrumbId: url + '#breadcrumb' }), breadcrumbNode(url, crumbs)] });
    await writeOutputFile(buildOutputFilePath(locale, key), serialize($, homeData, locale, key));
  }
  // The order page follows the visitor's cart: noindex and outside the sitemap.
  const [orderStylesheet, orderScript] = await Promise.all(['css/shop-order.css', 'js/shop-order.js'].map(async file => {
    const source = await fs.readFile(path.join(repoRoot, file), 'utf8');
    return `../${file}?v=${createHash('sha256').update(source.replace(/\r\n/g, '\n')).digest('hex').slice(0, 12)}`;
  }));
  for (const { code: locale } of homeData.localeOptions) {
    const key = SHOP_ORDER_PAGE_KEY, $ = cheerio.load(source, { decodeEntities: false }), content = getShopOrderPageContent(locale);
    const direction = isRtl(content.contentLang) ? 'rtl' : 'ltr';
    $('body').addClass('shop-order-page');
    $('.shop-main__content').attr({ lang: content.contentLang, dir: direction }).html(content.main);
    $('.shop-main').attr({ lang: content.contentLang, dir: direction });
    $('head > link[href*="/css/shop.css"]').attr('href', shopStylesheet).after(`\n  <link rel="stylesheet" href="${orderStylesheet}">`);
    // The catalog script also starts navigation. Use the shared initializer on the order page.
    $('head > script[src*="/js/shop-page.js"]').replaceWith(`<script src="../js/niche-page.js?v=20260708a" defer></script>
  <script type="module" src="${orderScript}"></script>`);
    setBodyDirection($, locale); rewriteStaticAssets($, locale, key);
    updateFooterStaticUi($, locale, homeData.homepageCopies[locale].footer); updateAccessibilityMarkup($, getBundle(homeData.accessibilityCopy, locale), locale); rewriteFooterLegalLinks($, locale);
    const url = buildPageUrl(locale, key);
    const crumbs = [{ name: content.breadcrumbs[0], url: buildPageUrl(locale) }, { name: content.breadcrumbs[1], url: buildPageUrl(locale, 'shop') }, { name: content.breadcrumbs[2], url }];
    setPageMeta($, { url, title: content.title, description: content.description, locale, robots: 'noindex, follow',
      alternates: alternatesFor(homeData.localeOptions, key),
      graph: [webPageNode({ url, title: content.title, description: content.description, locale, breadcrumbId: url + '#breadcrumb' }), breadcrumbNode(url, crumbs)] });
    await writeOutputFile(buildOutputFilePath(locale, key), serialize($, homeData, locale, key));
  }
  // Retired product pages forward in the same language and leave the sitemap.
  for (const { code: locale } of homeData.localeOptions) for (const [key, target] of Object.entries(RETIRED_SHOP_PAGES)) {
    await writeOutputFile(buildOutputFilePath(locale, key), buildRedirectPage(buildPagePath(locale, target), buildPageUrl(locale, target)));
  }
  return homeData.localeOptions.flatMap(({ code }) => SHOP_PAGE_KEYS.map(key => ({ loc: buildPageUrl(code, key), changefreq: 'monthly', priority: '0.6' })));
}

// Validate the entire input collection before the first generated document write.
async function main() {
  const legalCollections = Object.fromEntries(LEGAL_PAGES.map(key => [key, Object.fromEntries(Object.entries(legalBundles(key)).map(([locale, legal]) => [locale, { legal }]))]));
  const homeData = { sceneMedia: await readSceneManifest(repoRoot), lineHeroFrames: await readLineHeroFrames(repoRoot), localeOptions: SITE_LANGUAGES,
    accessibilityCopy: await readWindowGlobal('accessibility-copy.js', 'accessibilityCopy'), homepageCopies: await loadHomeCopy(SITE_LANGUAGES), cookieCopy: await readWindowGlobal('cookie-consent-copy.js', 'WIFIGATE_COOKIE_COPY'),
    shopHeader: shopHeaderCopy };
  for (const { code } of homeData.localeOptions) if (!homeData.cookieCopy?.[code]?.reopen) throw Error(`Missing cookie settings translation for ${code}`);
  const codes = homeData.localeOptions.map(item => item.code), problems = [...validateNichePageLocales(codes), ...validateLandingPageLocales(codes), ...validateAutoOpenPageLocales(codes, homeData.homepageCopies), ...validateFeaturePageLocales(codes, homeData.homepageCopies), ...validateSocialMediaLocales(codes)];
  if (problems.length) throw Error(`Niche page content validation failed (${problems.length} problems):\n  ${problems.join('\n  ')}`);
  for (const locale of codes) {
    if (!securityProofCopy(SECURITY_PROOF_PAGE_KEY, locale)) throw Error(`Missing security proof copy: ${locale}`);
  }
  validateShopLocales(codes); validateShopOrderLocales(codes);
  const entries = await buildHomePages(homeData);
  if (process.argv.includes('--scene-media-only')) { await buildNichePages(homeData); return; }
  entries.push(...await buildShopPages(homeData));
  entries.push(...await buildLegalPages(homeData, legalCollections), ...await buildNichePages(homeData), ...await buildLandingPages(homeData), ...await buildAutoOpenPages(homeData), ...await buildFeaturePages(homeData));
  const englishNiches = () => NICHE_DEFINITIONS.map(niche => ({ key: niche.key, content: getNichePageContent(defaultLocale).niches[niche.key] }));
  const notFoundAccessibility = await accessibilityComponents(defaultLocale);
  const notFound = () => buildNotFoundPage({ niches: englishNiches(), pageUrl: buildPageUrl, cookieConsentVersion: COOKIE_CONSENT_VERSION, accessibility: notFoundAccessibility });
  if (process.argv.includes('--consumer-consent-only')) { await writeOutputFile(path.join(repoRoot, '404.html'), notFound()); return; }
  entries.push(...await buildSubscriptionPages(homeData), ...await buildUtilityPages(homeData), ...await buildContactPages(homeData), ...await buildSocialMediaPages(homeData));
  await buildLoginPages(writeOutputFile);
  await writeOutputFile(path.join(repoRoot, 'sitemap.xml'), buildSitemap(entries, await readPreviousLastmods()));
  await writeOutputFile(path.join(repoRoot, 'llms.txt'), buildLlmsTxt({ homeCopy: homeData.homepageCopies.en, homeSeo: getNichePageContent('en').home, niches: englishNiches(), pageUrl: buildPageUrl }));
  await writeOutputFile(path.join(repoRoot, '404.html'), notFound());
}
main().catch(error => { console.error(error); process.exitCode = 1; });
