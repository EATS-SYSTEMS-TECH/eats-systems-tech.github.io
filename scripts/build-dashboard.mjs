import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { renderDashboardLoading, withoutDashboardLoading } from "./lib/dashboard-loading.mjs";
import { dashboardContentSecurityPolicy } from "./lib/content-security-policy.mjs";
import {
  dashboardBundle,
  pickerBundle,
  payPointBundle,
  shop3dBundle,
  hostPage,
  overviewPage,
  root,
} from "./lib/bundles.mjs";

await Promise.all([
  build(dashboardBundle),
  build(pickerBundle),
  build(payPointBundle),
  build(shop3dBundle),
]);

// Static hosting needs a real document for the Platform deep link.
await mkdir(path.join(root, path.dirname(overviewPage)), { recursive: true });
// The global admin page shares the authenticated shell, with its own view.
const managementPage = path.join(root, "dashboard/platform/index.html");
await mkdir(path.dirname(managementPage), { recursive: true });
const profilePath = path.join(root, "dashboard/index.html");
const managerPath = path.join(root, "dashboard/manager/index.html");
const hostPath = path.join(root, hostPage);
const socialPath = path.join(root, "dashboard/social-media/index.html");
const { profile: renderedProfile, manager: managerPage, host: renderedHost, social: renderedSocial } = await renderDashboardLoading(
  (await readFile(profilePath, "utf8")).replaceAll("\r\n", "\n"),
  (await readFile(managerPath, "utf8")).replaceAll("\r\n", "\n"),
  (await readFile(hostPath, "utf8")).replaceAll("\r\n", "\n"),
  (await readFile(socialPath, "utf8")).replaceAll("\r\n", "\n"),
);
await Promise.all([
  writeFile(profilePath, renderedProfile),
  writeFile(managerPath, managerPage),
  writeFile(hostPath, renderedHost),
  writeFile(socialPath, renderedSocial),
  writeFile(path.join(root, overviewPage), renderedHost),
]);
const profilePage = withoutDashboardLoading(renderedProfile);
const founderNavStyle = '    <link rel="stylesheet" href="/css/founder-nav.css?v=20261227navtopics1" />';
function founderPage(view, stylesheet, version = "20261216founder1") {
  return profilePage
    .replace('data-product=""', `data-product="" data-platform-view="${view}"`)
    .replace("  </head>", [
      '    <link rel="stylesheet" href="/css/founder-workspace.css?v=20261226nav1" />',
      founderNavStyle,
      `    <link rel="stylesheet" href="/css/founder-${stylesheet}.css?v=${version}" />`,
      "  </head>",
    ].join("\n"));
}
await writeFile(
  managementPage,
  founderPage("management", "directory"),
);
// WIFIGATE Reservations for WIFIGATE Admins shares the same shell.
const reservationsPage = path.join(root, "dashboard/reservations/index.html");
await mkdir(path.dirname(reservationsPage), { recursive: true });
await writeFile(
  reservationsPage,
  founderPage("reservations", "orders", "20261227stock2")
    .replace(
      "<title>Products | WIFIGATE</title>",
      "<title>WIFIGATE Reservations</title>",
    ),
);
// Sales and influencers reuses the order list and drawer styles.
const salesPage = path.join(root, "dashboard/sales/index.html");
await mkdir(path.dirname(salesPage), { recursive: true });
await writeFile(
  salesPage,
  founderPage("sales", "orders", "20261226prices1")
    .replace("<title>Products | WIFIGATE</title>", "<title>WIFIGATE Sales</title>")
    .replace("  </head>", '    <link rel="stylesheet" href="/css/founder-sales.css?v=20261227coupons1" />\n  </head>'),
);
const cloudPage = path.join(root, "dashboard/cloud-profitability/index.html");
await mkdir(path.dirname(cloudPage), { recursive: true });
await writeFile(cloudPage, founderPage("cloud-profitability", "cloud", "20261227forecast2")
  .replace("<title>Products | WIFIGATE</title>", "<title>Cloud &amp; Profitability | WIFIGATE</title>"));
const reviewsPage = path.join(root, "dashboard/reviews/index.html");
await mkdir(path.dirname(reviewsPage), { recursive: true });
await writeFile(reviewsPage, founderPage("reviews", "reviews", "reviews1")
  .replace("<title>Products | WIFIGATE</title>", "<title>WIFIGATE Reviews</title>")
  .replace(dashboardContentSecurityPolicy(), dashboardContentSecurityPolicy({ reviewPreviews: true })));
const factoryPage = path.join(root, "dashboard/factory/index.html");
await mkdir(path.dirname(factoryPage), { recursive: true });
await writeFile(factoryPage, profilePage
  .replace('data-product=""', 'data-product="" data-platform-view="factory"')
  .replace("<title>Products | WIFIGATE</title>", "<title>Dashboard | WIFIGATE</title>")
  .replace("  </head>", [
    '    <link id="factory-workstation-style" rel="stylesheet" href="/css/factory-workstation.css?v=20261226nav1" />',
    founderNavStyle,
    "  </head>",
  ].join("\n")));
const managerManagementPage = path.join(
  root,
  "dashboard/manager/platform/index.html",
);
await mkdir(path.dirname(managerManagementPage), { recursive: true });
await writeFile(
  managerManagementPage,
  managerPage.replace(
    'data-product="manager"',
    'data-product="manager" data-manager-view="management"',
  ),
);
const payManagementPage = path.join(root, "dashboard/pay/platform/index.html");
await mkdir(path.dirname(payManagementPage), { recursive: true });
const payPage = await readFile(path.join(root, "dashboard/pay/index.html"), "utf8");
await writeFile(payManagementPage, payPage.replace('data-product="pay"', 'data-product="pay" data-pay-view="management"'));
