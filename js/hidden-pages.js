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
// Owner request, 1 Dec 2026: hide the WIFIGATE Host page (/wifigate-host/)
// for now. Only the page is hidden: the Host portal, its sign-in and the Host
// plan in the shop stay as they are.
export const HIDDEN_PAGE_KEYS = Object.freeze(["wifigate-host"]);

export const isPageHidden = (pageKey) => HIDDEN_PAGE_KEYS.includes(pageKey);
