import { canOpenProduct, entitledProductIds, hiddenProductIds, productWorkspaceState } from "./platform-model.js";
import { localeQuery } from "./site-locale.js";
import { founderAreaIds, founderAreaName } from "./founder-areas.js";
import { workspaceText } from "./workspace-copy.js";
import { platformText } from "./platform-copy.js";
import { attachPopover } from "./popover.js";

// The product pill shows the current page and the account's entitled workspaces.
// Products that need another step remain disabled with an explanation.
export const productIconPaths = Object.freeze({
  host: "M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M8 14h3m-3 4h6",
  pay: "M3 8h18M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M7 15h4",
  manager: "M14 7a5 5 0 1 1-5 5L3 18v3h3v-3h3l3-3M17 6h.01",
});

const reasonKeys = {
  "no-plan": "reasonNoPlan",
  pending: "reasonPending",
  blocked: "reasonBlocked",
  "mfa-required": "reasonMfa",
  unavailable: "reasonUnavailable",
};

const productName = (id) => id[0].toUpperCase() + id.slice(1);
const renderedMenus = new WeakMap();

function svg(path, className) {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  if (className) icon.setAttribute("class", className);
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", path);
  icon.append(shape);
  return icon;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function productLink(id, language = "en") {
  return `/dashboard/${id}/` + localeQuery(language);
}

export function clearProductSwitcher(container) {
  renderedMenus.delete(container);
  container.closeProductSwitcher?.();
  container.closeProductSwitcher = undefined;
  container.replaceChildren();
}

export function renderProductSwitcher(
  container,
  identity,
  selected,
  language = "en",
  context = "",
  { profileHref = "/dashboard/" + localeQuery(language), productHref = productLink } = {},
) {
  const copy = platformText(language);
  const products = entitledProductIds(identity).map(id => ({
    id,
    state: productWorkspaceState(identity, id),
    href: productHref(id, language),
  }));
  const menu = JSON.stringify([language, selected, context, profileHref, products]);
  // Background access checks should leave an unchanged menu and its focus in place.
  if (renderedMenus.get(container) === menu) return;
  container.closeProductSwitcher?.();
  const button = element("button", "product-switcher__button");
  button.type = "button";
  button.id = "product-switcher-button";
  button.dataset.currentProduct = selected || context || "all";
  const contextLabel = founderAreaIds.includes(context) || context === "reviews" || context === "cloud-profitability"
    ? founderAreaName(language, context)
    : workspaceText(language, "הפרופיל שלי", "My profile");
  const markCurrent = (item) => {
    const badge = element(
      "span",
      "product-switcher__current",
      workspaceText(language, "אתם כאן", "You are here"),
    );
    badge.setAttribute("aria-hidden", "true");
    item.append(badge);
  };
  const currentLabel = selected ? `WIFIGATE ${productName(selected)}` : contextLabel;
  button.setAttribute("aria-label", products.length ? `${copy.switchProduct}: ${currentLabel}` : currentLabel);
  const name = element("span", "product-switcher__name");
  if (selected) {
    name.dir = "ltr";
    name.append(
      element("span", "product-switcher__brand", "WIFIGATE "),
      productName(selected),
    );
  } else name.textContent = contextLabel;
  const dot = element("span", "product-switcher__dot");
  dot.setAttribute("aria-hidden", "true");
  button.append(dot, name, svg("m6 9 6 6 6-6", "product-switcher__chevron"));

  const popover = element("div", "product-switcher__popover");
  popover.id = "product-switcher-popover";
  const list = element("ul", "product-switcher__list");
  list.id = "product-switcher-list";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", copy.products);
  list.tabIndex = -1;
  const options = products.map(({ id, state }) => {
    const enabled = canOpenProduct(identity, id);
    const option = element("li", "product-switcher__option");
    option.id = `product-option-${id}`;
    option.dataset.productOption = id;
    option.dataset.productState = state;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", String(id === selected));
    if (!enabled) option.setAttribute("aria-disabled", "true");
    const icon = element("span", "product-switcher__icon");
    icon.append(svg(productIconPaths[id]));
    const label = element("span", "product-switcher__label");
    const title = element("strong", "", `WIFIGATE ${productName(id)}`);
    title.dir = "ltr";
    const stateLabel =
      ["host", "manager"].includes(id) && state === "pending"
        ? copy[`${id}Pending`]
        : copy[state];
    label.append(title, element("span", "product-switcher__state", stateLabel));
    option.append(icon, label);
    if (id === selected) markCurrent(option);
    if (!enabled) {
      const tip = element("span", "product-switcher__tip", "ⓘ");
      tip.setAttribute("aria-hidden", "true");
      const reason = element(
        "span",
        "product-switcher__reason",
        hiddenProductIds.includes(id) ? copy.workspaceUnavailable : copy[reasonKeys[state]] ?? copy.reasonUnavailable,
      );
      reason.id = `product-reason-${id}`;
      reason.setAttribute("role", "tooltip");
      option.setAttribute("aria-describedby", reason.id);
      option.append(tip, reason);
    }
    return option;
  });
  list.append(...options);
  const all = element("a", "product-switcher__all");
  all.href = profileHref;
  all.append(element(
    "span",
    "product-switcher__profile-label",
    workspaceText(language, "הפרופיל שלי", "My profile"),
  ));
  if (!selected && !context) {
    all.setAttribute("aria-current", "page");
    markCurrent(all);
  }
  all.append(svg("M5 12h14m-6-6 6 6-6 6", "product-switcher__profile-arrow"));
  const footer = element("div", "product-switcher__footer");
  footer.append(all);
  if (options.length) {
    button.setAttribute("aria-haspopup", "listbox");
    popover.append(list);
  }
  button.setAttribute("aria-controls", options.length ? list.id : popover.id);
  popover.append(footer);

  let active = -1;
  function setActive(index) {
    if (!options.length) return;
    active = (index + options.length) % options.length;
    options.forEach((option, position) =>
      option.classList.toggle("is-active", position === active),
    );
    list.setAttribute("aria-activedescendant", options[active].id);
  }
  const popup = attachPopover(button, popover, {
    align: "center",
    focus: () => options.length ? list : all,
    onOpen: () => {
      const current = options.findIndex(
        (option) => option.dataset.productOption === selected,
      );
      setActive(current >= 0 ? current : 0);
    },
    onClose: () => {
      list.removeAttribute("aria-activedescendant");
      for (const option of options) option.classList.remove("is-active");
    },
  });
  function choose(option) {
    if (option.getAttribute("aria-disabled") === "true") {
      setActive(options.indexOf(option));
      return;
    }
    popup.close(true);
    const id = option.dataset.productOption;
    if (id !== selected) location.assign(products[options.indexOf(option)].href);
  }
  button.addEventListener("keydown", (event) => {
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    popup.open();
  });
  list.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") setActive(active + 1);
    else if (event.key === "ArrowUp") setActive(active - 1);
    else if (event.key === "Home") setActive(0);
    else if (event.key === "End") setActive(options.length - 1);
    else if (event.key === "Enter" || event.key === " ")
      choose(options[active]);
    else return;
    event.preventDefault();
  });
  for (const option of options)
    option.addEventListener("click", () => choose(option));
  container.closeProductSwitcher = () => popup.close();
  container.replaceChildren(button, popover);
  renderedMenus.set(container, menu);
}
