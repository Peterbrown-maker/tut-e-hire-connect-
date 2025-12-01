const { verifyToken } = require('../utils/jwt');

// Middleware to authenticate JWT tokens
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({
      success: false,
      statusCode: 401,
      error: 'ACCESS_TOKEN_REQUIRED',
      message: 'Access token is required'
    });
  }

  try {
    const decodedToken = verifyToken(token);
    req.user = {
      userId: decodedToken.userId,
      email: decodedToken.email,
      role: decodedToken.role || 'student' // Default role if not set
    };
    next();
  } catch (error) {
    console.error('Token verification error:', error);
    return res.status(401).json({
      success: false,
      statusCode: 401,
      error: 'INVALID_TOKEN',
      message: 'Invalid or expired access token'
    });
  }
};

module.exports = {
  authenticateToken
};
