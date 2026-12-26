import { hostLanguage } from "./host-locale.js";
import { loadManagerCopy, loadWorkspaceCopy } from "./workspace-copy.js";

// The texts of a language other than Hebrew and English, before anything of
// the dashboard is built: Host shows Manager's screens, so it needs their
// texts as well. Import this module first where texts are read on load.
await Promise.all([
  loadWorkspaceCopy(hostLanguage),
  loadManagerCopy(hostLanguage),
]);
