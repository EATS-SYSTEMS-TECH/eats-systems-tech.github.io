import { authenticatedRequest, profileApi, type FirebaseUser } from "./api.js";

const base = "/api/v1/social-media";

export function socialMediaAvailability(user: FirebaseUser) {
  return authenticatedRequest<{
    stagingEnabled: boolean;
    publishingEnabled: boolean;
    uploadLimit: number;
    captionLimit: number;
    mediaTypes: string[];
    selectablePlatforms?: string[];
    youtubeConnectionEnabled?: boolean;
  }>(profileApi, user, { method: "GET", url: base + "/availability" });
}

export type YoutubeConnection = {
  status: "connected" | "disconnected" | "needs_reconnect";
  channelId: string; handle: string; version: number; verifiedAt: string | null;
};
const youtubeAccountPath = base + "/accounts/youtube";

export function getYoutubeConnection(user: FirebaseUser) {
  return authenticatedRequest<YoutubeConnection & {clientId: string; scopes: string[]}>(profileApi, user, {method: "GET", url: youtubeAccountPath});
}

export function changeYoutubeConnection(user: FirebaseUser, action: "connect" | "verify" | "disconnect", version: number, code?: string) {
  return authenticatedRequest<YoutubeConnection>(profileApi, user, {
    url: action === "disconnect" ? youtubeAccountPath : youtubeAccountPath + "/" + action,
    method: action === "disconnect" ? "DELETE" : "POST", data: {version, ...(code ? {code} : {})},
  });
}

export function uploadSocialMedia(user: FirebaseUser, id: string, file: File) {
  return authenticatedRequest<{ uploadId: string }>(profileApi, user, {
    method: "PUT",
    url: base + "/uploads/" + encodeURIComponent(id),
    headers: { "Content-Type": file.type },
    data: file,
    timeout: 90_000,
  });
}

export function approveSocialMedia(user: FirebaseUser, uploadId: string, caption: string, platforms?: string[]) {
  return authenticatedRequest<{ post: { id: string; status: "staged"; publishingEnabled: false } }>(
    profileApi,
    user,
    { method: "POST", url: base + "/posts", data: { uploadId, caption, platforms } },
  );
}
