// The server accepts some changes only within five minutes of a sign-in. Ask
// the person to verify again a minute before that. After they did, the server
// alone decides: the clock of this computer may be wrong.
const maxAgeSeconds = 240;

export async function ensureRecentSignIn({ user, reauthenticate, isCurrent }, { force = false } = {}) {
  const token = await user.getIdTokenResult();
  const age = Date.now() / 1000 - Number(token.claims.auth_time);
  if (force || !(age >= 0 && age <= maxAgeSeconds)) {
    await reauthenticate();
    await user.getIdToken(true);
  }
  if (!isCurrent()) throw new Error("session-changed");
}
