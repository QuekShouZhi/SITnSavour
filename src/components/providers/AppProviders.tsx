"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { CartItem, CartState, DiningOptionType, EMPTY_CART } from "@/lib/cart-types";

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: "CUSTOMER" | "KITCHEN" | "ADMIN";
  mustChangePassword?: boolean;
  merchantIds?: string[];
}

interface MerchantMeta {
  merchantId: string;
  merchantName: string;
  outletName: string;
  takeawayFeeCents: number;
}

interface AppContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;

  cart: CartState;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  totalItems: number;
  subtotalCents: number;
  totalCents: number;
  addToCart: (merchant: MerchantMeta, item: CartItem, replaceIfDifferent?: boolean) => boolean;
  addItemsBatch: (merchant: MerchantMeta, items: CartItem[], diningOption?: DiningOptionType) => void;
  updateQuantity: (menuItemId: string, remarks: string | undefined, quantity: number) => void;
  removeItem: (menuItemId: string, remarks: string | undefined) => void;
  setDiningOption: (option: DiningOptionType) => void;
  setPickupTime: (iso: string | null) => void;
  clearCart: () => void;

  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const CART_STORAGE_KEY = "sitnsavour_cart_v1";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      setUser(data.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    showToast("Signed out");
  }, [showToast]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        setCart(JSON.parse(saved));
      }
    } catch {
      // Ignore corrupt storage
    } finally {
      setCartHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (cartHydrated) {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    }
  }, [cart, cartHydrated]);

  const addToCart = useCallback(
    (merchant: MerchantMeta, item: CartItem, replaceIfDifferent = false): boolean => {
      if (cart.merchantId && cart.merchantId !== merchant.merchantId && cart.items.length > 0) {
        if (!replaceIfDifferent) {
          return false;
        }
        setCart({
          ...EMPTY_CART,
          ...merchant,
          items: [item],
        });
        showToast(`Switched cart to ${merchant.merchantName}`);
        return true;
      }

      setCart((prev) => {
        const existingIdx = prev.items.findIndex(
          (i) => i.menuItemId === item.menuItemId && (i.remarks || "") === (item.remarks || "")
        );
        let nextItems: CartItem[];
        if (existingIdx >= 0) {
          nextItems = prev.items.map((i, idx) =>
            idx === existingIdx ? { ...i, quantity: Math.min(20, i.quantity + item.quantity) } : i
          );
        } else {
          nextItems = [...prev.items, item];
        }
        return {
          ...prev,
          ...merchant,
          items: nextItems,
        };
      });
      showToast(`Added ${item.name} to cart`);
      return true;
    },
    [cart.merchantId, cart.items.length, showToast]
  );

  const addItemsBatch = useCallback(
    (merchant: MerchantMeta, items: CartItem[], diningOption?: DiningOptionType) => {
      setCart((prev) => {
        const baseItems = prev.merchantId === merchant.merchantId ? [...prev.items] : [];
        for (const item of items) {
          const idx = baseItems.findIndex(
            (i) => i.menuItemId === item.menuItemId && (i.remarks || "") === (item.remarks || "")
          );
          if (idx >= 0) {
            baseItems[idx] = {
              ...baseItems[idx],
              quantity: Math.min(20, baseItems[idx].quantity + item.quantity),
            };
          } else {
            baseItems.push(item);
          }
        }
        return {
          ...prev,
          ...merchant,
          diningOption: diningOption ?? prev.diningOption,
          items: baseItems,
        };
      });
      showToast(`Updated cart with items from ${merchant.merchantName}`);
    },
    [showToast]
  );

  const updateQuantity = useCallback(
    (menuItemId: string, remarks: string | undefined, quantity: number) => {
      setCart((prev) => {
        const nextItems =
          quantity <= 0
            ? prev.items.filter(
                (i) => !(i.menuItemId === menuItemId && (i.remarks || "") === (remarks || ""))
              )
            : prev.items.map((i) =>
                i.menuItemId === menuItemId && (i.remarks || "") === (remarks || "")
                  ? { ...i, quantity: Math.min(20, quantity) }
                  : i
              );
        if (nextItems.length === 0) return EMPTY_CART;
        return { ...prev, items: nextItems };
      });
    },
    []
  );

  const removeItem = useCallback((menuItemId: string, remarks: string | undefined) => {
    setCart((prev) => {
      const nextItems = prev.items.filter(
        (i) => !(i.menuItemId === menuItemId && (i.remarks || "") === (remarks || ""))
      );
      if (nextItems.length === 0) return EMPTY_CART;
      return { ...prev, items: nextItems };
    });
  }, []);

  const setDiningOption = useCallback((diningOption: DiningOptionType) => {
    setCart((prev) => ({
      ...prev,
      diningOption,
      pickupTime: diningOption === "DINE_IN" ? null : prev.pickupTime,
    }));
  }, []);

  const setPickupTime = useCallback((pickupTime: string | null) => {
    setCart((prev) => ({ ...prev, pickupTime }));
  }, []);

  const clearCart = useCallback(() => {
    setCart(EMPTY_CART);
  }, []);

  const totalItems = cart.items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalCents = cart.items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0);
  const takeawayFee = cart.diningOption === "TAKEAWAY" ? cart.takeawayFeeCents : 0;
  const totalCents = subtotalCents + (cart.items.length > 0 ? takeawayFee : 0);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        refreshUser,
        logout,
        authModalOpen,
        setAuthModalOpen,
        cart,
        cartDrawerOpen,
        setCartDrawerOpen,
        totalItems,
        subtotalCents,
        totalCents,
        addToCart,
        addItemsBatch,
        updateQuantity,
        removeItem,
        setDiningOption,
        setPickupTime,
        clearCart,
        toastMessage,
        showToast,
      }}
    >
      {children}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow-lg">
          {toastMessage}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}
