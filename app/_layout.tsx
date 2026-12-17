import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BrandSplashOverlay } from '@/components/common/BrandSplashOverlay';
import { Colors } from '@/constants/colors';
import { AuthProvider } from '@/context/AuthContext';
import { FontProvider } from '@/context/FontContext';
import { CartProvider } from '@/store/CartContext';
import { CustomerPrefsProvider } from '@/store/CustomerPrefsContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <FontProvider>
        <AuthProvider>
          <CartProvider>
            <CustomerPrefsProvider>
              <StatusBar style="light" />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: Colors.background },
                  animation: 'fade',
                }}
              >
                <Stack.Screen name="index" />
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="products/[id]" />
                <Stack.Screen name="orders/index" />
                <Stack.Screen name="orders/[id]" />
                <Stack.Screen name="payment" />
                <Stack.Screen name="wishlist" />
                <Stack.Screen name="addresses" />
                <Stack.Screen name="reseller" />
                <Stack.Screen name="distributor" />
                <Stack.Screen name="settings" />
              </Stack>
              <BrandSplashOverlay />
            </CustomerPrefsProvider>
          </CartProvider>
        </AuthProvider>
      </FontProvider>
    </SafeAreaProvider>
  );
}
