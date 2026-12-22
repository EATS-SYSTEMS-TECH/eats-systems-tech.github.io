import { readFile } from "node:fs/promises";
import { RTL_LANGUAGES, SITE_LANGUAGES } from "../../js/site-languages.js";

const block = name => new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(<!-- /${name} -->)`);
const loadingScript = /<script src="(\/js\/manager-loading\.js\?v=[^"]+)"(?: data-languages='[^']*')?><\/script>/;
const renameLoader = html => html.replaceAll("manager-loading", "dashboard-loading");
const fillBlock = (html, name, content) =>
  html.replace(block(name), (_, start, end) => `${start}\n    ${content}\n    ${end}`);
const escapeAttribute = value => value.replaceAll("&", "&amp;").replaceAll("'", "&#39;").replaceAll("<", "&lt;");
const readJson = async url => JSON.parse(await readFile(url, "utf8"));

const profileArtwork = `
      html[data-dashboard-loading] .platform-admin-tools { visibility: hidden !important; }
      #dashboard-loading { font-family: Manrope, Rubik, Arial, sans-serif; }
      #dashboard-loading .dashboard-loading__panel {
        grid-template-columns: minmax(0, 1fr);
        gap: 18px;
      }
      #dashboard-loading .dashboard-loading__panel::before,
      #dashboard-loading .dashboard-loading__panel::after {
        content: "";
        display: block;
        background: center / contain no-repeat;
      }
      #dashboard-loading .dashboard-loading__panel::before {
        inline-size: min(146px, 60%);
        aspect-ratio: 416 / 96;
        background-image: url("/assets/img/wifigate-horizontal-logo.webp");
      }
      #dashboard-loading .dashboard-loading__panel::after {
        grid-row: 2;
        inline-size: 88%;
        aspect-ratio: 716 / 237;
        background-image: url("/assets/img/dashboard/welcome.svg");
      }
      html.a11y-reduced-motion #dashboard-loading .dashboard-loading__panel::after {
        background-image: url("/assets/img/dashboard/welcome.svg?motion=off#still");
      }
      @media (prefers-reduced-motion: reduce) {
        #dashboard-loading .dashboard-loading__panel::after {
          background-image: url("/assets/img/dashboard/welcome.svg?motion=off#still");
        }
      }
      #dashboard-loading strong { font-size: 29px; overflow-wrap: anywhere; }
      #dashboard-loading :is(p, a) { overflow-wrap: anywhere; }
      @media (max-width: 740px) {
        #dashboard-loading .dashboard-loading__panel::before { inline-size: min(132px, 60%); }
        #dashboard-loading .dashboard-loading__panel::after { inline-size: 100%; }
        #dashboard-loading strong { font-size: 22px; }
      }
      @media (max-height: 560px) {
        #dashboard-loading { padding-block: 12px; }
        #dashboard-loading .dashboard-loading__panel { gap: 10px; padding-block: 14px; }
        #dashboard-loading .dashboard-loading__panel::after { display: none; }
      }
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

export async function renderDashboardLoading(profile, manager, host, social) {
  // Keep the first-paint CSS and line art inline, sourced from the Manager loader.
  const style = manager.match(/<style id="manager-loading-styles">[\s\S]*?<\/style>/)?.[0];
  const art = manager.match(block("loading art"))?.[0];
  const section = manager.match(/<section id="manager-loading"[^>]*>[\s\S]*?<\/section>/)?.[0];
  const src = manager.match(loadingScript)?.[1];
  const header = profile.match(/<header class="platform-header">[\s\S]*?<\/header>/)?.[0];
  if (!header || !["social loader head", "social loader body", "shared dashboard header"].every(name => block(name).test(social)) ||
      !style || !art || !section || !src ||
      !block("dashboard loader head").test(profile) || !block("loading art").test(profile) ||
      !block("host loader head").test(host) || !block("host loader body").test(host)) {
    throw new Error("Missing shared dashboard loading markup");
  }
  const profileStyle = renameLoader(style).replace("    </style>", profileArtwork);
  const translations = await readJson(new URL("manager-loading-copy.json", import.meta.url));
  async function renderWorkspace(html, name, title) {
    const rename = markup => markup.replaceAll("manager-loading", name + "-loading");
    const script = await workspaceScript(src, title, translations);
    return fillBlock(fillBlock(html, name + " loader head", rename(style) + "\n    " + script),
      name + " loader body", rename(section).replace("WIFIGATE Manager", title));
  }
  const [profileLoader, managerLoader, renderedHost, renderedSocial] = await Promise.all([
    profileScript(src), workspaceScript(src, "WIFIGATE Manager", translations),
    renderWorkspace(host, "host", "WIFIGATE HOST"), renderWorkspace(social, "social", "WIFIGATE Social Media"),
  ]);
  return {
    profile: fillBlock(profile, "dashboard loader head", `${profileStyle}\n    ${profileLoader}`)
      .replace(block("loading art"), () => renameLoader(art)),
    manager: manager.replace(loadingScript, () => managerLoader),
    host: renderedHost,
    social: fillBlock(renderedSocial, "shared dashboard header", header),
  };
}

export function withoutDashboardLoading(profile) {
  const line = name => new RegExp(`^    ${block(name).source}\\n`, "m");
  return profile
    .replace(line("dashboard loader head"), "")
    .replace(line("dashboard loader body"), "")
    .replace(" data-dashboard-loading", "")
    .replace(" data-profile-dashboard", "")
    .replace(/^    <link rel="stylesheet" href="\/css\/profile-dashboard\.css\?v=[^"]+" media="print" data-dashboard-style \/>\n/gm, "")
    .replace(/^      <div class="profile-dashboard-overview">\n([\s\S]*?)\n      <\/div><!-- \/profile-dashboard-overview -->\n/m,
      (_, content) => content.replace(/^  /gm, "") + "\n")
    .replace(/(^      <section id="profile-subscriptions"[\s\S]*?^      <\/section>\n)(^      <section\n        id="platform-account-panel"[\s\S]*?^      <\/section>\n)/m, "$2$1")
    .replaceAll(' media="print" data-dashboard-style', "")
    .replace(' inert aria-busy="true"', "");
}
