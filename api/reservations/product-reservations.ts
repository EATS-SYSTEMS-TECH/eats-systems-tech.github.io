import { authenticatedRequest, profileApi, type FirebaseUser } from "../api.js";

// WIFIGATE Reservations. Customer routes need any verified Google/Apple
// account; the admin routes need the global WIFIGATE Admin with TOTP. The
// backend checks both on every request.
export type ProductLine = "wifigate" | "wifigate-999" | "wifigate-roller-shutter";
export type ReservationStatus =
  | "new"
  | "contacted"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled";

// Hardware boards the shop draws its stock from. Founders set an absolute
// count per board; the backend allocates each shop order across them.
export type HardwareBoard = "8.0" | "16.0" | "16.1";
export type BoardStock = Record<HardwareBoard, number>;
// Roller shutters draw only from shutterStock; every other product draws only
// from stock. A server or document without shutterStock means all zeros.
export type ProductInventory = {
  configured: boolean;
  version: number;
  stock: BoardStock;
  shutterStock?: BoardStock;
  updatedAt: string | null;
  updatedBy: string | null;
};

// Account reservations list product lines. Shop orders (source "shop",
// placed anonymously before the WhatsApp chat) list the shop's cart ids and
// the boards their stock came from, and have no contact or address.
export type AccountReservationItem = { productLine: ProductLine; quantity: number };
export type ShopOrderItem = {
  product: string;
  quantity: number;
  allocation?: Partial<BoardStock> | null;
  // "shutter" when the allocation came from shutterStock; absent means stock.
  stockPool?: "main" | "shutter";
};
export type ReservationSource = "shop" | "account";

export type ReservationInput = {
  items: { productLine: ProductLine; quantity: number }[];
  contact: { fullName: string; phone: string; company: string | null };
  address: {
    country: string;
    city: string;
    street: string;
    postalCode: string | null;
  };
  notes: string | null;
  language: "he" | "en";
  photos: { contentType: "image/jpeg"; data: string }[];
};

export type Reservation = {
  id: string;
  source?: ReservationSource;
  status: ReservationStatus;
  version: number;
  items: AccountReservationItem[] | ShopOrderItem[];
  // Null for a shop order: its contact continues on WhatsApp.
  contact: { fullName: string | null; phone: string | null; company: string | null } | null;
  email: string | null;
  address: {
    country: string;
    city: string | null;
    street: string | null;
    postalCode: string | null;
  } | null;
  notes: string | null;
  language: "he" | "en";
  photoCount: number;
  customerNote: string | null;
  trackingNumber: string | null;
  history: { status: ReservationStatus; at: string; by: string; actorEmail?: string | null }[];
  cancellable: boolean;
  createdAt: string;
  updatedAt: string;
  ownerUid?: string;
  adminNote?: string | null;
  erased?: boolean;
  nextStatuses?: ReservationStatus[];
};

export type ReservationSummary = Pick<
  Reservation,
  "id" | "source" | "status" | "items" | "email" | "photoCount" | "createdAt" | "updatedAt"
> & { fullName: string | null; country: string | null; city: string | null };

const base = "/api/v1/product-reservations";

export function listMyReservations(user: FirebaseUser) {
  return authenticatedRequest<{ items: Reservation[]; productLines?: ProductLine[] }>(profileApi, user, {
    method: "GET",
    url: base,
  });
}

export function createReservation(
  user: FirebaseUser,
  input: ReservationInput,
  idempotencyKey: string,
) {
  return authenticatedRequest<{ reservation: Reservation }>(profileApi, user, {
    method: "POST",
    url: base,
    data: input,
    // Up to three photos: allow the upload more time than a plain request.
    timeout: 60_000,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function cancelReservation(user: FirebaseUser, id: string, version: number) {
  return authenticatedRequest<{ reservation: Reservation }>(profileApi, user, {
    method: "POST",
    url: `${base}/${encodeURIComponent(id)}/cancel`,
    data: { version },
  });
}

export function reservationPhoto(
  user: FirebaseUser,
  id: string,
  index: number,
  admin = false,
) {
  return authenticatedRequest<Blob>(profileApi, user, {
    method: "GET",
    url: `${base}${admin ? "/admin" : ""}/${encodeURIComponent(id)}/photos/${index}`,
    responseType: "blob",
  });
}

export function adminListReservations(
  user: FirebaseUser,
  query: { status?: ReservationStatus | "all"; after?: string } = {},
) {
  return authenticatedRequest<{
    counts: Record<ReservationStatus, number>;
    items: ReservationSummary[];
    nextCursor: string | null;
    truncated: boolean;
  }>(profileApi, user, {
    method: "GET",
    url: `${base}/admin`,
    params: Object.fromEntries(
      Object.entries(query).filter(([, value]) => value !== undefined),
    ),
  });
}

export function adminGetReservation(user: FirebaseUser, id: string) {
  return authenticatedRequest<{ reservation: Reservation }>(profileApi, user, {
    method: "GET",
    url: `${base}/admin/${encodeURIComponent(id)}`,
  });
}

export function adminChangeReservationStatus(
  user: FirebaseUser,
  id: string,
  input: {
    version: number;
    status: ReservationStatus;
    customerNote: string | null;
    adminNote: string | null;
    trackingNumber: string | null;
  },
) {
  return authenticatedRequest<{ reservation: Reservation }>(profileApi, user, {
    method: "POST",
    url: `${base}/admin/${encodeURIComponent(id)}/status`,
    data: input,
  });
}

// Founders only: the board inventory the shop's availability comes from.
// version is 0 until the first save; a stale version gets VERSION_CONFLICT.
export function adminGetInventory(user: FirebaseUser) {
  return authenticatedRequest<{ inventory: ProductInventory }>(profileApi, user, {
    method: "GET",
    url: `${base}/admin/inventory`,
  });
}

export function adminUpdateInventory(
  user: FirebaseUser,
  input: { version: number; stock: BoardStock; shutterStock?: BoardStock },
) {
  return authenticatedRequest<{ inventory: ProductInventory }>(profileApi, user, {
    method: "PUT",
    url: `${base}/admin/inventory`,
    data: input,
  });
}
