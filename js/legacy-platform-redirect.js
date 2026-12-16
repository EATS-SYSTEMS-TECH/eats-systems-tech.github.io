// Preserve saved links while retiring duplicate product administration screens.
(() => {
 const product = document.currentScript.dataset.product;
 const current = new URL(location.href);
 const legacy = /\/(manager|pay)\/platform\/$/.test(current.pathname) || current.pathname === "/dashboard/host/overview/" || (product === "host" && ["overview","Overview","Platform"].includes(current.searchParams.get("view")));
 if (!legacy) return;
 const query = new URLSearchParams({ product });
 // The destination resolves supported locales. Forward only the language,
 // never the old view, organization or an arbitrary product selection.
 const language = current.searchParams.get("lang")?.toLowerCase();
 if (language && language !== "en") query.set("lang", language);
 location.replace("/dashboard/platform/?" + query);
})();
