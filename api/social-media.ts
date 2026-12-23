import { authenticatedRequest, profileApi, type FirebaseUser } from "./api.js";

const base = "/api/v1/social-media";
type DeliveryMode = "simulation" | "live";

export function socialMediaAvailability(user: FirebaseUser) {
  return authenticatedRequest<{
    stagingEnabled: boolean;
    publishingEnabled: boolean;
    uploadLimit: number;
    captionLimit: number;
    captionRequired?: false;
    mediaTypes: string[];
    selectablePlatforms?: string[];
    destinations?: {platform: string; account: string; connectionAvailable: boolean; mediaTypes: string[]; publishingEnabled: boolean; liveCaptionRequired?: boolean; photoLimit?: number; privacy?: YoutubeDetails["privacy"][]}[];
    youtubeConnectionEnabled?: boolean;
    metaConnectionEnabled?: boolean;
    postHistoryEnabled?: boolean;
    delivery?: {mode: DeliveryMode; platforms: string[]};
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

export type MetaConnection = Pick<YoutubeConnection, "status" | "version" | "verifiedAt"> & {
  facebookPublishingReady?: boolean;
};
const metaAccountPath = base + "/accounts/meta";
export function getMetaConnection(user: FirebaseUser) {
  return authenticatedRequest<MetaConnection & {appId: string; configId: string; graphVersion: string}>(profileApi, user, { method: "GET", url: metaAccountPath });
}
export function changeMetaConnection(user: FirebaseUser, action: "connect" | "verify" | "disconnect", version: number, code?: string) {
  return authenticatedRequest<MetaConnection>(profileApi, user, {
    url: action === "disconnect" ? metaAccountPath : metaAccountPath + "/" + action,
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
type PostSummary = { id: string; caption: string; mediaType: string; mediaSize?: number; approvedAt: string | null; platforms: string[] };
type PostTarget = {
  assetId?: string;
  platform: string;
  account: string | null;
  status: string;
  youtubeDetails?: YoutubeDetails;
  deliveryMode?: DeliveryMode;
  attempt?: number;
  receipt?: string | null;
  checkAfter?: string | null;
  reason?: "rate_limited" | "needs_reconnect" | "incompatible_media" | "video_rejected" | "visibility_mismatch" | "session_expired" | null;
  retryAt?: string | null;
};
type DetailedPost = { post: PostSummary & { targets: PostTarget[] } };

export function dispatchSocialPost(
  user: FirebaseUser,
  id: string,
  platforms: string[],
  mode: DeliveryMode = "simulation",
) {
  return authenticatedRequest<DetailedPost>(profileApi, user, {
    method: "POST",
    url: base + "/posts/" + encodeURIComponent(id) + "/publish",
    data: { mode, platforms },
    timeout: 90_000,
  });
}

export function actOnSocialTarget(
  user: FirebaseUser,
  id: string,
  platform: string,
  action: "retry" | "reconcile",
  attempt: number,
  mode: DeliveryMode = "simulation",
) {
  return authenticatedRequest<DetailedPost>(profileApi, user, {
    method: "POST",
    url:
      base +
      "/posts/" +
      encodeURIComponent(id) +
      "/targets/" +
      encodeURIComponent(platform) +
      "/" +
      action,
    data: { mode, attempt },
    timeout: 90_000,
  });
}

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
