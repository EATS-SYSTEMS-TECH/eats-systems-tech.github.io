import { workspaceText } from "./workspace-copy.js";
// Presentation only: existing row actions, CSV flows and gate writes are reused.
import { createManagerSectionHeading } from "./manager-section-heading.js";
import { managerLocationArt } from "./manager-art.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { localeDirection } from "./site-locale.js";

export function managerPersonInitials(name) {
  const words = String(name || "").trim().split(/\s+/);
  const initials = [words[0], words.length > 1 ? words.at(-1) : ""]
    .map(word => Array.from(word)[0] || "").join("");
  return initials.toUpperCase() || "?";
}

export function organizeManagerPeople(content, { language, tab, rows, editor, status, count: total, capacity, gateName }) {
  const t = (h, e) => workspaceText(language, h, e);
  const el = (tag, text, cls) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (cls) element.className = cls;
    return element;
  };
  const panel = content.querySelector(".manager-action-panel");
  const displayed = content.querySelector('[data-people-action="displayed"]');
  if (displayed) displayed.textContent = t("ייצוא הרשומות שנטענו", "Export loaded records");
  const more = content.querySelector('[data-people-action="more"]');
  const loadAll = content.querySelector('[data-people-action="load-all"]');
  const all = content.querySelector('[data-people-action="all"]');
  const importButton = content.querySelector('[data-people-action="import"]');
  const wrap = content.querySelector(".manager-table-wrap");
  const table = wrap?.querySelector("table");
  const workspace = el("section", undefined, "manager-people-workspace");
  const used = more ? total : rows.length;
  const format = new Intl.NumberFormat(language);
  const usage = Number.isInteger(used) && used >= rows.length && capacity >= used && capacity > 0
    ? `${format.format(used)} / ${format.format(capacity)}`
    : "";
  const header = createManagerSectionHeading({
    title: tab === "users" ? t("משתמשים", "Users") : t("מנהלים", "Administrators"),
    description: [gateName, usage].filter(Boolean).join(" · ") ||
      t("ניהול פרטי הקשר והגישה למערכת הנבחרת", "Manage contact details and access to the selected system"),
    icon: tab === "users" ? "people" : "admin", level: "h4", className: "manager-people-header",
  });
  const tools = el("div", undefined, "manager-people-tools");
  const add = el("button", tab === "users" ? t("הוספת משתמש", "Add user") : t("הוספת מנהל", "Add administrator"), "manager-button primary");
  add.type = "button";
  add.prepend(managerUiIcon("add"));
  // Add and edit open the same gate form in a modal dialog.
  const dialog = el("dialog", undefined, "manager-people-editor manager-people-dialog");
  dialog.dir = localeDirection(language);
  dialog.id = `manager-people-dialog-${tab}`;
  dialog.setAttribute("aria-labelledby", `${dialog.id}-title`);
  dialog.setAttribute("aria-describedby", `${dialog.id}-note`);
  const dialogHead = el("header", undefined, "manager-people-dialog-head");
  const badge = el("span", undefined, "manager-people-dialog-icon");
  badge.setAttribute("aria-hidden", "true");
  badge.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M19 8v6M16 11h6"/></svg>';
  const titles = el("div");
  const title = el("h2", add.textContent);
  title.id = `${dialog.id}-title`;
  const note = el("p", t("בדקו את הפרטים. השמירה בבקר דורשת אישור נוסף.", "Review the details. Saving to the controller requires a separate confirmation."));
  note.id = `${dialog.id}-note`;
  titles.append(title, note);
  const close = el("button", undefined, "manager-people-dialog-close");
  close.type = "button";
  close.setAttribute("aria-label", t("סגירה", "Close"));
  close.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  dialogHead.append(badge, titles, close);
  for (const [keys, label, cls] of [
    [["name", "email", "countryCode", "localNumber"], t("פרטי קשר", "Contact details"), "manager-people-contact-fields"],
    [["floorNumber", "apartmentNumber", "parkingNumber"], t("פרטי מיקום", "Location details"), "manager-people-location-fields"],
  ]) {
    const group = el("fieldset", undefined, cls);
    group.append(el("legend", label));
    for (const key of keys) group.append(editor.elements[key].closest("label"));
    editor.insertBefore(group, editor.querySelector('button[type="submit"]'));
  }
  // Gate errors are reported in the workspace status, which the modal covers.
  const failure = el("p", "", "manager-people-dialog-error");
  failure.setAttribute("role", "alert");
  failure.hidden = true;
  const showFailure = () => {
    const error = dialog.open && status?.dataset.state === "error" ? status.textContent : "";
    failure.textContent = error;
    failure.hidden = !error;
  };
  if (status) new MutationObserver(showFailure).observe(status, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["data-state"] });
  // A new attempt starts without the previous attempt's error.
  editor.addEventListener("submit", () => { failure.textContent = ""; failure.hidden = true; }, true);
  const submit = editor.querySelector('button[type="submit"]');
  const actions = el("div", undefined, "manager-people-dialog-actions");
  const cancel = el("button", t("ביטול", "Cancel"), "manager-button");
  cancel.type = "button";
  cancel.addEventListener("click", () => dialog.close());
  close.addEventListener("click", () => dialog.close());
  actions.append(cancel, submit);
  editor.append(failure, actions);
  dialog.append(dialogHead, editor);
  let returnFocus = add;
  dialog.openEditor = (heading, editing = false) => {
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : add;
    title.textContent = heading;
    submit.textContent = editing ? t("שמירת שינויים", "Save changes") : heading;
    failure.hidden = true;
    if (!dialog.open) dialog.showModal();
    editor.elements.name.focus();
  };
  dialog.addEventListener("close", () => {
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  });
  add.addEventListener("click", () => {
    editor.reset();
    // A new person: the phone is editable and is checked against the gate.
    delete editor.dataset.editingPhone;
    for (const key of ["countryCode", "localNumber"]) if (editor.elements[key]) editor.elements[key].readOnly = false;
    dialog.openEditor(add.textContent);
  });
  const exports = el("details", undefined, "manager-people-exports");
  const exportLabel = el("summary", t("ייצוא CSV", "Export CSV"), "manager-button");
  exportLabel.prepend(managerUiIcon("export"));
  exports.append(exportLabel);
  const exportOptions = el("div", undefined, "manager-people-export-options");
  for (const button of [displayed, all]) if (button) exportOptions.append(button);
  exports.append(exportOptions);
  exports.addEventListener("keydown", event => {
    if (event.key === "Escape" && exports.open) {
      event.preventDefault(); exports.open = false; exportLabel.focus();
    }
  });
  workspace.addEventListener("click", event => {
    if (!exports.contains(event.target) || event.target.closest("button")) exports.open = false;
  });
  header.append(add);
  if (importButton) {
    const download = managerUiIcon("export");
    download.classList.add("manager-import-icon");
    importButton.prepend(download);
    tools.append(importButton);
  }
  tools.append(exports);
  const filter = el("div", undefined, "manager-people-filter");
  const searchLabel = el("label", undefined, "manager-people-search-field");
  const search = el("input");
  search.type = "search";
  search.setAttribute("aria-label", t("חיפוש ברשומות שנטענו", "Search loaded records"));
  search.placeholder = t("שם, טלפון או אימייל", "Name, phone or email");
  search.autocomplete = "off";
  searchLabel.append(managerUiIcon("search"), search);
  // Floor, apartment and parking each have their own exact-match search.
  const locationSearch = el("div", undefined, "manager-people-location-search");
  locationSearch.setAttribute("role", "group");
  const locationLabel = t("חיפוש לפי מיקום", "Search by location");
  locationSearch.setAttribute("aria-label", locationLabel);
  locationSearch.id = `manager-location-search-${tab}`;
  const locationToggle = el("button", undefined, "manager-button manager-location-toggle");
  locationToggle.type = "button";
  locationToggle.title = locationLabel;
  locationToggle.setAttribute("aria-label", locationLabel);
  locationToggle.setAttribute("aria-expanded", "false");
  locationToggle.setAttribute("aria-controls", locationSearch.id);
  locationToggle.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 6h5m4 0h11M2 18h11m4 0h5"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="18" r="2"/></svg>';
  locationToggle.addEventListener("click", () => {
    const expanded = locationToggle.getAttribute("aria-expanded") === "true";
    locationToggle.setAttribute("aria-expanded", String(!expanded));
  });
  tools.append(locationToggle);
  const locationInputs = [["floorNumber", "floor", t("קומה", "Floor")], ["apartmentNumber", "apartment", t("דירה", "Apartment")], ["parkingNumber", "parking", t("חניה", "Parking")]].map(([key, art, label]) => {
    const card = el("label", undefined, "manager-people-location-filter");
    const input = el("input");
    input.type = "search";
    input.autocomplete = "off";
    input.placeholder = t("מספר", "No.");
    input.dir = "ltr";
    input.dataset.locationSearch = key;
    card.append(managerLocationArt(art), el("span", label), input);
    locationSearch.append(card);
    return { key, input };
  });
  const count = el("p", "", "manager-people-count");
  count.setAttribute("role", "status");
  filter.append(searchLabel, tools, locationSearch);
  const noMatches = el("p", t("לא נמצאו רשומות מתאימות בחיפוש. נסו שם או מספר אחר.", "No matching loaded records. Try another name or number."), "manager-people-no-matches");
  noMatches.hidden = true;
  const rendered = [];
  if (table) {
    table.classList.add("manager-people-table");
    const head = table.querySelector("thead tr");
    // Floor, apartment and parking each get their own column.
    const locationColumns = [["floorNumber", t("קומה", "Floor")], ["apartmentNumber", t("דירה", "Apartment")], ["parkingNumber", t("חניה", "Parking")]];
    head.replaceChildren(...[t("פרטי קשר", "Contact"), t("טלפון", "Phone"), ...locationColumns.map(([, label]) => label), t("פעולות", "Actions")].map(text => {
      const th = el("th", text); th.scope = "col"; return th;
    }));
    for (const [index, row] of [...table.querySelectorAll("tbody tr")].entries()) {
      const data = rows[index];
      const actions = row.lastElementChild;
      actions.className = "manager-people-row-actions";
      for (const [i, button] of [...actions.querySelectorAll("button")].entries()) {
        button.classList.add(i ? "manager-people-delete" : "manager-people-edit");
        button.title = `${button.textContent}: ${data.name || data.localNumber}`;
        const label = el("span", button.textContent);
        const glyph = managerUiIcon(i ? "remove" : "edit");
        button.replaceChildren(glyph, label);
      }
      const person = el("td", undefined, "manager-people-person");
      const avatar = el("span", managerPersonInitials(data.name), "manager-people-avatar");
      avatar.setAttribute("aria-hidden", "true");
      const contact = el("div");
      contact.append(el("strong", data.name || t("ללא שם", "Unnamed")));
      if (data.email) { const email = el("span", data.email); email.dir = "ltr"; contact.append(email); }
      person.append(avatar, contact);
      const phone = el("td", undefined, "manager-people-phone");
      const number = el("bdi", `+${data.countryCode} ${data.localNumber}`); number.dir = "ltr";
      phone.append(number);
      const location = locationColumns.map(([key, label]) => {
        const value = data[key] ?? "";
        const cell = el("td", undefined, "manager-people-location");
        // The label shows only in the stacked mobile layout, where the header is hidden.
        cell.dataset.label = label;
        if (value === "") cell.dataset.empty = "";
        const number = el("bdi", value === "" ? "—" : String(value));
        number.dir = "ltr";
        cell.append(number);
        return cell;
      });
      row.replaceChildren(person, phone, ...location, actions);
      rendered.push({row, data, text: `${Object.values(data).join(" ")} +${data.countryCode} ${data.localNumber} ${data.countryCode}${data.localNumber}`.toLocaleLowerCase()});
    }
  }
  const update = () => {
    const query = search.value.trim().toLocaleLowerCase();
    const exact = locationInputs.map(({ key, input }) => [key, input.value.trim().toLocaleLowerCase()]).filter(([, value]) => value);
    const filtering = Boolean(query || exact.length);
    locationToggle.classList.toggle("is-active", Boolean(exact.length));
    let visible = 0;
    for (const item of rendered) {
      item.row.hidden = !item.text.includes(query) || exact.some(([key, value]) => String(item.data[key] ?? "").trim().toLocaleLowerCase() !== value);
      if (!item.row.hidden) visible++;
    }
    const loaded = rows.length === 1 ? t("רשומה אחת נטענה", "1 loaded record")
      : t("{count} רשומות שנטענו", "{count} loaded records").replace("{count}", format.format(rows.length));
    count.textContent = filtering ? `${format.format(visible)} / ${loaded}` : loaded;
    noMatches.hidden = !filtering || visible > 0;
  };
  for (const input of [search, ...locationInputs.map(item => item.input)]) input.addEventListener("input", update);
  update();
  const list = el("div", undefined, "manager-access-list");
  list.append(filter);
  if (wrap) list.append(wrap);
  else list.append(el("p", t("אין עדיין רשומות. הוסיפו אדם ראשון או ייבאו קובץ CSV.", "No records yet. Add the first person or import a CSV file."), "manager-people-empty"));
  list.append(noMatches);
  const footer = el("footer", undefined, "manager-people-footer");
  footer.append(count);
  if (more || loadAll) {
    const pages = el("div", undefined, "manager-people-pages");
    pages.setAttribute("role", "group");
    pages.setAttribute("aria-label", t("טענו רשומות נוספות כדי להרחיב את הרשימה והחיפוש", "Load more records to extend the list and search"));
    if (more) pages.append(more);
    if (loadAll) pages.append(loadAll);
    footer.append(pages);
  }
  list.append(footer);
  workspace.append(header, dialog, list);
  // All controls have been moved before discarding the generic action container.
  panel?.remove();
  content.replaceChildren(workspace);
}
