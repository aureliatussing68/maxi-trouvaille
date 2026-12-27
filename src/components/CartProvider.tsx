"use client";

import type { ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { isClientProductPurchasable, type Product } from "@/lib/catalog-client";
import { clampQuantity } from "@/lib/format";

const CART_STORAGE_KEY = "maxi-trouvaille-cart-v1";

export const MAX_CART_UNITS = 50;

export type CartLine = {
  productId: string;
  quantity: number;
};

type Availability = {
  stocks: Map<string, number>;
  onRequestIds: Set<string>;
};

type CartContextValue = {
  isHydrated: boolean;
  availability: Availability | null;
  items: CartLine[];
  totalQuantity: number;
  addItem: (productId: string, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
};

type EligibleCartItem = {
  id: string;
  stock: number;
};

type EligibleCartResponse = {
  items?: EligibleCartItem[];
  onRequestIds?: string[];
};

const CartContext = createContext<CartContextValue | null>(null);

function sanitizeCart(input: unknown): CartLine[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const quantitiesById = new Map<string, number>();

  input.forEach((line) => {
    if (
      !line ||
      typeof line !== "object" ||
      !("productId" in line) ||
      !("quantity" in line)
    ) {
      return;
    }

    const productId = String(line.productId);
    if (!productId) {
      return;
    }

    quantitiesById.set(
      productId,
      (quantitiesById.get(productId) ?? 0) + Number(line.quantity),
    );
  });

  return [...quantitiesById.entries()].map(([productId, quantity]) => ({
    productId,
    quantity: clampQuantity(quantity),
  }));
}

export type PayableLine = CartLine & {
  product: Product;
  stock: number;
  lineTotal: number;
};

type BlockedLine = CartLine & {
  product?: Product;
  reason: "on-request" | "unavailable" | "quantity" | "removed";
};

// Ne pas écarter une ligne devenue non payable. Sinon le montant affiché
// pourrait correspondre à un sous-ensemble du panier envoyé au paiement.
function describeCart(
  items: CartLine[],
  products: Product[],
  availability: Availability | null,
) {
  const byId = new Map(products.map((product) => [product.id, product]));
  const payable: PayableLine[] = [];
  const blocked: BlockedLine[] = [];

  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product?.isPublic) {
      blocked.push({ ...item, reason: "removed" });
      continue;
    }
    const stock = availability
      ? Math.min(product.stock, availability.stocks.get(product.id) ?? 0)
      : product.stock;
    if (
      product.availabilityOnRequest ||
      availability?.onRequestIds.has(product.id)
    ) {
      blocked.push({ ...item, product, reason: "on-request" });
    } else if (
      !isClientProductPurchasable(product) ||
      !Number.isSafeInteger(stock) ||
      stock < 1
    ) {
      blocked.push({ ...item, product, reason: "unavailable" });
    } else if (item.quantity > stock) {
      blocked.push({ ...item, product, reason: "quantity" });
    } else {
      payable.push({
        ...item,
        product,
        stock,
        lineTotal: product.price * item.quantity,
      });
    }
  }

  const overLimit = items.reduce((count, item) => count + item.quantity, 0) > MAX_CART_UNITS;
  return { payable, blocked, overLimit };
}

export function useCartDetails(products: Product[]) {
  const { items, availability, isHydrated } = useCart();
  const details = useMemo(
    () => describeCart(items, products, availability),
    [items, products, availability],
  );
  return { ...details, isHydrated };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [availability, setAvailability] = useState<Availability | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const storedCart = window.localStorage.getItem(CART_STORAGE_KEY);
        if (storedCart) {
          setItems(sanitizeCart(JSON.parse(storedCart)));
        }
      } catch {
        setItems([]);
      } finally {
        setIsHydrated(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isHydrated) {
      try {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      } catch {
        // Le panier reste utilisable en mémoire si le stockage est bloqué.
      }
    }
  }, [isHydrated, items]);

  useEffect(() => {
    if (!isHydrated || items.length === 0) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/cart/eligible-items", {
          headers: {
            Accept: "application/json",
          },
          cache: "no-store",
        });

        if (!response.ok) {
          return;
        }

        const payload = (await response.json()) as EligibleCartResponse;
        if (cancelled || !Array.isArray(payload.items)) {
          return;
        }

        setAvailability({
          stocks: new Map(payload.items.map(({ id, stock }) => [id, stock])),
          onRequestIds: new Set(payload.onRequestIds ?? []),
        });
      } catch {
        // The checkout API remains the final guard if this read-only sync fails.
      }
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isHydrated, items.length]);

  const addItem = useCallback((productId: string, quantity = 1) => {
    if (!productId) {
      return;
    }

    setItems((currentItems) => {
      const existing = currentItems.find((item) => item.productId === productId);
      const nextQuantity = existing
        ? existing.quantity + quantity
        : quantity;
      const cappedQuantity = clampQuantity(nextQuantity);

      if (!existing) {
        return [...currentItems, { productId, quantity: cappedQuantity }];
      }

      return currentItems.map((item) =>
        item.productId === productId
          ? {
              ...item,
              quantity: cappedQuantity,
            }
          : item,
      );
    });
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    setItems((currentItems) => {
      if (quantity <= 0) {
        return currentItems.filter((item) => item.productId !== productId);
      }

      return currentItems.map((item) =>
        item.productId === productId
          ? { ...item, quantity: clampQuantity(quantity) }
          : item,
      );
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((currentItems) =>
      currentItems.filter((item) => item.productId !== productId),
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalQuantity = items.reduce((total, item) => total + item.quantity, 0);

  const value = useMemo(
    () => ({
      items,
      isHydrated,
      availability,
      totalQuantity,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      items,
      isHydrated,
      availability,
      totalQuantity,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
