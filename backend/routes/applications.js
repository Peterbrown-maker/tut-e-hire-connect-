const express = require('express');
const multer = require('multer');
const path = require('path');
const admin = require('firebase-admin');
const { db } = require('../config/database');
const { logger } = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Configure multer for CV uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads/applications'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'cv-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PDF and Word documents are allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// POST /api/applications - Submit application (Students only)
router.post('/', authenticateToken, upload.single('cv'), async (req, res) => {
  try {
    // Check if user is a student
    if (req.user.role !== 'student') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only students can submit applications'
      });
    }

    const { jobId, qualifications } = req.body;

    if (!jobId || !qualifications) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'MISSING_FIELDS',
        message: 'Job ID and qualifications are required'
      });
    }

    // Check if CV was uploaded
    if (!req.file) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'CV_REQUIRED',
        message: 'CV file is required'
      });
    }

    // Check if job exists and is active
    const jobDoc = await db.collection('jobs').doc(jobId).get();

    if (!jobDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'JOB_NOT_FOUND',
        message: 'Job not found'
      });
    }

    const jobData = jobDoc.data();

    if (jobData.status !== 'active') {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'JOB_INACTIVE',
        message: 'This job is no longer accepting applications'
      });
    }

    if (jobData.deadline && jobData.deadline.toDate() < new Date()) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'DEADLINE_PASSED',
        message: 'Application deadline has passed'
      });
    }

    // Check if student already applied
    const existingApplication = await db.collection('applications')
      .where('jobId', '==', jobId)
      .where('studentId', '==', req.user.userId)
      .limit(1)
      .get();

    if (!existingApplication.empty) {
      return res.status(409).json({
        success: false,
        statusCode: 409,
        error: 'ALREADY_APPLIED',
        message: 'You have already applied for this job'
      });
    }

    // Create application document
    const applicationData = {
      jobId,
      studentId: req.user.userId,
      qualifications,
      cvPath: req.file.path,
      status: 'pending',
      submittedDate: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    const docRef = await db.collection('applications').add(applicationData);

    logger.info(`Application submitted: ${docRef.id} by student ${req.user.userId}`);

    res.status(201).json({
      success: true,
      statusCode: 201,
      data: {
        application: {
          applicationId: docRef.id,
          jobId,
          studentId: req.user.userId,
          qualifications,
          cvPath: req.file.path,
          status: 'pending',
          submittedDate: new Date(),
          updatedAt: new Date()
        }
      },
      message: 'Application submitted successfully'
    });

  } catch (error) {
    logger.error('Application submission error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while submitting the application'
    });
  }
});

// GET /api/applications - List applications
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10, jobId, studentId, status } = req.query;
    const limitNum = parseInt(limit);
    const pageNum = parseInt(page);

    let query = db.collection('applications');

    // Permission checks
    if (req.user.role === 'student') {
      // Students can only see their own applications
      query = query.where('studentId', '==', req.user.userId);
    } else if (req.user.role === 'hiring_manager') {
      // Hiring managers can see applications for jobs they created
      // This requires a more complex query - we'll filter after getting results
    }
    // Admins can see all applications

    if (jobId) {
      query = query.where('jobId', '==', jobId);
    }

    if (studentId && req.user.role === 'admin') {
      query = query.where('studentId', '==', studentId);
    }

    if (status) {
      query = query.where('status', '==', status);
    }

    // Get total count (approximate for Firestore)
    const countQuery = query;
    const countSnapshot = await countQuery.get();
    const totalApplications = countSnapshot.size;
    const totalPages = Math.ceil(totalApplications / limitNum);

    // Apply pagination and ordering
    query = query.orderBy('submittedDate', 'desc');

    if (pageNum > 1) {
      const startAtDoc = await query.limit((pageNum - 1) * limitNum).get();
      if (!startAtDoc.empty) {
        const lastDoc = startAtDoc.docs[startAtDoc.docs.length - 1];
        query = query.startAfter(lastDoc);
      }
    }

    query = query.limit(limitNum);

    const snapshot = await query.get();

    // Get job and user data for each application
    const applications = [];
    for (const doc of snapshot.docs) {
      const appData = doc.data();

      // Get job data
      const jobDoc = await db.collection('jobs').doc(appData.jobId).get();
      const jobData = jobDoc.exists ? jobDoc.data() : null;

      // Get student data
      const studentDoc = await db.collection('users').doc(appData.studentId).get();
      const studentData = studentDoc.exists ? studentDoc.data() : null;

      // Permission check for hiring managers
      if (req.user.role === 'hiring_manager' && jobData && jobData.createdBy !== req.user.userId) {
        continue; // Skip applications for jobs not created by this hiring manager
      }

      applications.push({
        applicationId: doc.id,
        jobId: appData.jobId,
        studentId: appData.studentId,
        qualifications: appData.qualifications,
        cvPath: appData.cvPath,
        status: appData.status,
        aiScore: appData.aiScore,
        submittedDate: appData.submittedDate ? appData.submittedDate.toDate() : null,
        updatedAt: appData.updatedAt ? appData.updatedAt.toDate() : null,
        job: jobData ? {
          title: jobData.title,
          department: jobData.department
        } : null,
        student: studentData ? {
          firstName: studentData.firstName,
          lastName: studentData.lastName,
          studentNumber: studentData.studentNumber
        } : null
      });
    }

    res.json({
      success: true,
      statusCode: 200,
      data: {
        applications,
        pagination: {
          currentPage: pageNum,
          totalPages,
          totalApplications,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1
        }
      },
      message: 'Applications retrieved successfully'
    });

  } catch (error) {
    logger.error('Applications retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving applications'
    });
  }
});

