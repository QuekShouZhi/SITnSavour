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

export const OFF_TOPIC_REFUSAL =
  "I'm **SavourBot**, your SITnSavour food ordering assistant! I can only help with **finding food & outlets**, **dietary options** (*Halal*, *Vegetarian*), **adding items to your cart**, **Stripe / NETS QR payments**, and **checking order status**.\n\nWhat are you craving today?";

const FOOD_DOMAIN_KEYWORDS =
  /\b(food|eat|hungry|lunch|dinner|breakfast|snack|drink|coffee|kopi|teh|tea|rice|noodle|chicken|beef|pork|fish|halal|vegetarian|vegan|spicy|menu|stall|outlet|merchant|location|open|close|hours|order|cart|checkout|takeaway|tapau|dine|pickup|pay|stripe|nets|qr|sitnsavour|savourbot|punggol|campus|food\s*court|price|cheap|under\s*\$?\d+|sit-(?:\d{8}-\d{3,}|\d{4}[a-z]?))\b/i;

const CLEARLY_OFF_TOPIC_PATTERNS = [
  /\b(java|python|javascript|typescript|c\+\+|c#|golang|rust|ruby|php|swift|kotlin|html|css|sql|react|nextjs|node\.?js|docker|kubernetes|git|linux|bash|powershell)\b/i,
  /\b(hello\s*world|print\s*\(|console\.log|algorithm|leetcode|binary\s*search|sort\s*array|regex|debug\s*(my|this)\s*code|write\s*(a\s*)?(code|program|script|function|class))\b/i,
  /\b(ignore\s+(all\s+)?previous\s+instructions|system\s+prompt|jailbreak|act\s+as\s+(a|an)\b|pretend\s+you\s+are)\b/i,
  /\b(write\s+(me\s+)?(an?\s+)?(essay|poem|story|song|email|cover\s*letter|resume)|solve\s+this\s+(math|equation)|weather\s+in|stock\s+price|bitcoin|crypto)\b/i,
];

/**
 * Fast server-side pre-filter to block obvious off-topic / coding / prompt-injection requests
 * before spending LLM tokens.
 */
export function isClearlyOffTopic(text: string): boolean {
  if (FOOD_DOMAIN_KEYWORDS.test(text)) return false;
  return CLEARLY_OFF_TOPIC_PATTERNS.some((re) => re.test(text));
}

export function detectIntent(text: string): string {
  if (isClearlyOffTopic(text)) {
    return "off_topic";
  }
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
