import { getProfileIllustration, setProfileIllustration } from "./api/index.js";
import { illustrationCopy } from "./dashboard-illustration-copy.js";

const artwork = {
  neutral: "/assets/img/dashboard/profile-neutral.webp",
  man: "/assets/img/dashboard/profile-security.webp",
  woman: "/assets/img/dashboard/profile-woman.webp",
};

function node(tag, id, text) {
  const element = document.createElement(tag);
  if (id) element.id = "profile-illustration-" + id;
  if (text) element.textContent = text;
  return element;
}

function button(id, title) {
  const element = node("button", id, title);
  element.type = "button";
  return element;
}

function portrait(choice) {
  const img = node("img");
  img.src = artwork[choice];
  img.alt = "";
  img.decoding = "async";
  return img;
}

export function createIllustrationPicker(dialog, head, language) {
  const t = illustrationCopy(language);
  const edit = button("edit");
  const picture = portrait("neutral");
  const pencil = node("span");
  pencil.setAttribute("aria-hidden", "true");
  pencil.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5 4 4M4 20l1-5L17 3a2.83 2.83 0 0 1 4 4L9 19z"/></svg>';
  edit.append(picture, pencil);
  edit.title = t.edit;
  const picker = node("section", "picker");
  picker.hidden = true;
  edit.setAttribute("aria-expanded", "false");
  edit.setAttribute("aria-controls", picker.id);
  const title = node("h3", "title", t.title);
  const hint = node("p", "hint", t.hint);
  const choices = node("div", "choices");
  choices.setAttribute("role", "radiogroup");
  choices.setAttribute("aria-labelledby", title.id);
  choices.setAttribute("aria-describedby", hint.id);
  const actions = node("div", "actions");
  const save = button("save", t.save);
  const cancel = button("cancel", t.cancel);
  actions.append(save, cancel);
  const status = node("div", "status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  head.append(edit);
  head.after(picker, status);
  picker.append(title, hint, choices, actions);

  let session;
  let saved = "neutral";
  let selected = saved;
  let dirty = false;
  let busy = false;
  const radios = new Map();
  for (const id of Object.keys(artwork)) {
    const label = node("label");
    const input = node("input");
    input.type = "radio";
    input.name = "illustration";
    input.value = id;
    input.addEventListener("change", () => {
      if (!input.checked) return;
      dirty = true;
      status.textContent = "";
      render(id);
    });
    radios.set(id, input);
    label.append(input, portrait(id), node("span", null, t[id]));
    choices.append(label);
  }

  function render(id) {
    selected = id;
    edit.dataset.illustration = id;
    edit.setAttribute("aria-label", t.edit + " · " + t[id]);
    picture.src = artwork[id];
    radios.get(id).checked = true;
  }
  function setBusy(value) {
    busy = value;
    for (const item of [edit, save, cancel, ...radios.values()]) item.disabled = value;
    picker.setAttribute("aria-busy", String(value));
    save.textContent = value ? t.saving : t.save;
  }
  function close(restoreFocus) {
    dirty = false;
    picker.hidden = true;
    edit.setAttribute("aria-expanded", "false");
    status.textContent = "";
    render(saved);
    if (restoreFocus) edit.focus({ preventScroll: true });
  }

  edit.addEventListener("click", () => {
    if (!picker.hidden) return close(true);
    status.textContent = "";
    picker.hidden = false;
    edit.setAttribute("aria-expanded", "true");
    radios.get(selected).focus({ preventScroll: true });
    picker.scrollIntoView({ block: "nearest" });
  });
  cancel.addEventListener("click", () => close(true));
  dialog.addEventListener("cancel", event => {
    if (picker.hidden || busy) return;
    event.preventDefault();
    close(true);
  });
  dialog.addEventListener("close", () => close(false));

  save.addEventListener("click", async () => {
    if (!session || busy || picker.hidden) return;
    const current = session;
    const choice = selected;
    current.read.abort();
    setBusy(true);
    status.textContent = "";
    try {
      if (current.user) {
        const result = await setProfileIllustration(current.user, choice, current.write.signal);
        if (result?.illustration !== choice) throw new Error("invalid illustration response");
      }
      if (session !== current) return;
      saved = choice;
      setBusy(false);
      close(dialog.open);
      if (dialog.open) {
        status.dataset.state = "success";
        status.textContent = current.user ? t.saved : t.preview;
      }
    } catch {
      if (session !== current) return;
      setBusy(false);
      status.dataset.state = "error";
      status.textContent = t.failed;
      if (dialog.open && !picker.hidden) save.focus({ preventScroll: true });
    }
  });

  function clear() {
    session?.read.abort();
    session?.write.abort();
    session = null;
    saved = "neutral";
    setBusy(false);
    close(false);
  }

  // A null account is the founder's simulated profile. It never loads or
  // changes the real account's selection. Optional artwork cannot delay login.
  function bind(user) {
    if (session && session.user === user) return;
    clear();
    hint.textContent = user ? t.hint : t.preview;
    const current = { user, read: new AbortController(), write: new AbortController() };
    session = current;
    if (!user) return;
    getProfileIllustration(user, current.read.signal).then(result => {
      if (session !== current || current.read.signal.aborted) return;
      const choice = result?.illustration;
      if (!radios.has(choice)) return;
      saved = choice;
      if (!dirty) render(saved);
    }).catch(() => {
      // No fallback write. A missing or unreachable preference stays neutral.
    });
  }
  return { bind, clear };
}
