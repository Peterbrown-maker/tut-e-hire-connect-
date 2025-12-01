const express = require('express');
const admin = require('firebase-admin');
const { db } = require('../config/database');
const { logger } = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/notifications
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { userId, message, type } = req.body;

    // Only admins can create notifications
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins can create notifications'
      });
    }

    const notificationRef = db.collection('notifications').doc();
    const notificationData = {
      userId,
      message,
      type,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };

    await notificationRef.set(notificationData);

    logger.info(`Notification created: ${notificationRef.id} by ${req.user.email}`);

    res.status(201).json({
      success: true,
      statusCode: 201,
      data: {
        notificationId: notificationRef.id,
        message: notificationData.message,
        type: notificationData.type,
        read: notificationData.read,
        createdAt: new Date()
      },
      message: 'Notification created successfully'
    });

  } catch (error) {
    logger.error('Notification creation error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while creating the notification'
    });
  }
});

// GET /api/notifications/:userId
router.get('/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 10, read } = req.query;

    // Check permissions - users can only view their own notifications
    if (req.user.userId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view your own notifications'
      });
    }

    let notificationsQuery = db.collection('notifications')
      .where('userId', '==', userId);

    if (read !== undefined) {
      notificationsQuery = notificationsQuery.where('read', '==', read === 'true');
    }

    notificationsQuery = notificationsQuery
      .orderBy('createdAt', 'desc')
      .limit(parseInt(limit));

    const notificationsSnapshot = await notificationsQuery.get();

    const notifications = notificationsSnapshot.docs.map(doc => ({
      notificationId: doc.id,
      message: doc.data().message,
      type: doc.data().type,
      read: doc.data().read,
      createdAt: doc.data().createdAt ? doc.data().createdAt.toDate() : null
    }));

    res.json({
      success: true,
      statusCode: 200,
      data: { notifications },
      message: 'Notifications retrieved successfully'
    });

  } catch (error) {
    logger.error('Notifications retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving notifications'
    });
  }
});

// PATCH /api/notifications/:notificationId/read
router.patch('/:notificationId/read', authenticateToken, async (req, res) => {
  try {
    const { notificationId } = req.params;

    // Check if notification exists and belongs to user
    const notificationDoc = await db.collection('notifications').doc(notificationId).get();

    if (!notificationDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'NOTIFICATION_NOT_FOUND',
        message: 'Notification not found'
      });
    }

    const notificationData = notificationDoc.data();

    if (req.user.userId !== notificationData.userId && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only mark your own notifications as read'
      });
    }

    await db.collection('notifications').doc(notificationId).update({
      read: true,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({
      success: true,
      statusCode: 200,
      data: {
        notificationId,
        read: true
      },
      message: 'Notification marked as read successfully'
    });

  } catch (error) {
    logger.error('Notification read update error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while updating the notification'
    });
  }
});

// DELETE /api/notifications/:notificationId
router.delete('/:notificationId', authenticateToken, async (req, res) => {
  try {
    const { notificationId } = req.params;

    // Check if notification exists and belongs to user
    const notificationDoc = await db.collection('notifications').doc(notificationId).get();

    if (!notificationDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'NOTIFICATION_NOT_FOUND',
        message: 'Notification not found'
      });
    }

    const notificationData = notificationDoc.data();

    if (req.user.userId !== notificationData.userId && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only delete your own notifications'
      });
    }

    await db.collection('notifications').doc(notificationId).delete();

    res.json({
      success: true,
      statusCode: 200,
      message: 'Notification deleted successfully'
    });

  } catch (error) {
    logger.error('Notification deletion error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while deleting the notification'
    });
  }
});

module.exports = router;
