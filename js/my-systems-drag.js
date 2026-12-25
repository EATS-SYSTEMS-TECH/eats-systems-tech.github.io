// Moves a system between the rows of My systems by dragging its card.
//
// A mouse drags after a few pixels. A finger first holds still for a moment,
// so swiping over the cards still scrolls. Dropping changes nothing by itself:
// `onDrop(system, row, card)` asks and saves, and until the list is shown again
// the card stays in its row. The card's own menu offers the same move to
// anyone who cannot drag.
const slack = 6;
const holdTime = 400;
const edge = 96;
const fastest = 20;
const controls = "button,a,input,select,textarea,summary,label,dialog";

const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  document.documentElement.classList.contains("a11y-reduced-motion");

// `rows` lists {section, accepts(system), ...} from top to bottom,
// `systemOf(card)` returns the system of a card that may move, or undefined.
export function enableSystemDrag({ rows, systemOf, onDrop }) {
  let press; // The pointer is down on a card that does not move yet.
  let drag; // A copy of the card follows the pointer.
  let saving = false;

  const rowAt = (x, y) =>
    rows.find(({ section }) => {
      const box = section.getBoundingClientRect();
      return x >= box.left && x <= box.right && y >= box.top - 10 && y < box.bottom + 10;
    });

  function follow() {
    const row = rowAt(drag.x, drag.y);
    drag.over = row && row !== drag.from && row.accepts(drag.system) ? row : undefined;
    for (const each of rows)
      each.section.dataset.drop =
        each === drag.over ? "over" : each === drag.from ? "from" : each.accepts(drag.system) ? "open" : "closed";
    drag.copy.style.transform = `translate(${drag.x - drag.dx}px,${drag.y - drag.dy}px)`;
  }

  // Near the top or bottom of the window the page scrolls under the card.
  function frame() {
    if (!drag) return;
    if (!drag.card.isConnected) return finish();
    const above = drag.y - edge;
    const below = drag.y - innerHeight + edge;
    const by = above < 0 ? above : below > 0 ? below : 0;
    if (by) {
      scrollBy({ top: Math.sign(by) * Math.min(fastest, Math.abs(by) / 4), behavior: "instant" });
      follow();
    }
    drag.frame = requestAnimationFrame(frame);
  }

  function lift() {
    const { card, from, x, y } = press;
    clearTimeout(press.timer);
    const box = card.getBoundingClientRect();
    const copy = card.cloneNode(true);
    for (const element of [copy, ...copy.querySelectorAll("[id],[name]")]) {
      element.removeAttribute("id");
      element.removeAttribute("name");
    }
    copy.inert = true;
    copy.setAttribute("aria-hidden", "true");
    copy.classList.add("manager-system-dragged");
    Object.assign(copy.style, {
      position: "fixed",
      inset: "0 auto auto 0",
      margin: "0",
      boxSizing: "border-box",
      width: `${box.width}px`,
      height: `${box.height}px`,
      transformOrigin: `${x - box.left}px ${y - box.top}px`,
    });
    drag = { ...press, dx: x - box.left, dy: y - box.top, copy };
    press = undefined;
    card.dataset.dragging = "";
    document.documentElement.dataset.systemDrag = "";
    from.section.append(copy);
    follow();
    drag.frame = requestAnimationFrame(frame);
  }

  function finish() {
    clearTimeout(press?.timer);
    (press ?? drag)?.listeners.abort();
    if (drag) {
      cancelAnimationFrame(drag.frame);
      delete drag.card.dataset.dragging;
      delete document.documentElement.dataset.systemDrag;
      for (const { section } of rows) delete section.dataset.drop;
      drag.copy.remove();
    }
    press = drag = undefined;
  }

  // Not dropped on another row: the copy returns to where the card still is.
  function putBack() {
    const { card, copy } = drag;
    const at = copy.style.transform;
    const { section } = drag.from;
    finish();
    if (still() || !card.isConnected || !copy.animate) return;
    const box = card.getBoundingClientRect();
    section.append(copy);
    card.dataset.dragging = "";
    copy
      .animate([{ transform: at }, { transform: `translate(${box.left}px,${box.top}px)` }], {
        duration: 180,
        easing: "ease-out",
      })
      .finished.catch(() => {})
      .then(() => {
        copy.remove();
        delete card.dataset.dragging;
      });
  }

  async function drop() {
    const { card, system, over } = drag;
    if (!over) return putBack();
    finish();
    saving = true;
    card.dataset.moving = "";
    over.section.dataset.drop = "over";
    try {
      await onDrop(system, over, card);
    } finally {
      saving = false;
      delete card.dataset.moving;
      delete over.section.dataset.drop;
    }
  }

  function start(event, from) {
    if (press || drag || saving || !event.isPrimary || event.button || event.ctrlKey) return;
    const card = event.target.closest(".manager-system");
    const system = card && systemOf(card);
    if (!system || event.target.closest(controls)) return;
    const listeners = new AbortController();
    const { signal } = listeners;
    const { pointerId } = event;
    const mouse = event.pointerType === "mouse";
    press = { card, system, from, listeners, x: event.clientX, y: event.clientY };
    if (!mouse) press.timer = setTimeout(lift, holdTime);
    addEventListener(
      "pointermove",
      (move) => {
        if (move.pointerId !== pointerId) return;
        // The button was released outside the window.
        if (mouse && !move.buttons) return drag ? putBack() : finish();
        const far = press && Math.hypot(move.clientX - press.x, move.clientY - press.y) > slack;
        if (far && !mouse) return finish();
        if (far) lift();
        if (!drag) return;
        drag.x = move.clientX;
        drag.y = move.clientY;
        follow();
      },
      { signal },
    );
    addEventListener(
      "pointerup",
      (up) => {
        if (up.pointerId === pointerId) void (drag ? drop() : finish());
      },
      { signal },
    );
    addEventListener("scroll", () => drag && follow(), { signal, passive: true });
    for (const type of ["pointercancel", "blur"])
      addEventListener(type, () => (drag ? putBack() : finish()), { signal });
    addEventListener(
      "keydown",
      (key) => {
        if (key.key !== "Escape" || !drag) return;
        key.preventDefault();
        key.stopPropagation();
        putBack();
      },
      { signal, capture: true },
    );
    // Holding a finger down must not open the browser's own menu.
    addEventListener("contextmenu", (menu) => !mouse && menu.preventDefault(), { signal });
  }

  for (const row of rows) {
    row.section.addEventListener("pointerdown", (event) => start(event, row));
    row.section.addEventListener("dragstart", (event) => event.preventDefault());
    // Registered from the start: a browser that already decided to scroll no
    // longer lets the page stop it.
    row.section.addEventListener(
      "touchmove",
      (event) => {
        if (drag) event.preventDefault();
      },
      { passive: false },
    );
  }
}
