const express = require('express');
const admin = require('firebase-admin');
const { db } = require('../config/database');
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

    if (appData.status !== 'shortlisted') {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'INVALID_APPLICATION_STATUS',
        message: 'Only shortlisted applications can be scheduled for interviews'
      });
    }

    // Create interview document
    const interviewRef = db.collection('interviews').doc();
    const interviewData = {
      applicationId,
      scheduledDate: admin.firestore.Timestamp.fromDate(new Date(scheduledDate)),
      interviewerId,
      status: 'scheduled',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    await interviewRef.set(interviewData);

    // Update application status
    await db.collection('applications').doc(applicationId).update({
      status: 'interview_scheduled',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    logger.info(`Interview scheduled: ${interviewRef.id} by ${req.user.email}`);

    res.status(201).json({
      success: true,
      statusCode: 201,
      data: {
        interviewId: interviewRef.id,
        scheduledDate: interviewData.scheduledDate.toDate(),
        status: interviewData.status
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

    // Build Firestore query
    let interviewsQuery = db.collection('interviews');

    // Filter by user role
    if (req.user.role === 'student') {
      // Get applications for this student first
      const applicationsSnapshot = await db.collection('applications')
        .where('studentId', '==', req.user.userId)
        .get();

      const applicationIds = applicationsSnapshot.docs.map(doc => doc.id);
      if (applicationIds.length === 0) {
        return res.json({
          success: true,
          statusCode: 200,
          data: { interviews: [] },
          message: 'Interviews retrieved successfully'
        });
      }
      interviewsQuery = interviewsQuery.where('applicationId', 'in', applicationIds);
    } else if (interviewerId && req.user.role === 'admin') {
      interviewsQuery = interviewsQuery.where('interviewerId', '==', interviewerId);
    } else if (req.user.role === 'hiring_manager') {
      // Hiring managers can see interviews they're involved in
      interviewsQuery = interviewsQuery.where('interviewerId', '==', req.user.userId);
    }

    // Apply status filter if provided
    if (status) {
      interviewsQuery = interviewsQuery.where('status', '==', status);
    }

    // Order by scheduled date descending and limit results
    interviewsQuery = interviewsQuery
      .orderBy('scheduledDate', 'desc')
      .limit(limit);

    // For pagination, we need to handle offset differently in Firestore
    // This is a simplified version; in production, you'd use cursor-based pagination
    const interviewsSnapshot = await interviewsQuery.get();

    const interviews = [];
    for (const interviewDoc of interviewsSnapshot.docs) {
      const interviewData = interviewDoc.data();

      // Get application data
      const applicationDoc = await db.collection('applications').doc(interviewData.applicationId).get();
      const applicationData = applicationDoc.exists ? applicationDoc.data() : null;

      // Get job data
      const jobDoc = await db.collection('jobs').doc(applicationData?.jobId).get();
      const jobData = jobDoc.exists ? jobDoc.data() : null;

      // Get interviewer data
      const interviewerDoc = await db.collection('users').doc(interviewData.interviewerId).get();
      const interviewerData = interviewerDoc.exists ? interviewerDoc.data() : null;

      // Get student data
      const studentDoc = await db.collection('users').doc(applicationData?.studentId).get();
      const studentData = studentDoc.exists ? studentDoc.data() : null;

      interviews.push({
        interviewId: interviewDoc.id,
        scheduledDate: interviewData.scheduledDate ? interviewData.scheduledDate.toDate() : null,
        status: interviewData.status,
        feedback: interviewData.feedback,
        result: interviewData.result,
        createdAt: interviewData.createdAt ? interviewData.createdAt.toDate() : null,
        application: {
          applicationId: interviewData.applicationId,
          jobTitle: jobData?.title || ''
        },
        interviewer: {
          firstName: interviewerData?.firstName || '',
          lastName: interviewerData?.lastName || ''
        },
        student: {
          firstName: studentData?.firstName || '',
          lastName: studentData?.lastName || ''
        }
      });
    }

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

    const interviewDoc = await db.collection('interviews').doc(interviewId).get();

    if (!interviewDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'INTERVIEW_NOT_FOUND',
        message: 'Interview not found'
      });
    }

    const interviewData = interviewDoc.data();

    // Get application data
    const applicationDoc = await db.collection('applications').doc(interviewData.applicationId).get();
    const applicationData = applicationDoc.exists ? applicationDoc.data() : null;

    // Get job data
    const jobDoc = await db.collection('jobs').doc(applicationData?.jobId).get();
    const jobData = jobDoc.exists ? jobDoc.data() : null;

    // Get interviewer data
    const interviewerDoc = await db.collection('users').doc(interviewData.interviewerId).get();
    const interviewerData = interviewerDoc.exists ? interviewerDoc.data() : null;

    // Get student data
    const studentDoc = await db.collection('users').doc(applicationData?.studentId).get();
    const studentData = studentDoc.exists ? studentDoc.data() : null;

    // Check permissions
    if (req.user.role === 'student' && req.user.userId !== applicationData?.studentId) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view your own interviews'
      });
    }

    if (req.user.role === 'hiring_manager' && req.user.userId !== interviewData.interviewerId) {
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
        interviewId: interviewDoc.id,
        scheduledDate: interviewData.scheduledDate ? interviewData.scheduledDate.toDate() : null,
        status: interviewData.status,
        feedback: interviewData.feedback,
        result: interviewData.result,
        createdAt: interviewData.createdAt ? interviewData.createdAt.toDate() : null,
        updatedAt: interviewData.updatedAt ? interviewData.updatedAt.toDate() : null,
        application: {
          applicationId: interviewData.applicationId,
          jobTitle: jobData?.title || ''
        },
        interviewer: {
          firstName: interviewerData?.firstName || '',
          lastName: interviewerData?.lastName || ''
        },
        student: {
          firstName: studentData?.firstName || '',
          lastName: studentData?.lastName || '',
          email: studentData?.email || ''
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

    // Check if interview exists
    const interviewDoc = await db.collection('interviews').doc(interviewId).get();

    if (!interviewDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'INTERVIEW_NOT_FOUND',
        message: 'Interview not found'
      });
    }

    const interviewData = interviewDoc.data();

    // Check permissions
    if (req.user.role !== 'admin' && req.user.userId !== interviewData.interviewerId) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only update interviews you are conducting'
      });
    }

    // Build update object
    const updateData = {};

    Object.keys(updates).forEach(key => {
      if (['scheduledDate', 'status', 'feedback', 'result'].includes(key)) {
        if (key === 'scheduledDate') {
          updateData[key] = admin.firestore.Timestamp.fromDate(new Date(updates[key]));
        } else {
          updateData[key] = updates[key];
        }
      }
    });

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'NO_UPDATES',
        message: 'No valid fields to update'
      });
    }

    updateData.updatedAt = admin.firestore.FieldValue.serverTimestamp();

    await db.collection('interviews').doc(interviewId).update(updateData);

    logger.info(`Interview updated: ${interviewId} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        interviewId,
        scheduledDate: updateData.scheduledDate ? updateData.scheduledDate.toDate() : interviewData.scheduledDate?.toDate(),
        status: updateData.status || interviewData.status,
        feedback: updateData.feedback !== undefined ? updateData.feedback : interviewData.feedback,
        result: updateData.result !== undefined ? updateData.result : interviewData.result,
        updatedAt: new Date()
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

    // Check if interview exists
    const interviewDoc = await db.collection('interviews').doc(interviewId).get();

    if (!interviewDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'INTERVIEW_NOT_FOUND',
        message: 'Interview not found'
      });
    }

    const interviewData = interviewDoc.data();

    // Check permissions
    if (req.user.role !== 'admin' && req.user.userId !== interviewData.interviewerId) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only delete interviews you are conducting'
      });
    }

    await db.collection('interviews').doc(interviewId).delete();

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

    // Check if interview exists
    const interviewDoc = await db.collection('interviews').doc(interviewId).get();

    if (!interviewDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'INTERVIEW_NOT_FOUND',
        message: 'Interview not found'
      });
    }

    const interviewData = interviewDoc.data();

    // Check permissions
    if (req.user.role !== 'admin' && req.user.userId !== interviewData.interviewerId) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only send invitations for interviews you are conducting'
      });
    }

    // Get application data
    const applicationDoc = await db.collection('applications').doc(interviewData.applicationId).get();
    const applicationData = applicationDoc.exists ? applicationDoc.data() : null;

    // Get student data
    const studentDoc = await db.collection('users').doc(applicationData?.studentId).get();
    const studentData = studentDoc.exists ? studentDoc.data() : null;

    // Get job data
    const jobDoc = await db.collection('jobs').doc(applicationData?.jobId).get();
    const jobData = jobDoc.exists ? jobDoc.data() : null;

    // Here you would integrate with an email service like SendGrid, Mailgun, etc.
    // For now, we'll just log the invitation
    logger.info(`Interview invitation sent to ${studentData?.email} for interview ${interviewId}`);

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

    // Get interview document
    const interviewDoc = await db.collection('interviews').doc(interviewId).get();

    if (!interviewDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'INTERVIEW_NOT_FOUND',
        message: 'Interview not found'
      });
    }

    const interviewData = interviewDoc.data();

    // Get application data to find student ID
    const applicationDoc = await db.collection('applications').doc(interviewData.applicationId).get();
    const applicationData = applicationDoc.exists ? applicationDoc.data() : null;

    // Check permissions - only interviewer, student, or admin can view feedback
    const isInterviewer = req.user.userId === interviewData.interviewerId;
    const isStudent = req.user.userId === applicationData?.studentId;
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
        feedback: interviewData.feedback,
        result: interviewData.result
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
