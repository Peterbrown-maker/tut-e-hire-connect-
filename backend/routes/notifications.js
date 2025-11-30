const express = require('express');
const { pool } = require('../config/database');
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

    const result = await pool.query(
      `INSERT INTO notifications (userid, message, type, read, createdat)
       VALUES ($1, $2, $3, false, NOW())
       RETURNING notificationid, message, type, read, createdat`,
      [userId, message, type]
    );

    logger.info(`Notification created: ${result.rows[0].notificationid} by ${req.user.email}`);

    res.status(201).json({
      success: true,
      statusCode: 201,
      data: {
        notificationId: result.rows[0].notificationid,
        message: result.rows[0].message,
        type: result.rows[0].type,
        read: result.rows[0].read,
        createdAt: result.rows[0].createdat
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
    const offset = (page - 1) * limit;

    // Check permissions - users can only view their own notifications
    if (req.user.userId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view your own notifications'
      });
    }

    let query = 'SELECT notificationid, message, type, read, createdat FROM notifications WHERE userid = $1';
    const params = [userId];
    let paramIndex = 2;

    if (read !== undefined) {
      query += ` AND read = $${paramIndex}`;
      params.push(read === 'true');
      paramIndex++;
    }

    query += ` ORDER BY createdat DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    const notifications = result.rows.map(notification => ({
      notificationId: notification.notificationid,
      message: notification.message,
      type: notification.type,
      read: notification.read,
      createdAt: notification.createdat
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
    const notificationCheck = await pool.query(
      'SELECT userid FROM notifications WHERE notificationid = $1',
      [notificationId]
    );

    if (notificationCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'NOTIFICATION_NOT_FOUND',
        message: 'Notification not found'
      });
    }

    if (req.user.userId !== notificationCheck.rows[0].userid && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only mark your own notifications as read'
      });
    }

    const result = await pool.query(
      'UPDATE notifications SET read = true WHERE notificationid = $1 RETURNING notificationid, read',
      [notificationId]
    );

    res.json({
      success: true,
      statusCode: 200,
      data: {
        notificationId: result.rows[0].notificationid,
        read: result.rows[0].read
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
    const notificationCheck = await pool.query(
      'SELECT userid FROM notifications WHERE notificationid = $1',
      [notificationId]
    );

    if (notificationCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'NOTIFICATION_NOT_FOUND',
        message: 'Notification not found'
      });
    }

    if (req.user.userId !== notificationCheck.rows[0].userid && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only delete your own notifications'
      });
    }

    await pool.query('DELETE FROM notifications WHERE notificationid = $1', [notificationId]);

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
