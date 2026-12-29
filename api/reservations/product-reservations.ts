import { authenticatedRequest, profileApi, type FirebaseUser } from "../api.js";

// The founders' WIFIGATE orders workspace (/dashboard/reservations/): shop
// orders and the account reservations placed before the customer page was
// removed (2026-12-19). Every route needs the global WIFIGATE Admin with TOTP;
// the backend checks it on every request.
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

// Account reservations list product lines. Shop orders list the shop's cart
// ids and the boards their stock came from. Older orders lack shipping data.
export type AccountReservationItem = { productLine: ProductLine; quantity: number };
export type ShopOrderItem = {
  product: string;
  line?: string | null;
  quantity: number;
  allocation?: Partial<BoardStock> | null;
  // "shutter" when the allocation came from shutterStock; absent means stock.
  stockPool?: "main" | "shutter";
};
// What an order brings in, in US cents. "shop" is the coupon total or the price
// list, "founder" an amount a founder set; null means no price yet.
export type OrderPrice = {
  cents: number | null;
  source: "shop" | "founder" | null;
  updatedAt: string | null;
  updatedBy: string | null;
};
// Every order that is not cancelled counts.
export type OrderIncome = {
  currency: "USD";
  totalCents: number;
  orders: number;
  unpriced: number;
  truncated: boolean;
};
// Which customer details of a shop order an erasure removes. Each scope
// includes the ones before it; "all" leaves only the country.
export type EraseScope = "delivery" | "contact" | "all";
export type OrderPrivacy = {
  purchased: boolean;
  deliveryErasedAt: string | null;
  contactErasedAt: string | null;
  erasedAt: string | null;
  // Set while an open dispute keeps the details from being erased.
  hold: { at: string; by: string } | null;
  next: { scope: EraseScope; at: string } | null;
  // The scopes allowed now.
  eraseScopes: EraseScope[];
};
// Same field rules as the shipping details of a shop order. A detail that
// was erased stays null.
export type OrderDetailsInput = {
  version: number;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  country: string;
  city: string | null;
  street: string | null;
  addressLine2: string | null;
  region: string | null;
  postalCode: string | null;
  notes: string | null;
};
export type ReservationSource = "shop" | "account";

export type Reservation = {
  id: string;
  source?: ReservationSource;
  status: ReservationStatus;
  version: number;
  items: AccountReservationItem[] | ShopOrderItem[];
  contact: {
    fullName: string | null;
    firstName?: string | null;
    lastName?: string | null;
    phone: string | null;
    company?: string | null;
  } | null;
  email: string | null;
  address: {
    country: string;
    city: string | null;
    street: string | null;
    addressLine2?: string | null;
    region?: string | null;
    postalCode: string | null;
  } | null;
  notes: string | null;
  language: string;
  photoCount: number;
  customerNote: string | null;
  trackingNumber: string | null;
  history: { status: ReservationStatus; at: string; by: string; actorEmail?: string | null }[];
  cancellable: boolean;
  createdAt: string;
  updatedAt: string;
  ownerUid?: string;
  adminNote?: string | null;
  coupon?: OrderCoupon;
  price?: OrderPrice;
  erased?: boolean;
  // Shop orders only; omitted by servers without the customer detail routes.
  privacy?: OrderPrivacy;
  nextStatuses?: ReservationStatus[];
};

export type ReservationSummary = Pick<
  Reservation,
  "id" | "source" | "status" | "items" | "email" | "photoCount" | "createdAt" | "updatedAt"
> & {
  fullName: string | null;
  country: string | null;
  city: string | null;
  phone?: string | null;
  version?: number;
  erased?: boolean;
  price?: OrderPrice;
};

// A coupon code belongs to one influencer or salesperson. An order keeps the
// code and its value in US cents as they were when it was placed.
export type PartnerType = "influencer" | "salesperson";
export type CouponInput = {
  partnerName: string;
  partnerType: PartnerType;
  discountPercent: number;
  // A fixed discount is once per order. At most one discount may be positive.
  discountAmountCents?: number;
  // Optional ISO instants. The start is inclusive and the end exclusive.
  startsAt?: string | null;
  endsAt?: string | null;
  active: boolean;
};
export type OrderCoupon = Omit<CouponInput, "active" | "startsAt" | "endsAt"> & {
  code: string;
  units: number;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
};
export type Coupon = CouponInput & {
  code: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
};
// Every order that is not cancelled counts as a sale.
export type CouponSales = {
  orders: number;
  units: number;
  salesCents: number;
  discountCents: number;
  delivered: number;
  deliveredCents: number;
  cancelled: number;
  lastOrderAt: string | null;
};
export type CouponPeriod = "all" | "7" | "30" | "90" | "365";