// GET /api/applications/:applicationId - Get application details
router.get('/:applicationId', authenticateToken, async (req, res) => {
  try {
    const { applicationId } = req.params;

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

    // Permission checks
    if (req.user.role === 'student' && req.user.userId !== appData.studentId) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view your own applications'
      });
    }

    if (req.user.role === 'hiring_manager') {
      // Check if hiring manager created the job
      const jobDoc = await db.collection('jobs').doc(appData.jobId).get();
      if (jobDoc.exists && jobDoc.data().createdBy !== req.user.userId) {
        return res.status(403).json({
          success: false,
          statusCode: 403,
          error: 'INSUFFICIENT_PERMISSIONS',
          message: 'You can only view applications for jobs you created'
        });
      }
    }
    // Admins can view all applications

    // Get job and student data
    const jobDoc = await db.collection('jobs').doc(appData.jobId).get();
    const jobData = jobDoc.exists ? jobDoc.data() : null;

    const studentDoc = await db.collection('users').doc(appData.studentId).get();
    const studentData = studentDoc.exists ? studentDoc.data() : null;

    res.json({
      success: true,
      statusCode: 200,
      data: {
        application: {
          applicationId: appDoc.id,
          jobId: appData.jobId,
          studentId: appData.studentId,
          qualifications: appData.qualifications,
          cvPath: appData.cvPath,
          status: appData.status,
          aiScore: appData.aiScore,
          submittedDate: appData.submittedDate ? appData.submittedDate.toDate() : null,
          updatedAt: appData.updatedAt ? appData.updatedAt.toDate() : null,
          notes: appData.notes,
          job: jobData ? {
            title: jobData.title,
            description: jobData.description,
            requirements: jobData.requirements,
            department: jobData.department
          } : null,
          student: studentData ? {
            firstName: studentData.firstName,
            lastName: studentData.lastName,
            email: studentData.email,
            studentNumber: studentData.studentNumber,
            department: studentData.department,
            tutStatus: studentData.tutStatus
          } : null
        }
      },
      message: 'Application details retrieved successfully'
    });

  } catch (error) {
    logger.error('Application retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving application details'
    });
  }
});

// PATCH /api/applications/:applicationId/status - Update application status (Admin/Hiring Manager only)
router.patch('/:applicationId/status', authenticateToken, async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'STATUS_REQUIRED',
        message: 'Status is required'
      });
    }

    const validStatuses = ['pending', 'shortlisted', 'rejected', 'interview_scheduled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'INVALID_STATUS',
        message: 'Invalid status value'
      });
    }

    // Check permissions
    if (req.user.role !== 'admin' && req.user.role !== 'hiring_manager') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins and hiring managers can update application status'
      });
    }

    // Get application and check job ownership for hiring managers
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

    if (req.user.role === 'hiring_manager') {
      const jobDoc = await db.collection('jobs').doc(appData.jobId).get();
      if (jobDoc.exists && jobDoc.data().createdBy !== req.user.userId) {
        return res.status(403).json({
          success: false,
          statusCode: 403,
          error: 'INSUFFICIENT_PERMISSIONS',
          message: 'You can only update applications for jobs you created'
        });
      }
    }

    // Update status
    await db.collection('applications').doc(applicationId).update({
      status,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    logger.info(`Application status updated: ${applicationId} to ${status} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        application: {
          applicationId,
          status,
          updatedAt: new Date()
        }
      },
      message: 'Application status updated successfully'
    });

  } catch (error) {
    logger.error('Application status update error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while updating application status'
    });
  }
});

// POST /api/applications/:applicationId/notes - Add notes to application (Admin/Hiring Manager only)
router.post('/:applicationId/notes', authenticateToken, async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { notes } = req.body;

    if (!notes || notes.trim().length === 0) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'NOTES_REQUIRED',
        message: 'Notes are required'
      });
    }

    // Check permissions
    if (req.user.role !== 'admin' && req.user.role !== 'hiring_manager') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins and hiring managers can add notes'
      });
    }

    // Get application and check job ownership for hiring managers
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

    if (req.user.role === 'hiring_manager') {
      const jobDoc = await db.collection('jobs').doc(appData.jobId).get();
      if (jobDoc.exists && jobDoc.data().createdBy !== req.user.userId) {
        return res.status(403).json({
          success: false,
          statusCode: 403,
          error: 'INSUFFICIENT_PERMISSIONS',
          message: 'You can only add notes to applications for jobs you created'
        });
      }
    }

    // Update notes (append to existing notes)
    const existingNotes = appData.notes || '';
    const updatedNotes = existingNotes + (existingNotes ? '\n\n' : '') + notes.trim();

    await db.collection('applications').doc(applicationId).update({
      notes: updatedNotes,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    logger.info(`Notes added to application: ${applicationId} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        application: {
          applicationId,
          notes: updatedNotes,
          updatedAt: new Date()
        }
      },
      message: 'Notes added successfully'
    });

  } catch (error) {
    logger.error('Add notes error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while adding notes'
    });
  }
});

// DELETE /api/applications/:applicationId - Delete application (Admin only)
router.delete('/:applicationId', authenticateToken, async (req, res) => {
  try {
    const { applicationId } = req.params;

    // Only admins can delete applications
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins can delete applications'
      });
    }

    // Check if application exists
    const appDoc = await db.collection('applications').doc(applicationId).get();

    if (!appDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'APPLICATION_NOT_FOUND',
        message: 'Application not found'
      });
    }

    // Delete application
    await db.collection('applications').doc(applicationId).delete();

    logger.info(`Application deleted: ${applicationId} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      message: 'Application deleted successfully'
    });

  } catch (error) {
    logger.error('Application deletion error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while deleting the application'
    });
  }
});

module.exports = router;
