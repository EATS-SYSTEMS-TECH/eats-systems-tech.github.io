import { createManagerDashboard } from "./manager-dashboard.js";
import { createPayDashboard } from "./pay-dashboard.js";

const previewUser = Object.freeze({ uid: "founder-preview-user" });
const emptyPage = { items: [], nextCursor: null };

// Both workspaces already provide examples whose state is local to the screen.
// Give the ordinary workspace an empty, fictional account, with no credentials
// and no fallback transport for other reads or any write.
function localReads(responses) {
  return async (path, method = "GET") => {
    if (method !== "GET" || !Object.hasOwn(responses, path)) throw previewAccessDenied();
    return structuredClone(responses[path]);
  };
}

function previewAccessDenied() {
  return Object.assign(new Error("This operation is unavailable in the preview"), { status: 403 });
}

class BlockedConnection {
  constructor() {
    throw previewAccessDenied();
  }
}

export function mountManagerPreview({ root, language }) {
  return createManagerDashboard({
    root,
    language,
    user: previewUser,
    management: false,
    api: localReads({
      "/me": {
        user: previewUser,
        platformRole: null,
        role: "user",
        personalRole: "user",
        account: { id: "founder-preview-manager-account" },
        organizations: [],
      },
      "/systems?limit=100": emptyPage,
      "/organizations?limit=25": emptyPage,
      "/invitations?limit=100": emptyPage,
    }),
    Connection: BlockedConnection,
    ensureRecent: async () => { throw previewAccessDenied(); },
  });
}

function withoutPayScope(url) {
  const result = new URL(url);
  result.searchParams.delete("org");
  result.searchParams.delete("view");
  return result.href;
}

export function mountPayPreview({ root, language }) {
  const entryUrl = new URL(location.href);
  const entryState = history.state;
  const dashboard = createPayDashboard({
    root,
    language,
    user: previewUser,
    api: localReads({
      "/api/v1/pay/me": {
        user: previewUser,
        platformRole: null,
        role: "user",
        personalRole: "user",
        organizations: [],
        canManageSystems: false,
        uploadEnabled: false,
        paymentsEnabled: false,
      },
      "/api/v1/pay/systems?limit=50": { ...emptyPage, paymentsEnabled: false },
    }),
  });

  let historyToken;
  const ready = dashboard.ready.then(() => { historyToken = history.state?.payWorkspace?.token; });
  return {
    ready,
    close() {
      dashboard.close();
      const currentUrl = new URL(location.href);
      const currentState = history.state;
      if (!historyToken || currentState?.payWorkspace?.token !== historyToken ||
          withoutPayScope(currentUrl) !== withoutPayScope(entryUrl)) return;

      // Pay owns these two parameters and its namespaced history metadata.
      // Restore any incoming values without undoing navigation out of preview.
      for (const parameter of ["org", "view"]) {
        currentUrl.searchParams.delete(parameter);
        for (const value of entryUrl.searchParams.getAll(parameter)) currentUrl.searchParams.append(parameter, value);
      }
      const { payWorkspace, ...remainingState } = currentState;
      if (entryState?.payWorkspace) remainingState.payWorkspace = entryState.payWorkspace;
      history.replaceState(Object.keys(remainingState).length ? remainingState : entryState, "", currentUrl);
    },
  };
}
