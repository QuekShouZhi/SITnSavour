/**
 * Demo catalogue: real Singapore food places with real stall names.
 *
 * Checked December 2026 against:
 *  - SIT Foodgle Hub stalls and hours: singaporetech.edu.sg/about/punggol-campus/food-beverages-listing
 *  - Punggol Coast Hawker Centre stalls: JTC stall list (jtc.gov.sg), thehoneycombers.com
 *  - Prices, hours and halal status: eatbook.sg guides for Punggol Digital District, Maxwell,
 *    Old Airport Road, Lau Pa Sat and Tekka Centre; sethlui.com for Satay 7 & 8
 *
 * item() = price reported by a source, est() = realistic estimate (see types.ts).
 * Some stall hours are also estimates, and weekly rest days are not modelled.
 * This is demo data: the stalls are not affiliated with SITnSavour.
 */
import { famousOutlets } from "./famous";
import { punggolOutlets } from "./punggol";
import type { SeedOutlet } from "./types";

export const catalogue: SeedOutlet[] = [...punggolOutlets, ...famousOutlets];
