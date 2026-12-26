import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ManagerConnection } from "../js/manager-connection.js";
import { bytesHex, managerHandshake } from "../js/manager-crypto.js";

// Grant V2 signs what the session may do and the gate checks it, so the page
// only passes it on unchanged and derives the session from the same text. The
// vector is shared, byte for byte, with the gate and the server.
const fixture = async name => JSON.parse(await readFile(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const vector = await fixture("manager_grant_v2_vectors.json");
const v1 = await fixture("manager_v1_vectors.json");

const answer = ({ grant, payload, signature }) => ({ version: "MANAGER_GRANT_V2", grant, payload, signature });
async function clientKey() {
  const point = Buffer.from(v1.grant.clientPublicKey, "hex");
  const jwk = { kty: "EC", crv: "P-256", x: point.subarray(1, 33).toString("base64url"), y: point.subarray(33).toString("base64url") };
  const curve = { name: "ECDH", namedCurve: "P-256" };
  return {
    publicKey: await crypto.subtle.importKey("jwk", jwk, curve, true, []),
    privateKey: await crypto.subtle.importKey("jwk", { ...jwk, d: Buffer.from(v1.clientPrivateKey, "hex").toString("base64url") }, curve, false, ["deriveBits"]),
  };
}

test("a V2 grant reaches the gate unchanged, its signed limit included", async () => {
  for (const [access, signed] of Object.entries(vector.grants)) {
    const sent = [], asked = [];
    const connection = new ManagerConnection({
      api: async (...request) => { asked.push(request); return answer(signed); },
      user: { uid: "fixture" },
    });
    connection.requestId = "request";
    connection.socket = { send: text => { sent.push(JSON.parse(text)); queueMicrotask(() => connection.waiters.shift().resolve({ type: "manager_authorized" })); }, close() {} };
    const { nonce } = signed.grant;
    await connection.authorize(nonce);
    assert.deepEqual(sent, [{ type: "manager_authorize", ...answer(signed) }]);
    assert.equal(sent[0].grant.access, access);
    // The page asks with the gate's nonce only. It cannot ask for a limit.
    assert.deepEqual(asked, [["/connection-requests/request/grants", "POST", { nonce }]]);
  }
});

test("the session of a V2 grant is derived from the text that names its limit", async () => {
  const keyPair = await clientKey(), secrets = [v1.managerSecret];
  for (const signed of Object.values(vector.grants)) {
    const { state } = await managerHandshake({
      identity: { systemId: signed.grant.systemId, keyId: signed.grant.keyId, devicePublicKey: vector.devicePublicKey },
      keyPair, sessionId: signed.grant.sessionId, grant: answer(signed),
    });
    assert.equal(bytesHex(state.secret), signed.managerSecret);
    secrets.push(signed.managerSecret);
  }
  assert.equal(new Set(secrets).size, 3, "a full, a limited and a V1 session never share a secret");
});
