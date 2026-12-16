import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { pickerBundle } from "./lib/bundles.mjs";

// Only for Pay workflows that are dormant while the public directory hides
// Pay. Serve an in-memory build to this test page. The deployed bundle and its
// hidden-product policy are tested separately in founder-workspaces-browser.
let enabled;
export async function usePayDirectoryFixture(page) {
  enabled ??= build({
    ...pickerBundle,
    write: false,
    plugins: [...pickerBundle.plugins, {
      name: "pay-directory-fixture",
      setup(builder) {
        builder.onLoad({ filter: /[\\/]platform-model\.js$/ }, async ({ path }) => {
          const source = await readFile(path, "utf8");
          const policy = 'export const hiddenProductIds = Object.freeze(["pay"]);';
          if (!source.includes(policy)) throw new Error("Review Pay fixture after product policy change");
          return { contents: source.replace(policy, "export const hiddenProductIds = Object.freeze([]);") };
        });
      },
    }],
  });
  const { outputFiles } = await enabled;
  await page.route("**/js/platform-dashboard.bundle.js*", route =>
    route.fulfill({ contentType: "text/javascript", body: outputFiles[0].text }));
}
