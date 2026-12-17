import AsyncStorage from '@react-native-async-storage/async-storage';

export const StorageKeys = {
  authToken: 'ruhani_souq_auth_token',
} as const;

const LEGACY_DATA_KEYS = [
  'ruhani_souq_auth_user',
  'ruhani_souq_cart_items',
  'ruhani_souq_wishlist_ids',
  'ruhani_souq_saved_addresses',
];

export async function purgeLegacyLocalData(): Promise<void> {
  await AsyncStorage.multiRemove(LEGACY_DATA_KEYS);
}

export async function setStringItem(key: string, value: string): Promise<void> {
  await AsyncStorage.setItem(key, value);
}

export async function getStringItem(key: string): Promise<string | null> {
  return AsyncStorage.getItem(key);
}

export async function removeItems(keys: string[]): Promise<void> {
  await AsyncStorage.multiRemove(keys);
}