const base = "/api/v1/product-reservations";

export function adminListCoupons(user: FirebaseUser, period: CouponPeriod) {
  return authenticatedRequest<{
    // Absent on servers that accept only the original percentage payload.
    couponPolicyVersion?: number;
    period: CouponPeriod;
    currency: "USD";
    totals: CouponSales;
    coupons: (Coupon & { sales: CouponSales })[];
    truncated: boolean;
  }>(profileApi, user, { method: "GET", url: `${base}/admin/coupons`, params: { period } });
}

export function adminGetCoupon(user: FirebaseUser, code: string, period?: CouponPeriod) {
  return authenticatedRequest<{
    coupon: Coupon;
    period?: CouponPeriod;
    sales?: CouponSales;
    currency: "USD";
    orders: {
      id: string;
      status: ReservationStatus;
      createdAt: string;
      units: number;
      discountPercent: number;
      discountAmountCents?: number;
      discountCents?: number;
      totalCents: number;
    }[];
    truncated: boolean;
  }>(profileApi, user, {
    method: "GET",
    url: `${base}/admin/coupons/${encodeURIComponent(code)}`,
    ...(period ? { params: { period } } : {}),
  });
}

export function adminCreateCoupon(user: FirebaseUser, input: CouponInput & { code: string }) {
  return authenticatedRequest<{ coupon: Coupon }>(profileApi, user, {
    method: "POST", url: `${base}/admin/coupons`, data: input,
  });
}

export function adminUpdateCoupon(user: FirebaseUser, code: string, input: CouponInput & { version: number }) {
  return authenticatedRequest<{ coupon: Coupon }>(profileApi, user, {
    method: "PUT", url: `${base}/admin/coupons/${encodeURIComponent(code)}`, data: input,
  });
}

// Founders only: one photo attached to an existing account reservation.
export function adminReservationPhoto(user: FirebaseUser, id: string, index: number) {
  return authenticatedRequest<Blob>(profileApi, user, {
    method: "GET",
    url: `${base}/admin/${encodeURIComponent(id)}/photos/${index}`,
    responseType: "blob",
  });
}

export function adminListReservations(
  user: FirebaseUser,
  query: { status?: ReservationStatus | "all"; after?: string } = {},
) {
  return authenticatedRequest<{
    counts: Record<ReservationStatus, number>;
    // Omitted by servers that require a complete status form.
    canMoveOrders?: boolean;
    // 1 on servers with order prices and the income total.
    pricesVersion?: number;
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
    // On servers with canMoveOrders, omitted fields are preserved.
    customerNote?: string | null;
    adminNote?: string | null;
    trackingNumber?: string | null;
    // null returns to the shop price; omitted keeps the current one.
    priceCents?: number | null;
  },
) {
  return authenticatedRequest<{ reservation: Reservation }>(profileApi, user, {
    method: "POST",
    url: `${base}/admin/${encodeURIComponent(id)}/status`,
    data: input,
  });
}

// Shop orders only. Erasing cannot be undone.
export function adminEraseReservation(
  user: FirebaseUser,
  id: string,
  input: { version: number; scope: EraseScope },
) {
  return authenticatedRequest<{ reservation: Reservation }>(profileApi, user, {
    method: "POST",
    url: `${base}/admin/${encodeURIComponent(id)}/erase`,
    data: input,
  });
}

export function adminCorrectReservation(user: FirebaseUser, id: string, input: OrderDetailsInput) {
  return authenticatedRequest<{ reservation: Reservation }>(profileApi, user, {
    method: "PUT",
    url: `${base}/admin/${encodeURIComponent(id)}/details`,
    data: input,
  });
}

export function adminHoldReservation(
  user: FirebaseUser,
  id: string,
  input: { version: number; hold: boolean },
) {
  return authenticatedRequest<{ reservation: Reservation }>(profileApi, user, {
    method: "PUT",
    url: `${base}/admin/${encodeURIComponent(id)}/hold`,
    data: input,
  });
}

// Founders only: the money in from all orders, not just the listed page.
export function adminGetIncome(user: FirebaseUser) {
  return authenticatedRequest<{ income: OrderIncome }>(profileApi, user, {
    method: "GET",
    url: `${base}/admin/income`,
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
