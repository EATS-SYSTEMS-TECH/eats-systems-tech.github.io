import { authenticatedRequest, profileApi, type FirebaseUser } from "./api.js";

const base = "/api/v1/social-media";

export function socialMediaAvailability(user: FirebaseUser) {
  return authenticatedRequest<{
    stagingEnabled: boolean;
    publishingEnabled: boolean;
    uploadLimit: number;
    captionLimit: number;
    captionRequired?: false;
    mediaTypes: string[];
    selectablePlatforms?: string[];
    youtubeConnectionEnabled?: boolean;
    postHistoryEnabled?: boolean;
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

export type YoutubeDetails = { title: string; privacy: "private" | "unlisted" | "public" };
type PostSummary = { id: string; caption: string; mediaType: string; approvedAt: string | null; platforms: string[] };
type PostTarget = { platform: string; account: string | null; status: string; youtubeDetails?: YoutubeDetails };

export function recentSocialPosts(user: FirebaseUser, cursor?: string) {
  return authenticatedRequest<{ items: PostSummary[]; nextCursor: string | null }>(profileApi, user, {
    method: "GET", url: base + "/posts", params: {limit: 10, cursor},
  });
}

export function getSocialPost(user: FirebaseUser, id: string) {
  return authenticatedRequest<{ post: PostSummary & {targets: PostTarget[]} }>(profileApi, user, {
    method: "GET", url: base + "/posts/" + encodeURIComponent(id),
  });
}

export function approveSocialMedia(user: FirebaseUser, uploadId: string, caption?: string, platforms?: string[], youtubeDetails?: YoutubeDetails) {
  return authenticatedRequest<{ post: { id: string; status: "staged"; publishingEnabled: false } }>(
    profileApi,
    user,
    { method: "POST", url: base + "/posts", data: { uploadId, caption, platforms, youtubeDetails } },
  );
}
