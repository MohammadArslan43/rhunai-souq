import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from '@/config/firebase';
import { apiRequest } from '@/services/api';
import {
  getStringItem,
  purgeLegacyLocalData,
  removeItems,
  setStringItem,
  StorageKeys,
} from '@/services/storage';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  return '';
}

function mapFirebaseError(
  err: unknown,
  fallbackMessage: string
): { field?: string; error: string } {
  const code = getFirebaseErrorCode(err);
  switch (code) {
    case 'auth/email-already-in-use':
      return {
        field: 'email',
        error: 'An account with this email address already exists.',
      };
    case 'auth/invalid-email':
      return { field: 'email', error: 'Please enter a valid email address.' };
    case 'auth/weak-password':
      return {
        field: 'password',
        error: 'Password must be at least 8 characters.',
      };
    case 'auth/user-not-found':
      return {
        field: 'identifier',
        error: 'No account found for this email. Please create an account first.',
      };
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return {
        field: 'password',
        error: 'Incorrect email or password. Please try again.',
      };
    case 'auth/too-many-requests':
      return {
        error: 'Too many attempts. Please wait a moment and try again.',
      };
    case 'auth/operation-not-allowed':
      return {
        error:
          'Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication -> Sign-in method.',
      };
    case 'auth/network-request-failed':
      return {
        error: 'Network error contacting Firebase. Check your internet connection.',
      };
    default:
      return { error: fallbackMessage };
  }
}

async function exchangeFirebaseSession(params: {
  idToken: string;
  fullName?: string;
  phone?: string;
  rememberMe?: boolean;
}): Promise<AuthResult> {
  const res = await apiRequest<{ token: string; user: AuthUser }>(
    '/api/auth/firebase',
    {
      method: 'POST',
      token: null,
      body: {
        idToken: params.idToken,
        fullName: params.fullName,
        phone: params.phone,
        rememberMe: params.rememberMe ?? true,
      },
    }
  );

  if (!res.ok || !res.data?.token || !res.data?.user) {
    return { ok: false, field: res.field, error: res.error };
  }
  return { ok: true, token: res.data.token, user: res.data.user };
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface AuthResult {
  ok: boolean;
  user?: AuthUser;
  token?: string;
  field?: string;
  error?: string;
}

export async function saveAuthSession(token: string): Promise<void> {
  await setStringItem(StorageKeys.authToken, token);
}

export async function getStoredToken(): Promise<string | null> {
  await purgeLegacyLocalData();
  return getStringItem(StorageKeys.authToken);
}

export async function clearAuthSession(): Promise<void> {
  await removeItems([StorageKeys.authToken]);
}

export async function signOutFromFirebase(): Promise<void> {
  const auth = getFirebaseAuth();
  if (auth?.currentUser) {
    await firebaseSignOut(auth).catch(() => {});
  }
}

export async function restoreFirebaseBackendSession(): Promise<AuthResult> {
  const auth = isFirebaseConfigured() ? getFirebaseAuth() : null;
  if (!auth) {
    return { ok: false };
  }
  try {
    await auth.authStateReady();
    if (!auth.currentUser) {
      return { ok: false };
    }
    const idToken = await auth.currentUser.getIdToken();
    return await exchangeFirebaseSession({
      idToken,
      fullName: auth.currentUser.displayName || undefined,
      rememberMe: true,
    });
  } catch {
    return { ok: false };
  }
}

export async function signInWithCredentials(params: {
  identifier: string;
  password: string;
  rememberMe?: boolean;
}): Promise<AuthResult> {
  const trimmedIdentifier = params.identifier.trim();
  const isEmail = EMAIL_PATTERN.test(trimmedIdentifier.toLowerCase());
  const firebaseAuth = isFirebaseConfigured() ? getFirebaseAuth() : null;

  if (isEmail && firebaseAuth) {
    const email = trimmedIdentifier.toLowerCase();
    try {
      const cred = await signInWithEmailAndPassword(
        firebaseAuth,
        email,
        params.password
      );
      const idToken = await cred.user.getIdToken();
      return await exchangeFirebaseSession({
        idToken,
        fullName: cred.user.displayName || undefined,
        rememberMe: params.rememberMe ?? true,
      });
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password'
      ) {
        // Fallback for pre-Firebase accounts: authenticate via backend and migrate cleanly.
        const legacyRes = await apiRequest<{ token: string; user: AuthUser }>(
          '/api/auth/login',
          {
            method: 'POST',
            token: null,
            body: {
              identifier: trimmedIdentifier,
              password: params.password,
              rememberMe: params.rememberMe ?? true,
            },
          }
        );

        if (legacyRes.ok && legacyRes.data?.token && legacyRes.data?.user) {
          try {
            const migrated = await createUserWithEmailAndPassword(
              firebaseAuth,
              email,
              params.password
            );
            if (legacyRes.data.user.fullName) {
              await updateProfile(migrated.user, {
                displayName: legacyRes.data.user.fullName,
              }).catch(() => {});
            }
            const idToken = await migrated.user.getIdToken();
            const synced = await exchangeFirebaseSession({
              idToken,
              fullName: legacyRes.data.user.fullName,
              phone: legacyRes.data.user.phone,
              rememberMe: params.rememberMe ?? true,
            });
            if (synced.ok) return synced;
          } catch {
            // Keep authenticated legacy session even if Firebase migration fails.
          }
          return {
            ok: true,
            token: legacyRes.data.token,
            user: legacyRes.data.user,
          };
        }

        if (legacyRes.error) {
          return {
            ok: false,
            field: legacyRes.field,
            error: legacyRes.error,
          };
        }
      }

      const mapped = mapFirebaseError(err, 'Unable to sign in. Please try again.');
      return { ok: false, field: mapped.field, error: mapped.error };
    }
  }

  const res = await apiRequest<{ token: string; user: AuthUser }>(
    '/api/auth/login',
    {
      method: 'POST',
      token: null,
      body: {
        identifier: trimmedIdentifier,
        password: params.password,
        rememberMe: params.rememberMe ?? true,
      },
    }
  );

  if (!res.ok || !res.data?.token || !res.data?.user) {
    return { ok: false, field: res.field, error: res.error };
  }
  return { ok: true, token: res.data.token, user: res.data.user };
}

