export interface LoginFormValues {
  identifier: string; // Email or mobile number
  password: string;
}

export interface SignupFormValues {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[\d\s()-]{8,15}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_REGEX.test(value.trim());
}

export function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return PHONE_REGEX.test(value.trim()) && digits.length >= 8 && digits.length <= 15;
}

export function validateLoginForm(
  values: LoginFormValues
): FieldErrors<LoginFormValues> {
  const errors: FieldErrors<LoginFormValues> = {};
  const identifier = values.identifier.trim();

  if (!identifier) {
    errors.identifier = 'Please enter your email or mobile number.';
  } else if (!isValidEmail(identifier) && !isValidPhone(identifier)) {
    errors.identifier = 'Enter a valid email address or mobile number.';
  }

  if (!values.password) {
    errors.password = 'Please enter your password.';
  } else if (values.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  return errors;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  color: string;
}

export function getPasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return { score: 0, label: '', color: '#8BA870' };
  }

  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) {
    return { score: 1, label: 'Weak', color: '#B91C1C' };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair', color: '#D97706' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', color: '#166B0E' };
  }
  return { score: 4, label: 'Strong', color: '#00853E' };
}

export interface ResetPasswordFormValues {
  newPassword: string;
  confirmPassword: string;
}

export function isValidIdentifier(value: string): boolean {
  const trimmed = value.trim();
  return isValidEmail(trimmed) || isValidPhone(trimmed);
}

export function validateResetPasswordForm(
  values: ResetPasswordFormValues
): FieldErrors<ResetPasswordFormValues> {
  const errors: FieldErrors<ResetPasswordFormValues> = {};

  if (!values.newPassword) {
    errors.newPassword = 'Please enter a new password.';
  } else if (values.newPassword.length < 8) {
    errors.newPassword = 'New password must be at least 8 characters.';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your new password.';
  } else if (values.confirmPassword !== values.newPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

export function validateSignupForm(
  values: SignupFormValues
): FieldErrors<SignupFormValues> {
  const errors: FieldErrors<SignupFormValues> = {};

  if (!values.fullName.trim()) {
    errors.fullName = 'Please enter your full name.';
  } else if (values.fullName.trim().length < 2) {
    errors.fullName = 'Name must be at least 2 characters.';
  }

  if (!values.email.trim()) {
    errors.email = 'Please enter your email address.';
  } else if (!isValidEmail(values.email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!values.phone.trim()) {
    errors.phone = 'Please enter your mobile number.';
  } else if (!isValidPhone(values.phone)) {
    errors.phone = 'Enter a valid 8–15 digit mobile number.';
  }

  if (!values.password) {
    errors.password = 'Please create a password.';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (!values.acceptedTerms) {
    errors.acceptedTerms = 'Please agree to the Terms & Privacy Policy.';
  }

  return errors;
}
