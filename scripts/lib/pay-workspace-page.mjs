// WIFIGATE Pay is hidden from the site: /dashboard/pay/ and the public point's
// page only forward, and founders see its workspace in the preview on
// /dashboard/. Its screens are still built, so the tests open them the way that
// preview does: on the dashboard page, with the preview's style sheets. When Pay
// gets its own pages back, this file is the place to change.
import { readFile } from "node:fs/promises";
import { staticDashboardHtml } from "./static-dashboard-html.mjs";

export const payPagePath = "/dashboard/";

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
  const body = staticDashboardHtml(
    await readFile(new URL("../../dashboard/index.html", import.meta.url), "utf8"),
  );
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
