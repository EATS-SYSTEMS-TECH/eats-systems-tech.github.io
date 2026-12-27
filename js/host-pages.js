import { portalRequest } from "./api/index.js";
import { readWorkspacePages } from "./workspace-pages.js";

export async function readHostPages(user, path, isCurrent, field = "items") {
  const items = await readWorkspacePages(
    (cursor) => {
      const query = new URLSearchParams({ limit: "100", ...(cursor ? { cursor } : {}) });
      return portalRequest(user, `${path}?${query}`);
    },
    isCurrent,
    { field, key: (item) => item.id },
  );
  return { items, nextCursor: null };
}
