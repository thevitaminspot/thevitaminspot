import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartLine = {
  productId: string;
  slug: string;
  name: string;
  price: number;
  image: string;
  quantity: number;
};

type CartState = {
  items: CartLine[];
  isOpen: boolean;
  hasOpened: boolean;
  open: () => void;
  close: () => void;
  add: (item: Omit<CartLine, "quantity">, quantity?: number) => void;
  remove: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
  updatePrices: (prices: Record<string, number>) => void;
  clear: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,
      hasOpened: false,
      open: () => set({ isOpen: true, hasOpened: true }),
      close: () => set({ isOpen: false }),
      add: (item, quantity = 1) =>
        set((state) => {
          const existing = state.items.find(
            (line) => line.productId === item.productId,
          );
          if (existing) {
            return {
              isOpen: true,
              hasOpened: true,
              items: state.items.map((line) =>
                line.productId === item.productId
                  ? { ...line, quantity: line.quantity + quantity }
                  : line,
              ),
            };
          }
          return {
            isOpen: true,
            hasOpened: true,
            items: [...state.items, { ...item, quantity }],
          };
        }),
      remove: (productId) =>
        set((state) => ({
          items: state.items.filter((line) => line.productId !== productId),
        })),
      setQuantity: (productId, quantity) =>
        set((state) => ({
          items:
            quantity < 1
              ? state.items.filter((line) => line.productId !== productId)
              : state.items.map((line) =>
                  line.productId === productId ? { ...line, quantity } : line,
                ),
        })),
      updatePrices: (prices) =>
        set((state) => ({
          items: state.items.map((line) =>
            prices[line.productId] !== undefined
              ? { ...line, price: prices[line.productId]! }
              : line,
          ),
        })),
      clear: () => set({ items: [] }),
    }),
    {
      name: "tvs-cart",
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
