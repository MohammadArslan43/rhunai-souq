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
import { apiRequest } from '@/services/api';

export type AddressLabel = 'Home' | 'Work' | 'Other';

export interface SavedAddress {
  id: string;
  label: AddressLabel;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  pincode: string;
  isDefault: boolean;
}

export type NewAddressInput = Omit<SavedAddress, 'id' | 'isDefault'> & {
  isDefault?: boolean;
};

interface CustomerPrefsContextValue {
  wishlistIds: string[];
  wishlistCount: number;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (productId: string) => void;
  removeFromWishlist: (productId: string) => void;
  addresses: SavedAddress[];
  defaultAddress: SavedAddress | null;
  addAddress: (input: NewAddressInput) => void;
  updateAddress: (id: string, input: NewAddressInput) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
}

const CustomerPrefsContext = createContext<CustomerPrefsContextValue | null>(null);

interface PrefsState {
  ownerToken: string | null;
  wishlistIds: string[];
  addresses: SavedAddress[];
}

export function CustomerPrefsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { token } = useAuth();
  const [state, setState] = useState<PrefsState>({
    ownerToken: null,
    wishlistIds: [],
    addresses: [],
  });

  const hydratedTokenRef = useRef<string | null>(null);
  const wishlistDirtyRef = useRef(false);
  const addressesDirtyRef = useRef(false);

  const wishlistIds = useMemo(
    () => (token && state.ownerToken === token ? state.wishlistIds : []),
    [token, state]
  );
  const addresses = useMemo(
    () => (token && state.ownerToken === token ? state.addresses : []),
    [token, state]
  );

  useEffect(() => {
    let active = true;

    if (!token) {
      hydratedTokenRef.current = null;
      wishlistDirtyRef.current = false;
      addressesDirtyRef.current = false;
      return;
    }

    hydratedTokenRef.current = null;
    wishlistDirtyRef.current = false;
    addressesDirtyRef.current = false;

    apiRequest<{
      wishlistIds: string[];
      addresses: SavedAddress[];
    }>('/api/user-data', {
      method: 'GET',
      token,
    }).then((res) => {
      if (!active) return;
      hydratedTokenRef.current = token;
      if (res.ok && res.data) {
        setState({
          ownerToken: token,
          wishlistIds: Array.isArray(res.data.wishlistIds)
            ? res.data.wishlistIds
            : [],
          addresses: Array.isArray(res.data.addresses)
            ? res.data.addresses
            : [],
        });
      } else {
        setState({ ownerToken: token, wishlistIds: [], addresses: [] });
      }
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
      !wishlistDirtyRef.current
    ) {
      return;
    }
    wishlistDirtyRef.current = false;

    apiRequest<{ wishlistIds: string[] }>('/api/user-data/wishlist', {
      method: 'PUT',
      token,
      body: { wishlistIds: state.wishlistIds },
    });
  }, [state, token]);

  useEffect(() => {
    if (
      !token ||
      hydratedTokenRef.current !== token ||
      state.ownerToken !== token ||
      !addressesDirtyRef.current
    ) {
      return;
    }
    addressesDirtyRef.current = false;

    apiRequest<{ addresses: SavedAddress[] }>('/api/user-data/addresses', {
      method: 'PUT',
      token,
      body: { addresses: state.addresses },
    });
  }, [state, token]);

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const toggleWishlist = useCallback(
    (productId: string) => {
      if (!token) return;
      wishlistDirtyRef.current = true;
      setState((prev) => {
        const base = prev.ownerToken === token ? prev.wishlistIds : [];
        const next = base.includes(productId)
          ? base.filter((id) => id !== productId)
          : [productId, ...base];
        return {
          ownerToken: token,
          wishlistIds: next,
          addresses: prev.ownerToken === token ? prev.addresses : [],
        };
      });
    },
    [token]
  );

  const removeFromWishlist = useCallback(
    (productId: string) => {
      if (!token) return;
      wishlistDirtyRef.current = true;
      setState((prev) => ({
        ownerToken: token,
        wishlistIds:
          prev.ownerToken === token
            ? prev.wishlistIds.filter((id) => id !== productId)
            : [],
        addresses: prev.ownerToken === token ? prev.addresses : [],
      }));
    },
    [token]
  );

  const addAddress = useCallback(
    (input: NewAddressInput) => {
      if (!token) return;
      const newId = `addr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      addressesDirtyRef.current = true;
      setState((prev) => {
        const currentAddrs = prev.ownerToken === token ? prev.addresses : [];
        const makeDefault =
          Boolean(input.isDefault) || currentAddrs.length === 0;
        const base = makeDefault
          ? currentAddrs.map((a) => ({ ...a, isDefault: false }))
          : currentAddrs;
        return {
          ownerToken: token,
          wishlistIds: prev.ownerToken === token ? prev.wishlistIds : [],
          addresses: [
            {
              id: newId,
              label: input.label,
              fullName: input.fullName,
              phone: input.phone,
              street: input.street,
              city: input.city,
              pincode: input.pincode,
              isDefault: makeDefault,
            },
            ...base,
          ],
        };
      });
    },
    [token]
  );

  const updateAddress = useCallback(
    (id: string, input: NewAddressInput) => {
      if (!token) return;
      addressesDirtyRef.current = true;
      setState((prev) => {
        const currentAddrs = prev.ownerToken === token ? prev.addresses : [];
        const makeDefault = Boolean(input.isDefault);
        const nextAddrs = currentAddrs.map((a) => {
          if (a.id === id) {
            return {
              ...a,
              label: input.label,
              fullName: input.fullName,
              phone: input.phone,
              street: input.street,
              city: input.city,
              pincode: input.pincode,
              isDefault: makeDefault || a.isDefault,
            };
          }
          return makeDefault ? { ...a, isDefault: false } : a;
        });
        return {
          ownerToken: token,
          wishlistIds: prev.ownerToken === token ? prev.wishlistIds : [],
          addresses: nextAddrs,
        };
      });
    },
    [token]
  );

  const deleteAddress = useCallback(
    (id: string) => {
      if (!token) return;
      addressesDirtyRef.current = true;
      setState((prev) => {
        const currentAddrs = prev.ownerToken === token ? prev.addresses : [];
        const filtered = currentAddrs.filter((a) => a.id !== id);
        if (filtered.length > 0 && !filtered.some((a) => a.isDefault)) {
          filtered[0] = { ...filtered[0], isDefault: true };
        }
        return {
          ownerToken: token,
          wishlistIds: prev.ownerToken === token ? prev.wishlistIds : [],
          addresses: filtered,
        };
      });
    },
    [token]
  );

  const setDefaultAddress = useCallback(
    (id: string) => {
      if (!token) return;
      addressesDirtyRef.current = true;
      setState((prev) => ({
        ownerToken: token,
        wishlistIds: prev.ownerToken === token ? prev.wishlistIds : [],
        addresses: (prev.ownerToken === token ? prev.addresses : []).map((a) => ({
          ...a,
          isDefault: a.id === id,
        })),
      }));
    },
    [token]
  );

  const defaultAddress = useMemo(
    () => addresses.find((a) => a.isDefault) ?? addresses[0] ?? null,
    [addresses]
  );

  return (
    <CustomerPrefsContext.Provider
      value={{
        wishlistIds,
        wishlistCount: wishlistIds.length,
        isWishlisted,
        toggleWishlist,
        removeFromWishlist,
        addresses,
        defaultAddress,
        addAddress,
        updateAddress,
        deleteAddress,
        setDefaultAddress,
      }}
    >
      {children}
    </CustomerPrefsContext.Provider>
  );
}

export function useCustomerPrefs(): CustomerPrefsContextValue {
  const ctx = useContext(CustomerPrefsContext);
  if (!ctx) {
    throw new Error('useCustomerPrefs must be used within CustomerPrefsProvider');
  }
  return ctx;
}
