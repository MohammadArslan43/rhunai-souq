import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { useAppFonts } from '@/context/FontContext';
import { CartItemRow } from '@/features/cart/components/CartItemRow';
import { useCartSummary } from '@/features/cart/hooks/useCartSummary';
import { useCart } from '@/store/CartContext';
import { useCustomerPrefs } from '@/store/CustomerPrefsContext';
import { formatCurrency } from '@/utils/helpers';

const LOGO_SOURCE = require('../../assets/images/ruhani-logo-transparent.png');

export default function CartScreen() {
  const fontsLoaded = useAppFonts();
  const { user } = useAuth();
  const { updateQuantity, removeItem } = useCart();
  const { defaultAddress } = useCustomerPrefs();
  const { items, subtotal, shipping, total, freeShippingRemaining } =
    useCartSummary();

  const handleCheckout = () => {
    if (!user) {
      router.replace('/(auth)/login');
      return;
    }

    router.push('/payment');
  };

  return (
    <View style={styles.root}>
      <Header subtitle="Sunnah & organic wellness bag" />

      <ResponsiveScrollView
        includeBottomInset={false}
        contentContainerStyle={styles.content}
      >
        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="bag-outline" size={44} color={Colors.sage} />
            <Text
              style={[
                styles.emptyTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
              ]}
            >
              Your bag is empty
            </Text>
            <Text
              style={[
                styles.emptySub,
                { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
              ]}
            >
              Explore Talbina, herbal shampoos, and cold-pressed oils.
            </Text>
            <View style={styles.browseBtn}>
              <Button
                label="Explore Products"
                onPress={() => router.replace('/(tabs)/home')}
              />
            </View>
          </View>
        ) : (
          <>
            {freeShippingRemaining > 0 && (
              <View style={styles.shippingNotice}>
                <View style={styles.shippingLogoWrap}>
                  <Image
                    source={LOGO_SOURCE}
                    style={styles.shippingLogo}
                    resizeMode="contain"
                  />
                </View>
                <Text
                  style={[
                    styles.shippingText,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
                  ]}
                >
                  Add {formatCurrency(freeShippingRemaining)} more for free shipping!
                </Text>
              </View>
            )}

            <View style={styles.list}>
              {items.map((item) => (
                <CartItemRow
                  key={item.product.id}
                  item={item}
                  onIncrease={() =>
                    updateQuantity(item.product.id, item.quantity + 1)
                  }
                  onDecrease={() =>
                    updateQuantity(item.product.id, item.quantity - 1)
                  }
                  onRemove={() => removeItem(item.product.id)}
                />
              ))}
            </View>

            <Pressable
              onPress={() => router.push('/addresses')}
              style={styles.addressCard}
              accessibilityRole="button"
            >
              <View style={styles.addressLeft}>
                <Ionicons name="location-outline" size={20} color={Colors.primary} />
                <View style={styles.addressTextWrap}>
                  <Text
                    style={[
                      styles.addressHeading,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                    ]}
                  >
                    {defaultAddress
                      ? `Deliver to (${defaultAddress.label})`
                      : 'Delivery Address'}
                  </Text>
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.addressSub,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                    ]}
                  >
                    {defaultAddress
                      ? `${defaultAddress.street}, ${defaultAddress.city} - ${defaultAddress.pincode}`
                      : 'Tap to add a delivery address'}
                  </Text>
                </View>
              </View>
              <Text
                style={[
                  styles.addressAction,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                ]}
              >
                {defaultAddress ? 'Change' : 'Add'}
              </Text>
            </Pressable>

            <View style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryValue}>{formatCurrency(subtotal)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Shipping</Text>
                <Text style={styles.summaryValue}>
                  {shipping === 0 ? 'FREE' : formatCurrency(shipping)}
                </Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.summaryRow}>
                <Text
                  style={[
                    styles.totalLabel,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                  ]}
                >
                  Total
                </Text>
                <Text
                  style={[
                    styles.totalValue,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                  ]}
                >
                  {formatCurrency(total)}
                </Text>
              </View>

              <View style={styles.checkoutWrap}>
                <Button
                  label="Place Order"
                  onPress={handleCheckout}
                  icon="arrow-forward"
                />
              </View>
            </View>
          </>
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
    gap: 14,
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
    marginTop: 24,
  },
  emptyTitle: {
    color: Colors.textPrimary,
    fontSize: 20,
  },
  emptySub: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  browseBtn: {
    width: '100%',
    marginTop: 10,
  },
  shippingNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 12,
    padding: 12,
  },
  shippingLogoWrap: {
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shippingLogo: {
    width: 42,
    height: 21,
  },
  shippingText: {
    color: Colors.primary,
    fontSize: 13,
  },
  list: {
    gap: 10,
  },
  addressCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  addressLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addressTextWrap: {
    flex: 1,
    gap: 2,
  },
  addressHeading: {
    color: Colors.textPrimary,
    fontSize: 13.5,
  },
  addressSub: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  addressAction: {
    color: Colors.primary,
    fontSize: 12.5,
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  summaryValue: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 4,
  },
  totalLabel: {
    color: Colors.textPrimary,
    fontSize: 16,
  },
  totalValue: {
    color: Colors.secondary,
    fontSize: 18,
  },
  checkoutWrap: {
    marginTop: 8,
  },
});
