const jwt    = require('jsonwebtoken');
const crypto = require('crypto');
const { pool } = require('../config/db');

const ACCESS_TTL      = '15m';
const REFRESH_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

// ─── Helpers ────────────────────────────────────────────────────────────────

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function createJti() {
  return crypto.randomBytes(16).toString('hex');
}

// ─── Sign ────────────────────────────────────────────────────────────────────

function signAccessToken(user) {
  const payload = { id: user.id, email: user.email, username: user.username };
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: ACCESS_TTL });
}

function signRefreshToken(user, jti) {
  const payload = { id: user.id, jti };
  return jwt.sign(payload, process.env.REFRESH_TOKEN_SECRET, {
    expiresIn: REFRESH_TTL_SEC
  });
}

// ─── Persist ─────────────────────────────────────────────────────────────────

async function persistRefreshToken({ user, refreshToken, jti, ip, userAgent }) {
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_SEC * 1000);

  await pool.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, jti, expires_at, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [user.id, tokenHash, jti, expiresAt, ip, userAgent]
  );
}

// ─── Cookie ──────────────────────────────────────────────────────────────────

function setRefreshCookie(res, refreshToken) {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('refresh_token', refreshToken, {
    httpOnly : true,
    secure   : isProd,
    sameSite : 'strict',
    path     : '/api/auth/refresh',
    maxAge   : REFRESH_TTL_SEC * 1000
  });
}

// ─── Rotate ──────────────────────────────────────────────────────────────────

async function rotateRefreshToken(oldDoc, user, req, res) {
  const newJti = createJti();

  // Revoke old token
  await pool.query(
    `UPDATE refresh_tokens SET revoked_at = NOW(), replaced_by = $1
     WHERE jti = $2`,
    [newJti, oldDoc.jti]
  );

  // Issue new pair
  const newAccessToken  = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user, newJti);

  await persistRefreshToken({
    user,
    refreshToken : newRefreshToken,
    jti          : newJti,
    ip           : req.ip,
    userAgent    : req.headers['user-agent'] || ''
  });

  setRefreshCookie(res, newRefreshToken);
  return { accessToken: newAccessToken };
}

module.exports = {
  hashToken,
  createJti,
  signAccessToken,
  signRefreshToken,
  persistRefreshToken,
  setRefreshCookie,
  rotateRefreshToken
};
