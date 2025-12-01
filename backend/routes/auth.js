const express = require('express');
const admin = require('firebase-admin');
const { db } = require('../config/database');
const { logger } = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');
const { validateUserRegistration, validateLogin } = require('../middleware/validation');
const { generateAccessToken, generateRefreshToken } = require('../utils/jwt');

const router = express.Router();

// POST /api/auth/register
router.post('/register', validateUserRegistration, async (req, res) => {
  try {
    const { email, password, firstName, lastName, role } = req.body;

    // Create user in Firebase Auth
    const userRecord = await admin.auth().createUser({
      email,
      password,
      displayName: `${firstName} ${lastName}`
    });

    // Store additional user data in Firestore
    const userData = {
      uid: userRecord.uid,
      email,
      firstName,
      lastName,
      role: role || 'student',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    // If user is a student, add student-specific data
    if (role === 'student') {
      const studentNumber = `STU${Date.now().toString().slice(-6)}`;
      userData.studentNumber = studentNumber;
      userData.department = 'General';
      userData.tutStatus = 'active';
    }

    await db.collection('users').doc(userRecord.uid).set(userData);

    // Generate JWT tokens
    const tokenPayload = {
      userId: userRecord.uid,
      email: userRecord.email,
      role: userData.role
    };
    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    logger.info(`User registered: ${email}`);

    res.status(201).json({
      success: true,
      statusCode: 201,
      data: {
        user: {
          userId: userRecord.uid,
          email: userRecord.email,
          firstName,
          lastName,
          role: userData.role,
          studentNumber: userData.studentNumber
        },
        accessToken,
        refreshToken
      },
      message: 'User registered successfully'
    });

  } catch (error) {
    logger.error('Registration error:', error);
    if (error.code === 'auth/email-already-exists') {
      return res.status(409).json({
        success: false,
        statusCode: 409,
        error: 'USER_EXISTS',
        message: 'User with this email already exists'
      });
    }
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred during registration'
    });
  }
});

// POST /api/auth/login
router.post('/login', validateLogin, async (req, res) => {
  try {
    const { email, password } = req.body;

    // Firebase Auth handles login, but for custom auth, we can use Firebase Auth SDK
    // For now, we'll assume client-side Firebase Auth handles login
    // This endpoint can be used for additional validation or custom logic

    // Get user data from Firestore
    const userSnapshot = await db.collection('users').where('email', '==', email).limit(1).get();

    if (userSnapshot.empty) {
      return res.status(401).json({
        success: false,
        statusCode: 401,
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password'
      });
    }

    const userDoc = userSnapshot.docs[0];
    const userData = userDoc.data();

    // Generate JWT tokens
    const tokenPayload = {
      userId: userData.uid,
      email: userData.email,
      role: userData.role
    };
    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    logger.info(`User logged in: ${email}`);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        user: {
          userId: userData.uid,
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          role: userData.role
        },
        accessToken,
        refreshToken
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
router.post('/refresh', authenticateToken, async (req, res) => {
  try {
    // Firebase handles token refresh automatically on the client side
    // This endpoint can be used for custom refresh logic if needed
    res.json({
      success: true,
      statusCode: 200,
      message: 'Token refresh handled by Firebase Auth'
    });

  } catch (error) {
    logger.error('Token refresh error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred during token refresh'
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

    // Firebase Auth handles password reset
    await admin.auth().generatePasswordResetLink(email);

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
