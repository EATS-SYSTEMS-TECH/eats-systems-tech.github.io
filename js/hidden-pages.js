// js/hidden-pages.js
// Pages taken off wifigate.io for now. A hidden page is not built and nothing
// links to it: not the header menu, the homepage, the shop, the use-case
// pages, the dashboard, the 404 page, llms.txt or the sitemap. Its address, in
// every language, and its old aliases forward to the home page in the same
// language, so old links and older app versions still land on the site.
// The site builder (scripts/) and the dashboard bundle share this one switch.
//
// To bring a page back, remove its key here, rebuild the site
// (npm run build:locales) and the dashboard bundles (npm run build:api), and
// give the rebuilt dashboard bundle a new ?v=. The WIFIGATE mobile app hides
// its own link to the Host page with a separate switch
// (HOST_WEBSITE_PAGE_PUBLISHED in its ProfileHostModal.tsx); turn that back
// on too, in the app's next build.
//
// The WIFIGATE Host key also hides the Host card and plan picker option in
// the shop (scripts/shop-pages.mjs), and the Host plan card on the homepage,
// which then shows WIFIGATE Manager alone (scripts/build-localized-site.mjs).
// The product switcher honors this flag. The signed-in profile lists the Host
// plan for authorized accounts and links them to the private workspace.
export const HIDDEN_PAGE_KEYS = Object.freeze(["wifigate-host"]);

export const isPageHidden = (pageKey) => HIDDEN_PAGE_KEYS.includes(pageKey);
