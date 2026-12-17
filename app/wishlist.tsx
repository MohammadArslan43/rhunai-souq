import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ProductGrid } from '@/components/cards/ProductGrid';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { useProducts } from '@/features/products/hooks/useProducts';
import { useCart } from '@/store/CartContext';
import { useCustomerPrefs } from '@/store/CustomerPrefsContext';

export default function WishlistScreen() {
  const fontsLoaded = useAppFonts();
  const { products } = useProducts();
  const { addItem } = useCart();
  const { wishlistIds } = useCustomerPrefs();

  const savedProducts = wishlistIds
    .map((id) => products.find((p) => p.id === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <View style={styles.root}>
      <Header
        title="My Wishlist"
        subtitle={`${savedProducts.length} saved ${savedProducts.length === 1 ? 'item' : 'items'}`}
        onBack={() => router.back()}
      />

      <ResponsiveScrollView contentContainerStyle={styles.content}>
        {savedProducts.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="heart-outline" size={34} color={Colors.primary} />
            </View>
            <Text
              style={[
                styles.emptyTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
              ]}
            >
              Your wishlist is empty
            </Text>
            <Text
              style={[
                styles.emptySub,
                { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
              ]}
            >
              Tap the heart icon on any Ruhani Souq product to save your
              favourites here.
            </Text>
            <View style={styles.exploreBtn}>
              <Button
                label="Explore Products"
                onPress={() => router.replace('/(tabs)/home')}
              />
            </View>
          </View>
        ) : (
          <ProductGrid
            products={savedProducts}
            onPressProduct={(product) => router.push(`/products/${product.id}`)}
            onAddToCart={(product) => addItem(product, 1)}
          />
        )}
      </ResponsiveScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingTop: 16,
    paddingBottom: 28,
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
    marginTop: 12,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    color: Colors.textPrimary,
    fontSize: 20,
  },
  emptySub: {
    color: Colors.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  exploreBtn: {
    marginTop: 8,
    width: '100%',
  },
});
