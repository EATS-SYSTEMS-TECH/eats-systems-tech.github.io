import { readFile } from "node:fs/promises";
import { RTL_LANGUAGES, SITE_LANGUAGES } from "../../js/site-languages.js";

const block = name => new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(<!-- /${name} -->)`);
const renameLoader = html => html.replaceAll("manager-loading", "dashboard-loading");
const escapeAttribute = value => value.replaceAll("&", "&amp;").replaceAll("'", "&#39;").replaceAll("<", "&lt;");

const monochrome = `
      html[data-dashboard-loading] :is(.platform-admin-tools, .portal-a11y-footer) { visibility: hidden !important; }
      html[data-dashboard-loading] .a11y-backdrop { z-index: 10001; }
      html[data-dashboard-loading] .a11y-panel { z-index: 10002; }
      html[data-dashboard-loading] .a11y-fab {
        z-index: 10003;
        background: linear-gradient(150deg, #424242, #171717 65%, #000);
        box-shadow: 0 5px 18px #0003;
      }
      html[data-dashboard-loading] .a11y-fab:focus-visible { box-shadow: 0 0 0 6px #222, 0 5px 18px #0003; }
      html[data-dashboard-loading] :is(.a11y-fab__dismiss, .skip-link) { z-index: 10004; }
      #dashboard-loading {
        --loading-backdrop: #f2f2f2;
        --loading-panel-border: #dedede;
        --loading-panel-shadow: #00000014;
        --loading-text: #484848;
        --loading-track: #ebebeb;
        --loading-track-border: #d6d6d6;
        --loading-accent: #111;
        --loading-fill-end: #363636;
        --loading-route-filled: #ffffff91;
        --loading-route-empty: #aaa;
        --loading-station: #585858;
        --loading-station-active: #fff;
        --loading-signal-glow: #fff;
        --loading-link-hover: #ededed;
      }
    </style>`;

async function languageTable() {
  const readJson = async url => JSON.parse(await readFile(url, "utf8"));
  const errors = await readJson(new URL("dashboard-loading-copy.json", import.meta.url));
  const builtIn = {
    en: ["Dashboard", "Loading…", "Try again"],
    he: ["לוח הבקרה", "טוענים…", "נסו שוב"],
  };
  const entries = await Promise.all(SITE_LANGUAGES.map(async ({ code }) => {
    const key = code.toLowerCase();
    let copy = builtIn[code];
    if (!copy) {
      const workspace = await readJson(new URL(`../../assets/i18n/workspace/${key}.json`, import.meta.url));
      copy = [workspace.Dashboard, workspace["Loading…"], workspace["Try again"]];
    }
    const [title, loading, retry] = copy;
    const [failed, slow] = errors[code] ?? [];
    if ([title, loading, retry, failed, slow].some(message => typeof message !== "string" || !message.trim())) {
      throw new Error(`Missing dashboard loading copy for ${code}`);
    }
    return [key, { code, dir: RTL_LANGUAGES.has(code) ? "rtl" : "ltr", title, loading, retry, failed, slow }];
  }));
  return escapeAttribute(JSON.stringify(Object.fromEntries(entries)));
}

export async function renderDashboardLoading(profile, manager) {
  // Keep the first-paint CSS and line art inline, sourced from the Manager loader.
  const style = manager.match(/<style id="manager-loading-styles">[\s\S]*?<\/style>/)?.[0];
  const art = manager.match(block("loading art"))?.[0];
  const script = manager.match(/<script src="\/js\/manager-loading\.js\?v=[^"]+"><\/script>/)?.[0];
  if (!style || !art || !script || !block("dashboard loader head").test(profile) || !block("loading art").test(profile)) {
    throw new Error("Missing shared dashboard loading markup");
  }
  const head = renameLoader(style).replace("    </style>", monochrome);
  const localizedScript = script.replace("></script>", ` data-languages='${await languageTable()}'></script>`);
  return profile
    .replace(block("dashboard loader head"), (_, start, end) => `${start}\n    ${head}\n    ${localizedScript}\n    ${end}`)
    .replace(block("loading art"), () => renameLoader(art));
}

export function withoutDashboardLoading(profile) {
  const line = name => new RegExp(`^    ${block(name).source}\\n`, "m");
  return profile
    .replace(line("dashboard loader head"), "")
    .replace(line("dashboard loader body"), "")
    .replace(" data-dashboard-loading", "")
    .replaceAll(' media="print" data-dashboard-style', "")
    .replace(' inert aria-busy="true"', "");
}
