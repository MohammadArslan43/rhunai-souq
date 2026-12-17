import jwt from 'jsonwebtoken';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let certCache = {
  certs: null,
  expiresAt: 0,
};

export function isFirebaseAuthConfigured() {
  return Boolean(process.env.FIREBASE_PROJECT_ID?.trim());
}

export function resetFirebaseCertCache() {
  certCache = { certs: null, expiresAt: 0 };
}

function parseMaxAgeSeconds(cacheControl) {
  const match = String(cacheControl || '').match(/max-age=(\d+)/i);
  const seconds = match ? Number(match[1]) : 3600;
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 3600;
}

async function getGooglePublicCerts() {
  const now = Date.now();
  if (certCache.certs && now < certCache.expiresAt) {
    return certCache.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public certificates (${res.status}).`);
  }

  const certs = await res.json();
  if (!certs || typeof certs !== 'object') {
    throw new Error('Invalid Firebase public certificates payload.');
  }

  const maxAgeSeconds = parseMaxAgeSeconds(res.headers?.get?.('cache-control'));
  certCache = {
    certs,
    expiresAt: now + maxAgeSeconds * 1000,
  };
  return certs;
}

/**
 * Cryptographically verifies a Firebase Auth ID token against Google's
 * published RS256 certificates and the configured FIREBASE_PROJECT_ID.
 */
export async function verifyFirebaseIdToken(idToken) {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_ID is not configured on backend.');
  }

  const decodedComplete = jwt.decode(idToken, { complete: true });
  const header = decodedComplete?.header;
  if (!header || header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid Firebase ID token header.');
  }

  const certs = await getGooglePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Firebase signing certificate not found for token.');
  }

  const payload = jwt.verify(idToken, certPem, {
    algorithms: ['RS256'],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  });

  if (!payload || typeof payload !== 'object' || !payload.sub) {
    throw new Error('Invalid Firebase token subject.');
  }

  return {
    uid: String(payload.sub),
    email: payload.email ? String(payload.email).trim().toLowerCase() : '',
    emailVerified: Boolean(payload.email_verified),
    name: payload.name ? String(payload.name).trim() : '',
    phoneNumber: payload.phone_number ? String(payload.phone_number).trim() : '',
    provider: payload.firebase?.sign_in_provider || 'firebase',
  };
}
