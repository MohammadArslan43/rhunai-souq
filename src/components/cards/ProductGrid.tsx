import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ProductCard } from '@/components/cards/ProductCard';
import { Product } from '@/features/products/productService';
import { useResponsive } from '@/hooks/useResponsive';

interface ProductGridProps {
  products: Product[];
  onPressProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  marginTop?: number;
}

const GRID_GAP = 12;

/** Renders products in equal-width responsive columns without stretching a solo last card. */
export function ProductGrid({
  products,
  onPressProduct,
  onAddToCart,
  marginTop = 0,
}: ProductGridProps) {
  const { width, horizontalPadding, contentMaxWidth, gridColumns, isCompactPhone } =
    useResponsive();
  const gap = isCompactPhone ? 10 : GRID_GAP;
  const boundedWidth = Math.min(width, contentMaxWidth);
  const availableWidth = Math.max(boundedWidth - horizontalPadding * 2, 0);
  const cardWidth = Math.floor(
    (availableWidth - gap * (gridColumns - 1)) / gridColumns
  );

  return (
    <View style={[styles.grid, { gap }, marginTop ? { marginTop } : null]}>
      {products.map((product) => (
        <View key={product.id} style={[styles.gridItem, { width: cardWidth }]}>
          <ProductCard
            product={product}
            onPress={() => onPressProduct(product)}
            onAddToCart={() => onAddToCart(product)}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  gridItem: {
    flexGrow: 0,
    flexShrink: 0,
  },
});
