import { useCart } from '@/store/CartContext';

const FREE_SHIPPING_THRESHOLD = 499;
const SHIPPING_FEE = 49;

export function useCartSummary() {
  const { items, itemCount, subtotal } = useCart();
  const shipping =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = subtotal + shipping;

  return {
    items,
    itemCount,
    subtotal,
    shipping,
    total,
    freeShippingRemaining: Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal),
  };
}
