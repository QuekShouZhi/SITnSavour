export const APP_CURRENCY = "SGD";

export function formatCents(cents: number, currency = APP_CURRENCY): string {
  const amount = (cents / 100).toFixed(2);
  return currency === "SGD" ? `S$${amount}` : `${currency} ${amount}`;
}

export function generateOrderNumber(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const suffix = chars[Math.floor(Math.random() * chars.length)];
  return `SIT-${num}${suffix}`;
}

/**
 * Checks whether a merchant is currently open based on "HH:mm" strings in the outlet's IANA timezone.
 */
export function isMerchantOpen(
  opensAt: string,
  closesAt: string,
  timezone = "Asia/Singapore"
): boolean {
  try {
    const nowStr = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());

    const [nowH, nowM] = nowStr.split(":").map(Number);
    const [openH, openM] = opensAt.split(":").map(Number);
    const [closeH, closeM] = closesAt.split(":").map(Number);

    const nowMins = nowH * 60 + nowM;
    const openMins = openH * 60 + openM;
    const closeMins = closeH * 60 + closeM;

    if (closeMins < openMins) {
      // Crosses midnight
      return nowMins >= openMins || nowMins <= closeMins;
    }
    return nowMins >= openMins && nowMins <= closeMins;
  } catch {
    return true;
  }
}

/**
 * Checks whether a takeaway pickup Date falls within the stall's opening hours in the outlet's timezone.
 */
export function isPickupTimeWithinHours(
  pickupDate: Date,
  opensAt: string,
  closesAt: string,
  timezone = "Asia/Singapore"
): boolean {
  try {
    const timeStr = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(pickupDate);

    const [pH, pM] = timeStr.split(":").map(Number);
    const [openH, openM] = opensAt.split(":").map(Number);
    const [closeH, closeM] = closesAt.split(":").map(Number);

    const pMins = pH * 60 + pM;
    const openMins = openH * 60 + openM;
    const closeMins = closeH * 60 + closeM;

    if (closeMins < openMins) {
      return pMins >= openMins || pMins <= closeMins;
    }
    return pMins >= openMins && pMins <= closeMins;
  } catch {
    return false;
  }
}

/**
 * Haversine distance in kilometers between two lat/lng coordinates.
 */
export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function estimateWaitMinutes(activePreparingCount: number): number {
  return Math.max(5, Math.min(35, 6 + activePreparingCount * 4));
}
