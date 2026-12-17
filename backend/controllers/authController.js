import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { getJwtSecret } from '../middleware/authMiddleware.js';
import {
  isFirebaseAuthConfigured,
  verifyFirebaseIdToken,
} from '../services/firebaseAuthService.js';
import {
  createUserRecord,
  decrementResetOtpAttempts,
  findDuplicateUser,
  findUserById,
  findUserByIdentifier,
  findUserForLogin,
  markUserLoggedIn,
  savePasswordResetOtp,
  updateUserPassword,
  updateUserProfile,
  upsertFirebaseUser,
} from '../repositories/userRepository.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_OTP_TTL_MS = 10 * 60 * 1000;
const RESET_OTP_MAX_ATTEMPTS = 5;

export function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

function formatE164(phone) {
  const trimmed = String(phone || '').trim();
  if (trimmed.startsWith('+')) {
    return `+${trimmed.replace(/\D/g, '')}`;
  }
  return `+${normalizePhone(trimmed)}`;
}

function signToken(userId, rememberMe = true) {
  return jwt.sign({ sub: userId }, getJwtSecret(), {
    expiresIn: rememberMe ? '30d' : '7d',
  });
}

function signResetToken(userId) {
  return jwt.sign({ sub: userId, scope: 'password_reset' }, getJwtSecret(), {
    expiresIn: '15m',
  });
}

function getTwilioAuthHeader() {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (!sid || !token) return null;
  return {
    sid,
    header: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
  };
}

function buildResetEmailHtml(otp) {
  return `<div style="font-family:sans-serif;color:#0D4008;max-width:480px;margin:auto;padding:24px;border:1px solid #D2E8B4;border-radius:14px;background:#FAF8F5">
    <h2 style="margin-top:0;color:#0D4008">Ruhani Souq Password Reset</h2>
    <p>Assalamu Alaikum! Use the 6-digit OTP below to reset your password:</p>
    <p style="font-size:30px;font-weight:bold;letter-spacing:6px;color:#166B0E;background:#EAF5E8;padding:12px 18px;border-radius:10px;display:inline-block">${otp}</p>
    <p style="color:#445;font-size:13px">This code expires in 10 minutes. Never share it with anyone.</p>
  </div>`;
}

async function sendViaSmtp(email, otp) {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!user || !pass) return false;

  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || `"Ruhani Souq" <${user}>`,
    to: email,
    subject: 'Your Ruhani Souq Password Reset OTP',
    text: `Your Ruhani Souq password reset OTP is ${otp}. Valid for 10 minutes.`,
    html: buildResetEmailHtml(otp),
  });
  return true;
}

async function sendViaResend(email, otp) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return false;

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM || 'Ruhani Souq <onboarding@resend.dev>',
      to: [email],
      subject: 'Your Ruhani Souq Password Reset OTP',
      html: buildResetEmailHtml(otp),
    }),
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Email delivery failed: ${errText}`);
  }
  return true;
}

async function sendViaTwilioEmail(email, otp) {
  const auth = getTwilioAuthHeader();
  const fromAddress = process.env.TWILIO_EMAIL_FROM?.trim();
  if (!auth || !fromAddress) return false;

  const resp = await fetch('https://comms.twilio.com/v1/Emails', {
    method: 'POST',
    headers: {
      Authorization: auth.header,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: {
        address: fromAddress,
        name: process.env.TWILIO_EMAIL_NAME?.trim() || 'Ruhani Souq',
      },
      to: [{ address: email }],
      content: {
        subject: 'Your Ruhani Souq Password Reset OTP',
        html: buildResetEmailHtml(otp),
      },
    }),
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Twilio Email failed: ${errText}`);
  }
  return true;
}

