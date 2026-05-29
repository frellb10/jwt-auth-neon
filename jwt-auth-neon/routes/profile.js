const express = require('express');
const auth    = require('../middleware/auth');
const { pool } = require('../config/db');

const router = express.Router();

// ─── GET /api/profile/me ──────────────────────────────────────────────────────
// Protected: requires valid access token
router.get('/me', auth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, username, email, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ user });
  } catch (err) {
    console.error('Profile error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ─── GET /api/profile/sessions ────────────────────────────────────────────────
// Protected: shows user's active refresh token sessions
router.get('/sessions', auth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, jti, ip, user_agent, created_at, expires_at, revoked_at
       FROM refresh_tokens
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 10`,
      [req.user.id]
    );

    res.json({ sessions: result.rows });
  } catch (err) {
    console.error('Sessions error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
