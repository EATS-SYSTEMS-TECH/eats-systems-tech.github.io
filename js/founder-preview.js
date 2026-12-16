import { safeDashboardPath } from "./platform-model.js";
import { localeQuery } from "./site-locale.js";
import { workspaceText } from "./workspace-copy.js";
import { founderPreviewCopy } from "./founder-preview-copy.js";

const storageKey = "wifigate-founder-preview";
const products = ["manager", "pay", "host"];
const productLabel = id => `WIFIGATE ${id[0].toUpperCase()}${id.slice(1)}`;
const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

export function canPreviewDashboard(identity) {
  return identity?.user?.emailVerified === true && identity.platformRole === "admin" && identity.mfa?.verified === true;
}

export function clearFounderPreview() {
  try { sessionStorage.removeItem(storageKey); } catch { /* Storage is unavailable. */ }
}

function remember(state) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(state));
    return true;
  } catch { return false; }
}

export function readFounderPreview(identity) {
  if (!canPreviewDashboard(identity)) return null;
  try {
    const state = JSON.parse(sessionStorage.getItem(storageKey));
    if (state?.owner !== identity.user.uid || !Array.isArray(state.products)) return null;
    return {
      owner: state.owner,
      products: products.filter(id => state.products.includes(id)),
      returnTo: safeDashboardPath(state.returnTo),
      illustration: state.illustration,
      setIllustration(choice) {
        this.illustration = choice;
        remember(this);
      },
    };
  } catch { return null; }
}

export function previewLink(page, language) {
  const query = new URLSearchParams(localeQuery(language));
  query.set("preview", page);
  return `/dashboard/?${query}`;
}

export function previewPage(state) {
  const page = new URLSearchParams(location.search).get("preview");
  return state.products.includes(page) ? page : "profile";
}

export function previewCopy(language) {
  return founderPreviewCopy[language] ?? founderPreviewCopy.en;
}

function sampleEstimate(amount) {
  return {
    kind: "monthly-estimate",
    currency: "USD",
    monthlyCents: amount,
    lines: {
      gates: { amountCents: amount, quantity: 1 },
      dualControls: { amountCents: 0, quantity: 0 },
      groups: { amountCents: 0, quantity: 0 },
      organizations: { amountCents: 0, quantity: 0 },
    },
  };
}

export function previewIdentity(selection, language) {
  const financials = { manager: sampleEstimate(190), host: sampleEstimate(600) };
  return {
    user: { uid: "dashboard-preview-user", email: "example@example.test", displayName: previewCopy(language).sample, emailVerified: true },
    platformRole: null,
    mfa: { enrolled: true, verified: true },
    products: Object.fromEntries(products.map(id => [
      id, selection.includes(id)
        ? { state: "active", role: "user", financials: financials[id] }
        : { state: "no-plan" },
    ])),
  };
}

export function mountFounderPreview({ identity, language, product, state, onChange }) {
  if (!canPreviewDashboard(identity)) return;
  const text = previewCopy(language);
  const active = Boolean(state);
  const root = element("aside", "founder-preview");
  root.dataset.founderPreview = active ? "active" : "ready";
  root.setAttribute("aria-label", text.title);
  const toggle = element("button", "founder-preview__toggle");
  toggle.type = "button";
  toggle.setAttribute("aria-controls", "founder-preview-panel");
  const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chevron.setAttribute("class", "founder-preview__chevron");
  chevron.setAttribute("viewBox", "0 0 20 20");
  chevron.setAttribute("aria-hidden", "true");
  const direction = document.createElementNS("http://www.w3.org/2000/svg", "path");
  direction.setAttribute("d", "m5 12 5-5 5 5");
  chevron.append(direction);
  toggle.append(element("span", "", active ? text.active : text.title), chevron);
  toggle.title = active ? text.active : text.title;

  const panel = element("div", "founder-preview__panel");
  panel.id = "founder-preview-panel";
  const header = element("div", "founder-preview__header");
  const title = element("h2", "", text.title);
  const about = element("button", "founder-preview__about", "?");
  about.type = "button";
  about.setAttribute("aria-label", text.about);
  about.setAttribute("aria-expanded", "false");
  about.setAttribute("aria-controls", "founder-preview-help");
  header.append(title, about);
  const help = element("p", "founder-preview__help", text.help);
  help.id = "founder-preview-help";
  help.hidden = true;
  about.addEventListener("click", () => {
    help.hidden = !help.hidden;
    about.setAttribute("aria-expanded", String(!help.hidden));
  });
  panel.append(header, help);

  const access = element("fieldset", "founder-preview__access");
  access.append(element("legend", "", text.access));
  const initial = state?.products ?? (products.includes(product) ? [product] : ["manager"]);
  const controls = products.map(id => {
    const label = element("label", "founder-preview__option");
    const input = element("input");
    input.type = "checkbox";
    input.value = id;
    input.checked = initial.includes(id);
    const name = element("bdi", "", productLabel(id));
    name.dir = "ltr";
    label.append(input, name);
    access.append(label);
    return input;
  });
  const selection = () => controls.filter(input => input.checked).map(input => input.value);
  panel.append(access);
  const pages = element("nav", "founder-preview__pages");
  pages.setAttribute("aria-label", text.page);
  function displayPages() {
    const current = previewPage(state);
    pages.replaceChildren(...["profile", ...state.products].map(page => {
      const link = element("a", "", page === "profile"
        ? workspaceText(language, "הפרופיל שלי", "My profile")
        : productLabel(page));
      link.href = previewLink(page, language);
      if (page === current) link.setAttribute("aria-current", "page");
      return link;
    }));
  }
  if (active) {
    panel.append(pages);
    displayPages();
    access.addEventListener("change", () => {
      state.products = selection();
      remember(state);
      if (new URLSearchParams(location.search).get("preview") !== previewPage(state))
        history.replaceState(null, "", previewLink("profile", language));
      displayPages();
      onChange?.();
    });
  }

  const action = element("button", "founder-preview__action", active ? text.exit : text.start);
  action.type = "button";
  action.addEventListener("click", () => {
    if (active) {
      clearFounderPreview();
      const back = new URL(state.returnTo ?? ("/dashboard/" + localeQuery(language)), location.origin);
      back.searchParams.delete("preview");
      location.assign(back.pathname + back.search + back.hash);
      return;
    }
    const checked = selection();
    const returnTo = safeDashboardPath(location.pathname + location.search + location.hash);
    if (!remember({ owner: identity.user.uid, products: checked, returnTo })) return;
    location.assign(previewLink(checked.includes(product) ? product : "profile", language));
  });
  panel.append(action);
  function open(expanded, restoreFocus = false) {
    panel.hidden = !expanded;
    toggle.setAttribute("aria-expanded", String(expanded));
    if (restoreFocus) toggle.focus();
  }
  toggle.addEventListener("click", () => {
    const expanded = panel.hidden;
    open(expanded);
    if (expanded) controls[0].focus();
  });
  root.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      open(false, true);
    }
  });
  root.append(panel, toggle);
  open(active && !matchMedia("(max-width: 600px)").matches);
  document.body.append(root);
  return () => root.remove();
}
