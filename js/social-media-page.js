// The social media page (/social-media/): a footer icon opens it with the
// channel's key as the #hash (#facebook), and that channel becomes the first,
// highlighted stop of the route. Loaded right after the list, before it paints.
(() => {
  const list = document.querySelector(".sm-stops");
  if (!list) return;
  const stops = [...list.children];
  const town = list.closest(".sm-town");
  const marker = town.querySelector(".sm-origin");

  // Keep the chosen stop in place. The moving dot's arrival time also gives
  // the distance along the path (the journey reaches its end at 98%).
  const updateTrail = () => {
    const current = list.querySelector(".is-current");
    if (!current) return;
    const arrival = getComputedStyle(current).getPropertyValue("--arrival");
    town.style.setProperty("--sm-progress", Number(arrival) / .98);
  };
  matchMedia("(max-width: 900px)").addEventListener("change", updateTrail);

  const markCurrent = (current) => {
    for (const stop of stops) {
      const button = stop.querySelector(".sm-stop__button");
      stop.classList.toggle("is-current", stop === current);
      if (stop === current) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    }
    town.classList.toggle("sm-progress", Boolean(current));
    if (current) {
      current.append(marker);
      updateTrail();
    } else {
      list.before(marker);
      town.style.removeProperty("--sm-progress");
    }
  };

  // A phone may retarget a near miss to the nearest link and move the
  // generated click inside it. Check the original touch, leaving scrolling
  // and keyboard or assistive activation alone.
  let missedButton = null;
  list.addEventListener("pointerdown", event => {
    missedButton = null;
    if (event.pointerType !== "touch") return;
    const button = event.target.closest(".sm-stop__button");
    if (button && !button.contains(document.elementFromPoint(event.clientX, event.clientY))) missedButton = button;
  });
  list.addEventListener("pointercancel", () => { missedButton = null; });
  const openProfile = event => {
    if (event.detail && missedButton?.contains(event.target)) event.preventDefault();
    missedButton = null;
    const button = event.target.closest(".sm-stop__button");
    if (!button || event.defaultPrevented) return;
    const stop = button.closest(".sm-stop");
    markCurrent(stop);
    // Remember only the last link opened in this history entry. Back and
    // reload can restore it without changing the URL, order or scroll position.
    try {
      history.replaceState({ ...history.state, socialStop: stop.dataset.channel }, "");
    } catch {
      // Keep the native profile link usable even if history writes are blocked.
    }
  };
  list.addEventListener("click", openProfile);
  list.addEventListener("auxclick", event => {
    if (event.button === 1) openProfile(event);
  });
  const motion = town.querySelector(".sm-motion");
  motion.title = motion.dataset.pause;
  motion.addEventListener("click", () => {
    const paused = town.classList.toggle("sm-paused");
    motion.setAttribute("aria-pressed", String(paused));
    motion.title = paused ? motion.dataset.resume : motion.dataset.pause;
    motion.setAttribute("aria-label", motion.title);
  });
  // Reordering links or switching between the two SVGs can restart only part
  // of the animation. Keep all stops on the visible dot's clock, even paused.
  const syncStops = () => {
    const animations = town.getAnimations({ subtree: true });
    const journey = animations.find(animation => animation.animationName === "sm-journey");
    if (journey?.currentTime == null) return;
    for (const animation of animations) {
      if (animation.animationName === "sm-hop") animation.currentTime = journey.currentTime;
    }
  };
  town.addEventListener("animationstart", event => {
    if (event.animationName === "sm-journey") syncStops();
  });

  const showPicked = () => {
    const entry = stops.find((stop) => stop.dataset.channel === location.hash.slice(1));
    const picked = entry || stops[0];
    if (list.firstElementChild !== picked) {
      list.replaceChildren(picked, ...stops.filter((stop) => stop !== picked));
      if (town.classList.contains("sm-live")) syncStops();
    }
    list.classList.toggle("has-entry", Boolean(entry));
    markCurrent(stops.find(stop => stop.dataset.channel === history.state?.socialStop));
  };

  showPicked();
  town.classList.add("sm-live");
  // The footer of this page leads back to the top of its own map.
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.(".site-footer__social-link");
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = new URL(link.href);
    if (url.pathname !== location.pathname || !url.hash) return;
    event.preventDefault();
    history.replaceState(null, "", url.hash);
    showPicked();
    list.querySelector("a").focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  });
  window.addEventListener("hashchange", showPicked);
})();
