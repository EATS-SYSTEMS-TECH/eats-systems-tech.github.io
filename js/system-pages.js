import { workspaceText } from "./workspace-copy.js";

// All loaded records remain searchable. Only create DOM, artwork and actions
// for the current page of each row or grid.
const pageSize = 100;
const pages = /* @__PURE__ */ new WeakMap();

export function showSystemPageFor(root, systemId) {
  if (!systemId) return;
  for (const grid of root.querySelectorAll("[data-system-pages]")) {
    if (pages.get(grid)?.(systemId)) return;
  }
}

export function clearSystemPages(grid) {
  pages.delete(grid);
  delete grid.dataset.systemPages;
  grid.replaceChildren();
}

export function mountSystemPages(grid, systems, render, language, onChange = () => {}) {
  const controls = document.createElement("div");
  controls.className = "system-pages";
  controls.setAttribute("role", "group");
  let found = systems;
  let start = 0;
  const counter = document.createElement("bdi");
  counter.setAttribute("aria-live", "polite");
  const label = (he, en) => workspaceText(language, he, en);
  const step = (title, delta) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "manager-button";
    button.textContent = title;
    button.addEventListener("click", () => {
      paint(start + delta);
      if (button.disabled) (delta > 0 ? previous : next).focus({ preventScroll: true });
      grid.scrollIntoView({ block: "nearest" });
    });
    return button;
  };
  const previous = step(label("מערכות קודמות", "Previous systems"), -pageSize);
  const next = step(label("מערכות נוספות", "More systems"), pageSize);
  controls.append(previous, counter, next);

  function paint(offset) {
    start = offset;
    const end = Math.min(start + pageSize, found.length);
    const fragment = document.createDocumentFragment();
    for (let i = start; i < end; i++) fragment.append(render(found[i]));
    grid.replaceChildren(fragment);
    grid.scrollLeft = 0;
    counter.textContent = found.length ? `${start + 1}–${end} / ${found.length}` : "0";
    controls.hidden = found.length <= pageSize;
    // The toolbar's flex layout would otherwise override native [hidden].
    controls.classList.toggle("manager-toolbar", !controls.hidden);
    previous.disabled = start === 0;
    next.disabled = end === found.length;
    onChange(found.length);
  }

  clearSystemPages(grid);
  if (systems.length > pageSize) {
    grid.dataset.systemPages = "";
    pages.set(grid, (id) => {
      const index = found.findIndex((item) => item.id === id);
      if (index < 0) return false;
      if (index < start || index >= start + pageSize) paint(index - index % pageSize);
      return true;
    });
  }
  paint(0);
  return {
    controls,
    filter(predicate) {
      found = predicate ? systems.filter(predicate) : systems;
      paint(0);
    },
  };
}
