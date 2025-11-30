const express = require('express');
const { pool } = require('../config/database');
const { logger } = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');
const { validateInterview } = require('../middleware/validation');

const router = express.Router();

// POST /api/interviews
router.post('/', authenticateToken, validateInterview, async (req, res) => {
  try {
    const { applicationId, scheduledDate, interviewerId } = req.body;

    // Only admins and hiring managers can schedule interviews
    if (req.user.role !== 'admin' && req.user.role !== 'hiring_manager') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins and hiring managers can schedule interviews'
      });
    }

    // Check if application exists and is eligible for interview
    const appCheck = await pool.query(
      'SELECT status FROM applications WHERE applicationid = $1',
      [applicationId]
    );

    if (appCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'APPLICATION_NOT_FOUND',
        message: 'Application not found'
      });
    }

    if (appCheck.rows[0].status !== 'shortlisted') {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'INVALID_APPLICATION_STATUS',
        message: 'Only shortlisted applications can be scheduled for interviews'
      });
    }

    const result = await pool.query(
      `INSERT INTO interviews (applicationid, scheduleddate, interviewerid, status, createdat, updatedat)
       VALUES ($1, $2, $3, 'scheduled', NOW(), NOW())
       RETURNING interviewid, scheduleddate, status`,
      [applicationId, scheduledDate, interviewerId]
    );

    // Update application status
    await pool.query(
      "UPDATE applications SET status = 'interview_scheduled', updatedat = NOW() WHERE applicationid = $1",
      [applicationId]
    );

    logger.info(`Interview scheduled: ${result.rows[0].interviewid} by ${req.user.email}`);

    res.status(201).json({
      success: true,
      statusCode: 201,
      data: {
        interviewId: result.rows[0].interviewid,
        scheduledDate: result.rows[0].scheduleddate,
        status: result.rows[0].status
      },
      message: 'Interview scheduled successfully'
    });

  } catch (error) {
    logger.error('Interview scheduling error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while scheduling the interview'
    });
  }
});

// GET /api/interviews
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, interviewerId } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT i.interviewid, i.scheduleddate, i.status, i.feedback, i.result, i.createdat,
             a.applicationid, j.title as jobtitle,
             u.firstname as interviewerfirstname, u.lastname as interviewerlastname,
             s.firstname as studentfirstname, s.lastname as studentlastname
      FROM interviews i
      JOIN applications a ON i.applicationid = a.applicationid
      JOIN jobpostings j ON a.jobid = j.jobid
      JOIN users u ON i.interviewerid = u.userid
      JOIN users s ON a.studentid = s.userid
    `;
    const params = [];
    let paramIndex = 1;

    // Filter by user role
    if (req.user.role === 'student') {
      query += ' WHERE a.studentid = $1';
      params.push(req.user.userId);
      paramIndex++;
    } else if (interviewerId && req.user.role === 'admin') {
      query += ' WHERE i.interviewerid = $1';
      params.push(interviewerId);
      paramIndex++;
    } else if (req.user.role === 'hiring_manager') {
      // Hiring managers can see interviews they're involved in
      query += ' WHERE i.interviewerid = $1';
      params.push(req.user.userId);
      paramIndex++;
    }

    if (status) {
      query += ` AND i.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    query += ` ORDER BY i.scheduleddate DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    const interviews = result.rows.map(interview => ({
      interviewId: interview.interviewid,
      scheduledDate: interview.scheduleddate,
      status: interview.status,
      feedback: interview.feedback,
      result: interview.result,
      createdAt: interview.createdat,
      application: {
        applicationId: interview.applicationid,
        jobTitle: interview.jobtitle
      },
      interviewer: {
        firstName: interview.interviewerfirstname,
        lastName: interview.interviewerlastname
      },
      student: {
        firstName: interview.studentfirstname,
        lastName: interview.studentlastname
      }
    }));

    res.json({
      success: true,
      statusCode: 200,
      data: { interviews },
      message: 'Interviews retrieved successfully'
    });

  } catch (error) {
    logger.error('Interviews retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving interviews'
    });
  }
});

// GET /api/interviews/:interviewId
router.get('/:interviewId', authenticateToken, async (req, res) => {
  try {
    const { interviewId } = req.params;

    const result = await pool.query(
      `SELECT i.interviewid, i.scheduleddate, i.status, i.feedback, i.result, i.createdat, i.updatedat,
              a.applicationid, j.title as jobtitle,
              u.firstname as interviewerfirstname, u.lastname as interviewerlastname,
              s.firstname as studentfirstname, s.lastname as studentlastname, s.email as studentemail
       FROM interviews i
       JOIN applications a ON i.applicationid = a.applicationid
       JOIN jobpostings j ON a.jobid = j.jobid
       JOIN users u ON i.interviewerid = u.userid
       JOIN users s ON a.studentid = s.userid
       WHERE i.interviewid = $1`,
      [interviewId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'INTERVIEW_NOT_FOUND',
        message: 'Interview not found'
      });
    }

    const interview = result.rows[0];

    // Check permissions
    if (req.user.role === 'student' && req.user.userId !== interview.studentid) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view your own interviews'
      });
    }

    if (req.user.role === 'hiring_manager' && req.user.userId !== interview.interviewerid) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view interviews you are conducting'
      });
    }

    res.json({
      success: true,
      statusCode: 200,
      data: {
        interviewId: interview.interviewid,
        scheduledDate: interview.scheduleddate,
        status: interview.status,
        feedback: interview.feedback,
        result: interview.result,
        createdAt: interview.createdat,
        updatedAt: interview.updatedat,
        application: {
          applicationId: interview.applicationid,
          jobTitle: interview.jobtitle
        },
        interviewer: {
          firstName: interview.interviewerfirstname,
          lastName: interview.interviewerlastname
        },
        student: {
          firstName: interview.studentfirstname,
          lastName: interview.studentlastname,
          email: interview.studentemail
        }
      },
      message: 'Interview retrieved successfully'
    });

  } catch (error) {
    logger.error('Interview retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving the interview'
    });
  }
});

// PATCH /api/interviews/:interviewId
router.patch('/:interviewId', authenticateToken, async (req, res) => {
  try {
    const { interviewId } = req.params;
    const updates = req.body;

    // Check permissions
    const interviewCheck = await pool.query(
      'SELECT interviewerid FROM interviews WHERE interviewid = $1',
      [interviewId]
    );

    if (interviewCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'INTERVIEW_NOT_FOUND',
        message: 'Interview not found'
      });
    }

    if (req.user.role !== 'admin' && req.user.userId !== interviewCheck.rows[0].interviewerid) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only update interviews you are conducting'
      });
    }

    // Build update query
    const fields = [];
    const values = [];
    let paramIndex = 1;

    Object.keys(updates).forEach(key => {
      if (['scheduledDate', 'status', 'feedback', 'result'].includes(key)) {
        fields.push(`${key} = $${paramIndex}`);
        values.push(updates[key]);
        paramIndex++;
      }
    });

    if (fields.length === 0) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'NO_UPDATES',
        message: 'No valid fields to update'
      });
    }

    fields.push(`updatedat = NOW()`);
    values.push(interviewId);

    const query = `UPDATE interviews SET ${fields.join(', ')} WHERE interviewid = $${paramIndex} RETURNING *`;

    const result = await pool.query(query, values);

    logger.info(`Interview updated: ${interviewId} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        interviewId: result.rows[0].interviewid,
        scheduledDate: result.rows[0].scheduleddate,
        status: result.rows[0].status,
        feedback: result.rows[0].feedback,
        result: result.rows[0].result,
        updatedAt: result.rows[0].updatedat
      },
      message: 'Interview updated successfully'
    });

  } catch (error) {
    logger.error('Interview update error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while updating the interview'
    });
  }
});

