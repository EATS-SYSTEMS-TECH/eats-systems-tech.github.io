import { authenticatedRequest, profileApi, type FirebaseUser } from "../api.js";

type ProductMetrics = {
  product: "manager" | "host" | "pay" | "shop" | "core" | "ota" | "factory" | "shared";
  requests: number | null;
  serverErrors: number | null;
  peakHourlyRequests: number | null;
  costUsd: number | null;
  costBasis: "estimate" | "actual" | "unavailable";
  revenueUsd: number | null;
  projectedMonthlyRevenueUsd: number | null;
  grossProfitUsd: number | null;
  grossMarginPct: number | null;
};

type CloudProfitability = {
  month: string;
  observedAt: string | null;
  attributionFrom: string | null;
  from: string;
  through: string | null;
  currency: "USD";
  products: ProductMetrics[];
  partial: boolean;
};

export function getCloudProfitability(user: FirebaseUser, month: string, signal: AbortSignal) {
  if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)) throw new Error("invalid-month");
  return authenticatedRequest<CloudProfitability>(profileApi, user, {
    method: "GET",
    url: "/api/v1/platform/cloud-profitability",
    params: { month },
    signal,
  });
}
