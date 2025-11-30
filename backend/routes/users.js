const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { logger } = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/users/profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const userResult = await pool.query(
      'SELECT userid, email, firstname, lastname, role, createdat, updatedat FROM users WHERE userid = $1',
      [req.user.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    const user = userResult.rows[0];

    // If user is a student, get additional student info
    let studentInfo = null;
    if (user.role === 'student') {
      const studentResult = await pool.query(
        'SELECT studentnumber, department, tutstatus FROM students WHERE studentid = $1',
        [user.userid]
      );
      if (studentResult.rows.length > 0) {
        studentInfo = studentResult.rows[0];
      }
    }

    res.json({
      success: true,
      statusCode: 200,
      data: {
        user: {
          userId: user.userid,
          email: user.email,
          firstName: user.firstname,
          lastName: user.lastname,
          role: user.role,
          createdAt: user.createdat,
          updatedAt: user.updatedat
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
    const { firstName, lastName, currentPassword, newPassword } = req.body;
    const userId = req.user.userId;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Build update query dynamically
      const updates = [];
      const values = [];
      let paramIndex = 1;

      if (firstName) {
        updates.push(`firstname = $${paramIndex}`);
        values.push(firstName);
        paramIndex++;
      }

      if (lastName) {
        updates.push(`lastname = $${paramIndex}`);
        values.push(lastName);
        paramIndex++;
      }

      // Handle password change
      if (newPassword) {
        if (!currentPassword) {
          await client.query('ROLLBACK');
          return res.status(400).json({
            success: false,
            statusCode: 400,
            error: 'CURRENT_PASSWORD_REQUIRED',
            message: 'Current password is required to change password'
          });
        }

        // Verify current password
        const userResult = await client.query(
          'SELECT passwordhash FROM users WHERE userid = $1',
          [userId]
        );

        const isCurrentPasswordValid = await bcrypt.compare(currentPassword, userResult.rows[0].passwordhash);
        if (!isCurrentPasswordValid) {
          await client.query('ROLLBACK');
          return res.status(400).json({
            success: false,
            statusCode: 400,
            error: 'INVALID_CURRENT_PASSWORD',
            message: 'Current password is incorrect'
          });
        }

        // Hash new password
        const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
        const hashedNewPassword = await bcrypt.hash(newPassword, saltRounds);

        updates.push(`passwordhash = $${paramIndex}`);
        values.push(hashedNewPassword);
        paramIndex++;
      }

      if (updates.length === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          statusCode: 400,
          error: 'NO_UPDATES',
          message: 'No valid fields to update'
        });
      }

      updates.push(`updatedat = NOW()`);
      values.push(userId);

      const query = `UPDATE users SET ${updates.join(', ')} WHERE userid = $${paramIndex} RETURNING userid, email, firstname, lastname, role, updatedat`;

      const result = await client.query(query, values);

      await client.query('COMMIT');

      logger.info(`Profile updated: ${req.user.email}`);

      res.json({
        success: true,
        statusCode: 200,
        data: {
          user: {
            userId: result.rows[0].userid,
            email: result.rows[0].email,
            firstName: result.rows[0].firstname,
            lastName: result.rows[0].lastname,
            role: result.rows[0].role,
            updatedAt: result.rows[0].updatedat
          }
        },
        message: 'Profile updated successfully'
      });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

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

    const userResult = await pool.query(
      'SELECT userid, email, firstname, lastname, role, createdat, updatedat FROM users WHERE userid = $1',
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    const user = userResult.rows[0];

    // If user is a student, get additional student info
    let studentInfo = null;
    if (user.role === 'student') {
      const studentResult = await pool.query(
        'SELECT studentnumber, department, tutstatus FROM students WHERE studentid = $1',
        [userId]
      );
      if (studentResult.rows.length > 0) {
        studentInfo = studentResult.rows[0];
      }
    }

    res.json({
      success: true,
      statusCode: 200,
      data: {
        user: {
          userId: user.userid,
          email: user.email,
          firstName: user.firstname,
          lastName: user.lastname,
          role: user.role,
          createdAt: user.createdat,
          updatedAt: user.updatedat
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
    const offset = (page - 1) * limit;

    let query = `
      SELECT u.userid, u.email, u.firstname, u.lastname, u.role, u.createdat, u.updatedat,
             s.studentnumber, s.department, s.tutstatus
      FROM users u
      LEFT JOIN students s ON u.userid = s.studentid
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    if (role) {
      query += ` AND u.role = $${paramIndex}`;
      params.push(role);
      paramIndex++;
    }

    if (search) {
      query += ` AND (u.email ILIKE $${paramIndex} OR u.firstname ILIKE $${paramIndex} OR u.lastname ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    query += ` ORDER BY u.createdat DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM users u WHERE 1=1';
    const countParams = [];
    let countParamIndex = 1;

    if (role) {
      countQuery += ` AND u.role = $${countParamIndex}`;
      countParams.push(role);
      countParamIndex++;
    }

    if (search) {
      countQuery += ` AND (u.email ILIKE $${countParamIndex} OR u.firstname ILIKE $${countParamIndex} OR u.lastname ILIKE $${countParamIndex})`;
      countParams.push(`%${search}%`);
    }

    const countResult = await pool.query(countQuery, countParams);
    const totalUsers = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalUsers / limit);

    const users = result.rows.map(row => ({
      userId: row.userid,
      email: row.email,
      firstName: row.firstname,
      lastName: row.lastname,
      role: row.role,
      createdAt: row.createdat,
      updatedAt: row.updatedat,
      studentInfo: row.studentnumber ? {
        studentNumber: row.studentnumber,
        department: row.department,
        tutStatus: row.tutstatus
      } : null
    }));

    res.json({
      success: true,
      statusCode: 200,
      data: {
        users,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalUsers,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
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

    // Check if user exists
    const userCheck = await pool.query(
      'SELECT userid FROM users WHERE userid = $1',
      [userId]
    );

    if (userCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'USER_NOT_FOUND',
        message: 'User not found'
      });
    }

    // Delete user (cascade will handle related records)
    await pool.query('DELETE FROM users WHERE userid = $1', [userId]);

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
