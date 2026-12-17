import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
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
import { ResellerInvoiceModal } from '@/features/reseller/components/ResellerInvoiceModal';
import { ResellerOrderModal } from '@/features/reseller/components/ResellerOrderModal';
import { ResellerSetupCard } from '@/features/reseller/components/ResellerSetupCard';
import { ResellerShareModal } from '@/features/reseller/components/ResellerShareModal';
import {
  advanceResellerOrderStatus,
  fetchResellerDashboard,
  releaseResellerOrderMargin,
  requestResellerPayout,
  ResellerCatalogItem,
  ResellerDashboardData,
  ResellerOrder,
  ResellerOrderStatus,
  ResellerProfile,
  saveResellerBankDetails,
} from '@/features/reseller/resellerService';
import { formatCurrency, formatShortDate } from '@/utils/helpers';

type ResellerTab = 'overview' | 'catalog' | 'orders' | 'payouts' | 'refer';
type OrderFilter = 'all' | 'active' | 'delivered' | 'closed';

const NEXT_FULFILLMENT: Partial<Record<ResellerOrderStatus, ResellerOrderStatus>> = {
  Confirmed: 'Packed',
  Packed: 'Shipped',
  Shipped: 'Delivered',
};

export default function ResellerScreen() {
  const fontsLoaded = useAppFonts();
  const { user } = useAuth();

  const [dashboard, setDashboard] = useState<ResellerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ResellerTab>('overview');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [editingProfile, setEditingProfile] = useState(false);

  const [orderModalVisible, setOrderModalVisible] = useState(false);
  const [preselectedProductId, setPreselectedProductId] = useState<string | null>(
    null
  );
  const [shareItem, setShareItem] = useState<ResellerCatalogItem | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<ResellerOrder | null>(null);

  // Payout & Bank state
  const [payoutMethod, setPayoutMethod] = useState<'UPI' | 'Bank Transfer'>(
    'UPI'
  );
  const [payoutUpi, setPayoutUpi] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [savingBank, setSavingBank] = useState(false);
  const [bankMsg, setBankMsg] = useState('');

  const [payoutAmountText, setPayoutAmountText] = useState('');
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [payoutError, setPayoutError] = useState('');

  const loadDashboard = useCallback(async () => {
    const res = await fetchResellerDashboard();
    if (res.ok && res.data) {
      setDashboard(res.data);
      const r = res.data.reseller;
      if (r) {
        if (r.upiId) setPayoutUpi((prev) => prev || r.upiId);
        if (r.bankAccountName) setBankHolder((prev) => prev || r.bankAccountName);
        if (r.bankAccountNumber)
          setBankAccount((prev) => prev || r.bankAccountNumber);
        if (r.ifscCode) setBankIfsc((prev) => prev || r.ifscCode);
        if ((r.pendingPayout || 0) > 0) {
          setPayoutAmountText((prev) => prev || String(r.pendingPayout || ''));
        }
      }
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const handleProfileSaved = (reseller: ResellerProfile) => {
    setDashboard((prev) =>
      prev
        ? { ...prev, registered: true, reseller }
        : {
            registered: true,
            reseller,
            catalog: [],
            orders: [],
            payouts: [],
          }
    );
    if (reseller.upiId) setPayoutUpi(reseller.upiId);
    setEditingProfile(false);
    loadDashboard();
  };

  const handleOrderCreated = (
    newOrder: ResellerOrder,
    updatedReseller?: ResellerProfile
  ) => {
    setOrderModalVisible(false);
    setPreselectedProductId(null);
    setDashboard((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        reseller: updatedReseller || prev.reseller,
        orders: [newOrder, ...prev.orders],
      };
    });
    setActiveTab('orders');
    Alert.alert(
      'Customer Order Booked!',
      `Order #${newOrder.orderNumber} recorded! Margin ${formatCurrency(newOrder.profitAmount)} added to Upcoming Margin (unlocks after delivery & 7-day return window).`
    );
  };

  const handleUpdateOrderStatus = async (
    order: ResellerOrder,
    nextStatus: ResellerOrderStatus
  ) => {
    const res = await advanceResellerOrderStatus(order.id, nextStatus);
    if (!res.ok || !res.order) {
      Alert.alert('Update Failed', res.error || 'Could not update status.');
      return;
    }

    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            reseller: res.reseller || prev.reseller,
            orders: prev.orders.map((o) =>
              o.id === order.id ? res.order! : o
            ),
          }
        : prev
    );
  };

  const handleReleaseMargin = async (order: ResellerOrder) => {
    const res = await releaseResellerOrderMargin(order.id);
    if (!res.ok || !res.order) {
      Alert.alert('Cannot Unlock', res.error || 'Could not unlock margin.');
      return;
    }

    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            reseller: res.reseller || prev.reseller,
            orders: prev.orders.map((o) =>
              o.id === order.id ? res.order! : o
            ),
          }
        : prev
    );
    if (res.reseller) {
      setPayoutAmountText(String(res.reseller.pendingPayout || ''));
    }
    Alert.alert(
      'Margin Unlocked!',
      `${formatCurrency(order.profitAmount)} moved to your Withdrawable Balance.`
    );
  };

  const handleSaveBankDetails = async () => {
    setBankMsg('');
    setSavingBank(true);
    const res = await saveResellerBankDetails({
      upiId: payoutUpi.trim(),
      bankAccountName: bankHolder.trim(),
      bankAccountNumber: bankAccount.trim(),
      ifscCode: bankIfsc.trim().toUpperCase(),
    });
    setSavingBank(false);

    if (!res.ok || !res.reseller) {
      setBankMsg(res.error || 'Could not save bank/UPI details.');
      return;
    }

    setDashboard((prev) =>
      prev ? { ...prev, reseller: res.reseller! } : prev
    );
    setBankMsg('Saved! Bank & UPI details are verified for payouts.');
  };

  const handleRequestPayout = async () => {
    setPayoutError('');
    const amount = Math.round(Number(payoutAmountText || 0));
    setPayoutSubmitting(true);
    const res = await requestResellerPayout({
      payoutMethod,
      upiId: payoutUpi.trim(),
      bankAccountNumber: bankAccount.trim(),
      ifscCode: bankIfsc.trim().toUpperCase(),
      amount,
    });
    setPayoutSubmitting(false);

    if (!res.ok || !res.payout) {
      setPayoutError(res.error || 'Could not submit payout request.');
      return;
    }

    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            reseller: res.reseller || prev.reseller,
            payouts: [res.payout!, ...prev.payouts],
          }
        : prev
    );
    setPayoutAmountText(String(res.reseller?.pendingPayout || ''));
    Alert.alert(
      'Payout Submitted',
      `Withdrawal #${res.payout.payoutNumber} (${formatCurrency(res.payout.amount)}) to ${res.payout.destination} is processing.`
    );
  };

  const handleShareReferral = async () => {
    if (!dashboard?.reseller) return;
    try {
      await Share.share({
        message: `Join Ruhani Souq Reseller Partner Program using my Referral Code: ${dashboard.reseller.referralCode} and earn margin on every Sunnah & Herbal Wellness order!`,
      });
    } catch {
      // Cancelled
    }
  };

  if (loading) {
    return <Loader message="Loading Reseller Panel..." />;
  }

  const reseller = dashboard?.reseller;
  const catalog = dashboard?.catalog || [];
  const orders = dashboard?.orders || [];
  const payouts = dashboard?.payouts || [];

  const filteredOrders = orders.filter((order) => {
    if (orderFilter === 'active') {
      return (
        order.status === 'Confirmed' ||
        order.status === 'Packed' ||
        order.status === 'Shipped'
      );
    }
    if (orderFilter === 'delivered') return order.status === 'Delivered';
    if (orderFilter === 'closed') {
      return order.status === 'Cancelled' || order.status === 'Returned';
    }
    return true;
  });

  return (
    <View style={styles.root}>
      <Header
        title="Reseller Panel"
        subtitle={
          reseller
            ? `${reseller.businessName} • ${reseller.referralCode}`
            : 'Meesho-Style Social Reselling'
        }
        onBack={() => router.back()}
        rightAction={
          reseller ? (
            <Pressable
              onPress={() => setEditingProfile((v) => !v)}
              hitSlop={8}
              style={styles.headerBtn}
              accessibilityRole="button"
              accessibilityLabel="Edit reseller profile"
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
        {!reseller || editingProfile ? (
          <ResellerSetupCard
            initialProfile={reseller}
            defaultName={user?.fullName || ''}
            defaultPhone={user?.phone || ''}
            onSaved={handleProfileSaved}
            onCancel={reseller ? () => setEditingProfile(false) : undefined}
          />
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabBar}
            >
              {(
                [
                  { id: 'overview', label: 'Home' },
                  { id: 'catalog', label: 'Share Catalog' },
                  { id: 'orders', label: `Orders (${orders.length})` },
                  { id: 'payouts', label: 'Bank & Pay' },
                  { id: 'refer', label: 'Refer & Earn' },
                ] as { id: ResellerTab; label: string }[]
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
            </ScrollView>

            {activeTab === 'overview' ? (
              <View style={styles.sectionStack}>
                <View style={styles.partnerBanner}>
                  <View style={styles.partnerLeft}>
                    <View style={styles.activeRow}>
                      <View style={styles.activeDot} />
                      <Text style={styles.activeText}>
                        MEESHO-STYLE RESELLER PARTNER
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.partnerName,
                        { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
                      ]}
                    >
                      {reseller.businessName}
                    </Text>
                    <Text style={styles.partnerMeta}>
                      Code: {reseller.referralCode} • Margin:{' '}
                      {reseller.defaultMarginPercent}%
                    </Text>
                  </View>
                  <Pressable
                    onPress={handleShareReferral}
                    style={styles.shareCodeBtn}
                  >
                    <Ionicons
                      name="share-social-outline"
                      size={18}
                      color={Colors.secondary}
                    />
                    <Text style={styles.shareCodeText}>Refer</Text>
                  </Pressable>
                </View>

                <View style={styles.kpiGrid}>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>Withdrawable Balance</Text>
                    <Text style={styles.kpiValueProfit}>
                      {formatCurrency(reseller.pendingPayout)}
                    </Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>7-Day Return Lock</Text>
                    <Text style={styles.kpiValueAmber}>
                      {formatCurrency(reseller.returnLockedMargin)}
                    </Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>Upcoming (In Transit)</Text>
                    <Text style={styles.kpiValue}>
                      {formatCurrency(reseller.upcomingMargin)}
                    </Text>
                  </View>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>Paid Out Total</Text>
                    <Text style={styles.kpiValue}>
                      {formatCurrency(reseller.paidOutAmount)}
                    </Text>
                  </View>
                </View>

                <Button
                  label="+ New Customer Order"
                  icon="add-circle-outline"
                  onPress={() => {
                    setPreselectedProductId(null);
                    setOrderModalVisible(true);
                  }}
                />

                <View style={styles.quickActionRow}>
                  <Pressable
                    onPress={() => setActiveTab('catalog')}
                    style={styles.quickActionCard}
                  >
                    <Ionicons
                      name="logo-whatsapp"
                      size={22}
                      color={Colors.primary}
                    />
                    <Text style={styles.quickActionLabel}>
                      Share &amp; Earn
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setActiveTab('payouts')}
                    style={styles.quickActionCard}
                  >
                    <Ionicons
                      name="business-outline"
                      size={22}
                      color={Colors.primary}
                    />
                    <Text style={styles.quickActionLabel}>
                      Bank &amp; UPI
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {activeTab === 'catalog' ? (
              <View style={styles.sectionStack}>
                <View style={styles.infoBanner}>
                  <Ionicons
                    name="shield-checkmark"
                    size={16}
                    color={Colors.primary}
                  />
                  <Text style={styles.infoBannerText}>
                    White-Label Sharing: Tap &ldquo;Share &amp; Earn&rdquo; to set
                    your margin &amp; send on WhatsApp without revealing supplier
                    cost!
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
                              Supplier Price:{' '}
                              {formatCurrency(item.wholesalePrice)}
                            </Text>
                            <Text style={styles.mrpText}>
                              MRP: {formatCurrency(item.suggestedPrice)}
                            </Text>
                          </View>
                          <View style={styles.profitPill}>
                            <Text style={styles.profitPillText}>
                              Suggested Margin: +
                              {formatCurrency(item.suggestedProfit)}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <View style={styles.catalogActions}>
                        <Pressable
                          onPress={() => setShareItem(item)}
                          style={styles.shareItemBtn}
                        >
                          <Ionicons
                            name="logo-whatsapp"
                            size={16}
                            color={Colors.primary}
                          />
                          <Text style={styles.shareItemText}>
                            Share &amp; Earn
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => {
                            setPreselectedProductId(item.id);
                            setOrderModalVisible(true);
                          }}
                          style={styles.orderItemBtn}
                        >
                          <Ionicons
                            name="bag-add-outline"
                            size={16}
                            color={Colors.surface}
                          />
                          <Text style={styles.orderItemText}>
                            Order Now
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}

            {activeTab === 'orders' ? (
              <View style={styles.sectionStack}>
                <Button
                  label="+ New Customer Order"
                  icon="add-circle-outline"
                  onPress={() => {
                    setPreselectedProductId(null);
                    setOrderModalVisible(true);
                  }}
                />

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterRow}
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'active', label: 'In Transit' },
                      { id: 'delivered', label: 'Delivered' },
                      { id: 'closed', label: 'Returned/Cancelled' },
                    ] as { id: OrderFilter; label: string }[]
                  ).map((f) => {
                    const active = orderFilter === f.id;
                    return (
                      <Pressable
                        key={f.id}
                        onPress={() => setOrderFilter(f.id)}
                        style={[
                          styles.filterChip,
                          active && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            active && styles.filterChipTextActive,
                          ]}
                        >
                          {f.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {filteredOrders.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Ionicons
                      name="cube-outline"
                      size={36}
                      color={Colors.sage}
                    />
                    <Text style={styles.emptyTitle}>No orders in this tab</Text>
                    <Text style={styles.emptySub}>
                      Place a customer order (or toggle &ldquo;Reselling this
                      order? Yes&rdquo; at Cart Payment) to track margins and
                      invoices here.
                    </Text>
                  </View>
                ) : (
                  filteredOrders.map((order) => {
                    const nextStep = NEXT_FULFILLMENT[order.status];
                    const canCancel =
                      order.status === 'Confirmed' ||
                      order.status === 'Packed' ||
                      order.status === 'Shipped';
                    const inReturnWindow =
                      order.status === 'Delivered' &&
                      order.payoutStatus === 'In Return Window';

                    return (
                      <View key={order.id} style={styles.orderCard}>
                        <View style={styles.orderHeader}>
                          <Text style={styles.orderNum}>
                            #{order.orderNumber}
                          </Text>
                          <View
                            style={[
                              styles.orderStatusPill,
                              (order.status === 'Cancelled' ||
                                order.status === 'Returned') &&
                                styles.forfeitedPill,
                            ]}
                          >
                            <Text
                              style={[
                                styles.orderStatusText,
                                (order.status === 'Cancelled' ||
                                  order.status === 'Returned') && {
                                  color: Colors.error,
                                },
                              ]}
                            >
                              {order.status}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.customerName}>
                          {order.customerName} • {order.customerPhone}
                        </Text>
                        <Text style={styles.orderMeta}>
                          Sold as: {order.senderName || reseller.businessName}
                        </Text>
                        <Text style={styles.orderMeta}>
                          {order.shippingAddress}
                        </Text>
                        <Text style={styles.orderMeta}>
                          {order.paymentMethod} •{' '}
                          {formatShortDate(order.createdAt)}
                        </Text>

                        <View style={styles.divider} />

                        {order.items.map((it) => (
                          <View key={it.productId} style={styles.lineRow}>
                            <Text style={styles.lineTitle}>
                              {it.title} x{it.quantity}
                            </Text>
                            <Text style={styles.linePrice}>
                              {formatCurrency(it.sellingPrice * it.quantity)}
                            </Text>
                          </View>
                        ))}

                        <View style={styles.divider} />

                        <View style={styles.orderBottom}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.orderTotalLabel}>
                              Customer Total:{' '}
                              {formatCurrency(order.customerTotal)}
                            </Text>
                            <Text
                              style={[
                                styles.orderProfitText,
                                order.payoutStatus === 'Forfeited' && {
                                  color: Colors.error,
                                },
                              ]}
                            >
                              Margin:{' '}
                              {order.payoutStatus === 'Forfeited'
                                ? '₹0 (Forfeited)'
                                : `+${formatCurrency(order.profitAmount)}`}{' '}
                              • {order.payoutStatus}
                            </Text>
                            {inReturnWindow && order.returnWindowEndsAt ? (
                              <Text style={styles.returnHint}>
                                7-day return lock until{' '}
                                {formatShortDate(order.returnWindowEndsAt)}
                              </Text>
                            ) : null}
                          </View>

                          <Pressable
                            onPress={() => setInvoiceOrder(order)}
                            style={styles.invoiceBtn}
                          >
                            <Ionicons
                              name="document-text-outline"
                              size={14}
                              color={Colors.secondary}
                            />
                            <Text style={styles.invoiceBtnText}>Invoice</Text>
                          </Pressable>
                        </View>

                        <View style={styles.orderActionWrap}>
                          {nextStep ? (
                            <Pressable
                              onPress={() =>
                                handleUpdateOrderStatus(order, nextStep)
                              }
                              style={styles.advanceBtn}
                            >
                              <Text style={styles.advanceBtnText}>
                                Mark {nextStep}
                              </Text>
                            </Pressable>
                          ) : null}

                          {inReturnWindow ? (
                            <Pressable
                              onPress={() => handleReleaseMargin(order)}
                              style={styles.unlockBtn}
                            >
                              <Text style={styles.unlockBtnText}>
                                Complete 7-Day Window &amp; Unlock Margin
                              </Text>
                            </Pressable>
                          ) : null}

                          {canCancel ? (
                            <Pressable
                              onPress={() =>
                                handleUpdateOrderStatus(order, 'Cancelled')
                              }
                              style={styles.cancelOrderBtn}
                            >
                              <Text style={styles.cancelOrderText}>Cancel</Text>
                            </Pressable>
                          ) : null}

                          {inReturnWindow ? (
                            <Pressable
                              onPress={() =>
                                handleUpdateOrderStatus(order, 'Returned')
                              }
                              style={styles.cancelOrderBtn}
                            >
                              <Text style={styles.cancelOrderText}>
                                Customer Returned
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

            {activeTab === 'payouts' ? (
              <View style={styles.sectionStack}>
                <View style={styles.walletCard}>
                  <Text style={styles.walletLabel}>
                    Withdrawable Balance (Unlocked Margin)
                  </Text>
                  <Text style={styles.walletBalance}>
                    {formatCurrency(reseller.pendingPayout)}
                  </Text>
                  <Text style={styles.walletMeta}>
                    In 7-Day Return Lock:{' '}
                    {formatCurrency(reseller.returnLockedMargin)} • Upcoming:{' '}
                    {formatCurrency(reseller.upcomingMargin)}
                  </Text>
                </View>

                <View style={styles.payoutFormCard}>
                  <Text
                    style={[
                      styles.sectionTitle,
                      { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
                    ]}
                  >
                    My Bank &amp; UPI Payout Details
                  </Text>
                  <TextInput
                    value={payoutUpi}
                    onChangeText={setPayoutUpi}
                    placeholder="UPI ID (e.g. yourname@okicici)"
                    placeholderTextColor={Colors.textMuted}
                    autoCapitalize="none"
                    style={styles.input}
                  />
                  <TextInput
                    value={bankHolder}
                    onChangeText={setBankHolder}
                    placeholder="Bank Account Holder Name"
                    placeholderTextColor={Colors.textMuted}
                    style={styles.input}
                  />
                  <TextInput
                    value={bankAccount}
                    onChangeText={(t) =>
                      setBankAccount(t.replace(/[^0-9]/g, ''))
                    }
                    placeholder="Bank Account Number"
                    placeholderTextColor={Colors.textMuted}
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                  <TextInput
                    value={bankIfsc}
                    onChangeText={setBankIfsc}
                    placeholder="IFSC Code (e.g. SBIN0001234)"
                    placeholderTextColor={Colors.textMuted}
                    autoCapitalize="characters"
                    style={styles.input}
                  />
                  {bankMsg ? (
                    <Text
                      style={[
                        styles.infoMsg,
                        bankMsg.startsWith('Saved!') && {
                          color: Colors.primary,
                        },
                      ]}
                    >
                      {bankMsg}
                    </Text>
                  ) : null}
                  <Button
                    label="Save Bank & UPI Details"
                    variant="outline"
                    loading={savingBank}
                    onPress={handleSaveBankDetails}
                  />
                </View>

                <View style={styles.payoutFormCard}>
                  <Text
                    style={[
                      styles.sectionTitle,
                      { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
                    ]}
                  >
                    Withdraw Margin Earnings
                  </Text>

                  <View style={styles.methodRow}>
                    {(['UPI', 'Bank Transfer'] as const).map((m) => {
                      const active = payoutMethod === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => setPayoutMethod(m)}
                          style={[
                            styles.methodPill,
                            active && styles.methodPillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.methodText,
                              active && styles.methodTextActive,
                            ]}
                          >
                            {m}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <TextInput
                    value={payoutAmountText}
                    onChangeText={(t) =>
                      setPayoutAmountText(t.replace(/[^0-9]/g, ''))
                    }
                    placeholder="Withdrawal Amount in ₹"
                    placeholderTextColor={Colors.textMuted}
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                  {payoutError ? (
                    <Text style={styles.errorText}>{payoutError}</Text>
                  ) : null}
                  <Button
                    label={`Withdraw via ${payoutMethod}`}
                    icon="wallet-outline"
                    loading={payoutSubmitting}
                    onPress={handleRequestPayout}
                  />
                </View>

                <View style={styles.payoutHistory}>
                  <Text
                    style={[
                      styles.sectionTitle,
                      { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
                    ]}
                  >
                    Payout History ({payouts.length})
                  </Text>
                  {payouts.length === 0 ? (
                    <Text style={styles.emptySub}>
                      No withdrawals yet. Margins unlock after order delivery
                      and the 7-day return window.
                    </Text>
                  ) : (
                    payouts.map((p) => (
                      <View key={p.id} style={styles.payoutRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.payoutNum}>
                            #{p.payoutNumber} • {p.payoutMethod}
                          </Text>
                          <Text style={styles.orderMeta}>
                            {p.destination || p.upiId} •{' '}
                            {formatShortDate(p.createdAt)} • {p.status}
                          </Text>
                        </View>
                        <Text style={styles.payoutAmt}>
                          {formatCurrency(p.amount)}
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              </View>
            ) : null}

            {activeTab === 'refer' ? (
              <View style={styles.sectionStack}>
                <View style={styles.referCard}>
                  <Ionicons name="gift" size={34} color={Colors.goldWarm} />
                  <Text
                    style={[
                      styles.referTitle,
                      { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
                    ]}
                  >
                    Refer Friends &amp; Grow Together
                  </Text>
                  <Text style={styles.referSub}>
                    Share your Partner Code with new resellers so they can start
                    selling Ruhani Souq Talbina, Hair Oil, Shampoo &amp; Sunnah
                    products with 15% wholesale margin.
                  </Text>
                  <View style={styles.codeBox}>
                    <Text style={styles.codeLabel}>YOUR PARTNER CODE</Text>
                    <Text style={styles.codeValue}>
                      {reseller.referralCode}
                    </Text>
                  </View>
                  <View style={{ width: '100%' }}>
                    <Button
                      label="Share Referral Code on WhatsApp"
                      icon="logo-whatsapp"
                      onPress={handleShareReferral}
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </>
        )}
      </ResponsiveScrollView>

      {orderModalVisible ? (
        <ResellerOrderModal
          visible={orderModalVisible}
          catalog={catalog}
          defaultMarginPercent={reseller?.defaultMarginPercent ?? 20}
          initialProductId={preselectedProductId}
          onClose={() => {
            setOrderModalVisible(false);
            setPreselectedProductId(null);
          }}
          onCreated={handleOrderCreated}
        />
      ) : null}

      {shareItem && reseller ? (
        <ResellerShareModal
          visible={Boolean(shareItem)}
          item={shareItem}
          businessName={reseller.businessName}
          onClose={() => setShareItem(null)}
          onOrderNow={(productId) => {
            setPreselectedProductId(productId);
            setOrderModalVisible(true);
          }}
        />
      ) : null}

      {invoiceOrder && reseller ? (
        <ResellerInvoiceModal
          visible={Boolean(invoiceOrder)}
          order={invoiceOrder}
          businessName={reseller.businessName}
          businessPhone={reseller.phone}
          onClose={() => setInvoiceOrder(null)}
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
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 6,
  },
  tabPill: {
    paddingHorizontal: 14,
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
  partnerBanner: {
    backgroundColor: Colors.secondary,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  partnerLeft: {
    flex: 1,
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
  partnerName: {
    color: Colors.surface,
    fontSize: 20,
  },
  partnerMeta: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12.5,
  },
  shareCodeBtn: {
    backgroundColor: Colors.goldWarm,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: 'center',
    gap: 2,
  },
  shareCodeText: {
    color: Colors.secondary,
    fontSize: 11.5,
    fontWeight: '700',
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
  kpiValueAmber: {
    color: '#B45309',
    fontSize: 19,
    fontWeight: '800',
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickActionCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    gap: 6,
  },
  quickActionLabel: {
    color: Colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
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
  catalogActions: {
    flexDirection: 'row',
    gap: 8,
  },
  shareItemBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    backgroundColor: Colors.mintSurface,
    borderRadius: 10,
    paddingVertical: 9,
  },
  shareItemText: {
    color: Colors.primary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  orderItemBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 9,
  },
  orderItemText: {
    color: Colors.surface,
    fontSize: 12.5,
    fontWeight: '700',
  },
  filterRow: {
    gap: 8,
  },
  filterChip: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  filterChipActive: {
    backgroundColor: Colors.secondary,
    borderColor: Colors.secondary,
  },
  filterChipText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: Colors.surface,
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
  forfeitedPill: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  orderStatusText: {
    color: Colors.primary,
    fontSize: 11.5,
    fontWeight: '700',
  },
  customerName: {
    color: Colors.textPrimary,
    fontSize: 13.5,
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
  returnHint: {
    color: '#B45309',
    fontSize: 11.5,
    marginTop: 2,
  },
  invoiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: Colors.goldWarm,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  invoiceBtnText: {
    color: Colors.secondary,
    fontSize: 12,
    fontWeight: '700',
  },
  orderActionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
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
  unlockBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  unlockBtnText: {
    color: Colors.surface,
    fontSize: 12,
    fontWeight: '700',
  },
  cancelOrderBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  cancelOrderText: {
    color: Colors.error,
    fontSize: 12,
    fontWeight: '700',
  },
  walletCard: {
    backgroundColor: Colors.secondary,
    borderRadius: 18,
    padding: 18,
    gap: 4,
  },
  walletLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  walletBalance: {
    color: Colors.goldWarm,
    fontSize: 28,
    fontWeight: '800',
  },
  walletMeta: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    marginTop: 4,
  },
  payoutFormCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
  },
  sectionTitle: {
    color: Colors.textPrimary,
    fontSize: 17,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    backgroundColor: Colors.background,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: Colors.textPrimary,
    fontSize: 14,
  },
  infoMsg: {
    color: Colors.error,
    fontSize: 13,
    fontWeight: '600',
  },
  methodRow: {
    flexDirection: 'row',
    gap: 8,
  },
  methodPill: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  methodPillActive: {
    backgroundColor: Colors.mintSurface,
    borderColor: Colors.primary,
  },
  methodText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  methodTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    fontWeight: '600',
  },
  payoutHistory: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
  },
  payoutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  payoutNum: {
    color: Colors.textPrimary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  payoutAmt: {
    color: Colors.primary,
    fontSize: 15,
    fontWeight: '800',
  },
  referCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 12,
  },
  referTitle: {
    color: Colors.textPrimary,
    fontSize: 21,
    textAlign: 'center',
  },
  referSub: {
    color: Colors.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  codeBox: {
    width: '100%',
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 4,
  },
  codeLabel: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  codeValue: {
    color: Colors.secondary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
});
