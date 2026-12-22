import React, { useCallback, useState } from 'react';
import { ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ProductImageGallery } from '@/components/cards/ProductImageGallery';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { Loader } from '@/components/common/Loader';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import {
  fetchProductById,
  fetchProductReviews,
  Product,
  ProductReview,
} from '@/features/products/productService';
import { useResponsive } from '@/hooks/useResponsive';
import { useCart } from '@/store/CartContext';
import { useCustomerPrefs } from '@/store/CustomerPrefsContext';
import { formatCurrency, formatShortDate, getDiscountPercent } from '@/utils/helpers';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fontsLoaded = useAppFonts();
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useCustomerPrefs();
  const { scaleFont } = useResponsive();
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        if (!id) {
          setLoading(false);
          return;
        }
        const [found, reviewData] = await Promise.all([
          fetchProductById(id),
          fetchProductReviews(id),
        ]);
        if (active) {
          setProduct(found);
          setReviews(reviewData.reviews);
          setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [id])
  );

  if (loading) {
    return <Loader message="Loading product..." />;
  }

  if (!product) {
    return (
      <View style={styles.root}>
        <Header title="Product" onBack={() => router.back()} />
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>Product not found.</Text>
        </View>
      </View>
    );
  }

  const imageSource =
    typeof product.image === 'string' ? { uri: product.image } : product.image;
  const shopifyGallery: ImageSourcePropType[] = Array.isArray(product.images)
    ? product.images
        .filter((url): url is string => typeof url === 'string' && url.length > 0)
        .slice(0, 5)
        .map((uri) => ({ uri }))
    : [];
  const galleryImages: ImageSourcePropType[] =
    shopifyGallery.length > 0
      ? shopifyGallery
      : imageSource
        ? [imageSource]
        : [];
  const saved = isWishlisted(product.id);
  const discountPercent = getDiscountPercent(product.price, product.originalPrice);

  const handleAddAndViewCart = () => {
    addItem(product, 1);
    router.push('/(tabs)/cart');
  };

  return (
    <View style={styles.root}>
      <Header
        title={product.category}
        subtitle={product.badge}
        onBack={() => router.back()}
        rightAction={
          <Pressable
            onPress={() => toggleWishlist(product.id)}
            hitSlop={8}
            style={[
              styles.wishlistHeaderBtn,
              saved && styles.wishlistHeaderBtnActive,
            ]}
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Remove from wishlist' : 'Save to wishlist'}
          >
            <Ionicons
              name={saved ? 'heart' : 'heart-outline'}
              size={20}
              color={saved ? Colors.primary : Colors.goldWarm}
            />
          </Pressable>
        }
      />

      <ResponsiveScrollView contentContainerStyle={styles.content}>
        <ProductImageGallery
          key={product.id}
          images={galleryImages}
          fallbackIcon={product.icon}
          accentBg={product.accentBg}
          freeGift={product.freeGift}
          rating={product.rating}
          title={product.title}
        />

        <Text
          style={[
            styles.title,
            {
              fontFamily: getFontFamily(fontsLoaded, 'serifBold'),
              fontSize: scaleFont(24),
            },
          ]}
        >
          {product.title}
        </Text>

        <Text
          style={[
            styles.subtitle,
            {
              fontFamily: getFontFamily(fontsLoaded, 'sansMedium'),
              fontSize: scaleFont(14),
            },
          ]}
        >
          {product.subtitle}
        </Text>

        <View style={styles.priceRow}>
          <Text
            style={[
              styles.price,
              {
                fontFamily: getFontFamily(fontsLoaded, 'sansBold'),
                fontSize: scaleFont(24),
              },
            ]}
          >
            {formatCurrency(product.price)}
          </Text>
          {product.originalPrice > product.price && (
            <Text
              style={[
                styles.originalPrice,
                { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
              ]}
            >
              {formatCurrency(product.originalPrice)}
            </Text>
          )}
          {discountPercent > 0 && (
            <View style={styles.offPill}>
              <Text
                style={[
                  styles.offPillText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                ]}
              >
                {discountPercent}% OFF
              </Text>
            </View>
          )}
        </View>

        {product.includes && product.includes.length > 0 ? (
          <View style={styles.descCard}>
            <Text
              style={[
                styles.descHeading,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              What&apos;s Included
            </Text>
            {product.includes.map((item) => (
              <View key={item} style={styles.includeRow}>
                <Ionicons
                  name="checkmark-circle"
                  size={16}
                  color={Colors.primary}
                />
                <Text
                  style={[
                    styles.includeText,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
                  ]}
                >
                  {item}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.descCard}>
          <Text
            style={[
              styles.descHeading,
              { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
            ]}
          >
            About this product
          </Text>
          <Text
            style={[
              styles.descBody,
              { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
            ]}
          >
            {product.description}
          </Text>
        </View>

        <Button
          label="Add to Cart"
          icon="bag-add-outline"
          onPress={handleAddAndViewCart}
        />

        <View style={styles.descCard}>
          <View style={styles.reviewsHeaderRow}>
            <Text
              style={[
                styles.descHeading,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              Customer Reviews ({reviews.length})
            </Text>
            <View style={styles.inlineRatingPill}>
              <Ionicons name="star" size={13} color={Colors.goldWarm} />
              <Text
                style={[
                  styles.inlineRatingText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                ]}
              >
                {product.rating.toFixed(1)}
              </Text>
            </View>
          </View>

          {reviews.length === 0 ? (
            <Text
              style={[
                styles.descBody,
                { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
              ]}
            >
              No customer reviews yet. Order this product to share your rating & review!
            </Text>
          ) : (
            reviews.map((rev) => (
              <View key={rev.id} style={styles.reviewItem}>
                <View style={styles.reviewTopRow}>
                  <Text
                    style={[
                      styles.reviewerName,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
                    ]}
                  >
                    {rev.userName}
                  </Text>
                  <Text
                    style={[
                      styles.reviewDate,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                    ]}
                  >
                    {formatShortDate(rev.updatedAt || rev.createdAt)}
                  </Text>
                </View>
                <View style={styles.reviewStarsRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Ionicons
                      key={star}
                      name={star <= rev.rating ? 'star' : 'star-outline'}
                      size={14}
                      color={
                        star <= rev.rating ? Colors.goldWarm : Colors.border
                      }
                    />
                  ))}
                </View>
                {rev.comment ? (
                  <Text
                    style={[
                      styles.descBody,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                    ]}
                  >
                    {rev.comment}
                  </Text>
                ) : null}
              </View>
            ))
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
  wishlistHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wishlistHeaderBtnActive: {
    backgroundColor: Colors.mintSurface,
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundText: {
    color: Colors.textSecondary,
    fontSize: 16,
  },
  content: {
    paddingTop: 18,
    paddingBottom: 32,
    gap: 14,
  },
  title: {
    color: Colors.textPrimary,
  },
  subtitle: {
    color: Colors.primary,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  price: {
    color: Colors.secondary,
  },
  originalPrice: {
    color: Colors.textMuted,
    fontSize: 16,
    textDecorationLine: 'line-through',
  },
  offPill: {
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  offPillText: {
    color: Colors.primary,
    fontSize: 12.5,
  },
  descCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 8,
  },
  descHeading: {
    color: Colors.textPrimary,
    fontSize: 14,
  },
  includeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  includeText: {
    color: Colors.textPrimary,
    fontSize: 13.5,
  },
  descBody: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  reviewsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inlineRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: Colors.goldWarm,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  inlineRatingText: {
    color: Colors.secondary,
    fontSize: 12.5,
  },
  reviewItem: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    gap: 4,
  },
  reviewTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewerName: {
    color: Colors.textPrimary,
    fontSize: 13.5,
  },
  reviewDate: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  reviewStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
});
