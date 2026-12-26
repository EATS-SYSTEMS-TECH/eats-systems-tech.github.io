import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { ManagerExampleConnection } from "../js/manager-example-connection.js";
import { createManagerExampleData, managerExampleSystems } from "../js/manager-example-data.js";

// A gate answers UNSUPPORTED_COMMAND to a name it does not know, so a wrong
// name in the page is a button that can never work. The shared vector lists
// every admin command of the gate software, and the gate's own tests keep that
// list equal to its source (test/test_manager_grant_v2.py in the firmware).
const vector = JSON.parse(await readFile(new URL("./fixtures/manager_grant_v2_vectors.json", import.meta.url), "utf8"));
const known = new Set(Object.values(vector.operateCommands).flat());

const folder = new URL("../js/", import.meta.url);
const named = [];
for (const file of (await readdir(folder)).filter(name => name.endsWith(".js") && !name.endsWith(".bundle.js")))
  for (const match of (await readFile(new URL(file, folder), "utf8")).matchAll(/(=== ?)?["'`](ADMIN_[A-Z0-9_]+)["'`]/g))
    named.push({ file, command: match[2], compared: Boolean(match[1]) });

test("the dashboard names only commands that the gate software knows", () => {
  assert.ok(named.length > 60, "the commands are found in the sources");
  assert.deepEqual(named.filter(({ command }) => !known.has(command)), []);
});

test("the example system answers every command its workspace sends", async () => {
  // manager-connection.js runs the transfers itself; the example has its own.
  const sent = new Set(named.filter(({ file, compared }) => !compared && !/^manager-(connection|example)/.test(file)).map(({ command }) => command));
  assert.ok(sent.size > 30, "the workspace's commands are found in the sources");
  const [system] = managerExampleSystems;
  for (const command of sent) {
    const connection = new ManagerExampleConnection({ data: createManagerExampleData(), system, onState() {} });
    await connection.open(system.systemIds[0]);
    // An empty request may be refused for its fields, never for its name.
    const refusal = await connection.command(command, {}).then(() => "", error => error.message);
    assert.notEqual(refusal, "EXAMPLE_UNSUPPORTED_COMMAND", command);
    connection.close();
  }
});
