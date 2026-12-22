// The social media page (/social-media/): a footer icon opens it with the
// channel's key as the #hash (#facebook), and that channel becomes the first,
// highlighted stop of the route. Loaded right after the list, before it paints.
(() => {
  const list = document.querySelector(".sm-stops");
  if (!list) return;
  const stops = [...list.children];
  const town = list.closest(".sm-town");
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
  list.addEventListener("click", event => {
    if (event.detail && missedButton?.contains(event.target)) event.preventDefault();
    missedButton = null;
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
    const picked = stops.find((stop) => stop.dataset.channel === location.hash.slice(1)) || stops[0];
    if (list.firstElementChild !== picked) {
      list.replaceChildren(picked, ...stops.filter((stop) => stop !== picked));
      if (town.classList.contains("sm-live")) syncStops();
    }
    return true;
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
    if (showPicked()) list.querySelector("a").focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  });
  window.addEventListener("hashchange", showPicked);
})();
