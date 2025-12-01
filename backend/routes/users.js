const express = require('express');
const admin = require('firebase-admin');
const { db } = require('../config/database');
const { logger } = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/users/profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const userDoc = await db.collection('users').doc(req.user.userId).get();

    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    const userData = userDoc.data();

    // Student info is embedded in user document
    let studentInfo = null;
    if (userData.role === 'student') {
      studentInfo = {
        studentNumber: userData.studentNumber,
        department: userData.department,
        tutStatus: userData.tutStatus
      };
    }

    res.json({
      success: true,
      statusCode: 200,
      data: {
        user: {
          userId: userData.uid,
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          role: userData.role,
          createdAt: userData.createdAt ? userData.createdAt.toDate() : null,
          updatedAt: userData.updatedAt ? userData.updatedAt.toDate() : null
        },
        studentInfo
      },
      message: 'Profile retrieved successfully'
    });

  } catch (error) {
    logger.error('Profile retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving profile'
    });
  }
});

// PATCH /api/users/profile
router.patch('/profile', authenticateToken, async (req, res) => {
  try {
    const { firstName, lastName, newPassword } = req.body;
    const userId = req.user.userId;

    // Build update object
    const updates = {};

    if (firstName !== undefined) {
      updates.firstName = firstName;
    }

    if (lastName !== undefined) {
      updates.lastName = lastName;
    }

    // Handle password change via Firebase Auth
    if (newPassword) {
      try {
        await admin.auth().updateUser(userId, {
          password: newPassword
        });
      } catch (error) {
        logger.error('Password update error:', error);
        return res.status(400).json({
          success: false,
          statusCode: 400,
          error: 'PASSWORD_UPDATE_FAILED',
          message: 'Failed to update password'
        });
      }
    }

    if (Object.keys(updates).length === 0 && !newPassword) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'NO_UPDATES',
        message: 'No valid fields to update'
      });
    }

    // Update Firestore document
    updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();

    await db.collection('users').doc(userId).update(updates);

    // Get updated user data
    const userDoc = await db.collection('users').doc(userId).get();
    const userData = userDoc.data();

    logger.info(`Profile updated: ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        user: {
          userId: userData.uid,
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          role: userData.role,
          updatedAt: userData.updatedAt ? userData.updatedAt.toDate() : null
        }
      },
      message: 'Profile updated successfully'
    });

  } catch (error) {
    logger.error('Profile update error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while updating profile'
    });
  }
});

// GET /api/users/:userId
router.get('/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;

    // Check permissions - users can only view their own profile or admins can view any
    if (req.user.userId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view your own profile'
      });
    }

    const userDoc = await db.collection('users').doc(userId).get();

    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    const userData = userDoc.data();

    // Student info is embedded in user document
    let studentInfo = null;
    if (userData.role === 'student') {
      studentInfo = {
        studentNumber: userData.studentNumber,
        department: userData.department,
        tutStatus: userData.tutStatus
      };
    }

    res.json({
      success: true,
      statusCode: 200,
      data: {
        user: {
          userId: userData.uid,
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          role: userData.role,
          createdAt: userData.createdAt ? userData.createdAt.toDate() : null,
          updatedAt: userData.updatedAt ? userData.updatedAt.toDate() : null
        },
        studentInfo
      },
      message: 'User retrieved successfully'
    });

  } catch (error) {
    logger.error('User retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving user'
    });
  }
});

// GET /api/users (Admin only)
router.get('/', authenticateToken, async (req, res) => {
  try {
    // Only admins can list all users
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins can view all users'
      });
    }

    const { page = 1, limit = 10, role, search } = req.query;
    const limitNum = parseInt(limit);
    const pageNum = parseInt(page);

    let query = db.collection('users').orderBy('createdAt', 'desc');

    if (role) {
      query = query.where('role', '==', role);
    }

    // For search, implement simple email prefix search (Firestore limitation)
    // Note: Full ILIKE search would require additional search service like Algolia
    if (search) {
      query = query.where('email', '>=', search).where('email', '<=', search + '\uf8ff');
    }

    // Get total count (approximate for Firestore)
    const countQuery = query;
    const countSnapshot = await countQuery.get();
    const totalUsers = countSnapshot.size;
    const totalPages = Math.ceil(totalUsers / limitNum);

    // Apply pagination
    if (pageNum > 1) {
      const startAtDoc = await query.limit((pageNum - 1) * limitNum).get();
      if (!startAtDoc.empty) {
        const lastDoc = startAtDoc.docs[startAtDoc.docs.length - 1];
        query = query.startAfter(lastDoc);
      }
    }

    query = query.limit(limitNum);

    const snapshot = await query.get();

    const users = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        userId: data.uid,
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        role: data.role,
        createdAt: data.createdAt ? data.createdAt.toDate() : null,
        updatedAt: data.updatedAt ? data.updatedAt.toDate() : null,
        studentInfo: data.role === 'student' ? {
          studentNumber: data.studentNumber,
          department: data.department,
          tutStatus: data.tutStatus
        } : null
      };
    });

    res.json({
      success: true,
      statusCode: 200,
      data: {
        users,
        pagination: {
          currentPage: pageNum,
          totalPages,
          totalUsers,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1
        }
      },
      message: 'Users retrieved successfully'
    });

  } catch (error) {
    logger.error('Users retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving users'
    });
  }
});

// DELETE /api/users/:userId (Admin only)
router.delete('/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;

    // Only admins can delete users
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins can delete users'
      });
    }

    // Prevent self-deletion
    if (req.user.userId === userId) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'SELF_DELETION_NOT_ALLOWED',
        message: 'You cannot delete your own account'
      });
    }

    // Check if user exists in Firestore
    const userDoc = await db.collection('users').doc(userId).get();

    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    // Delete from Firebase Auth
    await admin.auth().deleteUser(userId);

    // Delete from Firestore (this will cascade delete related documents if set up)
    await db.collection('users').doc(userId).delete();

    logger.info(`User deleted: ${userId} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      message: 'User deleted successfully'
    });

  } catch (error) {
    logger.error('User deletion error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while deleting the user'
    });
  }
});

module.exports = router;
