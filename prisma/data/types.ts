import type { ImageKey } from "./images";

export interface SeedItem {
  name: string;
  description: string;
  /** Integer cents (SGD). */
  priceCents: number;
  category: string;
  tags?: string[];
  image?: ImageKey;
  /** True when the price is a realistic guess, not one reported by a source. */
  estimated?: boolean;
}

export interface SeedMerchant {
  /** Stable id. Never change it once seeded: re-seeding updates the row with this id. */
  id: string;
  name: string;
  description: string;
  cuisine: string;
  opensAt: string;
  closesAt: string;
  takeawayFeeCents: number;
  /** Set only where a source lists the stall as halal. Adds the "Halal" tag to every item. */
  halal?: boolean;
  image?: ImageKey;
  items: SeedItem[];
}

export interface SeedOutlet {
  id: string;
  name: string;
  type: "FOOD_COURT" | "STANDALONE";
  address: string;
  /** Approximate position, good enough for "nearest" sorting. */
  latitude: number;
  longitude: number;
  image?: ImageKey;
  merchants: SeedMerchant[];
}

type Extra = Pick<SeedItem, "tags" | "image">;

/** Item whose price was reported by a source (see catalogue.ts). */
export const item = (
  name: string,
  dollars: number,
  category: string,
  description: string,
  extra: Extra = {}
): SeedItem => ({ name, priceCents: Math.round(dollars * 100), category, description, ...extra });

/** Item whose price is a realistic estimate. */
export const est = (...args: Parameters<typeof item>): SeedItem => ({
  ...item(...args),
  estimated: true,
});

export const VEG = ["Vegetarian"];
export const SPICY = ["Spicy"];
