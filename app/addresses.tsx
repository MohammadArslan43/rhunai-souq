import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { Input } from '@/components/common/Input';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { getFontFamily } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { useAppFonts } from '@/context/FontContext';
import { detectCurrentAddress } from '@/features/address/locationService';
import {
  AddressLabel,
  SavedAddress,
  useCustomerPrefs,
} from '@/store/CustomerPrefsContext';
import { isValidPhone } from '@/utils/validation';

const ADDRESS_LABELS: readonly AddressLabel[] = ['Home', 'Work', 'Other'];

export default function AddressesScreen() {
  const fontsLoaded = useAppFonts();
  const { user } = useAuth();
  const {
    loading: prefsLoading,
    addresses,
    addAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
  } = useCustomerPrefs();

  const [formOpen, setFormOpen] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState<AddressLabel>('Home');
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [locationEnabled, setLocationEnabled] = useState(false);
  const [locating, setLocating] = useState(false);
  const [detectedSummary, setDetectedSummary] = useState<string | null>(null);

  const showForm = formOpen ?? (!prefsLoading && addresses.length === 0);

  const resetForm = () => {
    setEditingId(null);
    setLabel('Home');
    setFullName(user?.fullName || '');
    setPhone(user?.phone || '');
    setStreet('');
    setCity('');
    setPincode('');
    setLocationEnabled(false);
    setDetectedSummary(null);
  };

  const runLocationAutoFill = async () => {
    setLocationEnabled(true);
    setLocating(true);
    const result = await detectCurrentAddress();
    setLocating(false);

    if (!result.ok) {
      setLocationEnabled(false);
      setDetectedSummary(null);
      if (result.reason === 'permission_denied') {
        Alert.alert('Location Permission Needed', result.error, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ]);
      } else {
        Alert.alert('Location Unavailable', result.error);
      }
      return;
    }

    setFullName((prev) => prev.trim() || user?.fullName || '');
    setPhone((prev) => prev.trim() || user?.phone || '');
    setStreet(result.address.street);
    setCity(result.address.city);
    setPincode(result.address.pincode);
    setDetectedSummary(result.address.formattedSummary);
    setFormOpen(true);
  };

  const handleLocationToggle = (nextValue: boolean) => {
    if (locating) return;
    if (nextValue) {
      runLocationAutoFill();
    } else {
      setLocationEnabled(false);
      setDetectedSummary(null);
      if (!editingId) {
        setStreet('');
        setCity('');
        setPincode('');
      }
    }
  };

  const openAddForm = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (addr: SavedAddress) => {
    setEditingId(addr.id);
    setLabel(addr.label);
    setFullName(addr.fullName);
    setPhone(addr.phone);
    setStreet(addr.street);
    setCity(addr.city);
    setPincode(addr.pincode);
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (fullName.trim().length < 2) {
      Alert.alert('Invalid Name', 'Please enter a valid recipient name.');
      return;
    }
    if (!isValidPhone(phone)) {
      Alert.alert('Invalid Phone', 'Please enter a valid mobile number.');
      return;
    }
    if (street.trim().length < 5) {
      Alert.alert(
        'Incomplete Address',
        'Please enter house no., street, or area details.'
      );
      return;
    }
    if (city.trim().length < 2) {
      Alert.alert('Missing City', 'Please enter your city and state.');
      return;
    }
    if (!/^\d{6}$/.test(pincode.trim())) {
      Alert.alert('Invalid Pincode', 'Please enter a valid 6-digit pincode.');
      return;
    }

    const payload = {
      label,
      fullName: fullName.trim(),
      phone: phone.trim(),
      street: street.trim(),
      city: city.trim(),
      pincode: pincode.trim(),
      isDefault: editingId ? undefined : addresses.length === 0,
    };

    setSaving(true);
    const res = editingId
      ? await updateAddress(editingId, payload)
      : await addAddress(payload);
    setSaving(false);

    if (!res.ok) {
      Alert.alert(
        'Could Not Save Address',
        res.error || 'Please check your connection and try again.'
      );
      return;
    }

    setFormOpen(false);
    resetForm();
  };

  const confirmDelete = (addr: SavedAddress) => {
    Alert.alert(
      'Remove Address',
      `Delete ${addr.label} address (${addr.street})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteAddress(addr.id);
            if (!res.ok) {
              Alert.alert(
                'Delete Failed',
                res.error || 'Could not remove address from backend.'
              );
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <Header
        title="My Addresses"
        subtitle="Manage delivery locations"
        onBack={() => router.back()}
      />

      <ResponsiveScrollView
        keyboardAware
        contentContainerStyle={styles.content}
      >
        <View style={styles.locationCard}>
          <View style={styles.locationRow}>
            <View style={styles.locationLeft}>
              <View
                style={[
                  styles.locationIconCircle,
                  locationEnabled && styles.locationIconCircleActive,
                ]}
              >
                {locating ? (
                  <ActivityIndicator size="small" color={Colors.primary} />
                ) : (
                  <Ionicons
                    name={locationEnabled ? 'locate' : 'location-outline'}
                    size={20}
                    color={locationEnabled ? Colors.surface : Colors.primary}
                  />
                )}
              </View>

              <View style={styles.locationTextWrap}>
                <Text
                  style={[
                    styles.locationTitle,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                  ]}
                >
                  Auto-Fill With Location
                </Text>
                <Text
                  style={[
                    styles.locationSub,
                    { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                  ]}
                >
                  {locating
                    ? 'Detecting street, city & pincode...'
                    : locationEnabled
                      ? 'Location ON • Details auto-filled'
                      : 'Turn ON to auto-fill address & pincode'}
                </Text>
              </View>
            </View>

            <View style={styles.switchWrap}>
              <Text
                style={[
                  styles.switchStateText,
                  locationEnabled && styles.switchStateTextOn,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                ]}
              >
                {locationEnabled ? 'ON' : 'OFF'}
              </Text>
              <Switch
                value={locationEnabled}
                onValueChange={handleLocationToggle}
                disabled={locating}
                trackColor={{
                  false: Colors.border,
                  true: Colors.mintBorder,
                }}
                thumbColor={locationEnabled ? Colors.primary : Colors.surface}
                accessibilityLabel="Turn location on or off"
              />
            </View>
          </View>

          {detectedSummary && locationEnabled ? (
            <View style={styles.detectedBox}>
              <Ionicons
                name="checkmark-circle"
                size={15}
                color={Colors.primary}
              />
              <Text
                numberOfLines={2}
                style={[
                  styles.detectedText,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
                ]}
              >
                {detectedSummary}
              </Text>
              <Pressable onPress={runLocationAutoFill} hitSlop={8}>
                <Ionicons name="refresh" size={16} color={Colors.primary} />
              </Pressable>
            </View>
          ) : null}
        </View>

        {!showForm ? (
          <Button
            label="Add New Address"
            icon="add-circle-outline"
            onPress={openAddForm}
          />
        ) : null}

        {showForm ? (
          <View style={styles.formCard}>
            <View style={styles.formHeaderRow}>
              <Text
                style={[
                  styles.formTitle,
                  { fontFamily: getFontFamily(fontsLoaded, 'serifBold') },
                ]}
              >
                {editingId ? 'Edit Address' : 'New Delivery Address'}
              </Text>
              {addresses.length > 0 ? (
                <Pressable onPress={() => setFormOpen(false)} hitSlop={8}>
                  <Ionicons name="close" size={22} color={Colors.textSecondary} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.labelRow}>
              {ADDRESS_LABELS.map((item) => {
                const active = label === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setLabel(item)}
                    style={[
                      styles.labelPill,
                      active && styles.labelPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.labelPillText,
                        active && styles.labelPillTextActive,
                        {
                          fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
                        },
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Input
              label="Full Name"
              icon="person-outline"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Recipient name"
            />

            <Input
              label="Mobile Number"
              icon="call-outline"
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 98765 43210"
              keyboardType="phone-pad"
            />

            <Input
              label="House / Street / Locality"
              icon="location-outline"
              value={street}
              onChangeText={setStreet}
              placeholder="House no., street, landmark"
            />

            <Input
              label="City & State"
              icon="business-outline"
              value={city}
              onChangeText={setCity}
              placeholder="e.g. Delhi, Uttar Pradesh"
            />

            <Input
              label="Pincode"
              icon="map-outline"
              value={pincode}
              onChangeText={setPincode}
              placeholder="6-digit pincode"
              keyboardType="number-pad"
              maxLength={6}
            />

            <Button
              label={editingId ? 'Update Address' : 'Save Address'}
              icon="checkmark"
              loading={saving}
              onPress={handleSave}
            />
          </View>
        ) : null}

        {addresses.length === 0 && !showForm ? (
          <View style={styles.emptyCard}>
            <Ionicons name="location-outline" size={38} color={Colors.sage} />
            <Text
              style={[
                styles.emptyText,
                { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
              ]}
            >
              No saved addresses yet. Add one for faster checkout.
            </Text>
          </View>
        ) : (
          addresses.map((addr) => (
            <View
              key={addr.id}
              style={[
                styles.addrCard,
                addr.isDefault && styles.addrCardDefault,
              ]}
            >
              <View style={styles.addrTopRow}>
                <View style={styles.addrTagRow}>
                  <View style={styles.typePill}>
                    <Ionicons
                      name={
                        addr.label === 'Home'
                          ? 'home-outline'
                          : addr.label === 'Work'
                            ? 'briefcase-outline'
                            : 'location-outline'
                      }
                      size={13}
                      color={Colors.primary}
                    />
                    <Text
                      style={[
                        styles.typeText,
                        { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                      ]}
                    >
                      {addr.label}
                    </Text>
                  </View>
                  {addr.isDefault ? (
                    <View style={styles.defaultPill}>
                      <Text
                        style={[
                          styles.defaultText,
                          { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                        ]}
                      >
                        DEFAULT
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.actionIcons}>
                  <Pressable onPress={() => openEditForm(addr)} hitSlop={8}>
                    <Ionicons
                      name="create-outline"
                      size={18}
                      color={Colors.primary}
                    />
                  </Pressable>
                  <Pressable onPress={() => confirmDelete(addr)} hitSlop={8}>
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={Colors.error}
                    />
                  </Pressable>
                </View>
              </View>

              <Text
                style={[
                  styles.addrName,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansBold') },
                ]}
              >
                {addr.fullName}
              </Text>
              <Text
                style={[
                  styles.addrLine,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                ]}
              >
                {addr.street}
              </Text>
              <Text
                style={[
                  styles.addrLine,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansRegular') },
                ]}
              >
                {addr.city} - {addr.pincode}
              </Text>
              <Text
                style={[
                  styles.addrPhone,
                  { fontFamily: getFontFamily(fontsLoaded, 'sansMedium') },
                ]}
              >
                Mobile: {addr.phone}
              </Text>

              {!addr.isDefault ? (
                <Pressable
                  onPress={async () => {
                    const res = await setDefaultAddress(addr.id);
                    if (!res.ok) {
                      Alert.alert(
                        'Update Failed',
                        res.error || 'Could not update default address in backend.'
                      );
                    }
                  }}
                  style={styles.setDefaultBtn}
                >
                  <Text
                    style={[
                      styles.setDefaultText,
                      {
                        fontFamily: getFontFamily(fontsLoaded, 'sansSemiBold'),
                      },
                    ]}
                  >
                    Set as Default Delivery Address
                  </Text>
                </Pressable>
              ) : null}
            </View>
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
    paddingTop: 16,
    paddingBottom: 32,
    gap: 14,
  },
  locationCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.goldBorder,
    gap: 10,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  locationLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  locationIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.mintSurface,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationIconCircleActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  locationTextWrap: {
    flex: 1,
    gap: 2,
  },
  locationTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
  },
  locationSub: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  switchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  switchStateText: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  switchStateTextOn: {
    color: Colors.primary,
  },
  detectedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.mintSurface,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.mintBorder,
  },
  detectedText: {
    flex: 1,
    color: Colors.textPrimary,
    fontSize: 12,
    lineHeight: 17,
  },
  formCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.goldBorder,
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  formTitle: {
    color: Colors.textPrimary,
    fontSize: 18,
  },
  labelRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  labelPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceInput,
  },
  labelPillActive: {
    backgroundColor: Colors.secondary,
    borderColor: Colors.secondary,
  },
  labelPillText: {
    color: Colors.textPrimary,
    fontSize: 12.5,
  },
  labelPillTextActive: {
    color: Colors.goldWarm,
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 10,
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  addrCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 4,
  },
  addrCardDefault: {
    borderColor: Colors.gold,
  },
  addrTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  addrTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.mintSurface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  typeText: {
    color: Colors.primary,
    fontSize: 11.5,
  },
  defaultPill: {
    backgroundColor: Colors.goldWarm,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  defaultText: {
    color: Colors.secondary,
    fontSize: 10,
  },
  actionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  addrName: {
    color: Colors.textPrimary,
    fontSize: 15,
  },
  addrLine: {
    color: Colors.textSecondary,
    fontSize: 13.5,
    lineHeight: 19,
  },
  addrPhone: {
    color: Colors.primary,
    fontSize: 12.5,
    marginTop: 4,
  },
  setDefaultBtn: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    alignItems: 'center',
  },
  setDefaultText: {
    color: Colors.primary,
    fontSize: 13,
  },
});