async function parseTwilioError(resp, fallbackPrefix) {
  const raw = await resp.text();
  try {
    const parsed = JSON.parse(raw);
    const code = Number(parsed?.code);
    if (code === 21608) {
      return {
        status: 403,
        message:
          'Twilio Trial restriction: This number is not a verified tester yet. Add it in Twilio Console -> Try out Verify -> Send a verification -> To (Recipient), or upgrade Twilio.',
      };
    }
    if (code === 60628) {
      return {
        status: 429,
        message:
          'Twilio Trial free OTP units are depleted. Please upgrade your Twilio account or configure Gmail/Fast2SMS in backend/.env.',
      };
    }
    if (parsed?.message) {
      return { status: resp.status || 400, message: parsed.message };
    }
  } catch {
    // Non-JSON response
  }
  return { status: resp.status || 500, message: `${fallbackPrefix}: ${raw}` };
}

async function sendViaTwilioVerify(phone) {
  const verifySid = process.env.TWILIO_VERIFY_SERVICE_SID?.trim();
  const auth = getTwilioAuthHeader();
  if (!verifySid || !auth) return false;

  const to = formatE164(phone);
  const resp = await fetch(
    `https://verify.twilio.com/v2/Services/${verifySid}/Verifications`,
    {
      method: 'POST',
      headers: {
        Authorization: auth.header,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: to, Channel: 'sms' }),
    }
  );
  if (!resp.ok) {
    const parsed = await parseTwilioError(resp, 'Twilio Verify SMS failed');
    const err = new Error(parsed.message);
    err.statusCode = parsed.status;
    throw err;
  }
  return true;
}

async function checkViaTwilioVerify(phone, code) {
  const verifySid = process.env.TWILIO_VERIFY_SERVICE_SID?.trim();
  const auth = getTwilioAuthHeader();
  if (!verifySid || !auth) return null;

  const to = formatE164(phone);
  const resp = await fetch(
    `https://verify.twilio.com/v2/Services/${verifySid}/VerificationCheck`,
    {
      method: 'POST',
      headers: {
        Authorization: auth.header,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: to, Code: code }),
    }
  );
  const data = await resp.json();
  if (!resp.ok) {
    return { approved: false, error: data?.message || 'OTP verification failed.' };
  }
  return { approved: data?.status === 'approved' };
}

async function sendViaTwilioMessages(phone, otp) {
  const auth = getTwilioAuthHeader();
  const from = process.env.TWILIO_FROM?.trim();
  if (!auth || !from) return false;

  const formatted = formatE164(phone);
  const body = new URLSearchParams({
    To: formatted,
    From: from,
    Body: `Your Ruhani Souq password reset OTP is ${otp}. Valid for 10 minutes. Do not share this code.`,
  });
  const resp = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${auth.sid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: auth.header,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    }
  );
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Twilio SMS failed: ${errText}`);
  }
  return true;
}

async function sendViaFast2Sms(phone, otp) {
  const apiKey = process.env.FAST2SMS_API_KEY?.trim();
  if (!apiKey) return false;

  const normalized = normalizePhone(phone);
  const localTen =
    normalized.startsWith('91') && normalized.length === 12
      ? normalized.slice(2)
      : normalized;

  const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: {
      authorization: apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      route: 'otp',
      variables_values: otp,
      numbers: localTen,
    }),
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Fast2SMS failed: ${errText}`);
  }
  return true;
}

async function tryEmailDelivery(email, otp) {
  if (await sendViaSmtp(email, otp)) return true;
  if (await sendViaResend(email, otp)) return true;
  if (await sendViaTwilioEmail(email, otp)) return true;
  return false;
}

