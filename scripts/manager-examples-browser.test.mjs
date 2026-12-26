import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { startSite, scenario, waitForManagerStartup, openManagerExamples } from "./platform-test-fixtures.mjs";
import { parseManagerCsv } from "../js/manager-csv.js";

test("Manager example gate, Dual Control and group use real workspace controls without physical access", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"])
    for (const width of [390, 1440])
      await t.test(`${language} ${width}px`, async (t) => {
        const he = language === "he",
          copy = (h, e) => (he ? h : e);
        const fixture = await scenario(browser, {
          manager: "active",
          enrolled: true,
          verified: true,
          viewport: { width, height: 1000 },
        });
        t.after(() => fixture.context.close());
        const { page, context } = fixture,
          calls = [];
        page.setDefaultTimeout(6000);
        let sockets = 0;
        page.on("websocket", () => sockets++);
        await context.route("**/api/v1/manager/**", (route) => {
          const url = new URL(route.request().url());
          calls.push({ path: url.pathname, method: route.request().method() });
          return route.fulfill({
            json: url.pathname.endsWith("/me")
              ? {
                  role: "admin",
                  roles: ["admin"],
                  account: null,
                  organizations: [],
                }
              : { items: [], nextCursor: null },
          });
        });
        await page.goto(origin + "/dashboard/manager/?lang=" + language);
        await waitForManagerStartup(page);
        const reject = page.locator("[data-cookie-reject]");
        if (await reject.isVisible()) await reject.click();
        const nav = page.locator(".manager-nav"),
          workspace = page.locator('.manager-view[data-simulation="true"]');
        const content = workspace.locator("#manager-content");
        const leaveWorkspace = async () => {
          if (await workspace.locator("#manager-tabs").isVisible())
            await workspace.getByRole("button", { name: copy("סיום וחזרה", "End and return"), exact: true }).click();
        };
        const verifyPicker = async name => {
          const trigger = page.locator(".manager-organization-picker-trigger");
          if (width <= 1040) await nav.locator(".wm-more").click();
          await trigger.locator(".manager-organization-picker-identity strong").getByText(name, { exact: true }).waitFor();
          if (width <= 1040) await nav.locator(".wm-hide").click();
        };
        const open = async (id) => {
          await leaveWorkspace();
          await nav
            .getByRole("button", {
              name: copy("המערכות שלי", "My systems"),
              exact: true,
            })
            .click();
          await openManagerExamples(page);
          const card = page.locator(
            `[data-example-system="example-manager-${id}"]`,
          );
          assert.equal(
            await card.getAttribute("class"),
            "manager-card manager-system",
          );
          assert.equal(await card.locator("button.primary").count(), 1, "one primary workspace action");
          assert.equal(await card.locator(".manager-system-remove").count(), 0, "the example catalogue remains available and cannot remove a real system");
          await card
            .getByRole("button", {
              name: copy("פתיחת סביבת ניהול", "Open workspace"),
              exact: true,
            })
            .click();
          await workspace.locator(".manager-simulation-note").waitFor();
          await content.locator(".manager-facts").waitFor();
          assert.equal(await workspace.getByRole("tab", { includeHidden: true }).count(), 15);
        };
        const tab = async (key) => {
          if (!(await workspace.locator(`[data-tab="${key}"]`).isVisible()))
            await workspace.locator("#manager-tabs .wm-more").click();
          await workspace.locator(`[data-tab="${key}"]`).click();
          await page.waitForFunction(
            (key) =>
              document
                .querySelector(`[data-tab="${key}"]`)
                ?.getAttribute("aria-selected") === "true" &&
              document
                .querySelector(".manager-view")
                ?.getAttribute("aria-busy") === "false" &&
              document.querySelector("#manager-content")?.childElementCount > 0,
            key,
          );
        };
        const confirm = async () => {
          if (await page.locator(".manager-gate-action-dialog").isVisible()) {
            await page.getByRole("dialog").getByRole("button", { name: copy("אישור פתיחה", "Confirm opening"), exact: true }).click();
            await page.locator('.manager-gate-action-dialog[data-state="success"] .manager-gate-action-footer').getByRole("button", { name: copy("סגירה", "Close"), exact: true }).click();
            return;
          }
          await page
            .getByRole("dialog")
            .getByRole("button", {
              name: copy("אישור", "Confirm"),
              exact: true,
            })
            .click();
        };
        await open("gate");
        if (process.env.MANAGER_EXAMPLE_SCREENSHOTS)
          await page.screenshot({
            path: `${process.env.MANAGER_EXAMPLE_SCREENSHOTS}/shared-workspace-${language}-${width}.png`,
            fullPage: true,
          });
        await content
          .getByRole("button", {
            name: copy("פתיחת שער", "Open gate"),
            exact: true,
          })
          .click();
        await confirm();
        assert.equal(await page.locator(".manager-gate-action-dialog").count(), 0, "the simulated acknowledgement was shown and explicitly closed");
        await tab("settings");
        await content
          .getByLabel(copy("משך פולס ראשון (שניות)", "First pulse (seconds)"), {
            exact: true,
          })
          .fill("1.2");
        await content
          .getByRole("button", {
            name: copy("שמירת הגדרות", "Save settings"),
            exact: true,
          })
          .click();
        await confirm();
        await page.waitForFunction(
          () =>
            document.querySelector(
              '#manager-content [name="pulseWidth1Millis"]',
            )?.value === "1.2",
        );
        await tab("users");
        await content
          .getByRole("button", {
            name: copy("טעינת עוד רשומות", "Load more"),
            exact: true,
          })
          .click();
        await page.waitForFunction(
          () =>
            document.querySelectorAll("#manager-content tbody tr").length ===
            30,
        );
        const downloadEvent = page.waitForEvent("download");
        await content.locator(".manager-people-exports > summary").click();
        await content
          .getByRole("button", {
            name: copy("ייצוא כל הרשומות", "Export all records"),
            exact: true,
          })
          .click();
        const download = await downloadEvent;
        assert.equal(
          parseManagerCsv(await readFile(await download.path(), "utf8")).length,
          30,
        );
        await content
          .getByRole("button", {
            name: copy("ייבוא CSV", "Import CSV"),
            exact: true,
          })
          .click();
        const csvPopup = page.getByRole("dialog");
        await csvPopup
          .getByLabel(copy("בחירת קובץ CSV", "Choose CSV file"), {
            exact: true,
          })
          .setInputFiles({
            name: "sample.csv",
            mimeType: "text/csv",
            buffer: Buffer.from(
              "Name,Email,Country,Local,Floor,Apt,Parking\nAdded sample,added@example.test,972,509999999,0,0,0",
            ),
          });
        await csvPopup
          .getByRole("button", {
            name: copy("בדיקה והכנה לייבוא", "Validate and prepare import"),
            exact: true,
          })
          .click();
        await csvPopup
          .getByRole("button", {
            name: copy("שמירה במערכת", "Save to system"),
            exact: true,
          })
          .click();
        await csvPopup
          .getByRole("heading", {
            name: copy("הייבוא הושלם בהצלחה", "Import completed"),
            exact: true,
          })
          .waitFor();
        await csvPopup
          .getByRole("button", { name: copy("סגירה", "Close"), exact: true })
          .click();
        await content
          .getByRole("button", {
            name: copy("טעינת עוד רשומות", "Load more"),
            exact: true,
          })
          .click();
        await content.getByText("Added sample", { exact: true }).waitFor();
        await tab("admins");
        await content
          .getByRole("button", { name: copy("מחיקה", "Delete"), exact: true })
          .click();
        await confirm();
        await page
          .getByRole("alert")
          .filter({ hasText: copy("לא ניתן להסיר", "cannot be removed") })
          .waitFor();
        await tab("guests");
        await content.locator('[data-history-day="20261027"]').click();
        await content.getByText("Demo technician", { exact: true }).waitFor();
        await tab("events");
        assert.equal(await content.locator(".manager-event-edit").count(), 7);
        await content.locator(".manager-event-edit").first().click();
        await page
          .locator("dialog .manager-event-block")
          .first()
          .press("Enter");
        await page
          .getByRole("dialog")
          .getByRole("button", {
            name: copy("מחיקת האירוע", "Delete event"),
            exact: true,
          })
          .click();
        await page.locator("[data-event-save]").click();
        await confirm();
        await page.waitForFunction(
          () => !document.querySelector("dialog[open]"),
        );
        assert.match(
          await content.locator(".manager-event-count").innerText(),
          /11.*50/,
        );
        await tab("auto");
        await content
          .getByRole("button", {
            name: copy("כיבוי Auto Open", "Disable Auto Open"),
            exact: true,
          })
          .click();
        await confirm();
        await tab("rf");
        assert.equal(
          await content
            .getByRole("button", {
              name: copy("לימוד שלט", "Learn remote"),
              exact: true,
            })
            .count(),
          0,
        );
        await content.getByText(/0x0*A1B2C3/, { exact: true }).waitFor();
        await content
          .getByRole("button", {
            name: copy("מחיקת השלט השמור", "Remove stored remote"),
            exact: true,
          })
          .click();
        await confirm();
        await content
          .getByText(
            copy("לא נשמר שלט במערכת.", "No remote saved on this system."),
            { exact: true },
          )
          .waitFor();
        assert.equal(await content.getByText(/0x0*A1B2C3/).count(), 0);
        await tab("system");
        // Internal storage and limits, then the SD card.
        await content.locator(".manager-device-card").first().waitFor();
        assert.equal(await content.locator(".manager-device-card h3").first().textContent(), copy("אחסון פנימי ומגבלות", "Internal storage and limits"));
        assert.equal(await content.locator(".manager-device-card h3").nth(1).textContent(), "SD Card");
        await open("dual");
        const gatePicker = workspace.getByLabel(
          copy("בחירת שער", "Choose gate"),
          { exact: true },
        );
        assert.equal(await gatePicker.locator("option").count(), 2);
        await gatePicker.selectOption("DEMO-24982");
        await content.locator(".manager-primary-control h4").getByText("Exit gate", { exact: true }).waitFor();
        assert.equal(await gatePicker.inputValue(), "DEMO-24982");
        assert.equal(await content.locator(".manager-detail-facts").getByText("DEMO-24982", { exact: true }).count(), 1, "selected-gate metadata remains available inside system details");
        await open("group");
        assert.equal(await gatePicker.locator("option").count(), 4);
        await tab("settings");
        assert.equal(
          await content
            .getByLabel(
              copy("משך פולס ראשון (שניות)", "First pulse (seconds)"),
              { exact: true },
            )
            .inputValue(),
          "1.2",
        );
        await workspace.locator(".manager-system-menu summary").click();
        await workspace
          .getByRole("button", {
            name: copy("שיוך לארגון", "Assign organization"),
            exact: true,
          })
          .click();
        await page
          .getByRole("dialog")
          .getByRole("button", { name: "Example WIFIGATE Office", exact: true })
          .click();
        await workspace
          .getByText(
            copy("השיוך נשמר בסימולציה בלבד.", "Assignment saved in the simulation only."),
            { exact: true },
          )
          .waitFor();
        await workspace.locator("#manager-content .manager-facts").waitFor();
        assert.equal(
          calls.some(
            (call) =>
              call.method !== "GET" ||
              /identity|connection-requests|assign|remove/.test(call.path),
          ),
          false,
        );
        assert.equal(sockets, 0);
        assert.deepEqual(fixture.errors, []);
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
        );
        await leaveWorkspace();
        await nav
          .getByRole("button", {
            name: copy("הארגונים שלי", "My organizations"),
            exact: true,
          })
          .click();
        await page.locator(".manager-examples > summary").click();
        await page
          .locator("[data-example-organization]")
          .first()
          .getByRole("button")
          .click();
        await verifyPicker("Example WIFIGATE Organization");
        // Like real organization cards, sample organization cards offer no card-level removal.
        assert.equal(await page.locator('[data-example-system="example-manager-gate"] .manager-system-remove').count(), 0);
        await page
          .locator('.manager-organization-systems [data-example-system="example-manager-gate"]')
          .locator("button.primary")
          .click();
        await workspace.locator("#manager-content .manager-facts").waitFor();
        await workspace
          .getByRole("button", {
            name: copy("סיום וחזרה", "End and return"),
            exact: true,
          })
          .click();
        await verifyPicker("Example WIFIGATE Organization");
        await nav
          .getByRole("button", {
            name: copy("הארגונים שלי", "My organizations"),
            exact: true,
          })
          .click();
        await page.locator(".manager-organization-examples > summary").click();
        await page
          .locator("[data-example-organization]")
          .nth(1)
          .getByRole("button")
          .click();
        await verifyPicker("Example WIFIGATE Office");
        await page
          .locator('.manager-organization-systems [data-example-system="example-manager-group"]')
          .locator("button.primary")
          .click();
        await workspace.locator("#manager-content .manager-facts").waitFor();
        await workspace
          .getByRole("button", {
            name: copy("סיום וחזרה", "End and return"),
            exact: true,
          })
          .click();
        await verifyPicker("Example WIFIGATE Office");
        assert.equal(sockets, 0);
      });
});

