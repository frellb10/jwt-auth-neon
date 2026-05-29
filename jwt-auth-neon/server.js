require('dotenv').config();

const express      = require('express');
const cookieParser = require('cookie-parser');
const { initDB }   = require('./config/db');

const authRoutes    = require('./routes/auth');
const profileRoutes = require('./routes/profile');

const app  = express();
const PORT = process.env.PORT || 5000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json());
app.use(cookieParser());

// ─── Routes ───────────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    message  : '🔐 JWT Auth API running',
    version  : '1.0.0',
    endpoints: {
      'POST /api/auth/register' : 'Create a new account',
      'POST /api/auth/login'    : 'Login and receive tokens',
      'POST /api/auth/refresh'  : 'Refresh access token (cookie required)',
      'POST /api/auth/logout'   : 'Logout and revoke session',
      'GET  /api/profile/me'    : 'Get current user (auth required)',
      'GET  /api/profile/sessions': 'List active sessions (auth required)'
    }
  });
});

app.use('/api/auth',    authRoutes);
app.use('/api/profile', profileRoutes);

// ─── 404 handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// ─── Start ───────────────────────────────────────────────────────────────────
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
});
