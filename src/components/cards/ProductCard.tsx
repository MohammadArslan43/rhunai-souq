import React from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { Product } from '@/features/products/productService';
import { useResponsive } from '@/hooks/useResponsive';
import { useCustomerPrefs } from '@/store/CustomerPrefsContext';
import { formatCurrency, getDiscountPercent } from '@/utils/helpers';

interface ProductCardProps {
  product: Product;
  onPress: () => void;
  onAddToCart: () => void;
}

export function ProductCard({
  product,
  onPress,
  onAddToCart,
}: ProductCardProps) {
  const fontsLoaded = useAppFonts();
  const { scaleFont, isCompactPhone } = useResponsive();
  const { isWishlisted, toggleWishlist } = useCustomerPrefs();
  const saved = isWishlisted(product.id);
  const discountPercent = getDiscountPercent(product.price, product.originalPrice);
  const imageSource =
    typeof product.image === 'string' ? { uri: product.image } : product.image;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        isCompactPhone && { padding: 10 },
        pressed && styles.cardPressed,
      ]}
      accessibilityRole="button"
    >
      <View
        style={[
          styles.artBox,
          imageSource
            ? styles.artBoxWithImage
            : product.accentBg
              ? { backgroundColor: product.accentBg }
              : null,
        ]}
      >
        {imageSource ? (
          <Image
            source={imageSource}
            style={styles.productImage}
            resizeMode="contain"
          />
        ) : (
          <>
            <View style={styles.badge}>
              <Text
                style={[
                  styles.badgeText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                ]}
              >
                {product.badge}
              </Text>
            </View>

            {product.freeGift ? (
              <View style={styles.giftPill}>
                <Ionicons name="gift" size={10} color={Colors.secondary} />
                <Text
                  style={[
                    styles.giftText,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                  ]}
                >
                  {product.freeGift}
                </Text>
              </View>
            ) : null}

            <View style={styles.iconCircle}>
              <Ionicons
                name={product.icon}
                size={28}
                color={Colors.secondary}
              />
            </View>
          </>
        )}

        <Pressable
          onPress={() => toggleWishlist(product.id)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={
            saved ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`
          }
          style={({ pressed }) => [
            styles.wishlistBtn,
            saved && styles.wishlistBtnActive,
            pressed && { opacity: 0.8 },
          ]}
        >
          <Ionicons
            name={saved ? 'heart' : 'heart-outline'}
            size={16}
            color={saved ? Colors.primary : Colors.secondary}
          />
        </Pressable>
      </View>

      {imageSource && (product.badge || product.freeGift) ? (
        <View style={styles.tagRow}>
          <View style={styles.inlineBadge}>
            <Text
              style={[
                styles.badgeText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              {product.badge}
            </Text>
          </View>
          {product.freeGift ? (
            <View style={styles.inlineGiftPill}>
              <Ionicons name="gift" size={10} color={Colors.secondary} />
              <Text
                style={[
                  styles.giftText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                ]}
              >
                {product.freeGift}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.categoryRatingRow}>
        <Text
          numberOfLines={1}
          style={[
            styles.category,
            {
              fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
              fontSize: scaleFont(10.5),
            },
          ]}
        >
          {product.category}
        </Text>
        <View style={styles.ratingChip}>
          <Ionicons name="star" size={10} color={Colors.goldWarm} />
          <Text
            style={[
              styles.ratingChipText,
              { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
            ]}
          >
            {product.rating.toFixed(1)}
            {product.reviewCount && product.reviewCount > 0
              ? ` (${product.reviewCount})`
              : ''}
          </Text>
        </View>
      </View>

      <Text
        numberOfLines={2}
        style={[
          styles.title,
          {
            fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
            fontSize: scaleFont(14.5),
          },
        ]}
      >
        {product.title}
      </Text>

      <Text
        numberOfLines={2}
        style={[
          styles.subtitle,
          {
            fontFamily: getFontFamily(fontsLoaded, 'sansRegular'),
            fontSize: scaleFont(11.5),
          },
        ]}
      >
        {product.subtitle}
      </Text>

      <View style={styles.footer}>
        <View style={styles.priceWrap}>
          <Text
            style={[
              styles.price,
              {
                fontFamily: getFontFamily(fontsLoaded, 'sansBold'),
                fontSize: scaleFont(15),
              },
            ]}
          >
            {formatCurrency(product.price)}
          </Text>
          {product.originalPrice > product.price && (
            <View style={styles.originalOffRow}>
              <Text
                style={[
                  styles.originalPrice,
                  {
                    fontFamily: getFontFamily(fontsLoaded, 'sansRegular'),
                    fontSize: scaleFont(11),
                  },
                ]}
              >
                {formatCurrency(product.originalPrice)}
              </Text>
              {discountPercent > 0 ? (
                <View style={styles.offPill}>
                  <Text
                    style={[
                      styles.offPillText,
                      {
                        fontFamily: getFontFamily(fontsLoaded, 'sansBold'),
                        fontSize: scaleFont(9.5),
                      },
                    ]}
                  >
                    {discountPercent}% OFF
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        </View>

        <Pressable
          onPress={onAddToCart}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Add ${product.title} to cart`}
          style={({ pressed }) => [
            styles.addBtn,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Ionicons name="add" size={18} color={Colors.surface} />
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    ...Platform.select({
      ios: {
        shadowColor: Colors.secondary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  cardPressed: {
    opacity: 0.94,
  },
  artBox: {
    height: 128,
    borderRadius: 14,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  artBoxWithImage: {
    height: undefined,
    aspectRatio: 1,
    width: '100%',
    backgroundColor: Colors.background,
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  wishlistBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    zIndex: 3,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wishlistBtnActive: {
    backgroundColor: Colors.mintSurface,
    borderColor: Colors.primary,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: 6,
  },
  inlineBadge: {
    backgroundColor: Colors.secondary,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  inlineGiftPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.goldWarm,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    zIndex: 2,
    backgroundColor: Colors.secondary,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    color: Colors.goldWarm,
    fontSize: 10,
  },
  giftPill: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    right: 6,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: Colors.goldWarm,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  giftText: {
    color: Colors.secondary,
    fontSize: 10,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 3,
  },
  category: {
    flex: 1,
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  ratingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: Colors.goldWarm,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  ratingChipText: {
    color: Colors.secondary,
    fontSize: 10,
  },
  title: {
    color: Colors.textPrimary,
    lineHeight: 19,
    minHeight: 38,
  },
  subtitle: {
    color: Colors.textMuted,
    marginTop: 2,
    marginBottom: 10,
    lineHeight: 15,
    minHeight: 30,
  },
  footer: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  priceWrap: {
    flex: 1,
  },
  originalOffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 1,
  },
  price: {
    color: Colors.secondary,
  },
  originalPrice: {
    color: Colors.textMuted,
    textDecorationLine: 'line-through',
  },
  offPill: {
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  offPillText: {
    color: Colors.primary,
  },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