export async function signup(req, res) {
  try {
    const fullName = String(req.body?.fullName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const password = String(req.body?.password || '');

    if (fullName.length < 2) {
      return res.status(400).json({
        ok: false,
        field: 'fullName',
        error: 'Full name must be at least 2 characters.',
      });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        ok: false,
        field: 'email',
        error: 'Please provide a valid email address.',
      });
    }

    const phoneNormalized = normalizePhone(phone);
    if (phoneNormalized.length < 8 || phoneNormalized.length > 15) {
      return res.status(400).json({
        ok: false,
        field: 'phone',
        error: 'Please provide a valid mobile number.',
      });
    }
    if (password.length < 8) {
      return res.status(400).json({
        ok: false,
        field: 'password',
        error: 'Password must be at least 8 characters.',
      });
    }

    const existing = await findDuplicateUser(email, phoneNormalized);
    if (existing) {
      const isEmailConflict = existing.email === email;
      return res.status(409).json({
        ok: false,
        field: isEmailConflict ? 'email' : 'phone',
        error: isEmailConflict
          ? 'An account with this email address already exists.'
          : 'An account with this mobile number already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await createUserRecord({
      fullName,
      email,
      phone,
      phoneNormalized,
      passwordHash,
    });

    const token = signToken(user.id, true);
    return res.status(201).json({
      ok: true,
      token,
      user,
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        ok: false,
        field: 'email',
        error: 'An account with this email or mobile number already exists.',
      });
    }
    return res.status(500).json({
      ok: false,
      error: 'Could not create account. Please try again.',
    });
  }
}

export async function login(req, res) {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    const password = String(req.body?.password || '');
    const rememberMe = Boolean(req.body?.rememberMe ?? true);

    if (!identifier || !password) {
      return res.status(400).json({
        ok: false,
        field: !identifier ? 'identifier' : 'password',
        error: 'Email or mobile number and password are required.',
      });
    }

    const isEmail = EMAIL_REGEX.test(identifier.toLowerCase());
    const record = await findUserForLogin({
      isEmail,
      email: identifier.toLowerCase(),
      phoneNormalized: normalizePhone(identifier),
    });

    if (!record) {
      return res.status(404).json({
        ok: false,
        field: 'identifier',
        error:
          'No account found for this email or mobile number. Please tap Create Account first.',
      });
    }

    const passwordMatches = await bcrypt.compare(password, record.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({
        ok: false,
        field: 'password',
        error: 'Incorrect password. Please try again.',
      });
    }

    const user = await markUserLoggedIn(record);
    const token = signToken(user.id, rememberMe);
    return res.status(200).json({
      ok: true,
      token,
      user,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Unable to sign in right now. Please try again.',
    });
  }
}

export async function firebaseLogin(req, res) {
  try {
    if (!isFirebaseAuthConfigured()) {
      return res.status(503).json({
        ok: false,
        error: 'Firebase authentication is not configured on backend.',
      });
    }

    const idToken = String(req.body?.idToken || '').trim();
    const fullNameInput = String(req.body?.fullName || '').trim();
    const phoneInput = String(req.body?.phone || '').trim();
    const rememberMe = Boolean(req.body?.rememberMe ?? true);

    if (!idToken) {
      return res.status(400).json({
        ok: false,
        error: 'Firebase ID token is required.',
      });
    }

    let firebaseUser;
    try {
      firebaseUser = await verifyFirebaseIdToken(idToken);
    } catch {
      return res.status(401).json({
        ok: false,
        error: 'Invalid or expired Firebase authentication token.',
      });
    }

    const email = firebaseUser.email;
    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        ok: false,
        field: 'email',
        error: 'Firebase account must have a valid email address.',
      });
    }

    const rawPhone = phoneInput || firebaseUser.phoneNumber || '';
    const phoneNormalized = rawPhone ? normalizePhone(rawPhone) : '';
    if (
      rawPhone &&
      (phoneNormalized.length < 8 || phoneNormalized.length > 15)
    ) {
      return res.status(400).json({
        ok: false,
        field: 'phone',
        error: 'Please provide a valid mobile number.',
      });
    }

    const fullName =
      fullNameInput || firebaseUser.name || email.split('@')[0] || 'Ruhani Member';
    const placeholderPasswordHash = await bcrypt.hash(crypto.randomUUID(), 8);

    const user = await upsertFirebaseUser({
      firebaseUid: firebaseUser.uid,
      email,
      fullName,
      phone: rawPhone,
      phoneNormalized,
      placeholderPasswordHash,
    });

    const token = signToken(user.id, rememberMe);
    return res.status(200).json({
      ok: true,
      token,
      user,
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        ok: false,
        field: err.field || 'phone',
        error: 'An account with this mobile number already exists.',
      });
    }
    return res.status(500).json({
      ok: false,
      error: 'Could not verify Firebase session right now. Please try again.',
    });
  }
}

