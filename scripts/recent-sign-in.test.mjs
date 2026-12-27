import test from "node:test";
import assert from "node:assert/strict";
import { ensureRecentSignIn } from "../js/recent-sign-in.js";

/** An account whose last sign-in was `age` seconds ago, by the clock of this computer. */
function account(age) {
  const steps = [];
  let current = true;
  return {
    steps,
    leave: () => { current = false; },
    isCurrent: () => current,
    reauthenticate: async () => { steps.push("verify"); },
    user: {
      getIdTokenResult: async () => ({ claims: age === undefined ? {} : { auth_time: Date.now() / 1000 - age } }),
      getIdToken: async refresh => { steps.push(refresh ? "new token" : "token"); },
    },
  };
}
const verified = ["verify", "new token"];

test("A sign-in from the last four minutes is enough, an older or an unknown one is verified again", async () => {
  for (const [age, steps] of [[0, []], [230, []], [250, verified], [86_400, verified], [undefined, verified]]) {
    const fixture = account(age);
    await ensureRecentSignIn(fixture);
    assert.deepEqual(fixture.steps, steps, `${age} seconds`);
  }
});

test("A change the server refused is verified again even when this computer thinks the sign-in is recent", async () => {
  const fixture = account(10);
  await ensureRecentSignIn(fixture, { force: true });
  assert.deepEqual(fixture.steps, verified);
});

test("A wrong clock on this computer asks again but never undoes a finished verification", async () => {
  // The same age before and after: an hour fast, and an hour slow.
  for (const age of [3600, -3600]) {
    const fixture = account(age);
    await ensureRecentSignIn(fixture);
    assert.deepEqual(fixture.steps, verified, `${age} seconds`);
  }
});

test("An unfinished verification, or another account in the meantime, stops the change", async () => {
  const cancelled = account(600);
  cancelled.reauthenticate = async () => { throw Object.assign(new Error(), { code: "auth/popup-closed-by-user" }); };
  await assert.rejects(ensureRecentSignIn(cancelled), { code: "auth/popup-closed-by-user" });
  assert.deepEqual(cancelled.steps, []);

  const changed = account(600);
  changed.reauthenticate = async () => changed.leave();
  await assert.rejects(ensureRecentSignIn(changed), /session-changed/);

  const left = account(0);
  left.leave();
  await assert.rejects(ensureRecentSignIn(left), /session-changed/);
});
