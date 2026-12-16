import { getProfileIllustration } from "./api/index.js";

const artwork = {
  neutral: "/assets/img/dashboard/profile-neutral.webp?v=20261216avatar1",
  man: "/assets/img/dashboard/profile-security.webp",
  woman: "/assets/img/dashboard/profile-woman.webp",
};
export const illustrationIds = Object.keys(artwork);

export function paintPortrait(img, choice) {
  if (img.dataset.profileIllustration === choice) return;
  img.dataset.profileIllustration = choice;
  img.src = artwork[choice];
}

export function portrait(choice = "neutral") {
  const img = document.createElement("img");
  img.alt = "";
  img.decoding = "async";
  paintPortrait(img, choice);
  return img;
}

// The header, its menu and the optional picker share one account read.
// A draft in the picker changes the header only after a successful save.
export function createProfileAvatar(button, menu) {
  const art = document.createElement("span");
  art.className = "dashboard-profile-art";
  art.setAttribute("aria-hidden", "true");
  const trigger = portrait();
  const detail = portrait();
  art.append(trigger);
  button.replaceChildren(art);
  menu.replaceChildren(detail);
  let read;

  function display(choice) {
    paintPortrait(trigger, choice);
    paintPortrait(detail, choice);
  }

  function clear() {
    read?.abort();
    read = undefined;
    // Factory projects this same portrait into its own toolbar while active.
    if (art.parentNode !== button) {
      art.removeAttribute("slot");
      button.prepend(art);
    }
    display("neutral");
  }

  function bind(user, onLoad) {
    clear();
    if (!user) return; // Founder preview has no access to real preferences.
    read = new AbortController();
    const { signal } = read;
    getProfileIllustration(user, signal).then(result => {
      if (signal.aborted || !illustrationIds.includes(result?.illustration)) return;
      display(result.illustration);
      onLoad?.(result.illustration);
    }).catch(() => {
      // A missing or unreachable preference stays neutral without blocking login.
    });
  }

  function commit(choice) {
    read?.abort();
    display(choice);
  }

  return { bind, clear, commit, art };
}
