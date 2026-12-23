(() => {
  const params = new URLSearchParams(location.search);
  history.replaceState(null, "", location.pathname);
  const state = params.get("state");
  if (window !== window.top || params.getAll("state").length !== 1 ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(state)) return;

  const channel = new BroadcastChannel("wifigate-linkedin-" + state);
  const code = !params.has("error") && params.getAll("code").length === 1 ? params.get("code") : null;
  channel.postMessage({ state, code });
  channel.close();
  window.close();
})();
