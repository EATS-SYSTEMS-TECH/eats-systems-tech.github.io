import { readFile } from "node:fs/promises";
import { RTL_LANGUAGES, SITE_LANGUAGES } from "../../js/site-languages.js";

const block = name => new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(<!-- /${name} -->)`);
const loadingScript = /<script src="(\/js\/manager-loading\.js\?v=[^"]+)"(?: data-languages='[^']*')?><\/script>/;
const renameLoader = html => html.replaceAll("manager-loading", "dashboard-loading");
const renameHostLoader = html => html.replaceAll("manager-loading", "host-loading");
const fillBlock = (html, name, content) =>
  html.replace(block(name), (_, start, end) => `${start}\n    ${content}\n    ${end}`);
const escapeAttribute = value => value.replaceAll("&", "&amp;").replaceAll("'", "&#39;").replaceAll("<", "&lt;");
const readJson = async url => JSON.parse(await readFile(url, "utf8"));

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
        --loading-signal-outline: #303030;
        --loading-link-hover: #ededed;
      }
    </style>`;

const hostTitleOnly = `
      #host-loading:not([data-needs-attention]) #host-loading-label {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      #host-loading:not([data-needs-attention]) #host-loading-retry { display: none; }
    </style>`;

async function localizedScript(src, loadCopy) {
  const entries = await Promise.all(SITE_LANGUAGES.map(async ({ code }) => [
    code.toLowerCase(),
    { code, dir: RTL_LANGUAGES.has(code) ? "rtl" : "ltr", ...await loadCopy(code) },
  ]));
  const languages = escapeAttribute(JSON.stringify(Object.fromEntries(entries)));
  return `<script src="${src}" data-languages='${languages}'></script>`;
}

async function profileScript(src) {
  const errors = await readJson(new URL("dashboard-loading-copy.json", import.meta.url));
  const builtIn = {
    en: ["Dashboard", "Loading…", "Try again"],
    he: ["לוח הבקרה", "טוענים…", "נסו שוב"],
  };
  return localizedScript(src, async code => {
    let copy = builtIn[code];
    if (!copy) {
      const workspace = await readJson(new URL(`../../assets/i18n/workspace/${code.toLowerCase()}.json`, import.meta.url));
      copy = [workspace.Dashboard, workspace["Loading…"], workspace["Try again"]];
    }
    const [title, loading, retry] = copy;
    const [failed, slow] = errors[code] ?? [];
    if ([title, loading, retry, failed, slow].some(message => typeof message !== "string" || !message.trim())) {
      throw new Error(`Missing dashboard loading copy for ${code}`);
    }
    return { title, loading, retry, failed, slow };
  });
}

function workspaceScript(src, title, translations) {
  return localizedScript(src, code => {
    const row = translations[code];
    if (!Array.isArray(row) || row.length !== 7 || row.some(message => typeof message !== "string" || !message.trim())) {
      throw new Error(`Missing workspace loading copy for ${code}`);
    }
    const [checking, preparing, finishing, slow, failed, retry, progress] = row;
    return { title, stages: [checking, preparing, finishing], slow, failed, retry, progress };
  });
}

export async function renderDashboardLoading(profile, manager, host) {
  // Keep the first-paint CSS and line art inline, sourced from the Manager loader.
  const style = manager.match(/<style id="manager-loading-styles">[\s\S]*?<\/style>/)?.[0];
  const art = manager.match(block("loading art"))?.[0];
  const section = manager.match(/<section id="manager-loading"[^>]*>[\s\S]*?<\/section>/)?.[0];
  const src = manager.match(loadingScript)?.[1];
  if (!style || !art || !section || !src ||
      !block("dashboard loader head").test(profile) || !block("loading art").test(profile) ||
      !block("host loader head").test(host) || !block("host loader body").test(host)) {
    throw new Error("Missing shared dashboard loading markup");
  }
  const profileStyle = renameLoader(style).replace("    </style>", monochrome);
  const hostStyle = renameHostLoader(style).replace("    </style>", hostTitleOnly);
  const hostTitle = "WIFIGATE HOST";
  const translations = await readJson(new URL("manager-loading-copy.json", import.meta.url));
  const [profileLoader, managerLoader, hostLoader] = await Promise.all([
    profileScript(src),
    workspaceScript(src, "WIFIGATE Manager", translations),
    workspaceScript(src, hostTitle, translations),
  ]);
  return {
    profile: fillBlock(profile, "dashboard loader head", `${profileStyle}\n    ${profileLoader}`)
      .replace(block("loading art"), () => renameLoader(art)),
    manager: manager.replace(loadingScript, () => managerLoader),
    host: fillBlock(fillBlock(host, "host loader head", `${hostStyle}\n    ${hostLoader}`),
      "host loader body", renameHostLoader(section).replace("WIFIGATE Manager", hostTitle)),
  };
}

export function withoutDashboardLoading(profile) {
  const line = name => new RegExp(`^    ${block(name).source}\\n`, "m");
  return profile
    .replace(line("dashboard loader head"), "")
    .replace(line("dashboard loader body"), "")
    .replace(" data-dashboard-loading", "")
    .replace(" data-profile-dashboard", "")
    .replace(/^    <link rel="stylesheet" href="\/css\/profile-dashboard\.css\?v=[^"]+" media="print" data-dashboard-style \/>\n/m, "")
    .replace(/^      <div class="profile-dashboard-overview">\n([\s\S]*?)\n      <\/div><!-- \/profile-dashboard-overview -->\n/m,
      (_, content) => content.replace(/^  /gm, "") + "\n")
    .replace(/(^      <section id="profile-subscriptions"[\s\S]*?^      <\/section>\n)(^      <section\n        id="platform-account-panel"[\s\S]*?^      <\/section>\n)/m, "$2$1")
    .replaceAll(' media="print" data-dashboard-style', "")
    .replace(' inert aria-busy="true"', "");
}
