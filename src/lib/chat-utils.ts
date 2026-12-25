export interface FaqItem {
  id: string;
  question: string;
  category: string;
  sortOrder: number;
}

export const FALLBACK_FAQS: FaqItem[] = [
  { id: "fallback-1", question: "What locations are open now?", category: "Locations", sortOrder: 1 },
  { id: "fallback-2", question: "Show me Halal food under $7", category: "Dietary", sortOrder: 2 },
  { id: "fallback-3", question: "What can I eat at SIT Punggol?", category: "Locations", sortOrder: 3 },
  { id: "fallback-4", question: "Any vegetarian options?", category: "Dietary", sortOrder: 4 },
  { id: "fallback-5", question: "What Korean or Japanese food is there?", category: "Cuisine", sortOrder: 5 },
  { id: "fallback-6", question: "How do I pay with NETS QR?", category: "Payments", sortOrder: 6 },
];

/**
 * Masks emails, SG/international phone numbers, and SITnSavour order numbers before persisting chat logs.
 */
export function maskPersonalDetails(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\bSIT-(?:\d{8}-\d{3,}|\d{4}[A-Z]?)\b/gi, "[order]")
    .replace(/(?:\+65[\s-]?)?\b[689]\d{3}[\s-]?\d{4}\b/g, "[phone]")
    .replace(/\b\d{8,15}\b/g, "[phone]");
}

export function normalizeQuestion(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9$\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectIntent(text: string): string {
  const lower = text.toLowerCase();
  if (/\bsit-(?:\d{8}-\d{3,}|\d{4}[a-z]?)\b/i.test(text) || lower.includes("status") || lower.includes("track")) {
    return "order_status";
  }
  if (lower.includes("nets") || lower.includes("stripe") || lower.includes("pay")) {
    return "payment_help";
  }
  if (/\b(order|add|buy|get me|i want|i'd like|tapau)\b/i.test(lower)) {
    return "order_create";
  }
  if (lower.includes("location") || lower.includes("outlet") || lower.includes("open")) {
    return "locations";
  }
  if (lower.includes("past order") || lower.includes("history")) {
    return "order_history";
  }
  return "menu_search";
}