export async function sendForgotPasswordOtp(req, res) {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    if (!identifier) {
      return res.status(400).json({
        ok: false,
        field: 'identifier',
        error: 'Please enter your registered email or mobile number.',
      });
    }

    const isEmail = EMAIL_REGEX.test(identifier.toLowerCase());
    const phoneNormalized = normalizePhone(identifier);
    if (!isEmail && (phoneNormalized.length < 8 || phoneNormalized.length > 15)) {
      return res.status(400).json({
        ok: false,
        field: 'identifier',
        error: 'Enter a valid email address or mobile number.',
      });
    }

    const user = await findUserByIdentifier({
      isEmail,
      email: identifier.toLowerCase(),
      phoneNormalized,
    });

    if (!user) {
      return res.status(404).json({
        ok: false,
        field: 'identifier',
        error: 'No account found with this email or mobile number.',
      });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(otp, 8);

    // Email route: try SMTP (Gmail), Resend, or Twilio Email
    if (isEmail) {
      await savePasswordResetOtp(user.id, {
        otpHash,
        expiresAt: new Date(Date.now() + RESET_OTP_TTL_MS),
        attempts: RESET_OTP_MAX_ATTEMPTS,
      });

      if (await tryEmailDelivery(user.email, otp)) {
        return res.status(200).json({
          ok: true,
          channel: 'email',
          destination: user.email,
        });
      }

      await decrementResetOtpAttempts(user.id, 0);
      return res.status(503).json({
        ok: false,
        field: 'identifier',
        error:
          'Email OTP provider is not configured. Add SMTP_USER/SMTP_PASS (Gmail App Password) or RESEND_API_KEY in backend/.env.',
      });
    }

    // Mobile SMS route: try Twilio Verify -> Fast2SMS -> Twilio Messages
    if (await sendViaTwilioVerify(user.phone)) {
      await savePasswordResetOtp(user.id, {
        otpHash: 'TWILIO_VERIFY',
        expiresAt: new Date(Date.now() + RESET_OTP_TTL_MS),
        attempts: RESET_OTP_MAX_ATTEMPTS,
      });
      return res.status(200).json({
        ok: true,
        channel: 'sms',
        destination: user.phone,
      });
    }

    await savePasswordResetOtp(user.id, {
      otpHash,
      expiresAt: new Date(Date.now() + RESET_OTP_TTL_MS),
      attempts: RESET_OTP_MAX_ATTEMPTS,
    });

    if (
      (await sendViaFast2Sms(user.phone, otp)) ||
      (await sendViaTwilioMessages(user.phone, otp))
    ) {
      return res.status(200).json({
        ok: true,
        channel: 'sms',
        destination: user.phone,
      });
    }

    await decrementResetOtpAttempts(user.id, 0);
    return res.status(503).json({
      ok: false,
      field: 'identifier',
      error:
        'SMS OTP provider is not configured. Add TWILIO_VERIFY_SERVICE_SID or FAST2SMS_API_KEY in backend/.env.',
    });
  } catch (err) {
    const statusCode =
      typeof err === 'object' &&
      err !== null &&
      'statusCode' in err &&
      typeof err.statusCode === 'number'
        ? err.statusCode
        : 500;
    return res.status(statusCode).json({
      ok: false,
      field: 'identifier',
      error:
        err instanceof Error
          ? err.message
          : 'Could not send reset OTP. Please try again.',
    });
  }
}

