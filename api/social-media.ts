import { authenticatedRequest, profileApi, type FirebaseUser } from "./api.js";
import type { AxiosProgressEvent } from "axios";

const base = "/api/v1/social-media";
type DeliveryMode = "simulation" | "live";

export function socialMediaAvailability(user: FirebaseUser) {
  return authenticatedRequest<{
    stagingEnabled: boolean;
    publishingEnabled: boolean;
    uploadLimit: number;
    resumableUploadsEnabled?: boolean;
    directUploadThreshold?: number;
    captionLimit: number;
    captionRequired?: false;
    mediaTypes: string[];
    selectablePlatforms?: string[];
    destinations?: {platform: string; account: string; connectionAvailable: boolean; mediaTypes: string[]; publishingEnabled: boolean; liveCaptionRequired?: boolean; captionLimit?: number; photoLimit?: number; videoLimit?: number; maxVideoSeconds?: number; draft?: true; privacy?: YoutubeDetails["privacy"][]}[];
    youtubeConnectionEnabled?: boolean;
    tutorialQueueEnabled?: boolean;
    metaConnectionEnabled?: boolean;
    linkedinConnectionEnabled?: boolean;
    threadsConnectionEnabled?: boolean;
    tiktokConnectionEnabled?: boolean;
    aiDisclosureEnabled?: boolean;
    captionsEnabled?: boolean;
    coverEnabled?: boolean;
    languages?: string[];
    rowsEnabled?: boolean;
    scheduleReleaseEnabled?: boolean;
    schedulingEnabled?: boolean;
    postHistoryEnabled?: boolean;
    delivery?: {mode: DeliveryMode; platforms: string[]};
  }>(profileApi, user, { method: "GET", url: base + "/availability" });
}

