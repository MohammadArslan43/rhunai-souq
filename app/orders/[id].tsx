import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { Loader } from '@/components/common/Loader';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { OrderReviewCard } from '@/features/orders/components/OrderReviewCard';
import { fetchOrderById, OrderRecord } from '@/features/orders/orderService';
import { formatCurrency, formatShortDate } from '@/utils/helpers';

export default function OrderDetailScreen() {
  const { id, justPlaced } = useLocalSearchParams<{
    id: string;
    justPlaced?: string;
  }>();
  const fontsLoaded = useAppFonts();
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        if (!id) {
          setLoading(false);
          return;
        }
        const found = await fetchOrderById(id);
        if (active) {
          setOrder(found);
          setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [id])
  );

  if (loading) {
    return <Loader message="Loading order details..." />;
  }

  return (
    <View style={styles.root}>
      <Header
        title={order ? `Order #${order.orderNumber}` : 'Order Details'}
        subtitle={order?.status}
        onBack={() => router.back()}
      />

      <ResponsiveScrollView
        keyboardAware
        contentContainerStyle={styles.content}
      >
        {!order ? (
          <Text style={styles.empty}>Order not found.</Text>
        ) : (
          <>
            {justPlaced === '1' ? (
              <View style={styles.successBanner}>
                <View style={styles.successIconWrap}>
                  <Ionicons
                    name="checkmark-circle"
                    size={26}
                    color={Colors.primary}
                  />
                </View>
                <View style={styles.successTextWrap}>
                  <Text
                    style={[
                      styles.successTitle,
                      { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
                    ]}
                  >
                    Order Placed Successfully!
                  </Text>
                  <Text
                    style={[
                      styles.successSub,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                    ]}
                  >
                    Thank you for ordering from Ruhani Souq. Rate and review
                    your order below!
                  </Text>
                </View>
              </View>
            ) : null}

            {order.status !== 'Delivered' ? (
              <View style={styles.deliveryEtaCard}>
                <View style={styles.deliveryEtaIconWrap}>
                  <Ionicons
                    name="car-outline"
                    size={22}
                    color={Colors.primary}
                  />
                </View>
                <View style={styles.deliveryEtaTextWrap}>
                  <Text
                    style={[
                      styles.deliveryEtaTitle,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                    ]}
                  >
                    Your order will be delivered in 5 to 7 days
                  </Text>
                  <Text
                    style={[
                      styles.deliveryEtaSub,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                    ]}
                  >
                    Order Status: {order.status} • Standard Ruhani Souq Dispatch
                  </Text>
                </View>
              </View>
            ) : null}

            <View style={styles.card}>
              <Text
                style={[
                  styles.heading,
                  { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
                ]}
              >
                Order Summary
              </Text>
              <Text style={styles.meta}>
                Placed on {formatShortDate(order.createdAt)} •{' '}
                {order.shippingAddress}
              </Text>
              {order.paymentMethod ? (
                <Text style={styles.meta}>
                  Payment: {order.paymentMethod} (
                  {order.paymentStatus || 'Confirmed'})
                </Text>
              ) : null}
              {order.gokwikPaymentId ? (
                <Text style={styles.meta}>
                  GoKwik Payment ID: {order.gokwikPaymentId}
                </Text>
              ) : null}

              <View style={styles.divider} />

              {order.items.map((item) => (
                <View key={item.productId} style={styles.itemRow}>
                  <Text style={styles.itemTitle}>
                    {item.title} x{item.quantity}
                  </Text>
                  <Text style={styles.itemPrice}>
                    {formatCurrency(item.price * item.quantity)}
                  </Text>
                </View>
              ))}

              <View style={styles.divider} />

              <View style={styles.itemRow}>
                <Text
                  style={[
                    styles.totalLabel,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                  ]}
                >
                  Total Paid
                </Text>
                <Text
                  style={[
                    styles.totalValue,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                  ]}
                >
                  {formatCurrency(order.totalAmount)}
                </Text>
              </View>
            </View>

            <OrderReviewCard
              key={order.id}
              order={order}
              onReviewSaved={setOrder}
            />
          </>
        )}

        <Button
          label="Continue Shopping"
          onPress={() => router.replace('/(tabs)/home')}
        />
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
    paddingTop: 18,
    paddingBottom: 28,
    gap: 16,
  },
  empty: {
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 32,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
  },
  heading: {
    color: Colors.textPrimary,
    fontSize: 19,
  },
  meta: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
    marginVertical: 4,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
    flex: 1,
  },
  itemPrice: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  totalLabel: {
    color: Colors.textPrimary,
    fontSize: 16,
  },
  totalValue: {
    color: Colors.secondary,
    fontSize: 17,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 16,
    padding: 14,
  },
  successIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTextWrap: {
    flex: 1,
    gap: 2,
  },
  successTitle: {
    color: Colors.secondary,
    fontSize: 17,
  },
  successSub: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  deliveryEtaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: Colors.goldWarm,
    borderRadius: 16,
    padding: 14,
  },
  deliveryEtaIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliveryEtaTextWrap: {
    flex: 1,
    gap: 2,
  },
  deliveryEtaTitle: {
    color: Colors.secondary,
    fontSize: 14.5,
  },
  deliveryEtaSub: {
    color: Colors.textSecondary,
    fontSize: 12.5,
  },
});
