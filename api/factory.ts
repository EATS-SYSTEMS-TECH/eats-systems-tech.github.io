import { authenticatedRequest, profileApi, type FirebaseUser } from "./api.js";

export const getFactoryWorkspace = (user: FirebaseUser, signal: AbortSignal) =>
  authenticatedRequest<unknown>(profileApi, user, {
    method: "GET", url: "/api/v1/factory/workspace", signal,
  });

export const getFactoryJobs = (user: FirebaseUser, stationId: string, cursor: string | null, signal: AbortSignal) =>
  authenticatedRequest<unknown>(profileApi, user, {
    method: "GET", url: "/api/v1/factory/jobs", signal,
    params: { stationId, cursor: cursor ?? undefined, limit: 30 },
  });

export const getFactoryWfbTable = (user: FirebaseUser, cursor: string | null, signal: AbortSignal) =>
  authenticatedRequest<unknown>(profileApi, user, {
    method: "GET", url: "/api/v1/factory/wfb-table", signal,
    params: { limit: 50, cursor: cursor ?? undefined },
  });

export async function authorizeFactoryDesktop(user: FirebaseUser, challenge: string, signal: AbortSignal) {
  let denied = false;
  const result = await authenticatedRequest<{ code: string }>(profileApi, user, {
    method: "POST", url: "/api/v1/factory/wfb-desktop/authorize", signal,
    data: { challenge },
    // A refused desktop connection stays on its confirmation screen.
    validateStatus: (status) => {
      denied = status === 403;
      return status === 201 || denied;
    },
  });
  return denied ? { denied: true } : { code: result?.code };
}

export const createFactoryJob = (user: FirebaseUser, stationId: string, batchId: string, key: string, signal: AbortSignal) =>
  authenticatedRequest<unknown>(profileApi, user, {
    method: "POST", url: "/api/v1/factory/jobs", signal,
    headers: { "Idempotency-Key": key }, data: { stationId, batchId },
  });

export const changeFactoryJob = (user: FirebaseUser, jobId: string, reason: "OPERATOR_REVIEW" | null, signal: AbortSignal) =>
  authenticatedRequest<unknown>(profileApi, user, {
    method: "POST", signal,
    url: "/api/v1/factory/jobs/" + encodeURIComponent(jobId) + (reason ? "/quarantine" : "/cancel"),
    data: reason ? { reason } : {},
  });
