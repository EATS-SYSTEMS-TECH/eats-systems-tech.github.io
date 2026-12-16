import { authenticatedRequest, profileApi, type FirebaseUser } from "../api.js";

type Illustration = "neutral" | "woman" | "man";
type Preference = { illustration: Illustration };
const url = "/api/v1/platform/me/illustration";

export function getProfileIllustration(user: FirebaseUser, signal: AbortSignal) {
  return authenticatedRequest<Preference>(profileApi, user, { method: "GET", url, signal });
}

export function setProfileIllustration(user: FirebaseUser, illustration: Illustration, signal: AbortSignal) {
  return authenticatedRequest<Preference>(profileApi, user, {
    method: "PUT", url, data: { illustration }, signal,
    headers: { "Content-Type": "application/json" },
  });
}