test("Manager users and organization administrators never receive platform navigation", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const role of ["user", "organization-admin"])
    await t.test(role, async (t) => {
      const fixture = await scenario(browser, {
        manager: "active",
        enrolled: true,
        verified: true,
      });
      t.after(() => fixture.context.close());
      await fixture.context.route("**/api/v1/manager/**", (route) =>
        route.fulfill({
          json: new URL(route.request().url()).pathname.endsWith("/me")
            ? {
                role,
                roles: [role],
                account:
                  role === "user" ? { id: "account", status: "active" } : null,
                organizations: [],
              }
            : { items: [], nextCursor: null },
        }),
      );
      await fixture.page.goto(origin + "/dashboard/manager/");
      await fixture.page
        .locator(".manager-nav")
        .getByRole("button", { name: "My organizations", exact: true })
        .click();
      await fixture.page.locator(".manager-examples > summary").click();
      await fixture.page
        .locator("[data-example-organization]")
        .first()
        .waitFor();
      assert.equal(
        await fixture.page.locator(".manager-platform-nav").count(),
        0,
      );
      assert.equal(
        await fixture.page
          .locator(".manager-nav")
          .getByText("WIFIGATE Manager admin platform", { exact: true })
          .count(),
        0,
      );
      assert.deepEqual(fixture.errors, []);
    });
});
