import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { readHtmlTemplate, setBodyDirection, updateSharedHeader, updateFooterStaticUi } from './localized-builder-document.mjs';
import { applyHomepageCopy, updateHomeWhereLinks } from './localized-builder-content.mjs';
import { installHomeFeatureCards } from './homepage-feature-grid.mjs';
import { SITE_LANGUAGES } from './site-languages.mjs';
import english from './homepage-copy/en.mjs';
import hebrew from './homepage-copy/he.mjs';

// Use the actual current homepage, shared partials and composition functions.
// Independent compatibility examples exercise still-supported legacy roles.
const template=await readHtmlTemplate(fileURLToPath(new URL('../templates/index.template.html',import.meta.url)));
const copies={en:english,he:hebrew};
const legacy=`<section aria-label="Style compatibility examples">
  <button class="tab-dot" type="button">One</button><button class="tab-dot tab-dot--active" type="button">Two</button>
  <button class="tab-button" type="button">A supported tab</button>
  <div class="tab-pane">Inactive panel</div><div class="tab-pane tab-pane--active">Active panel</div>
  <div class="why-grid"><div class="why-media"><img class="why-media__image" width="120" height="80" alt="Example artwork"></div><div class="why-copy"><ul><li class="why-list__item">An entrance</li></ul></div></div>
  <article class="where-story-card"><header class="where-story-card__header"><h3 class="where-story-card__heading">Entrance detail</h3></header><div class="where-story-card__video-meta"><span>Information</span><span>Details</span></div></article>
  <form class="contact-form"><label>Example field<input type="text"></label><p class="contact-form__status">Status</p></form>
  <div class="contact-info__header"><span class="contact-info__avatar"><img width="50" height="50" alt="Contact artwork"></span><a class="contact-info__phone" href="#contact">Example contact</a></div>
</section>`;

function fixture(locale){
 const $=load(template),copy=copies[locale];
 installHomeFeatureCards($);setBodyDirection($,locale);
 updateFooterStaticUi($,locale,copy.footer);updateHomeWhereLinks($,locale);applyHomepageCopy($,copy,locale);
 updateSharedHeader($,{homepageCopies:copies,localeOptions:SITE_LANGUAGES},locale,'home');
 $('script,link,style').remove();$('img,source').removeAttr('src');$('video').removeAttr('poster');
 $('#main-content').append(legacy);$('.hero__media').append('<div class="hero-system is-active">Active scene</div>');
 return $.html();
}

// The shared sheet on its own, and with the others in the order in which the
// homepage loads them. The template takes part through its own <style>.
export const sharedSiteSheets={
 base:['css/styles.css'],
 composed:['css/fonts.css','css/styles.css','css/accessibility.css','css/guest-invites.css','css/home-en.css','css/faq.css','templates/index.template.html','css/site-header.css','css/site-cart.css'],
};
export const sharedSiteSelector='html,body,body *';

const states=['default','navigation-open','language-open','media-image','revealed','primary-hover','ghost-hover','control-hover','card-hover','where-hover','footer-hover','focus','scaled','contrast','reduced','print','forced'];
const widths=[320,480,481,620,621,768,769,960,961,1024,1025,1199,1200,1440];
const interactionWidths=[320,480,768,769,1440];
const locales=['en','he'],skins=['base','composed'];
const hover={'primary-hover':'.hero__btn-primary','ghost-hover':'.hero__btn-secondary','control-hover':'#hero-mute-toggle','card-hover':'.feature-card','where-hover':'.where-list__link','footer-hover':'.site-footer__store'};
const html=Object.fromEntries(locales.map(locale=>[locale,fixture(locale)]));

// Runs in the page.
function prepare(state){
 const root=document.documentElement;
 if(state==='scaled'){root.classList.add('a11y-text-scaled');root.style.setProperty('--a11y-text-scale','1.5');}
 if(state==='contrast')root.classList.add('a11y-high-contrast');
 if(state==='reduced')root.classList.add('a11y-reduced-motion');
 if(state==='navigation-open')document.querySelector('.nav__links-wrapper').classList.add('is-open');
 if(state==='language-open')document.querySelector('.language-selector').classList.add('is-open');
 if(state==='media-image'){
  document.querySelector('.hero').dataset.heroMediaState='image';document.querySelector('#hero-pause-toggle').dataset.paused='true';document.querySelector('#hero-mute-toggle').dataset.muted='false';document.querySelector('#hero-replay').hidden=false;
 }
 if(state==='revealed')document.querySelectorAll('.js-reveal').forEach(n=>n.classList.add('is-visible'));
}

export const sharedSiteStyleMatrix={widths,interactionWidths,locales,skins,states,geometry:'border-box-width-height',expectedCases:376};
export const sharedSiteCases=skins.flatMap(skin=>widths.flatMap(width=>locales.flatMap(locale=>(interactionWidths.includes(width)?states:['default']).map(state=>({
 name:[skin,width,locale,state].join('/'),
 skin,width,height:950,state,html:html[locale],prepare,argument:state,
 hover:hover[state],focus:state==='focus'?'.hero__btn-primary':undefined,
})))));
