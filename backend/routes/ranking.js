const express = require('express');
const axios = require('axios');
const { pool } = require('../config/database');
const { logger } = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/rank-applicants/:jobId
router.post('/:jobId', authenticateToken, async (req, res) => {
  try {
    const { jobId } = req.params;

    // Only admins and hiring managers can rank applicants
    if (req.user.role !== 'admin' && req.user.role !== 'hiring_manager') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins and hiring managers can rank applicants'
      });
    }

    // Get job and applications data
    const jobResult = await pool.query(
      'SELECT jobid, title FROM jobpostings WHERE jobid = $1',
      [jobId]
    );

    if (jobResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'JOB_NOT_FOUND',
        message: 'Job not found'
      });
    }

    const applicationsResult = await pool.query(
      `SELECT a.applicationid, a.studentid, a.qualifications,
              ar.grade, ar.credits, ar.academicaverage
       FROM applications a
       LEFT JOIN academicrecords ar ON a.studentid = ar.studentid
       WHERE a.jobid = $1 AND a.status = 'pending'`,
      [jobId]
    );

    if (applicationsResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'NO_APPLICATIONS',
        message: 'No pending applications found for this job'
      });
    }

    // Prepare data for ML model
    const mlData = {
      jobId,
      applications: applicationsResult.rows.map(app => ({
        applicationId: app.applicationid,
        qualifications: JSON.parse(app.qualifications || '{}'),
        academicData: {
          grade: app.grade,
          credits: app.credits,
          academicAverage: app.academicaverage
        }
      }))
    };

    // Call Python ML API
    try {
      const mlResponse = await axios.post(`${process.env.PYTHON_ML_API_URL}/rank`, mlData, {
        timeout: 30000 // 30 seconds timeout
      });

      const rankings = mlResponse.data.rankings;

      // Update applications with AI scores
      for (const ranking of rankings) {
        await pool.query(
          'UPDATE applications SET aiscore = $1, updatedat = NOW() WHERE applicationid = $2',
          [ranking.score, ranking.applicationId]
        );
      }

      logger.info(`AI ranking completed for job ${jobId} by ${req.user.email}`);

      res.json({
        success: true,
        statusCode: 200,
        data: {
          jobId,
          rankingsCount: rankings.length,
          rankings: rankings.map(r => ({
            applicationId: r.applicationId,
            score: r.score,
            rank: r.rank
          }))
        },
        message: 'Applicants ranked successfully using AI'
      });

    } catch (mlError) {
      logger.error('ML API error:', mlError);
      res.status(500).json({
        success: false,
        statusCode: 500,
        error: 'ML_API_ERROR',
        message: 'Error occurred while ranking applicants'
      });
    }

  } catch (error) {
    logger.error('Applicant ranking error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while ranking applicants'
    });
  }
});

// GET /api/rank-applicants/:jobId/results
router.get('/:jobId/results', authenticateToken, async (req, res) => {
  try {
    const { jobId } = req.params;

    // Only admins and hiring managers can view ranking results
    if (req.user.role !== 'admin' && req.user.role !== 'hiring_manager') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins and hiring managers can view ranking results'
      });
    }

    const result = await pool.query(
      `SELECT a.applicationid, a.aiscore, a.status, a.submitteddate,
              u.firstname, u.lastname, u.email,
              s.studentnumber, s.department
       FROM applications a
       JOIN users u ON a.studentid = u.userid
       JOIN students s ON a.studentid = s.studentid
       WHERE a.jobid = $1 AND a.aiscore IS NOT NULL
       ORDER BY a.aiscore DESC`,
      [jobId]
    );

    const rankings = result.rows.map((row, index) => ({
      rank: index + 1,
      applicationId: row.applicationid,
      aiScore: row.aiscore,
      status: row.status,
      submittedDate: row.submitteddate,
      student: {
        firstName: row.firstname,
        lastName: row.lastname,
        email: row.email,
        studentNumber: row.studentnumber,
        department: row.department
      }
    }));

    res.json({
      success: true,
      statusCode: 200,
      data: { rankings },
      message: 'Ranking results retrieved successfully'
    });

  } catch (error) {
    logger.error('Ranking results retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving ranking results'
    });
  }
});

// GET /api/rank-applicants/:applicationId/explainability
router.get('/:applicationId/explainability', authenticateToken, async (req, res) => {
  try {
    const { applicationId } = req.params;

    // Check if user has access to this application
    const appCheck = await pool.query(
      'SELECT studentid FROM applications WHERE applicationid = $1',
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

    if (req.user.role === 'student' && req.user.userId !== appCheck.rows[0].studentid) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view explainability for your own applications'
      });
    }

    // Call ML API for explainability
    try {
      const mlResponse = await axios.get(`${process.env.PYTHON_ML_API_URL}/explain/${applicationId}`);

      res.json({
        success: true,
        statusCode: 200,
        data: mlResponse.data,
        message: 'Explainability data retrieved successfully'
      });

    } catch (mlError) {
      logger.error('ML explainability API error:', mlError);
      res.status(500).json({
        success: false,
        statusCode: 500,
        error: 'ML_API_ERROR',
        message: 'Error occurred while retrieving explainability data'
      });
    }

  } catch (error) {
    logger.error('Explainability retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving explainability data'
    });
  }
});

// POST /api/ml/retrain
router.post('/retrain', authenticateToken, async (req, res) => {
  try {
    // Only admins can retrain the model
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins can retrain the ML model'
      });
    }

    // Get historical data for retraining
    const trainingData = await pool.query(
      `SELECT a.qualifications, a.aiscore, a.status,
              ar.grade, ar.credits, ar.academicaverage
       FROM applications a
       LEFT JOIN academicrecords ar ON a.studentid = ar.studentid
       WHERE a.aiscore IS NOT NULL`
    );

    // Call ML API for retraining
    try {
      await axios.post(`${process.env.PYTHON_ML_API_URL}/retrain`, {
        trainingData: trainingData.rows
      });

      logger.info(`ML model retrained by ${req.user.email}`);

      res.json({
        success: true,
        statusCode: 200,
        message: 'ML model retrained successfully'
      });

    } catch (mlError) {
      logger.error('ML retraining API error:', mlError);
      res.status(500).json({
        success: false,
        statusCode: 500,
        error: 'ML_API_ERROR',
        message: 'Error occurred while retraining the model'
      });
    }

  } catch (error) {
    logger.error('ML retraining error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retraining the model'
    });
  }
});

module.exports = router;
