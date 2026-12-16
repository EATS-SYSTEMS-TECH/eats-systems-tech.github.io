// Pay remains closed. Only the dashboard accepts a language parameter.
// Never forward point IDs, payment parameters or fragments to the destination.
(() => {
  const language = new URLSearchParams(location.search).get("lang");
  if (location.pathname.startsWith("/dashboard/")) {
    const dashboard = new URL("/dashboard/", location.origin);
    if (language) dashboard.searchParams.set("lang", language);
    location.replace(dashboard);
    return;
  }
  location.replace(language === "he" ? "/he/" : "/");
})();
