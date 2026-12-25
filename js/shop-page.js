document.addEventListener("DOMContentLoaded", () => {
  if (typeof setupNav === "function") setupNav();
});

// "Add to cart" stores the product in the cart cookie and shows the cart. On a
// product page, remote support picks the controller's "-rf" variant, and the
// chosen plan (Manager or Host) joins it as a subscription.
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-shop-cart]");
  if (!button || !window.WIFIGATE_CART) return;
  event.preventDefault();
  const detail = button.closest(".shop-product-detail");
  const rf = detail?.querySelector("[data-shop-rf] input:checked")?.value === "rf";
  window.WIFIGATE_CART.addItem({ productId: rf ? `${button.dataset.shopCart}-rf` : button.dataset.shopCart });
  const plan = detail?.querySelector("[data-shop-plan] input:checked")?.value;
  if (plan) window.WIFIGATE_CART.addItem({ productId: plan });
  window.WIFIGATE_CART.open();
});

// Live availability (js/shop-stock.js, through js/site-cart.js) swaps each
// product's cart controls and sold-out badge; without it the static state stays.
window.addEventListener("wifigate:stock-change", (event) => {
  const soldOut = event.detail?.soldOut;
  if (!soldOut) return;
  for (const element of document.querySelectorAll("[data-shop-stock][data-shop-when]")) {
    const state = soldOut[element.dataset.shopStock];
    if (typeof state === "boolean") element.hidden = (element.dataset.shopWhen === "sold-out") !== state;
  }
});

function selectCatalogSlide(media, index) {
  media.querySelectorAll(".shop-product-card__slide").forEach((slide, position) => { slide.hidden = position !== index; });
  media.querySelectorAll("[data-shop-slide]").forEach((button) => {
    button.setAttribute("aria-pressed", String(Number(button.dataset.shopSlide) === index));
  });
}

// Dots and touch swipes select slides only within the current catalog card.
document.addEventListener("click", (event) => {
  const dot = event.target.closest("[data-shop-slide]");
  if (dot) selectCatalogSlide(dot.closest(".shop-product-card__media"), Number(dot.dataset.shopSlide));
});

for (const media of document.querySelectorAll(".shop-product-card__media")) {
  const dots = [...media.querySelectorAll("[data-shop-slide]")];
  if (dots.length < 2) continue;
  let swipe = null;
  let suppressClick = false;

  media.addEventListener("pointerdown", (event) => {
    suppressClick = false;
    swipe = event.pointerType === "touch" && event.isPrimary && !event.target.closest("[data-shop-slide]")
      ? { id: event.pointerId, x: event.clientX, y: event.clientY }
      : null;
  });
  media.addEventListener("pointercancel", (event) => {
    if (swipe?.id === event.pointerId) swipe = null;
  });
  media.addEventListener("pointerup", (event) => {
    if (swipe?.id !== event.pointerId) return;
    const horizontal = event.clientX - swipe.x;
    const vertical = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(horizontal) < 44 || Math.abs(horizontal) < 1.4 * Math.abs(vertical)) return;

    const active = dots.findIndex((button) => button.getAttribute("aria-pressed") === "true");
    const forward = getComputedStyle(media).direction === "rtl" ? horizontal > 0 : horizontal < 0;
    const index = (active + (forward ? 1 : dots.length - 1)) % dots.length;
    suppressClick = true;
    selectCatalogSlide(media, index);
  });
  // A tap should open the product, but the click following a swipe should not.
  media.addEventListener("click", (event) => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}

// The 3D view's bundle sits next to this script; it loads only on demand.
const shop3dModule = new URL("shop-3d.bundle.js?v=20261225shutter1", document.currentScript?.src || location.href);