export async function signUpWithCredentials(params: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<AuthResult> {
  const fullName = params.fullName.trim();
  const email = params.email.trim().toLowerCase();
  const phone = params.phone.trim();
  const firebaseAuth = isFirebaseConfigured() ? getFirebaseAuth() : null;

  if (firebaseAuth) {
    let createdUser: Awaited<
      ReturnType<typeof createUserWithEmailAndPassword>
    >['user'] | null = null;
    try {
      const cred = await createUserWithEmailAndPassword(
        firebaseAuth,
        email,
        params.password
      );
      createdUser = cred.user;
      if (fullName) {
        await updateProfile(cred.user, { displayName: fullName }).catch(() => {});
      }
      const idToken = await cred.user.getIdToken();
      const synced = await exchangeFirebaseSession({
        idToken,
        fullName,
        phone,
        rememberMe: true,
      });
      if (!synced.ok) {
        await deleteUser(cred.user).catch(() => {});
      }
      return synced;
    } catch (err) {
      if (createdUser) {
        await deleteUser(createdUser).catch(() => {});
      }
      const mapped = mapFirebaseError(
        err,
        'Could not create account. Please try again.'
      );
      return { ok: false, field: mapped.field, error: mapped.error };
    }
  }

  const res = await apiRequest<{ token: string; user: AuthUser }>(
    '/api/auth/signup',
    {
      method: 'POST',
      token: null,
      body: {
        fullName,
        email,
        phone,
        password: params.password,
      },
    }
  );

  if (!res.ok || !res.data?.token || !res.data?.user) {
    return { ok: false, field: res.field, error: res.error };
  }
  return { ok: true, token: res.data.token, user: res.data.user };
}

export async function sendPasswordResetOtp(identifier: string): Promise<{
  ok: boolean;
  channel?: 'email' | 'sms' | 'firebase_email';
  destination?: string;
  field?: string;
  error?: string;
}> {
  const trimmed = identifier.trim();
  const isEmail = EMAIL_PATTERN.test(trimmed.toLowerCase());
  const firebaseAuth = isFirebaseConfigured() ? getFirebaseAuth() : null;

  if (isEmail && firebaseAuth) {
    try {
      const email = trimmed.toLowerCase();
      await sendPasswordResetEmail(firebaseAuth, email);
      return {
        ok: true,
        channel: 'firebase_email',
        destination: email,
      };
    } catch (err) {
      const mapped = mapFirebaseError(
        err,
        'Could not send password reset email. Please try again.'
      );
      return {
        ok: false,
        field: 'identifier',
        error: mapped.error,
      };
    }
  }

  const res = await apiRequest<{
    channel?: 'email' | 'sms';
    destination?: string;
  }>('/api/auth/forgot-password/send-otp', {
    method: 'POST',
    token: null,
    body: { identifier: trimmed },
  });

  if (!res.ok) {
    return { ok: false, field: res.field, error: res.error };
  }

  return {
    ok: true,
    channel: res.data?.channel,
    destination: res.data?.destination,
  };
}

export async function verifyPasswordResetOtp(params: {
  identifier: string;
  otp: string;
}): Promise<{
  ok: boolean;
  resetToken?: string;
  error?: string;
}> {
  const res = await apiRequest<{ resetToken: string }>(
    '/api/auth/forgot-password/verify-otp',
    {
      method: 'POST',
      token: null,
      body: {
        identifier: params.identifier.trim(),
        otp: params.otp.trim(),
      },
    }
  );

  if (!res.ok || !res.data?.resetToken) {
    return { ok: false, error: res.error };
  }
  return { ok: true, resetToken: res.data.resetToken };
}

export async function resetAccountPassword(params: {
  resetToken: string;
  newPassword: string;
}): Promise<{ ok: boolean; message?: string; error?: string }> {
  const res = await apiRequest<{ message: string }>(
    '/api/auth/forgot-password/reset',
    {
      method: 'POST',
      token: null,
      body: {
        resetToken: params.resetToken,
        newPassword: params.newPassword,
      },
    }
  );
  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  return { ok: true, message: res.data?.message };
}

export async function fetchCurrentUser(token: string): Promise<{
  user: AuthUser | null;
  unauthorized: boolean;
}> {
  const res = await apiRequest<{ user: AuthUser }>('/api/auth/me', {
    method: 'GET',
    token,
  });
  return {
    user: res.ok && res.data?.user ? res.data.user : null,
    unauthorized: res.status === 401,
  };
}

export async function updateCurrentUser(params: {
  fullName: string;
  phone: string;
}): Promise<AuthResult> {
  const res = await apiRequest<{ user: AuthUser }>('/api/auth/me', {
    method: 'PUT',
    body: params,
  });
  if (!res.ok || !res.data?.user) {
    return { ok: false, error: res.error };
  }
  return { ok: true, user: res.data.user };
}
