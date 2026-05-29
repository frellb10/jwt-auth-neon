const jwt = require('jsonwebtoken');

function auth(req, res, next) {
  // Support token from Authorization header OR httpOnly cookie
  const header          = req.headers.authorization || '';
  const [scheme, headerToken] = header.split(' ');
  const cookieToken     = req.cookies?.access_token;

  const token = (scheme === 'Bearer' && headerToken) ? headerToken : cookieToken;

  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id, email: decoded.email, username: decoded.username };
    next();
  } catch (err) {
    const message = err.name === 'TokenExpiredError'
      ? 'Access token expired'
      : 'Invalid token';
    return res.status(401).json({ message });
  }
}

module.exports = auth;