// The full-screen viewer hosts photos, an illustration and the 3D view.
const viewer = document.querySelector(".shop-viewer");
if (viewer) {
  const slides = [...document.querySelectorAll("[data-shop-zoom] > :first-child")];
  const stage = viewer.querySelector(".shop-viewer__stage");
  // Mount the photo frame on first open so the closed dialog holds no empty image.
  const photoFrame = Object.assign(document.createElement("div"), { className: "shop-viewer__photo" });
  const image = document.createElement("img");
  image.className = "shop-viewer__image";
  photoFrame.append(image);
  const count = viewer.querySelector(".shop-viewer__count");
  const hint = viewer.querySelector(".shop-viewer__hint-text");
  const reset = viewer.querySelector(".shop-viewer__reset");
  const measure = viewer.querySelector(".shop-viewer__dimensions");
  // The photos / 3D switch inside the viewer, on products that have a model.
  const mode = viewer.querySelector("[data-shop-viewer-mode]");
  const model = document.querySelector("[data-shop-3d]");
  const syncMode = () => mode?.setAttribute("aria-label", mode.getAttribute(viewer.classList.contains("is-3d") ? "data-label-photos" : "data-label-3d"));
  const photoHint = hint.textContent;
  const forward = document.documentElement.dir === "rtl" ? "ArrowLeft" : "ArrowRight";
  let index = 0, frame = null, swipeStart = null, view3d = null, session = 0;

  // Leaving the 3D view frees its WebGL context; a load still in flight is
  // discarded through the session counter.
  const leave3d = () => {
    session += 1;
    view3d?.dispose();
    view3d = null;
    stage.querySelector(".shop-3d")?.remove();
    viewer.classList.remove("is-3d");
    reset.hidden = true;
    measure.hidden = true;
    hint.textContent = photoHint;
    syncMode();
  };
  const open3d = async (button) => {
    leave3d();
    unzoom();
    photoFrame.remove();
    viewer.classList.add("is-3d");
    syncMode();
    const holder = Object.assign(document.createElement("div"), { className: "shop-3d" });
    stage.append(holder);
    hint.textContent = viewer.getAttribute("data-3d-loading");
    if (!viewer.open) { viewer.showModal(); document.body.classList.add("shop-viewer-open"); }
    const current = session;
    try {
      const { mountProduct3D } = await import(shop3dModule.href);
      if (current !== session) return;
      const mounted = await mountProduct3D(holder, {
        // data-shop-3d keeps its dash in dataset (a digit follows it), so read the attributes.
        product: button.getAttribute("data-shop-3d"),
        assets: JSON.parse(button.getAttribute("data-shop-3d-assets")),
        label: viewer.getAttribute("data-3d-label"),
        unit: viewer.getAttribute("data-3d-unit"),
        showDimensions: measure.getAttribute("aria-pressed") === "true",
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      });
      if (current !== session) { mounted.dispose(); return; }
      view3d = mounted;
      hint.textContent = viewer.getAttribute("data-3d-hint");
      reset.hidden = false;
      measure.hidden = false;
    } catch (error) {
      if (current !== session) return;
      // Only missing WebGL means "not supported"; a failed download can be retried.
      hint.textContent = viewer.getAttribute(error?.code === "webgl-unavailable" ? "data-3d-error" : "data-3d-retry");
      holder.remove();
    }
  };

  const unzoom = () => { viewer.classList.remove("is-zoomed"); photoFrame.style.transformOrigin = ""; frame = null; };
  const show = (next) => {
    if (viewer.classList.contains("is-3d")) leave3d();
    index = (next + slides.length) % slides.length;
    unzoom();
    if (!photoFrame.isConnected) stage.append(photoFrame);
    const slide = slides[index];
    if (slide instanceof HTMLImageElement) {
      image.src = slide.currentSrc || slide.src;
      image.alt = slide.alt;
      photoFrame.replaceChildren(image);
    } else {
      photoFrame.replaceChildren(slide.cloneNode(true));
    }
    if (count) count.textContent = `${index + 1} / ${slides.length}`;
  };
  const pan = (event) => {
    if (!frame) return;
    const x = Math.min(1, Math.max(0, (event.clientX - frame.left) / frame.width));
    const y = Math.min(1, Math.max(0, (event.clientY - frame.top) / frame.height));
    photoFrame.style.transformOrigin = `${x * 100}% ${y * 100}%`;
  };

  document.addEventListener("click", (event) => {
    const button3d = event.target.closest("[data-shop-3d]");
    if (button3d) { open3d(button3d); return; }
    const trigger = event.target.closest("[data-shop-zoom]");
    if (!trigger) return;
    show(Number(trigger.dataset.shopZoom));
    viewer.showModal();
    document.body.classList.add("shop-viewer-open");
  });
  viewer.querySelector(".shop-viewer__close").addEventListener("click", () => viewer.close());
  viewer.querySelectorAll("[data-shop-viewer-step]").forEach((button) =>
    button.addEventListener("click", () => show(index + Number(button.dataset.shopViewerStep))));
  reset.addEventListener("click", () => view3d?.reset());
  // From the model back to the photo last shown, or from a photo to the model.
  mode?.addEventListener("click", () => {
    if (viewer.classList.contains("is-3d")) show(index);
    else if (model) open3d(model);
  });
  // Dimensions show by default; the choice holds while the page stays open.
  measure.addEventListener("click", () => {
    const visible = measure.getAttribute("aria-pressed") !== "true";
    measure.setAttribute("aria-pressed", String(visible));
    view3d?.setDimensions(visible);
  });
  viewer.addEventListener("close", () => { leave3d(); unzoom(); document.body.classList.remove("shop-viewer-open"); });
  photoFrame.addEventListener("click", (event) => {
    if (frame) { unzoom(); return; }
    frame = photoFrame.getBoundingClientRect();
    pan(event);
    viewer.classList.add("is-zoomed");
  });
  stage.addEventListener("click", (event) => { if (event.target === stage) viewer.close(); });
  stage.addEventListener("pointermove", pan);
  stage.addEventListener("pointerdown", (event) => { swipeStart = frame || viewer.classList.contains("is-3d") ? null : event.clientX; });
  stage.addEventListener("pointerup", (event) => {
    if (swipeStart === null || slides.length < 2) return;
    const distance = event.clientX - swipeStart;
    swipeStart = null;
    if (Math.abs(distance) < 60) return;
    const towardsStart = document.documentElement.dir === "rtl" ? distance > 0 : distance < 0;
    show(index + (towardsStart ? 1 : -1));
  });
  viewer.addEventListener("keydown", (event) => {
    if (slides.length < 2 || viewer.classList.contains("is-3d") || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    show(index + (event.key === forward ? 1 : -1));
  });
}
