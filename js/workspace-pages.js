// One reader per list, scoped to the current account and organization. The
// server's page size is a transport limit, never a limit on the inventory.
export function createPageReader({ field = "items", key, invalid = "invalid-page", repeated = "repeated-cursor" } = {}) {
  const ids = new Set();
  const cursors = new Set();
  return (result, output) => {
    const rows = result?.[field];
    const next = result?.nextCursor ?? null;
    if (!Array.isArray(rows) || (next !== null && (typeof next !== "string" || !next.trim()))) {
      throw new Error(invalid);
    }
    if (next && cursors.has(next)) throw new Error(repeated);

    // Validate before changing the list, so a rejected page can be retried.
    const keys = rows.map((row) => {
      if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error(invalid);
      if (!key) return null;
      const id = key(row);
      if (typeof id !== "string" || !id.trim()) throw new Error(invalid);
      return id;
    });
    for (let i = 0; i < rows.length; i++) {
      if (key && ids.has(keys[i])) continue;
      if (key) ids.add(keys[i]);
      output.push(rows[i]);
    }
    if (next) cursors.add(next);
    return next;
  };
}

export async function readWorkspacePages(request, isCurrent, options = {}) {
  const items = [];
  const append = createPageReader(options);
  const check = () => {
    if (!isCurrent()) throw new Error(options.cancelled ?? "session-changed");
  };
  let cursor = null;
  do {
    check();
    let result;
    try {
      result = await request(cursor);
    } catch (error) {
      check();
      throw error;
    }
    check();
    cursor = append(result, items);
  } while (cursor);
  return items;
}
