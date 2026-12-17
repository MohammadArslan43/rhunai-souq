import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '@/components/common/Header';
import { Loader } from '@/components/common/Loader';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { OrderCard } from '@/features/orders/components/OrderCard';
import { fetchOrders, OrderRecord } from '@/features/orders/orderService';

export default function OrdersListScreen() {
  const fontsLoaded = useAppFonts();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchOrders().then((data) => {
        if (active) {
          setOrders(data);
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }, [])
  );

  if (loading) {
    return <Loader message="Loading your orders..." />;
  }

  return (
    <View style={styles.root}>
      <Header
        title="My Orders"
        subtitle="Ruhani Souq order history"
        onBack={() => router.back()}
      />

      <ResponsiveScrollView contentContainerStyle={styles.content}>
        {orders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="receipt-outline" size={40} color={Colors.sage} />
            <Text
              style={[
                styles.emptyTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
              ]}
            >
              No orders yet
            </Text>
            <Text
              style={[
                styles.emptySub,
                { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
              ]}
            >
              Orders placed from your cart will appear here.
            </Text>
          </View>
        ) : (
          orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onPress={() => router.push(`/orders/${order.id}`)}
            />
          ))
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
    paddingTop: 18,
    paddingBottom: 28,
    gap: 12,
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 8,
    marginTop: 24,
  },
  emptyTitle: {
    color: Colors.textPrimary,
    fontSize: 19,
  },
  emptySub: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
});