// DELETE /api/interviews/:interviewId
router.delete('/:interviewId', authenticateToken, async (req, res) => {
  try {
    const { interviewId } = req.params;

    // Check permissions
    const interviewCheck = await pool.query(
      'SELECT interviewerid FROM interviews WHERE interviewid = $1',
      [interviewId]
    );

    if (interviewCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'INTERVIEW_NOT_FOUND',
        message: 'Interview not found'
      });
    }

    if (req.user.role !== 'admin' && req.user.userId !== interviewCheck.rows[0].interviewerid) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only delete interviews you are conducting'
      });
    }

    await pool.query('DELETE FROM interviews WHERE interviewid = $1', [interviewId]);

    logger.info(`Interview deleted: ${interviewId} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      message: 'Interview deleted successfully'
    });

  } catch (error) {
    logger.error('Interview deletion error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while deleting the interview'
    });
  }
});

// POST /api/interviews/:interviewId/send-invitation
router.post('/:interviewId/send-invitation', authenticateToken, async (req, res) => {
  try {
    const { interviewId } = req.params;

    // Check permissions
    const interviewCheck = await pool.query(
      `SELECT i.interviewerid, s.email, s.firstname, s.lastname, j.title
       FROM interviews i
       JOIN applications a ON i.applicationid = a.applicationid
       JOIN users s ON a.studentid = s.userid
       JOIN jobpostings j ON a.jobid = j.jobid
       WHERE i.interviewid = $1`,
      [interviewId]
    );

    if (interviewCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'INTERVIEW_NOT_FOUND',
        message: 'Interview not found'
      });
    }

    if (req.user.role !== 'admin' && req.user.userId !== interviewCheck.rows[0].interviewerid) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only send invitations for interviews you are conducting'
      });
    }

    const interview = interviewCheck.rows[0];

    // Here you would integrate with an email service like SendGrid, Mailgun, etc.
    // For now, we'll just log the invitation
    logger.info(`Interview invitation sent to ${interview.email} for interview ${interviewId}`);

    res.json({
      success: true,
      statusCode: 200,
      message: 'Interview invitation sent successfully'
    });

  } catch (error) {
    logger.error('Interview invitation error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while sending the interview invitation'
    });
  }
});

// GET /api/interviews/:interviewId/feedback
router.get('/:interviewId/feedback', authenticateToken, async (req, res) => {
  try {
    const { interviewId } = req.params;

    const result = await pool.query(
      'SELECT feedback, result FROM interviews WHERE interviewid = $1',
      [interviewId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'INTERVIEW_NOT_FOUND',
        message: 'Interview not found'
      });
    }

    const interview = result.rows[0];

    // Check permissions - only interviewer, student, or admin can view feedback
    const interviewCheck = await pool.query(
      `SELECT i.interviewerid, a.studentid
       FROM interviews i
       JOIN applications a ON i.applicationid = a.applicationid
       WHERE i.interviewid = $1`,
      [interviewId]
    );

    const isInterviewer = req.user.userId === interviewCheck.rows[0].interviewerid;
    const isStudent = req.user.userId === interviewCheck.rows[0].studentid;
    const isAdmin = req.user.role === 'admin';

    if (!isInterviewer && !isStudent && !isAdmin) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view feedback for interviews you are involved in'
      });
    }

    res.json({
      success: true,
      statusCode: 200,
      data: {
        feedback: interview.feedback,
        result: interview.result
      },
      message: 'Interview feedback retrieved successfully'
    });

  } catch (error) {
    logger.error('Interview feedback retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving interview feedback'
    });
  }
});

module.exports = router;
