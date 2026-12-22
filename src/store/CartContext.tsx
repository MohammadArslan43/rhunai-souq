import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert } from 'react-native';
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

  const stateRef = useRef<CartState>(state);
  const tokenRef = useRef<string | null>(token);
  const cartModifiedRef = useRef(false);
  const cartQueueRef = useRef<Promise<void>>(Promise.resolve());

  const commitState = useCallback((next: CartState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    tokenRef.current = token;
    cartModifiedRef.current = false;
    let active = true;

    if (!token) {
      stateRef.current = { ownerToken: null, items: [] };
      return () => {
        active = false;
      };
    }

    apiRequest<{ cart: CartItem[] }>('/api/user-data', {
      method: 'GET',
      token,
    }).then((res) => {
      if (!active || tokenRef.current !== token) return;
      if (cartModifiedRef.current) return;

      const hydrated =
        res.ok && Array.isArray(res.data?.cart)
          ? res.data.cart.map((entry) => ({
              product: attachLocalImage(entry.product),
              quantity: entry.quantity,
            }))
          : [];
      commitState({ ownerToken: token, items: hydrated });
    });

    return () => {
      active = false;
    };
  }, [token, commitState]);

  const items = useMemo(
    () => (token && state.ownerToken === token ? state.items : []),
    [token, state]
  );

  const persistCart = useCallback(
    (computeNext: (base: CartItem[]) => CartItem[]) => {
      const activeToken = tokenRef.current;
      if (!activeToken) return;

      const prevItems =
        stateRef.current.ownerToken === activeToken ? stateRef.current.items : [];
      const nextItems = computeNext(prevItems);
      cartModifiedRef.current = true;
      commitState({ ownerToken: activeToken, items: nextItems });

      const payloadItems = nextItems.map((i) => ({
        productId: i.product.id,
        quantity: i.quantity,
      }));

      cartQueueRef.current = cartQueueRef.current
        .then(async () => {
          if (tokenRef.current !== activeToken) return;
          const res = await apiRequest<{ cart: CartItem[] }>(
            '/api/user-data/cart',
            {
              method: 'PUT',
              token: activeToken,
              body: { items: payloadItems },
            }
          );
          if (tokenRef.current !== activeToken) return;

          if (!res.ok) {
            Alert.alert(
              'Cart Sync Failed',
              res.error || 'Could not save cart to backend.'
            );
            return;
          }

          if (Array.isArray(res.data?.cart)) {
            const latest = stateRef.current;
            if (latest.ownerToken === activeToken && latest.items === nextItems) {
              commitState({
                ownerToken: activeToken,
                items: res.data.cart.map((entry) => ({
                  product: attachLocalImage(entry.product),
                  quantity: entry.quantity,
                })),
              });
            }
          }
        })
        .catch(() => {});
    },
    [commitState]
  );

  const addItem = useCallback(
    (product: Product, qty: number = 1) => {
      persistCart((base) => {
        const idx = base.findIndex((i) => i.product.id === product.id);
        if (idx !== -1) {
          const next = [...base];
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + qty,
          };
          return next;
        }
        return [...base, { product: attachLocalImage(product), quantity: qty }];
      });
    },
    [persistCart]
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      persistCart((base) =>
        quantity <= 0
          ? base.filter((i) => i.product.id !== productId)
          : base.map((i) =>
              i.product.id === productId ? { ...i, quantity } : i
            )
      );
    },
    [persistCart]
  );

  const removeItem = useCallback(
    (productId: string) => {
      persistCart((base) => base.filter((i) => i.product.id !== productId));
    },
    [persistCart]
  );

  const clearCart = useCallback(() => {
    persistCart(() => []);
  }, [persistCart]);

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
