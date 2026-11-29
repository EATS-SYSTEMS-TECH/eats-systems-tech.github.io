/* On touch screens there is no hover: a tap on an audience card plays the same
   spring-up the pointer gives on desktop (css/automation.css, .wa-chip.is-tapped). */
(() => {
  const list = document.querySelector(".wa-audience__list");
  if (!list) return;
  const timers = new WeakMap();
  list.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse") return;
    const chip = event.target.closest(".wa-chip");
    if (!chip || !list.contains(chip)) return;
    clearTimeout(timers.get(chip));
    // Restart the spring when the same card is tapped again.
    chip.classList.remove("is-tapped");
    void chip.offsetWidth;
    chip.classList.add("is-tapped");
    timers.set(chip, setTimeout(() => chip.classList.remove("is-tapped"), 900));
  }, { passive: true });
})();
