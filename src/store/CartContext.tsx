import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from '@/context/AuthContext';
import { attachLocalImage, Product } from '@/features/products/productService';
import { apiRequest } from '@/services/api';

export interface CartItem {
  product: Product;
  quantity: number;
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  addItem: (product: Product, qty?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

interface CartState {
  ownerToken: string | null;
  items: CartItem[];
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [state, setState] = useState<CartState>({ ownerToken: null, items: [] });
  const hydratedTokenRef = useRef<string | null>(null);
  const dirtyRef = useRef(false);

  const items = useMemo(
    () => (token && state.ownerToken === token ? state.items : []),
    [token, state]
  );

  useEffect(() => {
    let active = true;

    if (!token) {
      hydratedTokenRef.current = null;
      dirtyRef.current = false;
      return;
    }

    hydratedTokenRef.current = null;
    dirtyRef.current = false;

    apiRequest<{ cart: CartItem[] }>('/api/user-data', {
      method: 'GET',
      token,
    }).then((res) => {
      if (!active) return;
      hydratedTokenRef.current = token;
      const hydrated =
        res.ok && Array.isArray(res.data?.cart)
          ? res.data.cart.map((entry) => ({
              product: attachLocalImage(entry.product),
              quantity: entry.quantity,
            }))
          : [];
      setState({ ownerToken: token, items: hydrated });
    });

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (
      !token ||
      hydratedTokenRef.current !== token ||
      state.ownerToken !== token ||
      !dirtyRef.current
    ) {
      return;
    }
    dirtyRef.current = false;

    const payloadItems = state.items.map((i) => ({
      productId: i.product.id,
      quantity: i.quantity,
    }));

    apiRequest<{ cart: CartItem[] }>('/api/user-data/cart', {
      method: 'PUT',
      token,
      body: { items: payloadItems },
    });
  }, [state, token]);

  const addItem = useCallback(
    (product: Product, qty: number = 1) => {
      if (!token) return;
      dirtyRef.current = true;
      setState((prev) => {
        const base = prev.ownerToken === token ? prev.items : [];
        const idx = base.findIndex((i) => i.product.id === product.id);
        if (idx !== -1) {
          const next = [...base];
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + qty,
          };
          return { ownerToken: token, items: next };
        }
        return {
          ownerToken: token,
          items: [...base, { product: attachLocalImage(product), quantity: qty }],
        };
      });
    },
    [token]
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      if (!token) return;
      dirtyRef.current = true;
      setState((prev) => {
        const base = prev.ownerToken === token ? prev.items : [];
        const next =
          quantity <= 0
            ? base.filter((i) => i.product.id !== productId)
            : base.map((i) =>
                i.product.id === productId ? { ...i, quantity } : i
              );
        return { ownerToken: token, items: next };
      });
    },
    [token]
  );

  const removeItem = useCallback(
    (productId: string) => {
      if (!token) return;
      dirtyRef.current = true;
      setState((prev) => ({
        ownerToken: token,
        items:
          prev.ownerToken === token
            ? prev.items.filter((i) => i.product.id !== productId)
            : [],
      }));
    },
    [token]
  );

  const clearCart = useCallback(() => {
    if (!token) return;
    dirtyRef.current = true;
    setState({ ownerToken: token, items: [] });
  }, [token]);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotal,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
