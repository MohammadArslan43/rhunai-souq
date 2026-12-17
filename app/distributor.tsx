import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { Loader } from '@/components/common/Loader';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { useAppFonts } from '@/context/FontContext';
import { DistributorOrderModal } from '@/features/distributor/components/DistributorOrderModal';
import { DistributorSetupCard } from '@/features/distributor/components/DistributorSetupCard';
import {
  advanceDistributorOrderStatus,
  DistributorDashboardData,
  DistributorOrder,
  DistributorOrderStatus,
  DistributorProfile,
  fetchDistributorDashboard,
} from '@/features/distributor/distributorService';
import { useCustomerPrefs } from '@/store/CustomerPrefsContext';
import { formatCurrency, formatShortDate } from '@/utils/helpers';

type DistributorTab = 'overview' | 'catalog' | 'orders';

const STATUS_SEQUENCE: DistributorOrderStatus[] = [
  'Confirmed',
  'Dispatched',
  'In Transit',
  'Delivered',
];

export default function DistributorScreen() {
  const fontsLoaded = useAppFonts();
  const { user } = useAuth();
  const { defaultAddress } = useCustomerPrefs();

  const [dashboard, setDashboard] = useState<DistributorDashboardData | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DistributorTab>('overview');
  const [editingProfile, setEditingProfile] = useState(false);
  const [orderModalVisible, setOrderModalVisible] = useState(false);
  const [preselectedProductId, setPreselectedProductId] = useState<
    string | null
  >(null);

  const loadDashboard = useCallback(async () => {
    const res = await fetchDistributorDashboard();
    if (res.ok && res.data) {
      setDashboard(res.data);
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const handleProfileSaved = (distributor: DistributorProfile) => {
    setDashboard((prev) =>
      prev
        ? { ...prev, registered: true, distributor }
        : {
            registered: true,
            minOrderAmount: 5000,
            distributor,
            catalog: [],
            orders: [],
          }
    );
    setEditingProfile(false);
    loadDashboard();
  };

  const handleOrderCreated = (
    newOrder: DistributorOrder,
    updatedDistributor?: DistributorProfile
  ) => {
    setOrderModalVisible(false);
    setPreselectedProductId(null);
    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            distributor: updatedDistributor || prev.distributor,
            orders: [newOrder, ...prev.orders],
          }
        : prev
    );
    setActiveTab('orders');
    Alert.alert(
      'Bulk Order Confirmed!',
      `Order #${newOrder.orderNumber} (${formatCurrency(newOrder.totalAmount)}) submitted! Estimated retail margin: ${formatCurrency(newOrder.estimatedMargin)}.`
    );
  };

  const handleAdvanceStatus = async (order: DistributorOrder) => {
    const idx = STATUS_SEQUENCE.indexOf(order.status);
    if (idx === -1 || idx >= STATUS_SEQUENCE.length - 1) return;
    const nextStatus = STATUS_SEQUENCE[idx + 1];

    const res = await advanceDistributorOrderStatus(order.id, nextStatus);
    if (!res.ok || !res.order) {
      Alert.alert('Update Failed', res.error || 'Could not update status.');
      return;
    }

    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            orders: prev.orders.map((o) =>
              o.id === order.id ? res.order! : o
            ),
          }
        : prev
    );
  };

  if (loading) {
    return <Loader message="Loading Distributor Panel..." />;
  }

  const distributor = dashboard?.distributor;
  const catalog = dashboard?.catalog || [];
  const orders = dashboard?.orders || [];
  const minOrderAmount = dashboard?.minOrderAmount ?? 5000;
  const prefillAddress = defaultAddress
    ? `${defaultAddress.street}, ${defaultAddress.city} - ${defaultAddress.pincode}`
    : distributor?.city
      ? `${distributor.city}${distributor.state ? `, ${distributor.state}` : ''}`
      : '';

  return (
    <View style={styles.root}>
      <Header
        title="Distributor Panel"
        subtitle={
          distributor
            ? `${distributor.companyName} • ${distributor.distributorCode}`
            : 'Ruhani Souq Wholesale Distribution'
        }
        onBack={() => router.back()}
        rightAction={
          distributor ? (
            <Pressable
              onPress={() => setEditingProfile((v) => !v)}
              hitSlop={8}
              style={styles.headerBtn}
              accessibilityRole="button"
              accessibilityLabel="Edit distributor profile"
            >
              <Ionicons
                name={editingProfile ? 'close' : 'create-outline'}
                size={19}
                color={Colors.goldWarm}
              />
            </Pressable>
          ) : null
        }
      />

      <ResponsiveScrollView
        keyboardAware
        contentContainerStyle={styles.content}
      >
        {!distributor || editingProfile ? (
          <DistributorSetupCard
            initialProfile={distributor}
            defaultName={user?.fullName || ''}
            defaultPhone={user?.phone || ''}
            onSaved={handleProfileSaved}
            onCancel={distributor ? () => setEditingProfile(false) : undefined}
          />
        ) : (
          <>
            <View style={styles.tabBar}>
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  { id: 'catalog', label: 'Bulk Catalog' },
                  { id: 'orders', label: `Orders (${orders.length})` },
                ] as { id: DistributorTab; label: string }[]
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setActiveTab(tab.id)}
                    style={[styles.tabPill, active && styles.tabPillActive]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        active && styles.tabTextActive,
                        {
                          fontFamily: getFontFamily(
                            fontsLoaded,
                            active ? 'sansBold' : 'sansMedium'
                          ),
                        },
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {activeTab === 'overview' ? (
              <View style={styles.sectionStack}>
                <View style={styles.agencyBanner}>
                  <View style={styles.activeRow}>
                    <View style={styles.activeDot} />
                    <Text style={styles.activeText}>
                      AUTHORIZED DISTRIBUTOR ({distributor.discountPercent}% OFF)
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.agencyName,
                      { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
                    ]}
                  >
                    {distributor.companyName}
                  </Text>
                  <Text style={styles.agencyMeta}>
                    Code: {distributor.distributorCode} • Min Order:{' '}
                    {formatCurrency(minOrderAmount)}
                    {distributor.territory ? ` • ${distributor.territory}` : ''}
                  </Text>
                  {distributor.gstNumber ? (
                    <Text style={styles.agencyMeta}>
                      GSTIN: {distributor.gstNumber}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.kpiGrid}>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>Total Stock Ordered</Text>
                    <Text style={styles.kpiValue}>
                      {formatCurrency(distributor.totalOrderValue)}
                    </Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>Est. Retail Margin</Text>
                    <Text style={styles.kpiValueProfit}>
                      {formatCurrency(distributor.totalEstimatedMargin)}
                    </Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>Bulk Orders</Text>
                    <Text style={styles.kpiValue}>
                      {distributor.totalOrders}
                    </Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>Minimum Order</Text>
                    <Text style={styles.kpiValue}>
                      {formatCurrency(minOrderAmount)}
                    </Text>
                  </View>
                </View>

                <Button
                  label={`+ Place Bulk Order (Min ${formatCurrency(minOrderAmount)})`}
                  icon="cube-outline"
                  onPress={() => {
                    setPreselectedProductId(null);
                    setOrderModalVisible(true);
                  }}
                />
              </View>
            ) : null}

            {activeTab === 'catalog' ? (
              <View style={styles.sectionStack}>
                <View style={styles.infoBanner}>
                  <Ionicons
                    name="pricetag"
                    size={16}
                    color={Colors.primary}
                  />
                  <Text style={styles.infoBannerText}>
                    Flat 30% Distributor Discount • Minimum order{' '}
                    {formatCurrency(minOrderAmount)} • Free Bulk Freight.
                  </Text>
                </View>

                {catalog.map((item) => {
                  const imageSource =
                    typeof item.image === 'string'
                      ? { uri: item.image }
                      : item.image;
                  return (
                    <View key={item.id} style={styles.catalogCard}>
                      <View style={styles.catalogTop}>
                        {imageSource ? (
                          <Image
                            source={imageSource}
                            style={styles.catalogImg}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={styles.catalogImgFallback}>
                            <Ionicons
                              name={item.icon}
                              size={24}
                              color={Colors.primary}
                            />
                          </View>
                        )}
                        <View style={styles.catalogDetails}>
                          <Text style={styles.catalogTitle}>{item.title}</Text>
                          <View style={styles.priceCompareRow}>
                            <Text style={styles.wholesaleText}>
                              Distributor Rate:{' '}
                              {formatCurrency(item.distributorPrice)}
                            </Text>
                            <Text style={styles.mrpText}>
                              MRP: {formatCurrency(item.retailPrice)}
                            </Text>
                          </View>
                          <View style={styles.profitPill}>
                            <Text style={styles.profitPillText}>
                              Unit Margin: +{formatCurrency(item.marginPerUnit)}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <Pressable
                        onPress={() => {
                          setPreselectedProductId(item.id);
                          setOrderModalVisible(true);
                        }}
                        style={styles.orderItemBtn}
                      >
                        <Ionicons
                          name="cube-outline"
                          size={16}
                          color={Colors.surface}
                        />
                        <Text style={styles.orderItemText}>
                          Order Bulk Stock (Min {formatCurrency(minOrderAmount)})
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : null}

            {activeTab === 'orders' ? (
              <View style={styles.sectionStack}>
                <Button
                  label={`+ New Bulk Order (Min ${formatCurrency(minOrderAmount)})`}
                  icon="add-circle-outline"
                  onPress={() => {
                    setPreselectedProductId(null);
                    setOrderModalVisible(true);
                  }}
                />

                {orders.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Ionicons
                      name="bus-outline"
                      size={36}
                      color={Colors.sage}
                    />
                    <Text style={styles.emptyTitle}>No bulk orders yet</Text>
                    <Text style={styles.emptySub}>
                      Place your first wholesale stock order of{' '}
                      {formatCurrency(minOrderAmount)} or more to start
                      distributing Ruhani Souq products.
                    </Text>
                  </View>
                ) : (
                  orders.map((order) => {
                    const statusIdx = STATUS_SEQUENCE.indexOf(order.status);
                    const nextStatus =
                      statusIdx >= 0 && statusIdx < STATUS_SEQUENCE.length - 1
                        ? STATUS_SEQUENCE[statusIdx + 1]
                        : null;

                    return (
                      <View key={order.id} style={styles.orderCard}>
                        <View style={styles.orderHeader}>
                          <Text style={styles.orderNum}>
                            #{order.orderNumber}
                          </Text>
                          <View style={styles.orderStatusPill}>
                            <Text style={styles.orderStatusText}>
                              {order.status}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.orderMeta}>
                          {order.deliveryAddress}
                        </Text>
                        <Text style={styles.orderMeta}>
                          {order.paymentMethod} ({order.paymentStatus}) •{' '}
                          {formatShortDate(order.createdAt)}
                        </Text>

                        <View style={styles.divider} />

                        {order.items.map((it) => (
                          <View key={it.productId} style={styles.lineRow}>
                            <Text style={styles.lineTitle}>
                              {it.title} x{it.quantity}
                            </Text>
                            <Text style={styles.linePrice}>
                              {formatCurrency(it.lineTotal)}
                            </Text>
                          </View>
                        ))}

                        <View style={styles.divider} />

                        <View style={styles.orderBottom}>
                          <View>
                            <Text style={styles.orderTotalLabel}>
                              Invoice Total: {formatCurrency(order.totalAmount)}
                            </Text>
                            <Text style={styles.orderProfitText}>
                              Est. Margin: +
                              {formatCurrency(order.estimatedMargin)}
                            </Text>
                          </View>

                          {nextStatus ? (
                            <Pressable
                              onPress={() => handleAdvanceStatus(order)}
                              style={styles.advanceBtn}
                            >
                              <Text style={styles.advanceBtnText}>
                                Mark {nextStatus}
                              </Text>
                            </Pressable>
                          ) : null}
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            ) : null}
          </>
        )}
      </ResponsiveScrollView>

      {orderModalVisible ? (
        <DistributorOrderModal
          visible={orderModalVisible}
          catalog={catalog}
          minOrderAmount={minOrderAmount}
          initialProductId={preselectedProductId}
          defaultAddress={prefillAddress}
          onClose={() => {
            setOrderModalVisible(false);
            setPreselectedProductId(null);
          }}
          onCreated={handleOrderCreated}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingTop: 16,
    paddingBottom: 32,
    gap: 14,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabPillActive: {
    backgroundColor: Colors.primary,
  },
  tabText: {
    fontSize: 12.5,
    color: Colors.textSecondary,
  },
  tabTextActive: {
    color: Colors.surface,
  },
  sectionStack: {
    gap: 12,
  },
  agencyBanner: {
    backgroundColor: Colors.secondary,
    borderRadius: 18,
    padding: 16,
    gap: 4,
  },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.goldWarm,
  },
  activeText: {
    color: Colors.goldWarm,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  agencyName: {
    color: Colors.surface,
    fontSize: 20,
  },
  agencyMeta: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12.5,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 132,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 4,
  },
  kpiLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  kpiValue: {
    color: Colors.secondary,
    fontSize: 19,
    fontWeight: '800',
  },
  kpiValueProfit: {
    color: Colors.primary,
    fontSize: 19,
    fontWeight: '800',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 12,
    padding: 12,
  },
  infoBannerText: {
    flex: 1,
    color: Colors.primary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  catalogCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 12,
  },
  catalogTop: {
    flexDirection: 'row',
    gap: 12,
  },
  catalogImg: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: Colors.background,
  },
  catalogImgFallback: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: Colors.mintSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catalogDetails: {
    flex: 1,
    gap: 4,
  },
  catalogTitle: {
    color: Colors.textPrimary,
    fontSize: 14.5,
    fontWeight: '700',
  },
  priceCompareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wholesaleText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  mrpText: {
    color: Colors.textMuted,
    fontSize: 12,
    textDecorationLine: 'line-through',
  },
  profitPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: Colors.goldWarm,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  profitPillText: {
    color: Colors.secondary,
    fontSize: 11,
    fontWeight: '700',
  },
  orderItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
  },
  orderItemText: {
    color: Colors.surface,
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 6,
  },
  emptyTitle: {
    color: Colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  emptySub: {
    color: Colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  orderCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 6,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderNum: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  orderStatusPill: {
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  orderStatusText: {
    color: Colors.primary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  orderMeta: {
    color: Colors.textSecondary,
    fontSize: 12.5,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
    marginVertical: 4,
  },
  lineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  lineTitle: {
    flex: 1,
    color: Colors.textPrimary,
    fontSize: 13,
  },
  linePrice: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  orderBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  orderTotalLabel: {
    color: Colors.secondary,
    fontSize: 13.5,
    fontWeight: '700',
  },
  orderProfitText: {
    color: Colors.primary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  advanceBtn: {
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  advanceBtnText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
});
