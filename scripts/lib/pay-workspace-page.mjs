// WIFIGATE Pay is hidden from the site: /dashboard/pay/ and the public point's
// page only forward, and founders see its workspace in the preview on
// /dashboard/. Its screens are still built, so the tests open them the way that
// preview does: on the dashboard page, with the preview's style sheets. When Pay
// gets its own pages back, this file is the place to change.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { previewWorkspaceStyles } from "../../js/founder-preview-styles.js";
import { staticDashboardHtml } from "./static-dashboard-html.mjs";

export const payPagePath = "/dashboard/";
const siteFile = (file) => readFile(new URL("../../" + file, import.meta.url), "utf8");

/** Runs in the page: an empty #pay-root in the workspace, once Pay's style sheets are loaded. */
export async function addPayRoot() {
  const { addPreviewStyles } = await import("/js/founder-preview-styles.js");
  await Promise.all(
    addPreviewStyles("pay").map(
      (sheet) =>
        new Promise((resolve, reject) => {
          sheet.onload = resolve;
          sheet.onerror = reject;
        }),
    ),
  );
  const root = document.createElement("div");
  root.id = "pay-root";
  document.querySelector("#product-workspace").replaceChildren(root);
}

/** Opens that page without the code that signs a person in and picks a product. */
export async function openPayPage(page, origin, language = "en") {
  const body = staticDashboardHtml(await siteFile("dashboard/index.html"));
  await page.route(
    (url) => url.origin === origin && url.pathname === payPagePath,
    (route) => route.fulfill({ contentType: "text/html", body }),
  );
  await page.goto(origin + payPagePath + (language === "en" ? "" : `?lang=${language}`));
  await page.evaluate((language) => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "he" ? "rtl" : "ltr";
    for (const id of ["profile-subscriptions", "platform-account-panel"])
      document.getElementById(id).hidden = true;
    document.getElementById("product-workspace").hidden = false;
  }, language);
  await page.evaluate(addPayRoot);
}

/**
 * Opens Pay on a page of its own, as before it was hidden: the published
 * dashboard code signs the person in and mounts the workspace. Only the list of
 * hidden products is emptied, so what the dashboard hands to Pay is tested too.
 */
export async function openPayProduct(page, origin, language = "en") {
  const sheets = Object.values(previewWorkspaceStyles.pay).flat();
  const html = staticDashboardHtml(await siteFile("dashboard/index.html"))
    .replace(/<body data-product=""([^>]*) data-profile-dashboard>/, '<body data-product="pay"$1>')
    .replace(/(<h2 id="product-title"><\/h2>)[^]*?(<\/section>)/, '$1<div id="pay-root"></div>$2')
    .replace("</head>", sheets.map((href) => `<link rel="stylesheet" href="${href}">`).join("") + "</head>")
    .replace("</body>", '<script type="module" src="/js/platform-dashboard.bundle.js"></script></body>');
  assert.match(html, /<body data-product="pay"[^]*<div id="pay-root">/);
  const [before, after, ...more] = (await siteFile("js/platform-dashboard.bundle.js")).split('Object.freeze(["pay"])');
  assert.ok(after !== undefined && !more.length, "the bundle names the hidden products once");
  for (const [path, contentType, body] of [
    ["/dashboard/pay/", "text/html", html],
    ["/js/platform-dashboard.bundle.js", "application/javascript", before + "Object.freeze([])" + after],
  ])
    await page.route(
      (url) => url.origin === origin && url.pathname === path,
      (route) => route.fulfill({ contentType, body }),
    );
  await page.goto(origin + "/dashboard/pay/" + (language === "en" ? "" : `?lang=${language}`));
}
