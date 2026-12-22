// Run before styles and the dashboard module: never expose a half-built shell.
(() => {
  const html = document.documentElement;
  const profile = html.hasAttribute("data-dashboard-loading");
  const host = html.hasAttribute("data-host-loading");
  const social = html.hasAttribute("data-social-loading");
  const workspace = profile ? "dashboard" : host ? "host" : social ? "social" : "manager";
  const loader = `${workspace}-loading`;
  const loadingAttribute = `data-${loader}`;
  if (!html.hasAttribute(loadingAttribute)) return;
  const styleAttribute = `data-${workspace}-style`;
  const bundle = social ? "/js/social-media.js" : host ? "host-dashboard.bundle.js" : "platform-dashboard.bundle.js";
  const presentationError = host ? "HOST_PRESENTATION_FAILED" : "MANAGER_PRESENTATION_FAILED";
  const requested = new URLSearchParams(location.search).get("lang")?.toLowerCase();
  const languages = new Map(Object.entries(JSON.parse(document.currentScript.dataset.languages ?? "{}")));
  const copy = languages.get(location.pathname.split("/")[1].toLowerCase()) ?? languages.get(requested) ?? languages.get("en");
  const he = requested === "he";
  html.lang = copy?.code ?? (he ? "he" : "en");
  html.dir = copy?.dir ?? (he ? "rtl" : "ltr");
  const title = host ? "WIFIGATE HOST" : "WIFIGATE Manager";
  const labels = he
    ? [`טוענים את ${title}`, "בודקים את החשבון וההרשאות", "מכינים את סביבת הניהול", "משלימים את התצוגה"]
    : [`Loading ${title}`, "Checking your account and access", "Preparing your workspace", "Finishing your workspace"];
  const minimumLoadingTime = 7000;
  let initialRevealAt;
  let initialRevealPending = true;
  let revision = 0, step = 0, fatal = false, delayed = false, timer;
  const find = part => document.getElementById(part ? `${loader}-${part}` : loader);
  function paint() {
    const progress = find("progress"), label = find("label");
    if (!progress || !label) return;
    const advanced = step > progress.value;
    progress.value = step;
    if (advanced) {
      // If a slow stage outlasted the sweep, send a fresh signal to the newly reached stations.
      const art = progress.nextElementSibling;
      const runner = art?.querySelector(`.${loader}__signal-runner`);
      if (runner?.getAnimations?.()[0]?.playState === "finished") {
        for (const animation of art.getAnimations({ subtree: true })) {
          animation.currentTime = 0;
          animation.play();
        }
      }
    }
    if (copy) {
      progress.setAttribute("aria-label", copy.progress ?? copy.loading);
      const status = profile ? copy.loading : copy.stages[Math.max(0, Math.min(step - 1, copy.stages.length - 1))];
      const message = fatal ? copy.failed : delayed ? copy.slow : status;
      if (label.textContent !== message) label.textContent = message;
      return;
    }
    progress.setAttribute("aria-label", he ? "התקדמות טעינת סביבת הניהול" : "Workspace loading progress");
    label.textContent = fatal
      ? he ? "לא ניתן להשלים את טעינת התצוגה. נסו לטעון מחדש." : "The workspace could not finish loading. Please reload."
      : delayed
        ? he ? "הטעינה מתארכת. ממשיכים להמתין, ואפשר לנסות לטעון מחדש." : "Loading is taking longer than usual. Still waiting; you can also reload."
        : labels[Math.min(step, labels.length - 1)];
  }
  function begin() {
    if (profile && !initialRevealPending) return;
    const ticket = ++revision;
    clearTimeout(timer);
    step = 1;
    delayed = false;
    html.setAttribute(loadingAttribute, "");
    const shell = document.querySelector(".platform-shell");
    if (shell) { shell.inert = true; shell.setAttribute("aria-busy", "true"); }
    const screen = find();
    if (screen) screen.hidden = false;
    timer = setTimeout(() => { delayed = true; paint(); }, 45000);
    paint();
    return ticket;
  }
  function fail() {
    fatal = true;
    clearTimeout(timer);
    paint();
  }
  window.addEventListener("error", event => {
    if (!html.hasAttribute(loadingAttribute)) return;
    const target = event.target;
    if ((target instanceof HTMLLinkElement && target.rel === "stylesheet") ||
        (target instanceof HTMLScriptElement && target.src.includes(bundle))) fail();
  }, true);
  // Non-blocking styles let the small inline loading surface paint immediately.
  document.addEventListener("load", event => {
    const target = event.target;
    if (target instanceof HTMLLinkElement && target.hasAttribute(styleAttribute)) {
      target.dataset.loadingStyleReady = "true";
      target.media = "all";
    }
  }, true);
  // Start once the inline loader exists, even if the deferred dashboard module is still downloading.
  const observeLoader = new MutationObserver(() => {
    if (!find(copy ? "retry" : "progress")) return;
    observeLoader.disconnect();
    if (copy) {
      find("title").textContent = copy.title;
      find("retry").textContent = copy.retry;
    }
    initialRevealAt = performance.now() + minimumLoadingTime;
    paint();
  });
  observeLoader.observe(html, { childList: true, subtree: true });
  // While the workspace loads, or after it failed to, <main> is inert, so the
  // skip link leads to the loading screen instead: its status, then its
  // reload link.
  document.addEventListener("click", event => {
    const screen = find();
    if (!html.hasAttribute(loadingAttribute) || !screen || screen.hidden) return;
    if (!(event.target instanceof Element) || !event.target.closest(".skip-link")) return;
    event.preventDefault();
    screen.tabIndex = -1;
    screen.style.outline = "none";
    screen.focus();
  });
  async function whenStyled(surface) {
    if (fatal) throw new Error(presentationError);
    await Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(link =>
      (link.hasAttribute(styleAttribute) ? link.dataset.loadingStyleReady === "true" : link.sheet) ? Promise.resolve() : new Promise((resolve, reject) => {
        link.addEventListener("load", resolve, { once: true });
        link.addEventListener("error", reject, { once: true });
      })));
    surface?.getBoundingClientRect();
    await document.fonts?.ready;
    if (fatal) throw new Error(presentationError);
  }
  const controller = {
    begin,
    whenStyled,
    advance(ticket, value) {
      if (ticket !== revision || fatal) return;
      step = Math.max(step, Math.min(3, value));
      paint();
    },
    async finish(ticket, failed = false) {
      if (ticket !== revision || fatal) return;
      // Stylesheets (including @imports) must load before the shell is shown.
      try {
        await whenStyled(document.querySelector(".platform-shell"));
        if (ticket !== revision || fatal) return;
        if (!failed) {
          step = 4;
          paint();
          const remaining = initialRevealAt - performance.now();
          if (initialRevealPending && remaining > 0) {
            await new Promise(resolve => setTimeout(resolve, Math.ceil(remaining)));
          }
        }
        if (ticket !== revision || fatal) return;
        await new Promise(resolve => document.hidden ? setTimeout(resolve, 0)
          : requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (ticket !== revision || fatal) return;
        initialRevealPending = false;
        clearTimeout(timer);
        const shell = document.querySelector(".platform-shell");
        if (shell) { shell.inert = false; shell.setAttribute("aria-busy", "false"); }
        html.removeAttribute(loadingAttribute);
        find().hidden = true;
      } catch { fail(); }
    },
    fail,
  };
  if (profile) window.wifigateDashboardLoading = controller;
  else if (social) window.wifigateSocialLoading = controller;
  else if (host) window.wifigateHostLoading = controller;
  else window.wifigateManagerLoading = controller;
  begin();
})();
