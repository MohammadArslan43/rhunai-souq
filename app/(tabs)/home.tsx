import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ProductGrid } from '@/components/cards/ProductGrid';
import { SunnahHeroSlider } from '@/components/cards/SunnahHeroSlider';
import { Header } from '@/components/common/Header';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { useAppFonts } from '@/context/FontContext';
import { CategoryPills } from '@/features/products/components/CategoryPills';
import { useProducts } from '@/features/products/hooks/useProducts';
import { Product } from '@/features/products/productService';
import { useResponsive } from '@/hooks/useResponsive';
import { useCart } from '@/store/CartContext';

export default function HomeScreen() {
  const fontsLoaded = useAppFonts();
  const { user } = useAuth();
  const { addItem } = useCart();
  const { products, category, setCategory } = useProducts();
  const { width, horizontalPadding, contentMaxWidth, scaleFont, isCompactPhone } =
    useResponsive();
  const isVeryNarrow = width < 340;

  const firstName = user?.fullName?.split(' ')[0] || 'Friend';

  const talbinaFlavours = products.filter(
    (p) => p.category === 'Talbina Flavours'
  );
  const comboAndCareProducts = products.filter(
    (p) => p.category !== 'Talbina Flavours'
  );

  const renderGrid = (list: Product[]) => (
    <ProductGrid
      products={list}
      onPressProduct={(product) => router.push(`/products/${product.id}`)}
      onAddToCart={(product) => addItem(product, 1)}
    />
  );

  return (
    <View style={styles.root}>
      <Header
        subtitle={`Assalamu Alaikum, ${firstName}`}
        rightAction={
          <Pressable
            onPress={() => router.push('/orders')}
            hitSlop={8}
            style={styles.headerAction}
          >
            <Ionicons name="receipt-outline" size={20} color={Colors.goldWarm} />
          </Pressable>
        }
      />

      <ResponsiveScrollView
        includeBottomInset={false}
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: 0 },
        ]}
      >
        <View
          style={{
            paddingHorizontal: horizontalPadding,
            maxWidth: contentMaxWidth,
            width: '100%',
            alignSelf: 'center',
            gap: 14,
          }}
        >
        <View style={{ marginHorizontal: -horizontalPadding }}>
          <SunnahHeroSlider
            onPressSlide={(productId) => router.push(`/products/${productId}`)}
          />
        </View>

        <View
          style={[
            styles.partnerRow,
            isVeryNarrow && { flexDirection: 'column' },
          ]}
        >
          <Pressable
            onPress={() => router.push('/reseller')}
            style={({ pressed }) => [
              styles.partnerCard,
              isCompactPhone && { padding: 11 },
              pressed && { opacity: 0.9 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Open Reseller Panel"
          >
            <View style={styles.resellerIconBox}>
              <Ionicons
                name="storefront-outline"
                size={18}
                color={Colors.goldWarm}
              />
            </View>
            <Text
              style={[
                styles.resellerEntryTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              Reseller Panel
            </Text>
            <Text
              style={[
                styles.resellerEntrySub,
                { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
              ]}
            >
              15% off • Share &amp; Earn
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/distributor')}
            style={({ pressed }) => [
              styles.partnerCard,
              isCompactPhone && { padding: 11 },
              pressed && { opacity: 0.9 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Open Distributor Panel"
          >
            <View style={styles.resellerIconBox}>
              <Ionicons
                name="business-outline"
                size={18}
                color={Colors.goldWarm}
              />
            </View>
            <Text
              style={[
                styles.resellerEntryTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              Distributor Panel
            </Text>
            <Text
              style={[
                styles.resellerEntrySub,
                { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
              ]}
            >
              30% off • Min ₹5,000
            </Text>
          </Pressable>
        </View>

        <CategoryPills selected={category} onSelect={setCategory} />

        {category === 'All' ? (
          <>
            {talbinaFlavours.length > 0 && (
              <>
                <View style={styles.sectionHeader}>
                  <Text
                    style={[
                      styles.sectionTitle,
                      {
                        fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
                        fontSize: scaleFont(18),
                      },
                    ]}
                  >
                    Talbina Flavours (4 Varieties)
                  </Text>
                  <Text
                    style={[
                      styles.sectionHint,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
                    ]}
                  >
                    Kesar Pista • Chocolate • Milk Mawa • Strawberry
                  </Text>
                </View>
                {renderGrid(talbinaFlavours)}
              </>
            )}

            {comboAndCareProducts.length > 0 && (
              <>
                <View style={styles.sectionHeader}>
                  <Text
                    style={[
                      styles.sectionTitle,
                      {
                        fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
                        fontSize: scaleFont(18),
                      },
                    ]}
                  >
                    Ruhani Combos, Hair &amp; Sunnah Care
                  </Text>
                  <Text
                    style={[
                      styles.sectionHint,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
                    ]}
                  >
                    Hair Oil • Golden Shampoo • Golden Soap • Kalonji • Combos
                  </Text>
                </View>
                {renderGrid(comboAndCareProducts)}
              </>
            )}
          </>
        ) : (
          renderGrid(products)
        )}
        </View>
      </ResponsiveScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerAction: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingTop: 16,
    paddingBottom: 28,
    gap: 14,
  },
  sectionHeader: {
    marginTop: 4,
    gap: 2,
  },
  sectionTitle: {
    color: Colors.textPrimary,
  },
  sectionHint: {
    color: Colors.primary,
    fontSize: 12,
  },
  partnerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  partnerCard: {
    flex: 1,
    backgroundColor: Colors.secondary,
    borderRadius: 16,
    padding: 13,
    gap: 4,
  },
  resellerIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  resellerEntryTitle: {
    color: Colors.surface,
    fontSize: 13.5,
  },
  resellerEntrySub: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 11.5,
  },
});
