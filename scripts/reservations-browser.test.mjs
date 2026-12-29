// WIFIGATE Reservations in the Founder dashboard: the separate admin tools
// entry and the page for founders only, against the mocked Firebase and API
// of the dashboard browser tests. The customer page /reservations/ was
// removed on 2026-12-19 and now redirects to the shop.
import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

const photoJpeg = await sharp({create:{width:96,height:96,channels:3,background:"#eaf1ff"}}).jpeg().toBuffer();

function reservation(overrides = {}) {
  return {
    id: "R7K3M9Q2DXH4",
    status: "new",
    version: 1,
    items: [{ productLine: "wifigate", quantity: 2 }],
    contact: { fullName: "דנה כהן", phone: "+972501234567", company: null },
    email: "fixture@example.test",
    address: { country: "IL", city: "חיפה", street: "הרצל 5", postalCode: null },
    notes: "שער צפוני",
    language: "he",
    photoCount: 0,
    customerNote: null,
    trackingNumber: null,
    history: [{ status: "new", at: "2026-10-27T10:00:00.000Z", by: "customer" }],
    cancellable: true,
    createdAt: "2026-10-27T10:00:00.000Z",
    updatedAt: "2026-10-27T10:00:00.000Z",
    ...overrides,
  };
}

test("the removed customer page /reservations/ forwards to the shop", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { signedIn: false });
  t.after(() => context.close());
  for (const path of ["/reservations/", "/reservations/?lang=he"]) {
    await page.goto(origin + path);
    await page.waitForURL(origin + "/shop/");
  }
});

test("a Founder opens Reservations from the separate admin tools and moves one", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, {
    platformRole: "admin",
    admin: true,
    enrolled: true,
    verified: true,
    manager: "active",
    pay: "active",
  });
  t.after(() => context.close());
  await context.route("**/api/v1/platform/directory?*", (route) =>
    route.fulfill({
      json: { counts: { admins: 1, users: 0, total: 1 }, productCounts: { host: 1, pay: 0, manager: 0 }, items: [], nextCursor: null },
    }),
  );

  const counts = { new: 2, contacted: 1, confirmed: 0, shipped: 1, delivered: 4, cancelled: 1 };
  const posted = [];
  let current = reservation({
    ownerUid: "customer-uid",
    adminNote: null,
    erased: false,
    photoCount: 1,
    nextStatuses: ["contacted", "confirmed", "cancelled"],
    history: [{ status: "new", at: "2026-10-27T10:00:00.000Z", by: "customer", actorEmail: null }],
  });
  let adminRequests = 0;
  await context.route("**/api/v1/product-reservations/admin**", async (route) => {
    adminRequests++;
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/api/v1/product-reservations/admin")
      return route.fulfill({
        json: {
          counts,
          items: [
            {
              id: current.id,
              status: current.status,
              items: current.items,
              fullName: current.contact.fullName,
              email: current.email,
              country: "IL",
              city: "חיפה",
              photoCount: 1,
              createdAt: current.createdAt,
              updatedAt: current.updatedAt,
            },
          ],
          nextCursor: null,
          truncated: false,
        },
      });
    if (url.pathname.includes("/photos/"))
      return route.fulfill({ contentType: "image/jpeg", body: photoJpeg });
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      posted.push(body);
      current = {
        ...current,
        status: body.status,
        version: current.version + 1,
        customerNote: body.customerNote,
        adminNote: body.adminNote,
        nextStatuses: ["confirmed", "cancelled"],
        history: [...current.history, { status: body.status, at: "2026-10-27T12:00:00.000Z", by: "admin", actorEmail: "fixture@example.test" }],
      };
      return route.fulfill({ json: { reservation: current } });
    }
    return route.fulfill({ json: { reservation: current } });
  });

  await page.goto(origin + "/dashboard/");
  const tiles = page.locator("#home-founders .founder-tile");
  await tiles.first().waitFor();
  assert.equal(await page.locator(".reservations-entry").count(), 0);
  assert.deepEqual(await tiles.evaluateAll(links => links.map(link => [link.querySelector("strong").innerText, link.pathname])), [
    ["Orders and inventory", "/dashboard/reservations/"], ["Production line", "/dashboard/factory/"],
    ["Coupons and sales", "/dashboard/sales/"], ["Social media", "/dashboard/social-media/"],
    ["Platform management", "/dashboard/platform/"],
  ]);
  await page.locator("#founder-tile-platform").click();
  await page.locator("#platform-admin-management").waitFor();
  assert.equal(await page.locator(".reservations-entry").count(), 0);
  assert.equal(adminRequests, 0, "profile and platform management never preload reservations");
  await page.goto(origin + "/dashboard/");
  await page.locator("#founder-tile-reservations").click();
  await page.waitForURL(origin + "/dashboard/reservations/");
  await page.getByRole("heading", { name: "Product reservations", level: 1 }).waitFor();
  const row = page.locator(".reservations-admin-row");
  await row.waitFor();
  assert.equal(
    await page.locator(".reservations-filters button[aria-pressed=true]").textContent(),
    "All9",
  );
  await row.click();
  const drawer = page.getByRole("dialog", { name: new RegExp(current.id) });
  await drawer.locator(".reservations-admin-form").waitFor();
  await drawer.locator(".reservations-admin-photos img").waitFor();
  assert.equal(await drawer.locator(".order-privacy").count(), 0, "Account reservations have no customer detail controls");
  assert.deepEqual(await drawer.locator("select[name=status] option").evaluateAll(options => options.map(o => o.value)),
    ["new", "contacted", "confirmed", "cancelled"]);
  await drawer.locator("select[name=status]").selectOption("contacted");
  await drawer.locator("textarea[name=customerNote]").fill("We'll call on Sunday");
  await drawer.locator("textarea[name=adminNote]").fill("Prefers mornings");
  await drawer.getByRole("button", { name: "Save update" }).click();
  await drawer.getByText("Saved.").waitFor();
  assert.deepEqual(posted, [
    {
      version: 1,
      status: "contacted",
      customerNote: "We'll call on Sunday",
      adminNote: "Prefers mornings",
      trackingNumber: null,
    },
  ]);
  await row.locator(".reservation-pill", { hasText: "Contacted" }).waitFor();
  await drawer.locator(".order-history > summary").click();
  await drawer.locator(".order-history").getByText("fixture@example.test").waitFor();
  assert.equal(await page.locator("[data-stage=new] b").textContent(),"1");
  assert.equal(await page.locator("[data-stage=contacted] b").textContent(),"2");
  if (process.env.WIFIGATE_RESERVATIONS_UX_SCREENSHOTS)
    await page.screenshot({ path: process.env.WIFIGATE_RESERVATIONS_UX_SCREENSHOTS + "/detail-en-desktop.png" });
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  assert.ok(await row.evaluate(node => node === document.activeElement));
});

test("a signed-in account without Founder access never loads reservations in the dashboard", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { host: "active" });
  t.after(() => context.close());
  let listed = false;
  await context.route("**/api/v1/product-reservations/admin**", (route) => {
    listed = true;
    return route.fulfill({ status: 403, json: { error: { code: "PLATFORM_ADMIN_REQUIRED" } } });
  });

  await page.goto(origin + "/dashboard/reservations/?lang=he");
  await page.getByText("המסך זמין למייסדי WIFIGATE בלבד.").waitFor();
  assert.equal(listed, false);
  await page.goto(origin + "/dashboard/?lang=he");
  await page.locator("#product-grid").waitFor();
  assert.equal(await page.locator(".reservations-entry").count(), 0);
  assert.equal(await page.locator("#home-founders, .founder-tile").count(), 0);
});