export type YoutubeConnection = {
  status: "connected" | "disconnected" | "needs_reconnect";
  channelId: string; handle: string; version: number; verifiedAt: string | null;
  tutorialsReady?: boolean;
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

type TutorialQueue = {
  enabled: boolean;
  version: number;
  ready: boolean;
  total: number;
  linked: number;
  uploaded: number;
  today: number;
  dailyLimit: number;
  next: { language: string; episode: string } | null;
  issue: string | null;
};

export function getTutorialQueue(user: FirebaseUser) {
  return authenticatedRequest<TutorialQueue>(profileApi, user, { method: "GET", url: base + "/tutorials" });
}

export function setTutorialQueue(user: FirebaseUser, enabled: boolean, version: number) {
  return authenticatedRequest<TutorialQueue>(profileApi, user, {
    method: "PUT", url: base + "/tutorials", data: { enabled, version },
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

export type LinkedInConnection = Pick<YoutubeConnection, "status" | "version" | "verifiedAt"> & {
  account: "WIFIGATE";
  expiresAt: string | null;
};
const linkedinAccountPath = "/api/v1/social-media/accounts/linkedin";

export function getLinkedInConnection(user: FirebaseUser) {
  return authenticatedRequest<LinkedInConnection & {clientId: string; redirectUri: string; scopes: string[]}>(profileApi, user, {
    method: "GET", url: linkedinAccountPath,
  });
}

export function changeLinkedInConnection(user: FirebaseUser, action: "connect" | "verify" | "disconnect", version: number, code?: string) {
  return authenticatedRequest<LinkedInConnection>(profileApi, user, {
    url: action === "disconnect" ? linkedinAccountPath : linkedinAccountPath + "/" + action,
    method: action === "disconnect" ? "DELETE" : "POST", data: {version, ...(code ? {code} : {})},
  });
}

export type ThreadsConnection = Omit<LinkedInConnection, "account"> & {account: "@wifigate.io"};
const threadsAccountPath = "/api/v1/social-media/accounts/threads";

export function getThreadsConnection(user: FirebaseUser) {
  return authenticatedRequest<ThreadsConnection & {clientId: string; redirectUri: string; scopes: string[]}>(profileApi, user, {
    method: "GET", url: threadsAccountPath,
  });
}

export function changeThreadsConnection(user: FirebaseUser, action: "connect" | "verify" | "disconnect", version: number, code?: string) {
  return authenticatedRequest<ThreadsConnection>(profileApi, user, {
    url: action === "disconnect" ? threadsAccountPath : threadsAccountPath + "/" + action,
    method: action === "disconnect" ? "DELETE" : "POST", data: {version, ...(code ? {code} : {})},
  });
}

export type TiktokConnection = ThreadsConnection;
const tiktokAccountPath = "/api/v1/social-media/accounts/tiktok";

export function getTiktokConnection(user: FirebaseUser) {
  return authenticatedRequest<TiktokConnection & {clientId: string; redirectUri: string; scopes: string[]}>(profileApi, user, {
    method: "GET", url: tiktokAccountPath,
  });
}

export function changeTiktokConnection(user: FirebaseUser, action: "connect" | "verify" | "disconnect", version: number, code?: string) {
  return authenticatedRequest<TiktokConnection>(profileApi, user, {
    url: action === "disconnect" ? tiktokAccountPath : tiktokAccountPath + "/" + action,
    method: action === "disconnect" ? "DELETE" : "POST", data: {version, ...(code ? {code} : {})},
  });
}

export function startResumableSocialUpload(user: FirebaseUser, id: string, size: number) {
  return authenticatedRequest<{ uploadUrl: string }>(profileApi, user, {
    method: "POST",
    url: base + "/uploads/" + encodeURIComponent(id) + "/resumable",
    data: { mediaType: "video/mp4", size },
  });
}

export function uploadSocialMedia(
  user: FirebaseUser,
  id: string,
  file: File,
  transfer?: { signal: AbortSignal; onUploadProgress: (event: AxiosProgressEvent) => void },
) {
  return authenticatedRequest<{ uploadId: string }>(profileApi, user, {
    method: "PUT",
    url: base + "/uploads/" + encodeURIComponent(id),
    headers: { "Content-Type": file.type },
    data: file,
    signal: transfer?.signal,
    onUploadProgress: transfer?.onUploadProgress,
    timeout: 90_000,
  });
}

export type YoutubeDetails = { title: string; privacy: "private" | "unlisted" | "public" };
type PostSummary = { id: string; caption: string; mediaType: string; mediaSize?: number; approvedAt: string | null; platforms: string[]; scheduledAt?: string | null; timeZone?: string; scheduleStatus?: ScheduleStatus; scheduleReason?: "late" | "access" | "destination"; aiGenerated?: true; language?: string; coverOffsetMs?: number; rowId?: string };
type PostTarget = {
  assetId?: string;
  platform: string;
  account: string | null;
  status: string;
  youtubeDetails?: YoutubeDetails;
  deliveryMode?: DeliveryMode;
  attempt?: number;
  receipt?: string | null;
  publishedExternally?: true;
  permalink?: string;
  publishedAt?: string;
  caption?: string;
  checkAfter?: string | null;
  reason?: "rate_limited" | "needs_reconnect" | "incompatible_media" | "video_rejected" | "visibility_mismatch" | "session_expired" | null;
  retryAt?: string | null;
};
type DetailedPost = { post: PostSummary & { targets: PostTarget[] } };

type ScheduleStatus = "scheduled" | "dispatching" | "completed" | "needs_attention";
type Schedule = Pick<PostSummary, "id" | "platforms" | "caption"> & {
  scheduledAt: string;
  timeZone: string;
  status: ScheduleStatus;
};

export function socialSchedules(user: FirebaseUser, from: string, to: string) {
  return authenticatedRequest<{ items: Schedule[] }>(profileApi, user, {
    method: "GET", url: base + "/schedules", params: { from, to },
  });
}

export function scheduleSocialPost(user: FirebaseUser, id: string, platforms: string[], scheduledAt: string, expectedScheduledAt?: string, timeZone = "Asia/Jerusalem") {
  return authenticatedRequest<DetailedPost>(profileApi, user, {
    method: "POST", url: base + "/posts/" + encodeURIComponent(id) + "/schedule",
    data: { mode: "live", platforms, scheduledAt, timeZone, expectedScheduledAt },
  });
}

export function cancelSocialSchedule(user: FirebaseUser, id: string, expectedScheduledAt: string) {
  return authenticatedRequest<DetailedPost>(profileApi, user, {
    method: "DELETE", url: base + "/posts/" + encodeURIComponent(id) + "/schedule",
    data: { expectedScheduledAt },
  });
}

export function releaseSocialSchedule(user: FirebaseUser, id: string, expectedScheduledAt: string) {
  return authenticatedRequest<DetailedPost>(profileApi, user, {
    method: "POST", url: base + "/posts/" + encodeURIComponent(id) + "/schedule/release",
    data: { expectedScheduledAt },
  });
}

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

export type PostOptions = {
  aiGenerated?: boolean;
  language?: string;
  captions?: Record<string, string>;
  coverOffsetMs?: number;
};

export function approveSocialMedia(user: FirebaseUser, uploadId: string, caption?: string, platforms?: string[], youtubeDetails?: YoutubeDetails, options?: PostOptions) {
  return authenticatedRequest<{ post: { id: string; status: "staged"; publishingEnabled: false } }>(
    profileApi,
    user,
    { method: "POST", url: base + "/posts", data: { uploadId, caption, platforms, youtubeDetails, ...options } },
  );
}

type SocialRow = {
  id: string;
  version: number;
  status: "publishing" | "stopped" | "completed" | "cancelled";
  position: number;
  reason: string | null;
  createdAt: string;
  posts: { id: string; language: string; status: string; permalink?: string | null }[];
};
type SocialRotation = { version: number; priority: string[]; used: string[]; next: [string, string] };

export function socialRows(user: FirebaseUser) {
  return authenticatedRequest<{ rows: SocialRow[]; rotation: SocialRotation }>(profileApi, user, {
    method: "GET", url: base + "/rows",
  });
}

export function createSocialRow(user: FirebaseUser, body: { id: string; posts: [string, string, string]; gridConfirmed: true }) {
  return authenticatedRequest<{ row: SocialRow }>(profileApi, user, {
    method: "POST", url: base + "/rows", data: body, timeout: 90_000,
  });
}

export function resumeSocialRow(user: FirebaseUser, id: string, version: number) {
  return authenticatedRequest<{ row: SocialRow }>(profileApi, user, {
    method: "POST", url: base + "/rows/" + encodeURIComponent(id) + "/resume", data: { version }, timeout: 90_000,
  });
}

export function cancelSocialRow(user: FirebaseUser, id: string, version: number) {
  return authenticatedRequest<{ row: SocialRow }>(profileApi, user, {
    method: "POST", url: base + "/rows/" + encodeURIComponent(id) + "/cancel", data: { version },
  });
}

export function saveSocialRotation(user: FirebaseUser, version: number, priority: string[]) {
  return authenticatedRequest<{ rotation: SocialRotation }>(profileApi, user, {
    method: "PUT", url: base + "/rows/rotation", data: { version, priority },
  });
}
