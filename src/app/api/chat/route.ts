import { NextResponse } from "next/server";
import { z } from "zod";
import { generateText, stepCountIs, tool } from "ai";
import { google } from "@ai-sdk/google";
import { prisma } from "@/lib/prisma";
import { formatCents, isMerchantOpen } from "@/lib/format";
import { canAccessOrder, getCurrentUser } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

const chatRequestSchema = z.object({
  messages: z.array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string(),
    })
  ),
});

interface CartActionPayload {
  type: "ADD_ITEMS";
  merchantId: string;
  merchantName: string;
  outletName: string;
  takeawayFeeCents: number;
  diningOption?: "DINE_IN" | "TAKEAWAY";
  items: Array<{
    menuItemId: string;
    name: string;
    priceCents: number;
    imageUrl?: string | null;
    quantity: number;
    remarks?: string;
  }>;
}

export async function POST(req: Request) {
  const limited = await enforceRateLimit(req, "chat");
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success || parsed.data.messages.length === 0) {
      return NextResponse.json({ error: "Invalid chat payload" }, { status: 400 });
    }

    const messages = parsed.data.messages;
    const latestUserMessage = [...messages].reverse().find((m) => m.role === "user")?.content || "";
    const user = await getCurrentUser();

    // If Gemini API key is configured, use Vercel AI SDK with live Prisma tool calling
    if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      let pendingCartAction: CartActionPayload | null = null;
      const modelId = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

      const result = await generateText({
        model: google(modelId),
        stopWhen: stepCountIs(5),
        system: `You are SavourBot, the friendly AI food ordering assistant for SITnSavour (multi-location campus & food court ordering in Singapore, currency SGD).
You help users:
1. Discover outlets, food court stalls, and menu items (filter by price, cuisine, or dietary tags like Halal/Vegetarian/Spicy).
2. Build an order by calling addItemsToCart (remember: one merchant per order). Always confirm what was added and remind them they can review and pay with Stripe or NETS QR.
3. Check live order status by order number (e.g. SIT-1004) or summarize past orders.
Keep answers concise, helpful, and format with Markdown (**bold** for item names, prices, and order numbers, and bullet lists for options).`,
        messages,
        tools: {
          searchMenu: tool({
            description: "Search menu items across all locations and merchants by keyword, dietary tag, or max price in SGD.",
            inputSchema: z.object({
              query: z.string().optional(),
              dietaryTag: z.string().optional(),
              maxPriceSgd: z.number().optional(),
            }),
            execute: async ({ query, dietaryTag, maxPriceSgd }) => {
              const items = await prisma.menuItem.findMany({
                where: {
                  isAvailable: true,
                  ...(maxPriceSgd ? { priceCents: { lte: Math.round(maxPriceSgd * 100) } } : {}),
                  ...(dietaryTag ? { dietaryTags: { has: dietaryTag } } : {}),
                  ...(query
                    ? {
                        OR: [
                          { name: { contains: query, mode: "insensitive" } },
                          { description: { contains: query, mode: "insensitive" } },
                          { category: { contains: query, mode: "insensitive" } },
                          { merchant: { name: { contains: query, mode: "insensitive" } } },
                          { merchant: { outlet: { name: { contains: query, mode: "insensitive" } } } },
                        ],
                      }
                    : {}),
                },
                include: { merchant: { include: { outlet: true } } },
                take: 10,
              });
              return items.map((i) => ({
                menuItemId: i.id,
                name: i.name,
                price: formatCents(i.priceCents),
                priceCents: i.priceCents,
                dietaryTags: i.dietaryTags,
                merchantId: i.merchantId,
                merchantName: i.merchant.name,
                outletName: i.merchant.outlet.name,
              }));
            },
          }),
          checkOrderStatus: tool({
            description: "Look up an order's current status and details by order number (e.g. SIT-1004).",
            inputSchema: z.object({
              orderNumber: z.string(),
            }),
            execute: async ({ orderNumber }) => {
              if (!user) {
                return {
                  found: false,
                  requiresAuth: true,
                  message:
                    "Sign in to check your orders here, or use the Past Orders page with your Order Number and matching phone/email.",
                };
              }
              const order = await prisma.order.findUnique({
                where: { orderNumber: orderNumber.trim().toUpperCase() },
                include: { merchant: { include: { outlet: true } }, items: true },
              });
              if (!order || !canAccessOrder(order, user)) {
                return { found: false };
              }
              return {
                found: true,
                orderNumber: order.orderNumber,
                status: order.status,
                type: order.type,
                merchantName: order.merchant.name,
                outletName: order.merchant.outlet.name,
                total: formatCents(order.totalCents),
                items: order.items.map((x) => `${x.quantity}x ${x.name}`),
              };
            },
          }),
          addItemsToCart: tool({
            description: "Add menu items from a single merchant to the user's cart.",
            inputSchema: z.object({
              merchantId: z.string(),
              diningOption: z.enum(["DINE_IN", "TAKEAWAY"]).optional(),
              items: z.array(
                z.object({
                  menuItemId: z.string(),
                  quantity: z.number().int().min(1).max(10),
                  remarks: z.string().optional(),
                })
              ),
            }),
            execute: async ({ merchantId, diningOption, items }) => {
              const merchant = await prisma.merchant.findUnique({
                where: { id: merchantId },
                include: { outlet: true, menuItems: true },
              });
              if (!merchant) return { ok: false, error: "Merchant not found" };

              const matchedItems = items
                .map((reqItem) => {
                  const found = merchant.menuItems.find((m) => m.id === reqItem.menuItemId && m.isAvailable);
                  if (!found) return null;
                  return {
                    menuItemId: found.id,
                    name: found.name,
                    priceCents: found.priceCents,
                    imageUrl: found.imageUrl,
                    quantity: reqItem.quantity,
                    remarks: reqItem.remarks,
                  };
                })
                .filter((x): x is NonNullable<typeof x> => x !== null);

              if (matchedItems.length === 0) {
                return { ok: false, error: "No matching available items found" };
              }

              pendingCartAction = {
                type: "ADD_ITEMS",
                merchantId: merchant.id,
                merchantName: merchant.name,
                outletName: merchant.outlet.name,
                takeawayFeeCents: merchant.takeawayFeeCents,
                diningOption,
                items: matchedItems,
              };

              return { ok: true, addedCount: matchedItems.length, merchantName: merchant.name };
            },
          }),
        },
      });

      return NextResponse.json({
        reply: result.text || "I've updated your request! Let me know if you'd like to proceed to checkout.",
        cartAction: pendingCartAction,
        provider: "gemini",
      });
    }

    // Smart Prisma-backed local assistant fallback (works without external LLM key!)
    const lower = latestUserMessage.toLowerCase();

    // 1. Check Order Status query (e.g., SIT-1004) — enforces same RBAC/ownership rules
    const orderMatch = latestUserMessage.match(/SIT-\d{4}[A-Z]?/i);
    if (orderMatch) {
      if (!user) {
        return NextResponse.json({
          reply:
            "For your privacy, please **sign in** to check order status in chat, or look it up on the **Past Orders** page using your Order Number and matching phone/email.",
          orderLink: "/orders",
          provider: "local",
        });
      }
      const code = orderMatch[0].toUpperCase();
      const order = await prisma.order.findUnique({
        where: { orderNumber: code },
        include: { merchant: { include: { outlet: true } }, items: true },
      });
      if (!order || !canAccessOrder(order, user)) {
        return NextResponse.json({
          reply: `I couldn't find an order **${code}** linked to your account. Check the **Past Orders** page if you placed it as a guest.`,
          orderLink: "/orders",
          provider: "local",
        });
      }
      const itemsSummary = order.items.map((i) => `${i.quantity}x ${i.name}`).join(", ");
      return NextResponse.json({
        reply: `Order **#${order.orderNumber}** at **${order.merchant.name}** (${order.merchant.outlet.name}) is currently **${order.status.replace("_", " ")}**.\n\nItems: ${itemsSummary}\nTotal: **${formatCents(order.totalCents)}** (${order.type === "TAKEAWAY" ? "Takeaway" : "Dine-In"}).`,
        orderLink: `/orders/${order.orderNumber}`,
        provider: "local",
      });
    }

    // 2. Past orders query
    if (lower.includes("past order") || lower.includes("history") || lower.includes("my order")) {
      if (!user) {
        return NextResponse.json({
          reply: "Sign in to view your full order history right here, or visit the **Orders** page to look up guest orders using your Order Number and phone/email.",
          orderLink: "/orders",
          provider: "local",
        });
      }
      const recent = await prisma.order.findMany({
        where: { userId: user.id },
        include: { merchant: true },
        orderBy: { createdAt: "desc" },
        take: 3,
      });
      if (recent.length === 0) {
        return NextResponse.json({
          reply: "You haven't placed any orders yet! Ask me for menu recommendations or tell me what you're craving.",
          provider: "local",
        });
      }
      const lines = recent.map(
        (o) => `• **#${o.orderNumber}** — ${o.merchant.name} (${formatCents(o.totalCents)}, ${o.status})`
      );
      return NextResponse.json({
        reply: `Here are your most recent orders:\n${lines.join("\n")}\n\nClick any order on the Orders page to track or reorder in one tap.`,
        orderLink: "/orders",
        provider: "local",
      });
    }

    // 3. Conversational Order Creation (e.g. "order 2 kopi c", "add iced milo", "buy mcspicy")
    const wantsToOrder = /\b(order|add|buy|get me|i want|i'd like)\b/i.test(lower);
    const allItems = await prisma.menuItem.findMany({
      where: { isAvailable: true },
      include: { merchant: { include: { outlet: true } } },
    });

    if (wantsToOrder) {
      const matched = allItems.filter((item) => {
        const nameLower = item.name.toLowerCase();
        if (lower.includes(nameLower)) return true;
        // Match significant words (e.g., "milo", "katsu", "kopi", "mcspicy", "laksa")
        const keywords = nameLower.split(/\s+/).filter((w) => w.length >= 4 && !["meal", "with", "bowl", "rice"].includes(w));
        return keywords.some((kw) => lower.includes(kw));
      });

      if (matched.length > 0) {
        // Keep one merchant per order
        const primaryMerchant = matched[0].merchant;
        const sameMerchantItems = matched.filter((m) => m.merchantId === primaryMerchant.id).slice(0, 3);
        const qtyMatch = lower.match(/\b([1-9])\s*(?:x\s*)?/);
        const qty = qtyMatch ? Number(qtyMatch[1]) : 1;
        const diningOption = lower.includes("takeaway") || lower.includes("tapau") ? "TAKEAWAY" : "DINE_IN";
        const remarks = lower.includes("less ice")
          ? "less ice"
          : lower.includes("less sweet")
          ? "less sweet"
          : lower.includes("no ice")
          ? "no ice"
          : undefined;

        const cartAction: CartActionPayload = {
          type: "ADD_ITEMS",
          merchantId: primaryMerchant.id,
          merchantName: primaryMerchant.name,
          outletName: primaryMerchant.outlet.name,
          takeawayFeeCents: primaryMerchant.takeawayFeeCents,
          diningOption,
          items: sameMerchantItems.map((m) => ({
            menuItemId: m.id,
            name: m.name,
            priceCents: m.priceCents,
            imageUrl: m.imageUrl,
            quantity: qty,
            remarks,
          })),
        };

        const summary = cartAction.items
          .map((i) => `${i.quantity}x **${i.name}** (${formatCents(i.priceCents * i.quantity)})${i.remarks ? ` — _${i.remarks}_` : ""}`)
          .join(", ");

        return NextResponse.json({
          reply: `Added ${summary} from **${primaryMerchant.name}** (${primaryMerchant.outlet.name}) to your cart for **${diningOption === "TAKEAWAY" ? "Takeaway" : "Dine-In"}**! Ready to pay with Stripe or NETS QR?`,
          cartAction,
          provider: "local",
        });
      }
    }

    // 4. Locations / Outlets query
    if (lower.includes("location") || lower.includes("outlet") || lower.includes("open")) {
      const outlets = await prisma.outlet.findMany({
        include: { merchants: { where: { isActive: true } } },
      });
      const lines = outlets.map((o) => {
        const openCount = o.merchants.filter((m) => isMerchantOpen(m.opensAt, m.closesAt, o.timezone)).length;
        return `• **${o.name}** (${o.type === "FOOD_COURT" ? `${o.merchants.length} stalls` : "Standalone"}, ${openCount} open now)`;
      });
      return NextResponse.json({
        reply: `We currently support **${outlets.length} locations**:\n${lines.join("\n")}\n\nAsk me about any menu, or say *"Order 2 Kopi C less sweet"*!`,
        provider: "local",
      });
    }

    // 5. Price / Dietary / Menu Search
    const priceMatch = lower.match(/under\s*\$?(\d+(?:\.\d+)?)/);
    const maxPriceCents = priceMatch ? Math.round(parseFloat(priceMatch[1]) * 100) : null;
    const dietaryFilter = lower.includes("halal")
      ? "Halal"
      : lower.includes("vegetarian") || lower.includes("veggie")
      ? "Vegetarian"
      : lower.includes("spicy")
      ? "Spicy"
      : null;

    let filtered = allItems;
    if (maxPriceCents) {
      filtered = filtered.filter((i) => i.priceCents <= maxPriceCents);
    }
    if (dietaryFilter) {
      filtered = filtered.filter((i) => i.dietaryTags.includes(dietaryFilter));
    }
    if (!maxPriceCents && !dietaryFilter) {
      const words = lower.split(/\s+/).filter((w) => w.length >= 3);
      const keywordMatches = filtered.filter((i) =>
        words.some(
          (w) =>
            i.name.toLowerCase().includes(w) ||
            i.category.toLowerCase().includes(w) ||
            i.merchant.name.toLowerCase().includes(w) ||
            (i.merchant.cuisine?.toLowerCase().includes(w) ?? false)
        )
      );
      if (keywordMatches.length > 0) filtered = keywordMatches;
    }

    const suggestions = filtered.slice(0, 4);
    if (suggestions.length > 0) {
      const list = suggestions
        .map((i) => `• **${i.name}** — ${formatCents(i.priceCents)} at _${i.merchant.name}_`)
        .join("\n");
      return NextResponse.json({
        reply: `Here are some great picks for you:\n${list}\n\nJust say *"Order [item name]"* and I'll add it straight to your cart!`,
        suggestedItems: suggestions.map((i) => ({
          menuItemId: i.id,
          name: i.name,
          priceCents: i.priceCents,
          imageUrl: i.imageUrl,
          merchantId: i.merchantId,
          merchantName: i.merchant.name,
          outletName: i.merchant.outlet.name,
          takeawayFeeCents: i.merchant.takeawayFeeCents,
        })),
        provider: "local",
      });
    }

    return NextResponse.json({
      reply: `I'm **SavourBot**! Try asking me:\n• *"What locations are open?"*\n• *"Show me Halal food under $7"*\n• *"Order 2 Iced Milo less ice for takeaway"*\n• *"Check status of SIT-1004"*`,
      provider: "local",
    });
  } catch (err) {
    console.error("POST /api/chat error:", err);
    return NextResponse.json({ error: "Chatbot encountered an error" }, { status: 500 });
  }
}
