export type DiningOptionType = "DINE_IN" | "TAKEAWAY";

export interface CartItem {
  menuItemId: string;
  name: string;
  priceCents: number;
  imageUrl?: string | null;
  quantity: number;
  remarks?: string;
}

export interface CartState {
  merchantId: string | null;
  merchantName: string | null;
  outletName: string | null;
  takeawayFeeCents: number;
  diningOption: DiningOptionType;
  pickupTime: string | null; // ISO string for TAKEAWAY
  items: CartItem[];
}

export const EMPTY_CART: CartState = {
  merchantId: null,
  merchantName: null,
  outletName: null,
  takeawayFeeCents: 0,
  diningOption: "DINE_IN",
  pickupTime: null,
  items: [],
};
