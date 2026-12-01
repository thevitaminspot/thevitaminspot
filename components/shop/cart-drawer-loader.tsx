"use client";

import dynamic from "next/dynamic";
import { useCartStore } from "@/stores/cart-store";

const CartDrawer = dynamic(
  () => import("@/components/shop/cart-drawer").then((module) => module.CartDrawer),
  { ssr: false },
);

export function CartDrawerLoader() {
  const hasOpened = useCartStore((state) => state.hasOpened);
  if (!hasOpened) return null;
  return <CartDrawer />;
}
