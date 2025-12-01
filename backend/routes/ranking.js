const express = require('express');
const axios = require('axios');
const admin = require('firebase-admin');
const { db } = require('../config/database');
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

    // Get job data
    const jobDoc = await db.collection('jobs').doc(jobId).get();

    if (!jobDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'JOB_NOT_FOUND',
        message: 'Job not found'
      });
    }

    // Get pending applications for this job
    const applicationsSnapshot = await db.collection('applications')
      .where('jobId', '==', jobId)
      .where('status', '==', 'pending')
      .get();

    if (applicationsSnapshot.empty) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'NO_APPLICATIONS',
        message: 'No pending applications found for this job'
      });
    }

    // Prepare data for ML model
    const applications = [];
    for (const appDoc of applicationsSnapshot.docs) {
      const appData = appDoc.data();

      // Get academic records for this student
      const academicSnapshot = await db.collection('academicRecords')
        .where('studentId', '==', appData.studentId)
        .get();

      const academicData = academicSnapshot.docs.map(doc => doc.data());

      applications.push({
        applicationId: appDoc.id,
        qualifications: appData.qualifications || {},
        academicData: academicData.length > 0 ? {
          grade: academicData[0].grade,
          credits: academicData[0].credits,
          academicAverage: academicData[0].academicAverage
        } : {
          grade: null,
          credits: null,
          academicAverage: null
        }
      });
    }

    const mlData = {
      jobId,
      applications
    };

    // Call Python ML API
    try {
      const mlResponse = await axios.post(`${process.env.PYTHON_ML_API_URL}/rank`, mlData, {
        timeout: 30000 // 30 seconds timeout
      });

      const rankings = mlResponse.data.rankings;

      // Update applications with AI scores
      const batch = db.batch();
      for (const ranking of rankings) {
        const appRef = db.collection('applications').doc(ranking.applicationId);
        batch.update(appRef, {
          aiScore: ranking.score,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }
      await batch.commit();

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

    // Get applications with AI scores for this job
    const applicationsSnapshot = await db.collection('applications')
      .where('jobId', '==', jobId)
      .where('aiScore', '>', 0) // Assuming aiScore is a number, this filters out null/undefined
      .orderBy('aiScore', 'desc')
      .get();

    const rankings = [];
    for (const [index, appDoc] of applicationsSnapshot.docs.entries()) {
      const appData = appDoc.data();

      // Get user data
      const userDoc = await db.collection('users').doc(appData.studentId).get();
      const userData = userDoc.exists ? userDoc.data() : null;

      // Get student data
      const studentDoc = await db.collection('students').doc(appData.studentId).get();
      const studentData = studentDoc.exists ? studentDoc.data() : null;

      rankings.push({
        rank: index + 1,
        applicationId: appDoc.id,
        aiScore: appData.aiScore,
        status: appData.status,
        submittedDate: appData.submittedDate ? appData.submittedDate.toDate() : null,
        student: {
          firstName: userData?.firstName || '',
          lastName: userData?.lastName || '',
          email: userData?.email || '',
          studentNumber: studentData?.studentNumber || '',
          department: studentData?.department || ''
        }
      });
    }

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
    const appDoc = await db.collection('applications').doc(applicationId).get();

    if (!appDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'APPLICATION_NOT_FOUND',
        message: 'Application not found'
      });
    }

    const appData = appDoc.data();

    if (req.user.role === 'student' && req.user.userId !== appData.studentId) {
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
