import { authenticatedRequest, profileApi, type FirebaseUser } from "../api.js";

const base = "/api/v1/product-reservations/admin/reviews";
type Status = "pending" | "published" | "rejected";
type Attachment = { id: string; type: "image" | "video"; url: string };
type Review = {
  id: string;
  version: number;
  orderId: string;
  status: Status;
  displayName: string;
  stars: number;
  text: string;
  products: { product: string; quantity: number }[];
  createdAt: number;
  media: Attachment[];
};

export function adminListReviews(user: FirebaseUser, status: Status, after?: string) {
  return authenticatedRequest<{ reviews: Review[]; nextCursor: string | null }>(profileApi, user, {
    method: "GET", url: base, params: { status, after: after || undefined },
  });
}

function checkId(id: string) {
  if (!/^[a-f0-9]{32}$/.test(id)) throw new Error("invalid-review-id");
  return id;
}

export function adminModerateReview(
  user: FirebaseUser,
  { id, version }: Pick<Review, "id" | "version">,
  status: Exclude<Status, "pending">,
) {
  return authenticatedRequest<{ review: Review }>(profileApi, user, {
    method: "POST", url: `${base}/${checkId(id)}`, data: { version, status },
  });
}

export async function adminReviewMedia(
  user: FirebaseUser, reviewId: string, media: Attachment, signal: AbortSignal,
) {
  // Never send a founder token to an address supplied by a review.
  const url = `${base}/${checkId(reviewId)}/media/${checkId(media.id)}`;
  const mime = media.type === "image" ? "image/jpeg" : media.type === "video" ? "video/mp4" : null;
  if (!mime || media.url !== url) throw new Error("invalid-review-media");
  const blob = await authenticatedRequest<Blob>(profileApi, user, {
    method: "GET", url, headers: { Accept: mime }, responseType: "blob", signal, timeout: 45_000,
  });
  if (blob.type !== mime || !blob.size) throw new Error("invalid-review-media");
  return blob;
}
