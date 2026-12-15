import { attachPopover } from "./popover.js";
import { SITE_LANGUAGES } from "./site-languages.js";
import { localePrefix, withSiteLocale } from "./site-locale.js";
import { workspaceText } from "./workspace-copy.js";

// Match the public site's flag, language name and compact dropdown while
// retaining the current dashboard route, query parameters and fragment.
export function renderPlatformLanguage(select, language, label) {
  if (!select) return;
  const website = select.closest("header")?.querySelector(".dashboard-website-link");
  if (website) {
    const name = workspaceText(language, "אתר WIFIGATE", "WIFIGATE Website");
    website.href = localePrefix(language) + "/";
    website.setAttribute("aria-label", name);
    website.title = name;
    const text = website.querySelector("span");
    if (text) {
      text.dir = "auto";
      text.textContent = name;
    }
  }
  const choices = SITE_LANGUAGES;
  const wrapper = document.createElement("div");
  wrapper.className = "platform-language";
  const button = document.createElement("button");
  button.id = select.id;
  button.type = "button";
  button.className = "platform-language__button";
  button.setAttribute("aria-label", label);
  button.setAttribute("aria-controls", "platform-language-options");
  button.setAttribute("aria-expanded", "false");
  const panel = document.createElement("nav");
  panel.id = "platform-language-options";
  panel.className = "platform-language__dropdown";
  panel.setAttribute("aria-label", label);
  panel.hidden = true;
  function flag(choice) {
    const image = document.createElement("img");
    image.src = `/assets/img/flags/${choice.flagSrc}`;
    image.alt = "";
    image.width = 30;
    image.height = 20;
    return image;
  }
  const selected = choices.find((choice) => choice.code === language) ?? choices[0];
  button.title = `${label}: ${selected.label}`;
  button.setAttribute("aria-label", `${label}: ${selected.label}`);
  button.append(flag(selected));
  for (const choice of choices) {
    const link = document.createElement("a");
    link.href = withSiteLocale(new URL(location.href), choice.code).href;
    link.lang = choice.code;
    link.hreflang = choice.code;
    if (choice.code === language) link.setAttribute("aria-current", "true");
    link.append(flag(choice), document.createTextNode(choice.label));
    panel.append(link);
  }
  wrapper.append(button, panel);
  select.replaceWith(wrapper);
  const popover = attachPopover(button, panel, {
    align: "end",
    focus: () => panel.querySelector('[aria-current="true"]'),
    onOpen: () => {
      // Host changes views with history.pushState, after this menu is mounted.
      // Resolve the links when opened so switching language keeps that view.
      for (const link of panel.querySelectorAll("a[lang]")) {
        link.href = withSiteLocale(new URL(location.href), link.lang).href;
      }
    },
  });
  button.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      popover.open();
    }
  });
}
