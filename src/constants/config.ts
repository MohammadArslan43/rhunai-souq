import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const AppConfig = {
  appName: 'Ruhani Souq',
  tagline: 'PURE • SUNNAH • ORGANIC',
  description: 'Premium Organic Islamic Bazaar',
  currencySymbol: '₹',
  apiPort: 5000,
} as const;

export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host) {
      return `http://${host}:${AppConfig.apiPort}`;
    }
  }

  if (Platform.OS === 'android') {
    return `http://10.0.2.2:${AppConfig.apiPort}`;
  }
  return `http://localhost:${AppConfig.apiPort}`;
}
