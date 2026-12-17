import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/common/Button';
import { Header } from '@/components/common/Header';
import { Input } from '@/components/common/Input';
import { ResponsiveScrollView } from '@/components/common/ResponsiveScrollView';
import { Colors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import { updateCurrentUser } from '@/features/auth/authService';
import { isValidPhone } from '@/utils/validation';

export default function SettingsScreen() {
  const { user, token, setSession } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (fullName.trim().length < 2) {
      Alert.alert('Invalid Name', 'Full name must be at least 2 characters.');
      return;
    }
    if (!isValidPhone(phone)) {
      Alert.alert('Invalid Phone', 'Please enter a valid mobile number.');
      return;
    }

    setSaving(true);
    const res = await updateCurrentUser({
      fullName: fullName.trim(),
      phone: phone.trim(),
    });
    setSaving(false);

    if (!res.ok || !res.user) {
      Alert.alert('Update Failed', res.error || 'Could not update profile.');
      return;
    }

    if (token) {
      await setSession(token, res.user);
    }
    Alert.alert('Profile Updated', 'Your details have been saved.', [
      { text: 'OK', onPress: () => router.back() },
    ]);
  };

  return (
    <View style={styles.root}>
      <Header
        title="Account Settings"
        subtitle="Update your Ruhani Souq profile"
        onBack={() => router.back()}
      />

      <ResponsiveScrollView
        keyboardAware
        contentContainerStyle={styles.content}
      >
        <View style={styles.card}>
          <Input
            label="Full Name"
            icon="person-outline"
            value={fullName}
            onChangeText={setFullName}
            placeholder="Your full name"
          />

          <Input
            label="Mobile Number"
            icon="call-outline"
            value={phone}
            onChangeText={setPhone}
            placeholder="+91 98765 43210"
            keyboardType="phone-pad"
          />

          <Button
            label="Save Changes"
            onPress={handleSave}
            loading={saving}
            icon="checkmark"
          />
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
  content: {
    paddingTop: 18,
    paddingBottom: 28,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
});
