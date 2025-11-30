const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { logger } = require('../utils/logger');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../middleware/auth');
const { validateUserRegistration, validateLogin } = require('../middleware/validation');

const router = express.Router();

// POST /api/auth/register
router.post('/register', validateUserRegistration, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { email, password, firstName, lastName, role } = req.body;

    // Check if user already exists
    const existingUser = await client.query(
      'SELECT userid FROM users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        statusCode: 409,
        error: 'USER_EXISTS',
        message: 'User with this email already exists'
      });
    }

    // Hash password
    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Insert user
    const userResult = await client.query(
      `INSERT INTO users (email, passwordhash, firstname, lastname, role, createdat, updatedat)
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
       RETURNING userid, email, firstname, lastname, role`,
      [email, hashedPassword, firstName, lastName, role]
    );

    const user = userResult.rows[0];

    // If user is a student, create student record
    if (role === 'student') {
      // Generate student number (you might want to implement a more sophisticated numbering system)
      const studentNumber = `STU${Date.now().toString().slice(-6)}`;

      await client.query(
        `INSERT INTO students (studentid, studentnumber, department, tutstatus)
         VALUES ($1, $2, 'General', 'active')`,
        [user.userid, studentNumber]
      );

      user.studentNumber = studentNumber;
    }

    await client.query('COMMIT');

    // Generate tokens
    const accessToken = generateAccessToken(user.userid);
    const refreshToken = generateRefreshToken(user.userid);

    // Store refresh token (in production, you'd store this securely)
    // For now, we'll just return it to the client

    logger.info(`User registered: ${user.email}`);

    res.status(201).json({
      success: true,
      statusCode: 201,
      data: {
        user: {
          userId: user.userid,
          email: user.email,
          firstName: user.firstname,
          lastName: user.lastname,
          role: user.role,
          studentNumber: user.studentnumber
        },
        tokens: {
          accessToken,
          refreshToken,
          expiresIn: process.env.JWT_EXPIRES_IN || '15m',
          refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
        }
      },
      message: 'User registered successfully'
    });

  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('Registration error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred during registration'
    });
  } finally {
    client.release();
  }
});

// POST /api/auth/login
router.post('/login', validateLogin, async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user
    const userResult = await pool.query(
      'SELECT userid, email, passwordhash, firstname, lastname, role FROM users WHERE email = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        statusCode: 401,
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password'
      });
    }

    const user = userResult.rows[0];

    // Check password
    const isPasswordValid = await bcrypt.compare(password, user.passwordhash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        statusCode: 401,
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password'
      });
    }

    // Generate tokens
    const accessToken = generateAccessToken(user.userid);
    const refreshToken = generateRefreshToken(user.userid);

    logger.info(`User logged in: ${user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        user: {
          userId: user.userid,
          email: user.email,
          firstName: user.firstname,
          lastName: user.lastname,
          role: user.role
        },
        tokens: {
          accessToken,
          refreshToken,
          expiresIn: process.env.JWT_EXPIRES_IN || '15m',
          refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
        }
      },
      message: 'Login successful'
    });

  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred during login'
    });
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'REFRESH_TOKEN_REQUIRED',
        message: 'Refresh token is required'
      });
    }

    // Verify refresh token
    const userId = await verifyRefreshToken(refreshToken);

    // Generate new access token
    const accessToken = generateAccessToken(userId);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        accessToken,
        expiresIn: process.env.JWT_EXPIRES_IN || '15m'
      },
      message: 'Token refreshed successfully'
    });

  } catch (error) {
    logger.error('Token refresh error:', error);
    res.status(401).json({
      success: false,
      statusCode: 401,
      error: 'INVALID_REFRESH_TOKEN',
      message: 'Invalid or expired refresh token'
    });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  // In a stateless JWT system, logout is handled client-side
  // In production, you might want to implement token blacklisting
  res.json({
    success: true,
    statusCode: 200,
    message: 'Logged out successfully'
  });
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'EMAIL_REQUIRED',
        message: 'Email is required'
      });
    }

    // Check if user exists
    const userResult = await pool.query(
      'SELECT userid FROM users WHERE email = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      // Don't reveal if email exists or not for security
      return res.json({
        success: true,
        statusCode: 200,
        message: 'If the email exists, a password reset link has been sent'
      });
    }

    // In production, you'd generate a reset token and send an email
    // For now, we'll just log it
    logger.info(`Password reset requested for: ${email}`);

    res.json({
      success: true,
      statusCode: 200,
      message: 'If the email exists, a password reset link has been sent'
    });

  } catch (error) {
    logger.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while processing the request'
    });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'MISSING_FIELDS',
        message: 'Token and new password are required'
      });
    }

    // Validate password strength
    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'WEAK_PASSWORD',
        message: 'Password must be at least 8 characters long'
      });
    }

    // In production, you'd verify the reset token
    // For now, we'll just log it
    logger.info('Password reset attempted');

    res.json({
      success: true,
      statusCode: 200,
      message: 'Password reset successfully'
    });

  } catch (error) {
    logger.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while resetting the password'
    });
  }
});

module.exports = router;
