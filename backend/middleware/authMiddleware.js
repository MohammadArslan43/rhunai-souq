import jwt from 'jsonwebtoken';

export function getJwtSecret() {
  return process.env.JWT_SECRET || 'ruhani-souq-dev-secret-change-me';
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({
      ok: false,
      error: 'Authentication required. Missing Bearer token.',
    });
  }

  const token = header.slice(7).trim();
  try {
    const payload = jwt.verify(token, getJwtSecret());
    req.userId = payload.sub;
    return next();
  } catch {
    return res.status(401).json({
      ok: false,
      error: 'Invalid or expired session token. Please sign in again.',
    });
  }
}
