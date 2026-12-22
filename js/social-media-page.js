// The social media page (/social-media/): a footer icon opens it with the
// channel's key as the #hash (#facebook), and that channel becomes the first,
// highlighted stop of the route. Loaded right after the list, before it paints.
(() => {
  const list = document.querySelector(".sm-stops");
  if (!list) return;
  const stops = [...list.children];

  const showPicked = () => {
    const picked = stops.find((stop) => stop.dataset.channel === location.hash.slice(1));
    if (!picked) return false;
    list.replaceChildren(picked, ...stops.filter((stop) => stop !== picked));
    return true;
  };

  showPicked();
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
