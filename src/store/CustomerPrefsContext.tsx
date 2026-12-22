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

export interface PrefsSaveResult {
  ok: boolean;
  error?: string;
}

interface CustomerPrefsContextValue {
  loading: boolean;
  wishlistIds: string[];
  wishlistCount: number;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (productId: string) => Promise<PrefsSaveResult>;
  removeFromWishlist: (productId: string) => Promise<PrefsSaveResult>;
  addresses: SavedAddress[];
  defaultAddress: SavedAddress | null;
  addAddress: (input: NewAddressInput) => Promise<PrefsSaveResult>;
  updateAddress: (id: string, input: NewAddressInput) => Promise<PrefsSaveResult>;
  deleteAddress: (id: string) => Promise<PrefsSaveResult>;
  setDefaultAddress: (id: string) => Promise<PrefsSaveResult>;
  refreshPrefs: () => Promise<void>;
}

const CustomerPrefsContext = createContext<CustomerPrefsContextValue | null>(
  null
);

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
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState<PrefsState>({
    ownerToken: null,
    wishlistIds: [],
    addresses: [],
  });

  const stateRef = useRef<PrefsState>(state);
  const tokenRef = useRef<string | null>(token);
  const wishlistModifiedRef = useRef(false);
  const addressesModifiedRef = useRef(false);
  const wishlistQueueRef = useRef<Promise<PrefsSaveResult>>(
    Promise.resolve({ ok: true })
  );
  const addressesQueueRef = useRef<Promise<PrefsSaveResult>>(
    Promise.resolve({ ok: true })
  );

  const commitState = useCallback((next: PrefsState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const refreshPrefs = useCallback(async () => {
    const activeToken = tokenRef.current;
    if (!activeToken) {
      return;
    }

    setLoading(true);
    const res = await apiRequest<{
      wishlistIds: string[];
      addresses: SavedAddress[];
    }>('/api/user-data', {
      method: 'GET',
      token: activeToken,
    });

    if (tokenRef.current !== activeToken) {
      return;
    }

    setLoading(false);
    if (!res.ok || !res.data) {
      return;
    }

    const remoteWishlist = Array.isArray(res.data.wishlistIds)
      ? res.data.wishlistIds
      : [];
    const remoteAddresses = Array.isArray(res.data.addresses)
      ? res.data.addresses
      : [];

    const current =
      stateRef.current.ownerToken === activeToken
        ? stateRef.current
        : { ownerToken: activeToken, wishlistIds: [], addresses: [] };

    commitState({
      ownerToken: activeToken,
      wishlistIds: wishlistModifiedRef.current
        ? current.wishlistIds
        : remoteWishlist,
      addresses: addressesModifiedRef.current
        ? current.addresses
        : remoteAddresses,
    });
  }, [commitState]);

  useEffect(() => {
    tokenRef.current = token;
    wishlistModifiedRef.current = false;
    addressesModifiedRef.current = false;

    if (!token) {
      stateRef.current = { ownerToken: null, wishlistIds: [], addresses: [] };
      return;
    }

    void refreshPrefs();
  }, [token, refreshPrefs]);

  const wishlistIds = useMemo(
    () => (token && state.ownerToken === token ? state.wishlistIds : []),
    [token, state]
  );
  const addresses = useMemo(
    () => (token && state.ownerToken === token ? state.addresses : []),
    [token, state]
  );

  const persistWishlist = useCallback(
    (
      computeNext: (currentIds: string[]) => string[]
    ): Promise<PrefsSaveResult> => {
      const activeToken = tokenRef.current;
      if (!activeToken) {
        return Promise.resolve({
          ok: false,
          error: 'Please sign in to save your wishlist.',
        });
      }

      const prevState =
        stateRef.current.ownerToken === activeToken
          ? stateRef.current
          : { ownerToken: activeToken, wishlistIds: [], addresses: [] };
      const nextWishlist = computeNext(prevState.wishlistIds);
      wishlistModifiedRef.current = true;
      commitState({
        ...prevState,
        ownerToken: activeToken,
        wishlistIds: nextWishlist,
      });

      const task = wishlistQueueRef.current.then(async (): Promise<PrefsSaveResult> => {
        if (tokenRef.current !== activeToken) {
          return { ok: false, error: 'Session changed.' };
        }
        const res = await apiRequest<{ wishlistIds: string[] }>(
          '/api/user-data/wishlist',
          {
            method: 'PUT',
            token: activeToken,
            body: { wishlistIds: nextWishlist },
          }
        );

        if (tokenRef.current !== activeToken) {
          return { ok: false, error: 'Session changed.' };
        }

        if (!res.ok) {
          Alert.alert(
            'Wishlist Sync Failed',
            res.error || 'Could not save wishlist to backend.'
          );
          return { ok: false, error: res.error };
        }

        if (Array.isArray(res.data?.wishlistIds)) {
          const latest = stateRef.current;
          if (
            latest.ownerToken === activeToken &&
            latest.wishlistIds === nextWishlist
          ) {
            commitState({
              ...latest,
              wishlistIds: res.data.wishlistIds,
            });
          }
        }
        return { ok: true };
      });

      wishlistQueueRef.current = task.catch(() => ({
        ok: false,
        error: 'Could not save wishlist to backend.',
      }));
      return task;
    },
    [commitState]
  );

  const persistAddresses = useCallback(
    (
      computeNext: (currentAddresses: SavedAddress[]) => SavedAddress[]
    ): Promise<PrefsSaveResult> => {
      const activeToken = tokenRef.current;
      if (!activeToken) {
        return Promise.resolve({
          ok: false,
          error: 'Please sign in to save your addresses.',
        });
      }

      const prevState =
        stateRef.current.ownerToken === activeToken
          ? stateRef.current
          : { ownerToken: activeToken, wishlistIds: [], addresses: [] };
      const prevAddresses = prevState.addresses;
      const nextAddresses = computeNext(prevAddresses);
      addressesModifiedRef.current = true;
      commitState({
        ...prevState,
        ownerToken: activeToken,
        addresses: nextAddresses,
      });

      const task = addressesQueueRef.current.then(async (): Promise<PrefsSaveResult> => {
        if (tokenRef.current !== activeToken) {
          return { ok: false, error: 'Session changed.' };
        }
        const res = await apiRequest<{ addresses: SavedAddress[] }>(
          '/api/user-data/addresses',
          {
            method: 'PUT',
            token: activeToken,
            body: { addresses: nextAddresses },
          }
        );

        if (tokenRef.current !== activeToken) {
          return { ok: false, error: 'Session changed.' };
        }

        if (!res.ok) {
          const latest = stateRef.current;
          if (
            latest.ownerToken === activeToken &&
            latest.addresses === nextAddresses
          ) {
            commitState({
              ...latest,
              addresses: prevAddresses,
            });
          }
          return {
            ok: false,
            error: res.error || 'Could not save addresses to backend.',
          };
        }

        if (Array.isArray(res.data?.addresses)) {
          const latest = stateRef.current;
          if (
            latest.ownerToken === activeToken &&
            latest.addresses === nextAddresses
          ) {
            commitState({
              ...latest,
              addresses: res.data.addresses,
            });
          }
        }
        return { ok: true };
      });

      addressesQueueRef.current = task.catch(() => ({
        ok: false,
        error: 'Could not save addresses to backend.',
      }));
      return task;
    },
    [commitState]
  );

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const toggleWishlist = useCallback(
    (productId: string) =>
      persistWishlist((base) =>
        base.includes(productId)
          ? base.filter((id) => id !== productId)
          : [productId, ...base]
      ),
    [persistWishlist]
  );

  const removeFromWishlist = useCallback(
    (productId: string) =>
      persistWishlist((base) => base.filter((id) => id !== productId)),
    [persistWishlist]
  );

  const addAddress = useCallback(
    (input: NewAddressInput) => {
      const newId = `addr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      return persistAddresses((currentAddrs) => {
        const makeDefault =
          Boolean(input.isDefault) || currentAddrs.length === 0;
        const base = makeDefault
          ? currentAddrs.map((a) => ({ ...a, isDefault: false }))
          : currentAddrs;
        return [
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
        ];
      });
    },
    [persistAddresses]
  );

  const updateAddress = useCallback(
    (id: string, input: NewAddressInput) =>
      persistAddresses((currentAddrs) => {
        const makeDefault = Boolean(input.isDefault);
        return currentAddrs.map((a) => {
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
      }),
    [persistAddresses]
  );

  const deleteAddress = useCallback(
    (id: string) =>
      persistAddresses((currentAddrs) => {
        const filtered = currentAddrs.filter((a) => a.id !== id);
        if (filtered.length > 0 && !filtered.some((a) => a.isDefault)) {
          filtered[0] = { ...filtered[0], isDefault: true };
        }
        return filtered;
      }),
    [persistAddresses]
  );

  const setDefaultAddress = useCallback(
    (id: string) =>
      persistAddresses((currentAddrs) =>
        currentAddrs.map((a) => ({ ...a, isDefault: a.id === id }))
      ),
    [persistAddresses]
  );

  const defaultAddress = useMemo(
    () => addresses.find((a) => a.isDefault) ?? addresses[0] ?? null,
    [addresses]
  );

  return (
    <CustomerPrefsContext.Provider
      value={{
        loading,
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
        refreshPrefs,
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
