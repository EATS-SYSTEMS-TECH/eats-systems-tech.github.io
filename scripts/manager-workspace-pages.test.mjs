import test from "node:test";
import assert from "node:assert/strict";
import { createPageReader, readWorkspacePages } from "../js/workspace-pages.js";

test("workspace pages accept sparse pages and preserve first-seen order", async () => {
  const count = 150_001;
  const api = (cursor) => {
    if (!cursor) return { items: [], nextCursor: "0" };
    const start = Number(cursor);
    const items = Array.from({ length: Math.min(100, count - start) }, (_, i) => ({ id: String(start + i) }));
    return {
      items: start ? [{ id: "0", name: "duplicate" }, ...items] : items,
      nextCursor: start + items.length < count ? String(start + items.length) : null,
    };
  };
  const rows = await readWorkspacePages(api, () => true, { key: row => row.id });
  assert.equal(rows.length, count);
  assert.deepEqual(rows[0], { id: "0" });
  assert.equal(rows.every((row, index) => row.id === String(index)), true);
});

test("invalid and cycling pages cannot append partial results or poison a retry", () => {
  const append = createPageReader({ key: row => row.id });
  const rows = [];
  append({ items: [{ id: "a" }], nextCursor: "first" }, rows);
  append({ items: [], nextCursor: "second" }, rows);
  for (const invalid of [null, {}, { items: null }, { items: "[]" }, { items: [null] }, { items: [[]] },
    { items: [{ id: "b" }, { id: "" }] }, { items: [{ id: "b" }], nextCursor: false },
    { items: [{ id: "b" }], nextCursor: ["third"] }, { items: [{ id: "b" }], nextCursor: " " }]) {
    assert.throws(() => append(invalid, rows), /invalid-page/);
  }
  assert.throws(() => append({ items: [{ id: "b" }], nextCursor: "first" }, rows), /repeated-cursor/);
  assert.deepEqual(rows, [{ id: "a" }]);
  assert.equal(append({ items: [{ id: "b" }, { id: "a" }, { id: "b" }] }, rows), null);
  assert.deepEqual(rows, [{ id: "a" }, { id: "b" }]);
});

test("a stale session never queues another page or exposes a stale error", async () => {
  let calls = 0;
  const request = async () => {
    calls++;
    if (calls === 2) throw new Error("old request");
    return { items: [], nextCursor: "next" };
  };
  await assert.rejects(readWorkspacePages(request, () => false), /session-changed/);
  assert.equal(calls, 0);
  await assert.rejects(readWorkspacePages(request, () => calls < 2, { cancelled: "CANCELLED" }), /CANCELLED/);
  assert.equal(calls, 2);
});
