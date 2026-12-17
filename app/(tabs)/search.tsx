import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ProductGrid } from '@/components/cards/ProductGrid';
import { Header } from '@/components/common/Header';
import { Input } from '@/components/common/Input';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { CategoryPills } from '@/features/products/components/CategoryPills';
import { useProducts } from '@/features/products/hooks/useProducts';
import { useCart } from '@/store/CartContext';

export default function SearchScreen() {
  const fontsLoaded = useAppFonts();
  const { addItem } = useCart();
  const { products, query, setQuery, category, setCategory } = useProducts();

  return (
    <View style={styles.root}>
      <Header subtitle="Find Talbina, oils, shampoos & more" />

      <ResponsiveScrollView
        keyboardAware
        includeBottomInset={false}
        contentContainerStyle={styles.content}
      >
        <Input
          icon="search-outline"
          placeholder="Search Kesar Pista, Chocolate, Neem Comb..."
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
        />

        <CategoryPills selected={category} onSelect={setCategory} />

        {products.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text
              style={[
                styles.emptyText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
              ]}
            >
              No matching organic products found.
            </Text>
          </View>
        ) : (
          <ProductGrid
            products={products}
            onPressProduct={(product) => router.push(`/products/${product.id}`)}
            onAddToCart={(product) => addItem(product, 1)}
            marginTop={6}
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
    gap: 12,
  },
  emptyBox: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 15,
  },
});
