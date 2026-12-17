import React from 'react';
import { Redirect } from 'expo-router';
import { Loader } from '@/components/common/Loader';
import { useAuth } from '@/context/AuthContext';

export default function IndexGate() {
  const { user, token, initializing } = useAuth();

  if (initializing) {
    return <Loader />;
  }

  if (user && token) {
    return <Redirect href="/(tabs)/home" />;
  }

  return <Redirect href="/(auth)/login" />;
}
