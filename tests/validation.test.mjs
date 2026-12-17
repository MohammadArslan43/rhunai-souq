import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getPasswordStrength,
  validateLoginForm,
  validateResetPasswordForm,
  validateSignupForm,
} from '../src/utils/validation.ts';

test('validateLoginForm rejects empty and short fields', () => {
  const empty = validateLoginForm({ identifier: '', password: '' });
  assert.equal(Object.keys(empty).length, 2);

  const valid = validateLoginForm({
    identifier: 'user@ruhanisouq.com',
    password: 'Password@123',
  });
  assert.equal(Object.keys(valid).length, 0);
});

test('validateSignupForm enforces required fields and matching passwords', () => {
  const invalid = validateSignupForm({
    fullName: 'A',
    email: 'bad-email',
    phone: '123',
    password: 'short',
    confirmPassword: 'other',
    acceptedTerms: false,
  });
  assert.equal(Object.keys(invalid).length, 6);

  const valid = validateSignupForm({
    fullName: 'Abdullah Khan',
    email: 'abdullah@ruhanisouq.com',
    phone: '+91 98765 43210',
    password: 'Strong@123',
    confirmPassword: 'Strong@123',
    acceptedTerms: true,
  });
  assert.equal(Object.keys(valid).length, 0);
  assert.equal(getPasswordStrength('Strong@123').score, 4);
});

test('validateResetPasswordForm checks password length and match', () => {
  const mismatch = validateResetPasswordForm({
    newPassword: 'Password@123',
    confirmPassword: 'Different@123',
  });
  assert.equal(mismatch.confirmPassword, 'Passwords do not match.');

  const ok = validateResetPasswordForm({
    newPassword: 'Password@123',
    confirmPassword: 'Password@123',
  });
  assert.equal(Object.keys(ok).length, 0);
});