export async function verifyForgotPasswordOtp(req, res) {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    const otp = String(req.body?.otp || '').trim();

    if (!identifier || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        ok: false,
        field: 'otp',
        error: 'Please enter the 6-digit OTP.',
      });
    }

    const isEmail = EMAIL_REGEX.test(identifier.toLowerCase());
    const user = await findUserByIdentifier({
      isEmail,
      email: identifier.toLowerCase(),
      phoneNormalized: normalizePhone(identifier),
    });

    if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt) {
      return res.status(400).json({
        ok: false,
        field: 'otp',
        error: 'No active OTP found. Please request an OTP first.',
      });
    }

    const expiresAtMs = new Date(user.resetOtpExpiresAt).getTime();
    if (Date.now() > expiresAtMs) {
      await decrementResetOtpAttempts(user.id, 0);
      return res.status(400).json({
        ok: false,
        field: 'otp',
        error: 'This OTP has expired. Please request a new OTP.',
      });
    }

    if (user.resetOtpHash === 'TWILIO_VERIFY') {
      const check = await checkViaTwilioVerify(user.phone, otp);
      if (!check || !check.approved) {
        const remaining = Math.max(0, (user.resetOtpAttempts || 1) - 1);
        await decrementResetOtpAttempts(user.id, remaining);
        return res.status(401).json({
          ok: false,
          field: 'otp',
          error:
            remaining <= 0
              ? 'Too many wrong attempts. Please request a new OTP.'
              : `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        });
      }
      const resetToken = signResetToken(user.id);
      return res.status(200).json({ ok: true, resetToken });
    }

    const matches = await bcrypt.compare(otp, user.resetOtpHash);
    if (!matches) {
      const remaining = Math.max(0, (user.resetOtpAttempts || 1) - 1);
      await decrementResetOtpAttempts(user.id, remaining);
      return res.status(401).json({
        ok: false,
        field: 'otp',
        error:
          remaining <= 0
            ? 'Too many wrong attempts. Please request a new OTP.'
            : `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      });
    }

    const resetToken = signResetToken(user.id);
    return res.status(200).json({
      ok: true,
      resetToken,
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not verify OTP. Please try again.',
    });
  }
}

export async function resetPasswordWithToken(req, res) {
  try {
    const resetToken = String(req.body?.resetToken || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!resetToken) {
      return res.status(401).json({
        ok: false,
        error: 'OTP verification is required before resetting password.',
      });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({
        ok: false,
        field: 'newPassword',
        error: 'New password must be at least 8 characters.',
      });
    }

    let payload;
    try {
      payload = jwt.verify(resetToken, getJwtSecret());
    } catch {
      return res.status(401).json({
        ok: false,
        error: 'Reset session expired. Please verify your OTP again.',
      });
    }

    if (payload?.scope !== 'password_reset' || !payload?.sub) {
      return res.status(401).json({
        ok: false,
        error: 'Invalid reset token.',
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const updated = await updateUserPassword(String(payload.sub), passwordHash);
    if (!updated) {
      return res.status(404).json({ ok: false, error: 'Account not found.' });
    }

    return res.status(200).json({
      ok: true,
      message: 'Password updated successfully. You can now sign in.',
    });
  } catch {
    return res.status(500).json({
      ok: false,
      error: 'Could not update password. Please try again.',
    });
  }
}

export async function getMe(req, res) {
  try {
    const user = await findUserById(req.userId);
    if (!user) {
      return res.status(404).json({ ok: false, error: 'User not found.' });
    }
    return res.status(200).json({ ok: true, user });
  } catch {
    return res.status(500).json({ ok: false, error: 'Could not load user profile.' });
  }
}

export async function updateMe(req, res) {
  try {
    const updates = {};
    if (typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2) {
      updates.fullName = req.body.fullName.trim();
    }
    if (typeof req.body?.phone === 'string') {
      const normalized = normalizePhone(req.body.phone);
      if (normalized.length < 8 || normalized.length > 15) {
        return res.status(400).json({ ok: false, error: 'Please provide a valid mobile number.' });
      }
      updates.phone = req.body.phone.trim();
      updates.phoneNormalized = normalized;
    }

    const user = await updateUserProfile(req.userId, updates);
    if (!user) {
      return res.status(404).json({ ok: false, error: 'User not found.' });
    }
    return res.status(200).json({ ok: true, user });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ ok: false, error: 'That mobile number is already in use.' });
    }
    return res.status(500).json({ ok: false, error: 'Could not update profile.' });
  }
}
