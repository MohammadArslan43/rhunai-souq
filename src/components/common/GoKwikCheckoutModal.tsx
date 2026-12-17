import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAppFonts } from '@/context/FontContext';
import { GoKwikSession } from '@/features/orders/paymentService';

export interface GoKwikSuccessPayload {
  checkoutId: string;
  gokwikPaymentId: string;
  signature: string;
  methodLabel?: string;
}

interface GoKwikCheckoutModalProps {
  visible: boolean;
  session: GoKwikSession | null;
  customer: {
    name: string;
    email: string;
    phone: string;
  };
  onSuccess: (payload: GoKwikSuccessPayload) => void;
  onDismiss: () => void;
  onFailure: (message: string) => void;
}

const UPI_SCHEMES = ['upi://', 'tez://', 'phonepe://', 'paytmmp://', 'bhim://'];

function escapeHtmlValue(value: string): string {
  return JSON.stringify(value || '');
}

function buildTestGoKwikHtml(session: GoKwikSession, name: string): string {
  const safeName = (name || 'Customer').replace(/[<>&"]/g, '');
  return `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
    <style>
      * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
      body { margin: 0; background: #FAF8F5; color: #0D4008; padding: 18px; }
      .card { background: #FFFFFF; border-radius: 18px; padding: 18px; border: 1px solid rgba(13,64,8,0.1); box-shadow: 0 6px 18px rgba(13,64,8,0.06); }
      .brandRow { display: flex; justify-content: space-between; align-items: center; padding-bottom: 14px; border-bottom: 1px solid rgba(13,64,8,0.08); }
      .brandTitle { font-size: 18px; font-weight: 700; color: #0D4008; }
      .amt { font-size: 20px; font-weight: 800; color: #166B0E; }
      .sub { font-size: 12px; color: rgba(13,64,8,0.65); margin-top: 4px; }
      .badge { display: inline-block; background: #EAF5E8; color: #166B0E; font-size: 11px; font-weight: 700; padding: 4px 9px; border-radius: 99px; margin-top: 10px; border: 1px solid #D2E8B4; }
      .sectionTitle { font-size: 13px; font-weight: 700; margin: 16px 0 8px; }
      .opt { display: flex; align-items: center; justify-content: space-between; padding: 12px; border: 1.5px solid rgba(13,64,8,0.14); border-radius: 12px; margin-bottom: 8px; cursor: pointer; background: #fff; }
      .opt.active { border-color: #166B0E; background: #EAF5E8; }
      .optTitle { font-size: 14px; font-weight: 700; }
      .optDesc { font-size: 11.5px; color: rgba(13,64,8,0.62); margin-top: 2px; }
      .btn { width: 100%; border: none; border-radius: 14px; background: #166B0E; color: #FFFFFF; padding: 14px; font-size: 15px; font-weight: 700; margin-top: 12px; cursor: pointer; }
      .cancel { width: 100%; border: 1px solid rgba(13,64,8,0.2); border-radius: 14px; background: #fff; color: #0D4008; padding: 12px; font-size: 13.5px; font-weight: 600; margin-top: 8px; cursor: pointer; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="brandRow">
        <div>
          <div class="brandTitle">GoKwik KwikPay Checkout</div>
          <div class="sub">Customer: ${safeName}</div>
        </div>
        <div class="amt">&#8377;${session.amountRupees}</div>
      </div>
      <div class="badge">GOKWIK TEST CHECKOUT • NO REAL CHARGE</div>
      <div class="sectionTitle">Choose KwikPay Option</div>

      <div class="opt active" onclick="pick(this, 'GoKwik KwikPay (UPI)')">
        <div><div class="optTitle">KwikPay UPI (GPay / PhonePe / Paytm)</div><div class="optDesc">1-Tap fast UPI payment</div></div>
        <div>&#9679;</div>
      </div>
      <div class="opt" onclick="pick(this, 'GoKwik (Card)')">
        <div><div class="optTitle">Credit / Debit Card</div><div class="optDesc">Visa, Mastercard, RuPay</div></div>
        <div>&#9675;</div>
      </div>
      <div class="opt" onclick="pick(this, 'GoKwik (NetBanking & Wallet)')">
        <div><div class="optTitle">Net Banking &amp; Wallets</div><div class="optDesc">SBI, HDFC, ICICI, Axis</div></div>
        <div>&#9675;</div>
      </div>

      <button class="btn" onclick="completePayment()">Pay &#8377;${session.amountRupees} via GoKwik</button>
      <button class="cancel" onclick="cancelPayment()">Cancel Payment</button>
    </div>

    <script>
      var selectedMethod = 'GoKwik KwikPay (UPI)';
      function pick(el, label) {
        selectedMethod = label;
        var all = document.querySelectorAll('.opt');
        all.forEach(function (node) {
          node.classList.remove('active');
          node.lastElementChild.innerHTML = '&#9675;';
        });
        el.classList.add('active');
        el.lastElementChild.innerHTML = '&#9679;';
      }
      function postMsg(obj) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(obj));
        }
      }
      function completePayment() {
        postMsg({
          type: 'order-complete',
          payload: {
            checkoutId: ${escapeHtmlValue(session.checkoutId)},
            gokwikPaymentId: 'gk_pay_' + Date.now(),
            signature: 'gk_test_sig_' + Date.now(),
            methodLabel: selectedMethod
          }
        });
      }
      function cancelPayment() {
        postMsg({ type: 'dismiss' });
      }
    </script>
  </body>
</html>`;
}

export function GoKwikCheckoutModal({
  visible,
  session,
  customer,
  onSuccess,
  onDismiss,
  onFailure,
}: GoKwikCheckoutModalProps) {
  const fontsLoaded = useAppFonts();

  const liveCheckoutUrl = useMemo(() => {
    if (!session || session.mode !== 'live' || !session.checkoutUrl) return null;
    const sep = session.checkoutUrl.includes('?') ? '&' : '?';
    const qs = new URLSearchParams({
      mid: session.merchantId,
      checkout_id: session.checkoutId,
      phone: customer.phone || '',
      platform: 'react-native',
    }).toString();
    return `${session.checkoutUrl}${sep}${qs}`;
  }, [session, customer.phone]);

  const testHtml = useMemo(() => {
    if (!session || session.mode !== 'test') return '';
    return buildTestGoKwikHtml(session, customer.name);
  }, [session, customer.name]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      interface GoKwikEventData {
        checkoutId?: string;
        checkout_id?: string;
        gokwikPaymentId?: string;
        payment_id?: string;
        orderId?: string;
        signature?: string;
        methodLabel?: string;
      }
      const msg = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        event?: string;
        payload?: GoKwikEventData;
        data?: GoKwikEventData;
        message?: string;
      };

      const evtName = msg.type || msg.event;
      if (evtName === 'order-complete') {
        const p: GoKwikEventData = msg.payload || msg.data || {};
        onSuccess({
          checkoutId: p.checkoutId || p.checkout_id || session?.checkoutId || '',
          gokwikPaymentId: p.gokwikPaymentId || p.payment_id || p.orderId || `gk_${Date.now()}`,
          signature: p.signature || '',
          methodLabel: p.methodLabel || 'GoKwik Checkout',
        });
      } else if (evtName === 'payment-failure' || evtName === 'error') {
        onFailure(msg.message || 'GoKwik payment failed.');
      } else if (evtName === 'dismiss' || evtName === 'checkout-close') {
        onDismiss();
      }
    } catch {
      onFailure('Invalid response from GoKwik checkout.');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onDismiss}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Ionicons name="lock-closed" size={16} color={Colors.goldWarm} />
            <Text
              style={[
                styles.headerTitle,
                { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
              ]}
            >
              GoKwik Secure Checkout
            </Text>
          </View>
          <Pressable onPress={onDismiss} hitSlop={10} style={styles.closeBtn}>
            <Ionicons name="close" size={20} color={Colors.surface} />
          </Pressable>
        </View>

        {session ? (
          <WebView
            source={
              liveCheckoutUrl
                ? { uri: liveCheckoutUrl }
                : { html: testHtml, baseUrl: 'https://gokwik.co' }
            }
            originWhitelist={['*']}
            javaScriptEnabled
            domStorageEnabled
            startInLoadingState
            onMessage={handleMessage}
            onShouldStartLoadWithRequest={(req) => {
              const url = req.url || '';
              if (UPI_SCHEMES.some((scheme) => url.startsWith(scheme))) {
                Linking.openURL(url).catch(() => {});
                return false;
              }
              return true;
            }}
            renderLoading={() => (
              <View style={styles.loadingWrap}>
                <ActivityIndicator size="large" color={Colors.primary} />
              </View>
            )}
          />
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.secondary,
  },
  header: {
    backgroundColor: Colors.secondary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: Colors.surface,
    fontSize: 15,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingWrap: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
