import { localePrefix, localeQuery, siteLocale, withSiteLocale } from "./site-locale.js";

export const productIds = Object.freeze(["host", "pay", "manager"]);
// The Pay workspace is closed on the website. Entitled accounts can still
// see the plan in their profile and product switcher.
export const hiddenProductIds = Object.freeze(["pay"]);
export const visibleProductIds = Object.freeze(productIds.filter((id) => !hiddenProductIds.includes(id)));
const businessPlanOrder = /* @__PURE__ */ Object.freeze(["manager", "pay", "host"]);
const productStates = new Set([
  "active",
  "pending",
  "no-plan",
  "blocked",
  "mfa-required",
  "unavailable",
]);

// The Host plan role: admin (WIFIGATE operator) or user (paying customer).
// null means no plan: an organization member, who never sees My systems.
const hostPlanRoles = new Set(["admin", "user", null]);

export function parsePlatformIdentity(value, expectedUid) {
  const { user, mfa, products } = value || {};
  if (
    !user ||
    typeof user.uid !== "string" ||
    !user.uid ||
    (expectedUid && user.uid !== expectedUid) ||
    typeof user.emailVerified !== "boolean" ||
    typeof mfa?.enrolled !== "boolean" ||
    typeof mfa?.verified !== "boolean"
  ) {
    throw new Error("portal-contract-incomplete");
  }
  for (const id of productIds) {
    const product = products?.[id];
    if (
      !productStates.has(product?.state) ||
      (product.organizations !== undefined &&
        (!Number.isSafeInteger(product.organizations) ||
          product.organizations < 0)) ||
      (!user.emailVerified && product.state === "active") ||
      (id === "host" && !hostPlanRoles.has(product.role ?? null))
    ) {
      throw new Error("portal-contract-incomplete");
    }
  }
  return {
    user,
    mfa,
    platformRole: value.platformRole === "admin" ? "admin" : null,
    ...(value.cloudProfitabilityVersion === 1 ? { cloudProfitabilityVersion: 1 } : {}),
    ...(Object.hasOwn(value, "factoryAccess") ? { factoryAccess: value.factoryAccess === true } : {}),
    products: {
      ...products,
      host: { ...products.host, role: products.host.role ?? null },
    },
  };
}

// Factory is a founder-only area, like Platform, Reservations and Social Media.
// A separate factory_access grant opens nothing here.
export function hasFactoryAccess(identity) {
  return identity?.user?.emailVerified === true && identity.platformRole === "admin";
}

export function canOpenFactory(identity) {
  return hasFactoryAccess(identity) && identity.mfa?.enrolled === true && identity.mfa.verified === true;
}

// A Host plan holder pays for Host and has My systems; anyone else in Host is
// an organization member only.
export function hasHostPlan(identity) {
  const role = identity?.products?.host?.role;
  return role === "admin" || role === "user";
}

export function entitledProductIds(identity) {
  if (identity?.user?.emailVerified !== true) return [];
  if (identity.platformRole === "admin") return businessPlanOrder;
  return businessPlanOrder.filter((id) => ["active", "mfa-required"].includes(identity.products[id].state));
}

export function productWorkspaceState(identity, id) {
  return hiddenProductIds.includes(id) ? "unavailable" : identity?.products?.[id]?.state;
}

// Whether a dashboard may open for this product. Host also opens while an
// invitation is pending, with only the join-organization view, so the
// invitation can be accepted there.
export function canOpenProduct(identity, id) {
  const state = productWorkspaceState(identity, id);
  return state === "active" || (["host", "manager"].includes(id) && state === "pending");
}

// A founder can set up the authenticator without a business plan. Otherwise
// no-plan across all products still refuses the sign-in.
export const signInRefusals = Object.freeze(["no-account", "unverified-email"]);

export function signInRefusal(identity) {
  if (hasFactoryAccess(identity)) return null;
  if (!productIds.every((id) => identity.products[id].state === "no-plan"))
    return null;
  return identity.user.emailVerified ? "no-account" : "unverified-email";
}

export function safeDashboardPath(value) {
  if (
    typeof value !== "string" ||
    value.length > 2048 ||
    !value.startsWith("/dashboard/")
  )
    return null;
  if (/[\\\s\u0000-\u001f\u007f]/.test(value)) return null;
  const path = value.split(/[?#]/, 1)[0];
  if (
    path.includes("%") ||
    path.includes("//") ||
    path.split("/").some((part) => part === "." || part === "..")
  )
    return null;
  const supported =
    path === "/dashboard/" ||
    path === "/dashboard/platform/" ||
    path === "/dashboard/reservations/" ||
    path === "/dashboard/sales/" ||
    path === "/dashboard/reviews/" ||
    path === "/dashboard/cloud-profitability/" ||
    path === "/dashboard/factory/" ||
    path === "/dashboard/manager/platform/" ||
    path === "/dashboard/host/overview/" ||
    visibleProductIds.some((id) => path === `/dashboard/${id}/`);
  if (!supported) return null;
  return value;
}

export function loginDestination(identity, next, language = "en") {
  const safeNext = safeDashboardPath(next);
  const product = safeNext?.split(/[/?#]/)[2];
  const allowed =
    product === "factory" && hasFactoryAccess(identity) ||
    ["platform", "reservations", "sales", "reviews", "cloud-profitability"].includes(product) && identity.platformRole === "admin" ||
    product && canOpenProduct(identity, product);
  if (allowed) {
    if (language === "en" || language === "he") return safeNext;
    const nextUrl = withSiteLocale(new URL(safeNext, "https://wifigate.io"), language);
    return nextUrl.pathname + nextUrl.search + nextUrl.hash;
  }
  return "/dashboard/" + localeQuery(language);
}

export function pageLanguage(location = globalThis.location) {
  const pathname = location?.pathname ?? "/";
  if (pathname === "/login/") return "en";
  const prefix = siteLocale(pathname.split("/")[1]);
  return prefix ?? siteLocale(new URLSearchParams(location?.search).get("lang")) ?? "en";
}

// The sign-in page exists in every site language: /login/ for English and
// /<code>/login/ (lower case) for the rest. A refused session goes back there
// with ?reason= so the page can say why.
export function loginPath(next, language = "en", reason) {
  const path = localePrefix(siteLocale(language) ?? "en") + "/login/";
  const safeNext = safeDashboardPath(next);
  const query = [
    safeNext && `next=${encodeURIComponent(safeNext)}`,
    signInRefusals.includes(reason) && `reason=${reason}`,
  ].filter(Boolean);
  return query.length ? `${path}?${query.join("&")}` : path;
}
