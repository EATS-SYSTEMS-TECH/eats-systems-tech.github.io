import assert from "node:assert/strict";
import test from "node:test";
import { managerGuestsToday } from "../js/manager-guests-today.js";
import { ManagerConnection } from "../js/manager-connection.js";

const clock = { set: true, utc: Date.parse("2026-12-25T22:30:00Z") / 1000, tz: 120 };
const row = (name, phone, result = 0, principal = 3) => [0, clock.utc, 120, 0, 0, 1, 1, principal, result, 0, 0, 0, 0, name, phone, ""];

test("counts the different guests let in on the gate's own day, across pages", async () => {
  const asked = [];
  const pages = [
    { items: [row("Dana", "1"), row("Dana", "1"), row("Noa", "1")], page: { nextCursor: "a:1" } },
    { items: [row("Dana", "2"), row("Refused", "1", 1), row("Resident", "1", 0, 1)], page: { nextCursor: null } },
  ];
  assert.deepEqual(await managerGuestsToday({ clock, read: async (payload) => { asked.push(payload); return pages.shift(); } }), { count: 3, more: false });
  assert.deepEqual(asked.map((payload) => [payload.dayKey, payload.page.cursor]), [["2026-12-26", null], ["2026-12-26", "a:1"]]);
  assert.deepEqual(asked[0].filter, { pr: [3], res: [0] });
});

test("a day without records is zero, an unset clock or an unreadable card is unknown", async () => {
  const missing = async () => { throw Object.assign(new Error("NOT_FOUND"), { code: "NOT_FOUND" }); };
  assert.deepEqual(await managerGuestsToday({ clock, read: missing }), { count: 0, more: false });
  assert.equal(await managerGuestsToday({ clock: { ...clock, set: false }, read: missing }), null);
  assert.equal(await managerGuestsToday({ clock: undefined, read: missing }), null);
  await assert.rejects(managerGuestsToday({ clock, read: async () => { throw new Error("STORAGE_IO"); } }), /STORAGE_IO/);
});

test("a very busy day stops after ten pages and says there are more", async () => {
  let page = 0;
  assert.deepEqual(await managerGuestsToday({ clock, read: async () => ({ items: [row(`Guest ${page}`, "1")], page: { nextCursor: `a:${++page}` } }) }), { count: 10, more: true });
});

test("a user's command waits for a background read instead of being refused, and a second user command is still refused", async () => {
  const connection = Object.create(ManagerConnection.prototype);
  let finish;
  Object.assign(connection, { closed: false, session: {}, busy: true, pendingCommand: "ADMIN_LIST_HISTORY", pendingBackground: true, inflight: new Promise((resolve) => { finish = resolve; }) });
  const open = connection.command("ADMIN_OPEN_GATE");
  connection.busy = false; connection.session = null; finish();
  await assert.rejects(open, /DISCONNECTED/, "it waited, then found the connection closed");
  Object.assign(connection, { session: {}, busy: true, pendingCommand: "ADMIN_GET_OVERVIEW", pendingBackground: false });
  await assert.rejects(connection.command("ADMIN_OPEN_GATE"), /BUSY/);
});
