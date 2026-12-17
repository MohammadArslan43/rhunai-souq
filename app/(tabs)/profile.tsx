import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { useAppFonts } from '@/context/FontContext';
import { useCustomerPrefs } from '@/store/CustomerPrefsContext';
import { getInitials } from '@/utils/helpers';

export default function ProfileScreen() {
  const fontsLoaded = useAppFonts();
  const { user, signOut } = useAuth();
  const { wishlistCount, addresses } = useCustomerPrefs();

  const handleSignOut = async () => {
    await signOut();
    router.replace('/(auth)/login');
  };

  return (
    <View style={styles.root}>
      <Header subtitle="Ruhani Souq Account" />

      <ResponsiveScrollView
        includeBottomInset={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text
              style={[
                styles.avatarText,
                { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
              ]}
            >
              {getInitials(user?.fullName)}
            </Text>
          </View>
          <Text
            style={[
              styles.name,
              { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
            ]}
          >
            {user?.fullName || 'Guest User'}
          </Text>
          <Text
            style={[
              styles.meta,
              { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
            ]}
          >
            {user?.email || 'Not signed in'}
          </Text>
          {user?.phone ? (
            <Text
              style={[
                styles.meta,
                { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
              ]}
            >
              {user.phone}
            </Text>
          ) : null}
        </View>

        <View style={styles.menuCard}>
          <Pressable
            onPress={() => router.push('/orders')}
            style={styles.menuRow}
            accessibilityRole="button"
          >
            <View style={styles.menuLeft}>
              <Ionicons name="receipt-outline" size={20} color={Colors.primary} />
              <Text
                style={[
                  styles.menuText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
                ]}
              >
                My Orders
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.sage} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/wishlist')}
            style={styles.menuRow}
            accessibilityRole="button"
          >
            <View style={styles.menuLeft}>
              <Ionicons name="heart-outline" size={20} color={Colors.primary} />
              <Text
                style={[
                  styles.menuText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
                ]}
              >
                My Wishlist
              </Text>
            </View>
            <View style={styles.menuRight}>
              {wishlistCount > 0 ? (
                <View style={styles.countPill}>
                  <Text
                    style={[
                      styles.countPillText,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                    ]}
                  >
                    {wishlistCount}
                  </Text>
                </View>
              ) : null}
              <Ionicons name="chevron-forward" size={18} color={Colors.sage} />
            </View>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/addresses')}
            style={styles.menuRow}
            accessibilityRole="button"
          >
            <View style={styles.menuLeft}>
              <Ionicons name="location-outline" size={20} color={Colors.primary} />
              <Text
                style={[
                  styles.menuText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
                ]}
              >
                Address
              </Text>
            </View>
            <View style={styles.menuRight}>
              {addresses.length > 0 ? (
                <View style={styles.countPill}>
                  <Text
                    style={[
                      styles.countPillText,
                      { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                    ]}
                  >
                    {addresses.length}
                  </Text>
                </View>
              ) : null}
              <Ionicons name="chevron-forward" size={18} color={Colors.sage} />
            </View>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/reseller')}
            style={styles.menuRow}
            accessibilityRole="button"
          >
            <View style={styles.menuLeft}>
              <Ionicons
                name="storefront-outline"
                size={20}
                color={Colors.primary}
              />
              <Text
                style={[
                  styles.menuText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
                ]}
              >
                Reseller Panel
              </Text>
            </View>
            <View style={styles.menuRight}>
              <View style={styles.countPill}>
                <Text
                  style={[
                    styles.countPillText,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                  ]}
                >
                  Partner
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.sage} />
            </View>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/distributor')}
            style={styles.menuRow}
            accessibilityRole="button"
          >
            <View style={styles.menuLeft}>
              <Ionicons
                name="business-outline"
                size={20}
                color={Colors.primary}
              />
              <Text
                style={[
                  styles.menuText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
                ]}
              >
                Distributor Panel
              </Text>
            </View>
            <View style={styles.menuRight}>
              <View style={styles.countPill}>
                <Text
                  style={[
                    styles.countPillText,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                  ]}
                >
                  Wholesale
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.sage} />
            </View>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/settings')}
            style={styles.menuRow}
            accessibilityRole="button"
          >
            <View style={styles.menuLeft}>
              <Ionicons name="settings-outline" size={20} color={Colors.primary} />
              <Text
                style={[
                  styles.menuText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold') },
                ]}
              >
                Account Settings
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.sage} />
          </Pressable>
        </View>

        <Button
          label="Sign Out"
          variant="outline"
          onPress={handleSignOut}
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
  profileCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 6,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.secondary,
    borderWidth: 2,
    borderColor: Colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  avatarText: {
    color: Colors.goldWarm,
    fontSize: 24,
  },
  name: {
    color: Colors.textPrimary,
    fontSize: 22,
  },
  meta: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  menuCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countPill: {
    backgroundColor: Colors.mintSurface,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
  },
  countPillText: {
    color: Colors.primary,
    fontSize: 11.5,
  },
  menuText: {
    color: Colors.textPrimary,
    fontSize: 15,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderSubtle,
  },
});
