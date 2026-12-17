import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import {
  GoKwikCheckoutModal,
  GoKwikSuccessPayload,
} from '@/components/common/GoKwikCheckoutModal';
import { Header } from '@/components/common/Header';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { useAppFonts } from '@/context/FontContext';
import { useCartSummary } from '@/features/cart/hooks/useCartSummary';
import { placeOrder } from '@/features/orders/orderService';
import {
  createGoKwikOrder,
  GoKwikSession,
  verifyGoKwikPaymentAndCreateOrder,
} from '@/features/orders/paymentService';
import {
  createResellerCustomerOrder,
  fetchResellerDashboard,
  saveResellerProfile,
} from '@/features/reseller/resellerService';
import { useCart } from '@/store/CartContext';
import { useCustomerPrefs } from '@/store/CustomerPrefsContext';
import { formatCurrency } from '@/utils/helpers';

type PaymentChoice = 'gokwik' | 'cod';

export default function PaymentScreen() {
  const fontsLoaded = useAppFonts();
  const { user } = useAuth();
  const { clearCart } = useCart();
  const { defaultAddress } = useCustomerPrefs();
  const { items, itemCount, subtotal, shipping, total } = useCartSummary();

  const [selectedChoice, setSelectedChoice] = useState<PaymentChoice>('gokwik');
  const [processing, setProcessing] = useState(false);
  const [checkoutSession, setCheckoutSession] = useState<GoKwikSession | null>(
    null
  );
  const [checkoutVisible, setCheckoutVisible] = useState(false);

  // Meesho-style "Reselling the Order?" checkout state
  const [isReselling, setIsReselling] = useState(false);
  const [customerCollectText, setCustomerCollectText] = useState('');
  const [resellCustomerName, setResellCustomerName] = useState('');
  const [resellCustomerPhone, setResellCustomerPhone] = useState('');
  const [resellSenderName, setResellSenderName] = useState('');

  const resellerWholesaleTotal = items.reduce((sum, item) => {
    const unitWholesale = Math.max(1, Math.round(item.product.price * 0.85));
    return sum + unitWholesale * item.quantity;
  }, 0);
  const effectiveCollectAmount = Number(customerCollectText || subtotal);
  const estimatedResellMargin = effectiveCollectAmount - resellerWholesaleTotal;

  const shippingAddressText = defaultAddress
    ? `${defaultAddress.fullName}, ${defaultAddress.street}, ${defaultAddress.city} - ${defaultAddress.pincode} (${defaultAddress.phone})`
    : user
      ? `${user.fullName} • ${user.phone}`
      : 'Standard Delivery';

  const submitAsResellerOrder = async (
    paymentMode: 'Cash on Delivery (Customer)' | 'Online Prepaid'
  ): Promise<boolean> => {
    if (effectiveCollectAmount < resellerWholesaleTotal) {
      Alert.alert(
        'Invalid Customer Price',
        `Customer total must be at least wholesale cost (${formatCurrency(resellerWholesaleTotal)}).`
      );
      return false;
    }

    const dash = await fetchResellerDashboard();
    let businessName =
      resellSenderName.trim() ||
      dash.data?.reseller?.businessName ||
      `${user?.fullName || 'Ruhani'} Store`;

    if (!dash.data?.registered) {
      const reg = await saveResellerProfile({
        businessName,
        phone: user?.phone || resellCustomerPhone.trim() || '9999999999',
        city: defaultAddress?.city || '',
        upiId: '',
        defaultMarginPercent: 20,
      });
      if (!reg.ok || !reg.reseller) {
        Alert.alert(
          'Reseller Setup Needed',
          reg.error || 'Could not activate reseller profile.'
        );
        return false;
      }
      businessName = reg.reseller.businessName;
    }

    // Distribute custom collect total proportionally across selected items
    const scale =
      subtotal > 0 ? effectiveCollectAmount / subtotal : 1;
    const mappedItems = items.map((item, idx) => {
      const unitWholesale = Math.max(1, Math.round(item.product.price * 0.85));
      const scaledUnit =
        idx === items.length - 1
          ? Math.max(
              unitWholesale,
              Math.round(
                (effectiveCollectAmount -
                  items
                    .slice(0, -1)
                    .reduce(
                      (s, prev) =>
                        s +
                        Math.max(
                          Math.max(1, Math.round(prev.product.price * 0.85)),
                          Math.round(prev.product.price * scale)
                        ) *
                          prev.quantity,
                      0
                    )) /
                  item.quantity
              )
            )
          : Math.max(unitWholesale, Math.round(item.product.price * scale));
      return {
        productId: item.product.id,
        quantity: item.quantity,
        sellingPrice: scaledUnit,
      };
    });

    const created = await createResellerCustomerOrder({
      customerName:
        resellCustomerName.trim() ||
        defaultAddress?.fullName ||
        user?.fullName ||
        'Customer',
      customerPhone:
        resellCustomerPhone.trim() || defaultAddress?.phone || user?.phone || '',
      shippingAddress: shippingAddressText,
      senderName: businessName,
      paymentMethod: paymentMode,
      items: mappedItems,
    });

    if (!created.ok || !created.order) {
      Alert.alert(
        'Reseller Order Failed',
        created.error || 'Could not create reseller order.'
      );
      return false;
    }

    clearCart();
    Alert.alert(
      'Reseller Order Placed!',
      `Order #${created.order.orderNumber} recorded in your Reseller Panel with ${formatCurrency(created.order.profitAmount)} margin!`,
      [{ text: 'View Reseller Panel', onPress: () => router.replace('/reseller') }]
    );
    return true;
  };

  const handlePayNow = async () => {
    if (!user) {
      router.replace('/(auth)/login');
      return;
    }

    if (items.length === 0) {
      Alert.alert('Cart Empty', 'Please add products before completing payment.', [
        { text: 'OK', onPress: () => router.replace('/(tabs)/home') },
      ]);
      return;
    }

    if (isReselling && selectedChoice === 'cod') {
      setProcessing(true);
      await submitAsResellerOrder('Cash on Delivery (Customer)');
      setProcessing(false);
      return;
    }

    if (isReselling && selectedChoice === 'gokwik') {
      if (effectiveCollectAmount < resellerWholesaleTotal) {
        Alert.alert(
          'Invalid Customer Price',
          `Customer total must be at least ${formatCurrency(resellerWholesaleTotal)}.`
        );
        return;
      }
    }

    if (selectedChoice === 'cod') {
      setProcessing(true);
      const res = await placeOrder({
        items,
        shippingAddress: shippingAddressText,
        paymentMethod: 'Cash on Delivery',
        paymentStatus: 'Pending (COD)',
      });
      setProcessing(false);

      if (!res.ok || !res.order) {
        Alert.alert('Order Failed', res.error || 'Could not place COD order.');
        return;
      }

      clearCart();
      router.replace(`/orders/${res.order.id}?justPlaced=1`);
      return;
    }

    setProcessing(true);
    const created = await createGoKwikOrder(items);
    setProcessing(false);

    if (!created.ok || !created.session) {
      Alert.alert(
        'Gateway Error',
        created.error || 'Unable to start GoKwik checkout.'
      );
      return;
    }

    setCheckoutSession(created.session);
    setCheckoutVisible(true);
  };

  const handleGoKwikSuccess = async (payload: GoKwikSuccessPayload) => {
    setCheckoutVisible(false);
    setProcessing(true);

    if (isReselling) {
      await submitAsResellerOrder('Online Prepaid');
      setProcessing(false);
      setCheckoutSession(null);
      return;
    }

    const verified = await verifyGoKwikPaymentAndCreateOrder({
      checkoutId: payload.checkoutId,
      gokwikPaymentId: payload.gokwikPaymentId,
      signature: payload.signature,
      items,
      shippingAddress: shippingAddressText,
      paymentMethodLabel: payload.methodLabel || 'GoKwik Checkout',
    });

    setProcessing(false);
    setCheckoutSession(null);

    if (!verified.ok || !verified.order) {
      Alert.alert(
        'Verification Error',
        verified.error || 'GoKwik payment could not be verified.'
      );
      return;
    }

    clearCart();
    router.replace(`/orders/${verified.order.id}?justPlaced=1`);
  };

  const ctaLabel = isReselling
    ? selectedChoice === 'cod'
      ? `Confirm Resell COD (Collect ${formatCurrency(effectiveCollectAmount)})`
      : `Pay Wholesale & Resell (${formatCurrency(total)})`
    : selectedChoice === 'cod'
      ? `Confirm COD Order (${formatCurrency(total)})`
      : `Pay ${formatCurrency(total)} via GoKwik`;

  return (
    <View style={styles.root}>
      <Header
        title="Payment"
        subtitle="GoKwik KwikPay & COD checkout"
        onBack={() => router.back()}
      />

      <ResponsiveScrollView
        keyboardAware
        contentContainerStyle={styles.content}
      >
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeaderRow}>
            <Text
              style={[
                styles.sectionTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
              ]}
            >
              Order Summary ({itemCount} {itemCount === 1 ? 'item' : 'items'})
            </Text>
            <Pressable onPress={() => router.push('/addresses')} hitSlop={8}>
              <Text
                style={[
                  styles.changeLink,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                ]}
              >
                {defaultAddress ? 'Change Address' : 'Add Address'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.addressLineRow}>
            <Ionicons name="location-outline" size={16} color={Colors.primary} />
            <Text
              numberOfLines={2}
              style={[
                styles.addressLineText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
              ]}
            >
              {shippingAddressText}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.amountRow}>
            <Text style={styles.amountLabel}>Subtotal</Text>
            <Text style={styles.amountValue}>{formatCurrency(subtotal)}</Text>
          </View>
          <View style={styles.amountRow}>
            <Text style={styles.amountLabel}>Shipping</Text>
            <Text style={styles.amountValue}>
              {shipping === 0 ? 'FREE' : formatCurrency(shipping)}
            </Text>
          </View>
          <View style={styles.amountRow}>
            <Text
              style={[
                styles.totalLabel,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              Total Payable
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
        </View>

        <View style={styles.resellCard}>
          <View style={styles.resellTopRow}>
            <View style={styles.resellTitleWrap}>
              <Text
                style={[
                  styles.resellHeading,
                  { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
                ]}
              >
                Reselling this Order?
              </Text>
              <Text style={styles.resellSub}>
                Meesho-style: add your margin &amp; send white-label bill to
                customer (any order amount).
              </Text>
            </View>
            <View style={styles.yesNoRow}>
              <Pressable
                onPress={() => setIsReselling(false)}
                style={[
                  styles.yesNoPill,
                  !isReselling && styles.yesNoPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.yesNoText,
                    !isReselling && styles.yesNoTextActive,
                  ]}
                >
                  No
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setIsReselling(true);
                  if (!customerCollectText) {
                    setCustomerCollectText(
                      String(Math.max(subtotal, Math.round(subtotal * 1.15)))
                    );
                  }
                }}
                style={[
                  styles.yesNoPill,
                  isReselling && styles.yesNoPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.yesNoText,
                    isReselling && styles.yesNoTextActive,
                  ]}
                >
                  Yes
                </Text>
              </Pressable>
            </View>
          </View>

          {isReselling ? (
            <View style={styles.resellForm}>
              <View style={styles.resellCalcRow}>
                <Text style={styles.amountLabel}>
                  Reseller Wholesale Cost (15% Off)
                </Text>
                <Text style={styles.amountValue}>
                  {formatCurrency(resellerWholesaleTotal)}
                </Text>
              </View>

              <Text style={styles.resellInputLabel}>
                Cash to be Collected from Customer (₹) *
              </Text>
              <TextInput
                value={customerCollectText}
                onChangeText={(t) =>
                  setCustomerCollectText(t.replace(/[^0-9]/g, ''))
                }
                keyboardType="number-pad"
                placeholder={`Min ${resellerWholesaleTotal}`}
                placeholderTextColor={Colors.textMuted}
                style={styles.resellInput}
              />

              <View style={styles.resellMarginBadge}>
                <Text style={styles.resellMarginLabel}>Your Margin Earned</Text>
                <Text
                  style={[
                    styles.resellMarginVal,
                    estimatedResellMargin < 0 && { color: Colors.error },
                  ]}
                >
                  {estimatedResellMargin >= 0
                    ? `+${formatCurrency(estimatedResellMargin)}`
                    : formatCurrency(estimatedResellMargin)}
                </Text>
              </View>

              <TextInput
                value={resellCustomerName}
                onChangeText={setResellCustomerName}
                placeholder="Customer Full Name (for invoice)"
                placeholderTextColor={Colors.textMuted}
                style={styles.resellInput}
              />
              <TextInput
                value={resellCustomerPhone}
                onChangeText={setResellCustomerPhone}
                keyboardType="phone-pad"
                placeholder="Customer 10-digit Mobile"
                placeholderTextColor={Colors.textMuted}
                style={styles.resellInput}
              />
              <TextInput
                value={resellSenderName}
                onChangeText={setResellSenderName}
                placeholder="Sender / Store Name on Invoice (optional)"
                placeholderTextColor={Colors.textMuted}
                style={styles.resellInput}
              />

              <Text style={styles.resellReadyText}>
                Margin unlocks after delivery &amp; the 7-day return window.
              </Text>
            </View>
          ) : null}
        </View>

        <Text
          style={[
            styles.methodsHeading,
            { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
          ]}
        >
          Choose Payment Method
        </Text>

        <Pressable
          onPress={() => setSelectedChoice('gokwik')}
          style={[
            styles.optionCard,
            selectedChoice === 'gokwik' && styles.optionCardSelected,
          ]}
          accessibilityRole="radio"
          accessibilityState={{ selected: selectedChoice === 'gokwik' }}
        >
          <View style={styles.optionHeader}>
            <View style={styles.optionLeft}>
              <View
                style={[
                  styles.iconWrap,
                  selectedChoice === 'gokwik' && styles.iconWrapSelected,
                ]}
              >
                <Ionicons
                  name="flash-outline"
                  size={20}
                  color={
                    selectedChoice === 'gokwik'
                      ? Colors.surface
                      : Colors.primary
                  }
                />
              </View>

              <View style={styles.optionTextWrap}>
                <View style={styles.optionTitleRow}>
                  <Text
                    style={[
                      styles.optionTitle,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                    ]}
                  >
                    GoKwik Checkout (KwikPay)
                  </Text>
                  <View style={styles.recPill}>
                    <Text
                      style={[
                        styles.recText,
                        { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                      ]}
                    >
                      UPI • Card • NetBanking
                    </Text>
                  </View>
                </View>
                <Text
                  style={[
                    styles.optionSub,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                  ]}
                >
                  1-Tap KwikPay UPI, GPay, PhonePe, Cards &amp; NetBanking
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.radioOuter,
                selectedChoice === 'gokwik' && styles.radioOuterSelected,
              ]}
            >
              {selectedChoice === 'gokwik' ? (
                <View style={styles.radioInner} />
              ) : null}
            </View>
          </View>

          <View style={styles.readyPill}>
            <Ionicons
              name="checkmark-circle"
              size={15}
              color={Colors.primary}
            />
            <Text
              style={[
                styles.readyText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
              ]}
            >
              100% Secure GoKwik Checkout Ready
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => setSelectedChoice('cod')}
          style={[
            styles.optionCard,
            selectedChoice === 'cod' && styles.optionCardSelected,
          ]}
          accessibilityRole="radio"
          accessibilityState={{ selected: selectedChoice === 'cod' }}
        >
          <View style={styles.optionHeader}>
            <View style={styles.optionLeft}>
              <View
                style={[
                  styles.iconWrap,
                  selectedChoice === 'cod' && styles.iconWrapSelected,
                ]}
              >
                <Ionicons
                  name="cash-outline"
                  size={20}
                  color={
                    selectedChoice === 'cod' ? Colors.surface : Colors.primary
                  }
                />
              </View>

              <View style={styles.optionTextWrap}>
                <Text
                  style={[
                    styles.optionTitle,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                  ]}
                >
                  Cash on Delivery (COD)
                </Text>
                <Text
                  style={[
                    styles.optionSub,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                  ]}
                >
                  Pay with cash or UPI at your doorstep
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.radioOuter,
                selectedChoice === 'cod' && styles.radioOuterSelected,
              ]}
            >
              {selectedChoice === 'cod' ? (
                <View style={styles.radioInner} />
              ) : null}
            </View>
          </View>
        </Pressable>

        <Button
          label={ctaLabel}
          onPress={handlePayNow}
          loading={processing}
          icon={selectedChoice === 'cod' ? 'checkmark-circle' : 'lock-closed'}
        />
      </ResponsiveScrollView>

      <GoKwikCheckoutModal
        visible={checkoutVisible}
        session={checkoutSession}
        customer={{
          name: defaultAddress?.fullName || user?.fullName || '',
          email: user?.email || '',
          phone: defaultAddress?.phone || user?.phone || '',
        }}
        onSuccess={handleGoKwikSuccess}
        onDismiss={() => {
          setCheckoutVisible(false);
          setCheckoutSession(null);
        }}
        onFailure={(msg) => {
          setCheckoutVisible(false);
          setCheckoutSession(null);
          Alert.alert('Payment Failed', msg);
        }}
      />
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
    paddingBottom: 34,
    gap: 12,
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 8,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    color: Colors.textPrimary,
    fontSize: 16.5,
  },
  changeLink: {
    color: Colors.primary,
    fontSize: 12.5,
  },
  addressLineRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  addressLineText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
    marginVertical: 4,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  amountLabel: {
    color: Colors.textSecondary,
    fontSize: 13.5,
  },
  amountValue: {
    color: Colors.textPrimary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  totalLabel: {
    color: Colors.textPrimary,
    fontSize: 15.5,
  },
  totalValue: {
    color: Colors.secondary,
    fontSize: 17.5,
  },
  methodsHeading: {
    color: Colors.textPrimary,
    fontSize: 17.5,
    marginTop: 4,
  },
  optionCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
  },
  optionCardSelected: {
    borderColor: Colors.primary,
    borderWidth: 1.5,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  optionLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  optionTextWrap: {
    flex: 1,
    gap: 2,
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  optionTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
  },
  recPill: {
    backgroundColor: Colors.goldWarm,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  recText: {
    color: Colors.secondary,
    fontSize: 9.5,
  },
  optionSub: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: Colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  readyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
  },
  readyText: {
    flex: 1,
    color: Colors.primary,
    fontSize: 11.5,
  },
  resellCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    gap: 12,
  },
  resellTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  resellTitleWrap: {
    flex: 1,
    gap: 2,
  },
  resellHeading: {
    color: Colors.textPrimary,
    fontSize: 16.5,
  },
  resellSub: {
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  yesNoRow: {
    flexDirection: 'row',
    backgroundColor: Colors.background,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 4,
  },
  yesNoPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  yesNoPillActive: {
    backgroundColor: Colors.primary,
  },
  yesNoText: {
    color: Colors.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  yesNoTextActive: {
    color: Colors.surface,
  },
  resellForm: {
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  resellCalcRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resellInputLabel: {
    color: Colors.textPrimary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  resellInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 11,
    backgroundColor: Colors.background,
    paddingHorizontal: 11,
    paddingVertical: 9,
    color: Colors.textPrimary,
    fontSize: 13.5,
  },
  resellMarginBadge: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.mintSurface,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  resellMarginLabel: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  resellMarginVal: {
    color: Colors.primary,
    fontSize: 15.5,
    fontWeight: '800',
  },
  resellWarnText: {
    color: '#B45309',
    fontSize: 12,
    fontWeight: '700',
  },
  resellReadyText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
});
