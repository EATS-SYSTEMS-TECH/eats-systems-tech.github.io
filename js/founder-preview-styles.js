// A preview looks like the product's own page: it gets the style sheets that
// page has and the dashboard page lacks, in that page's order, and the names
// on <body> that they are written for. Each group goes before the sheet it is
// named after. Pay's sheets come last and leave <body> as it is.
// scripts/founder-preview-styles.test.mjs compares these lists with the pages.
export const previewWorkspaceStyles = {
  manager: {
    "dashboard-header": ["/css/manager-dashboard.css?v=20261226guests1"],
    accessibility: ["/css/manager-site-theme.css?v=20261227preview1", "/css/manager-access.css?v=20261216city1", "/css/manager-organizations.css?v=20261226host1", "/css/manager-operations.css?v=20261216city1", "/css/manager-dialogs.css?v=20261226host1"],
  },
  host: {
    "dashboard-header": ["/css/host-dashboard.css?v=20261226host1", "/css/host-admin.css?v=20261014w6", "/css/manager-dashboard.css?v=20261226guests1"],
    accessibility: ["/css/manager-site-theme.css?v=20261227preview1", "/css/manager-organizations.css?v=20261226host1", "/css/manager-dialogs.css?v=20261226host1", "/css/host-manager-theme.css?v=20261227preview1"],
  },
  pay: { "": ["/css/manager-dashboard.css?v=20261226guests1", "/css/pay-dashboard.css?v=20261227paystation1"] },
};
export const previewBodyClasses = { manager: [], host: ["host-app", "host-manager-workspace"] };

export function addPreviewStyles(page) {
  return Object.entries(previewWorkspaceStyles[page]).flatMap(([name, sheets]) => {
    const next = name ? document.head.querySelector(`link[href^="/css/${name}.css"]`) : null;
    return sheets.map(href => {
      const stylesheet = document.createElement("link");
      stylesheet.rel = "stylesheet";
      stylesheet.href = href;
      document.head.insertBefore(stylesheet, next);
      return stylesheet;
    });
  });
}
