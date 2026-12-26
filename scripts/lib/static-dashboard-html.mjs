// Presentation fixtures render a dashboard page without its production
// bootstrap. The first-paint loaders and
// their non-blocking stylesheet links belong to that bootstrap: without the
// loader script the shell would stay hidden and unstyled. This returns the
// same page with every script removed, the loader surfaces deleted and each
// stylesheet applied at once, exactly as the loader leaves it when ready.
// Fixtures add their own inline bootstrap, so the page's Content Security
// Policy (checked by scripts/content-security-policy.test.mjs) is removed too.
export function staticDashboardHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, "")
    .replace(/<html([^>]*?)\s+data-(?:dashboard|manager|host)-loading(?:="")?/, "<html$1")
    .replace(/<section id="(?:dashboard|manager|host)-loading"[\s\S]*?<\/section>/g, "")
    .replace(/<noscript>[\s\S]*?<\/noscript>/g, "")
    .replace(/ media="print" data-(?:dashboard|manager|host)-style/g, "")
    .replace(/(<(?:main|div) class="platform-shell[^"]*"[^>]*?)\s+inert\s+aria-busy="true"/, "$1");
}
