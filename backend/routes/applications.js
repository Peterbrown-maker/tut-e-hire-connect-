const express = require('express');
const multer = require('multer');
const path = require('path');
const { pool } = require('../config/database');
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

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Check if job exists and is active
      const jobResult = await client.query(
        'SELECT jobid, deadline, status FROM jobpostings WHERE jobid = $1',
        [jobId]
      );

      if (jobResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          statusCode: 404,
          error: 'JOB_NOT_FOUND',
          message: 'Job not found'
        });
      }

      const job = jobResult.rows[0];

      if (job.status !== 'active') {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          statusCode: 400,
          error: 'JOB_INACTIVE',
          message: 'This job is no longer accepting applications'
        });
      }

      if (new Date(job.deadline) < new Date()) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          statusCode: 400,
          error: 'DEADLINE_PASSED',
          message: 'Application deadline has passed'
        });
      }

      // Check if student already applied
      const existingApplication = await client.query(
        'SELECT applicationid FROM applications WHERE jobid = $1 AND studentid = $2',
        [jobId, req.user.userId]
      );

      if (existingApplication.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          statusCode: 409,
          error: 'ALREADY_APPLIED',
          message: 'You have already applied for this job'
        });
      }

      // Insert application
      const applicationResult = await client.query(
        `INSERT INTO applications (jobid, studentid, qualifications, cvpath, status, submitteddate, updatedat)
         VALUES ($1, $2, $3, $4, 'pending', NOW(), NOW())
         RETURNING applicationid, jobid, studentid, qualifications, cvpath, status, submitteddate, updatedat`,
        [jobId, req.user.userId, JSON.stringify(qualifications), req.file.path]
      );

      await client.query('COMMIT');

      const application = applicationResult.rows[0];

      logger.info(`Application submitted: ${application.applicationid} by student ${req.user.userId}`);

      res.status(201).json({
        success: true,
        statusCode: 201,
        data: {
          application: {
            applicationId: application.applicationid,
            jobId: application.jobid,
            studentId: application.studentid,
            qualifications: JSON.parse(application.qualifications),
            cvPath: application.cvpath,
            status: application.status,
            submittedDate: application.submitteddate,
            updatedAt: application.updatedat
          }
        },
        message: 'Application submitted successfully'
      });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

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
    const offset = (page - 1) * limit;

    let query = `
      SELECT a.applicationid, a.jobid, a.studentid, a.qualifications, a.cvpath, a.status,
             a.aiscore, a.submitteddate, a.updatedat,
             j.title as jobtitle, j.department,
             u.firstname as studentfirstname, u.lastname as studentlastname,
             s.studentnumber
      FROM applications a
      JOIN jobpostings j ON a.jobid = j.jobid
      JOIN users u ON a.studentid = u.userid
      LEFT JOIN students s ON a.studentid = s.studentid
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    // Permission checks
    if (req.user.role === 'student') {
      // Students can only see their own applications
      query += ` AND a.studentid = $${paramIndex}`;
      params.push(req.user.userId);
      paramIndex++;
    } else if (req.user.role === 'hiring_manager') {
      // Hiring managers can see applications for jobs they created
      query += ` AND j.adminid = $${paramIndex}`;
      params.push(req.user.userId);
      paramIndex++;
    }
    // Admins can see all applications

    if (jobId) {
      query += ` AND a.jobid = $${paramIndex}`;
      params.push(jobId);
      paramIndex++;
    }

    if (studentId && req.user.role === 'admin') {
      query += ` AND a.studentid = $${paramIndex}`;
      params.push(studentId);
      paramIndex++;
    }

    if (status) {
      query += ` AND a.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    query += ` ORDER BY a.submitteddate DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM applications a JOIN jobpostings j ON a.jobid = j.jobid WHERE 1=1';
    const countParams = [];
    let countParamIndex = 1;

    if (req.user.role === 'student') {
      countQuery += ` AND a.studentid = $${countParamIndex}`;
      countParams.push(req.user.userId);
      countParamIndex++;
    } else if (req.user.role === 'hiring_manager') {
      countQuery += ` AND j.adminid = $${countParamIndex}`;
      countParams.push(req.user.userId);
      countParamIndex++;
    }

    if (jobId) {
      countQuery += ` AND a.jobid = $${countParamIndex}`;
      countParams.push(jobId);
      countParamIndex++;
    }

    if (studentId && req.user.role === 'admin') {
      countQuery += ` AND a.studentid = $${countParamIndex}`;
      countParams.push(studentId);
      countParamIndex++;
    }

    if (status) {
      countQuery += ` AND a.status = $${countParamIndex}`;
      countParams.push(status);
    }

    const countResult = await pool.query(countQuery, countParams);
    const totalApplications = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalApplications / limit);

    const applications = result.rows.map(app => ({
      applicationId: app.applicationid,
      jobId: app.jobid,
      studentId: app.studentid,
      qualifications: JSON.parse(app.qualifications),
      cvPath: app.cvpath,
      status: app.status,
      aiScore: app.aiscore,
      submittedDate: app.submitteddate,
      updatedAt: app.updatedat,
      job: {
        title: app.jobtitle,
        department: app.department
      },
      student: {
        firstName: app.studentfirstname,
        lastName: app.studentlastname,
        studentNumber: app.studentnumber
      }
    }));

    res.json({
      success: true,
      statusCode: 200,
      data: {
        applications,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalApplications,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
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

    const result = await pool.query(
      `SELECT a.applicationid, a.jobid, a.studentid, a.qualifications, a.cvpath, a.status,
              a.aiscore, a.submitteddate, a.updatedat, a.notes,
              j.title as jobtitle, j.description as jobdescription, j.requirements as jobrequirements, j.department,
              u.firstname as studentfirstname, u.lastname as studentlastname, u.email as studentemail,
              s.studentnumber, s.department as studentdepartment, s.tutstatus
       FROM applications a
       JOIN jobpostings j ON a.jobid = j.jobid
       JOIN users u ON a.studentid = u.userid
       LEFT JOIN students s ON a.studentid = s.studentid
       WHERE a.applicationid = $1`,
      [applicationId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'APPLICATION_NOT_FOUND',
        message: 'Application not found'
      });
    }

    const app = result.rows[0];

    // Permission checks
    if (req.user.role === 'student' && req.user.userId !== app.studentid) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view your own applications'
      });
    }

    if (req.user.role === 'hiring_manager') {
      // Check if hiring manager created the job
      const jobCheck = await pool.query(
        'SELECT adminid FROM jobpostings WHERE jobid = $1',
        [app.jobid]
      );
      if (jobCheck.rows[0].adminid !== req.user.userId) {
        return res.status(403).json({
          success: false,
          statusCode: 403,
          error: 'INSUFFICIENT_PERMISSIONS',
          message: 'You can only view applications for jobs you created'
        });
      }
    }
    // Admins can view all applications

    res.json({
      success: true,
      statusCode: 200,
      data: {
        application: {
          applicationId: app.applicationid,
          jobId: app.jobid,
          studentId: app.studentid,
          qualifications: JSON.parse(app.qualifications),
          cvPath: app.cvpath,
          status: app.status,
          aiScore: app.aiscore,
          submittedDate: app.submitteddate,
          updatedAt: app.updatedat,
          notes: app.notes,
          job: {
            title: app.jobtitle,
            description: app.jobdescription,
            requirements: JSON.parse(app.jobrequirements),
            department: app.department
          },
          student: {
            firstName: app.studentfirstname,
            lastName: app.studentlastname,
            email: app.studentemail,
            studentNumber: app.studentnumber,
            department: app.studentdepartment,
            tutStatus: app.tutstatus
          }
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
    const appResult = await pool.query(
      'SELECT a.applicationid, j.adminid FROM applications a JOIN jobpostings j ON a.jobid = j.jobid WHERE a.applicationid = $1',
      [applicationId]
    );

    if (appResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'APPLICATION_NOT_FOUND',
        message: 'Application not found'
      });
    }

    if (req.user.role === 'hiring_manager' && appResult.rows[0].adminid !== req.user.userId) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only update applications for jobs you created'
      });
    }

    // Update status
    const result = await pool.query(
      'UPDATE applications SET status = $1, updatedat = NOW() WHERE applicationid = $2 RETURNING applicationid, status, updatedat',
      [status, applicationId]
    );

    logger.info(`Application status updated: ${applicationId} to ${status} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        application: {
          applicationId: result.rows[0].applicationid,
          status: result.rows[0].status,
          updatedAt: result.rows[0].updatedat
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
    const appResult = await pool.query(
      'SELECT a.applicationid, j.adminid FROM applications a JOIN jobpostings j ON a.jobid = j.jobid WHERE a.applicationid = $1',
      [applicationId]
    );

    if (appResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'APPLICATION_NOT_FOUND',
        message: 'Application not found'
      });
    }

    if (req.user.role === 'hiring_manager' && appResult.rows[0].adminid !== req.user.userId) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only add notes to applications for jobs you created'
      });
    }

    // Update notes (append to existing notes)
    const result = await pool.query(
      'UPDATE applications SET notes = COALESCE(notes || E\'\n\n\', \'\') || $1, updatedat = NOW() WHERE applicationid = $2 RETURNING applicationid, notes, updatedat',
      [notes.trim(), applicationId]
    );

    logger.info(`Notes added to application: ${applicationId} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        application: {
          applicationId: result.rows[0].applicationid,
          notes: result.rows[0].notes,
          updatedAt: result.rows[0].updatedat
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
    const appCheck = await pool.query(
      'SELECT applicationid FROM applications WHERE applicationid = $1',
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

    // Delete application
    await pool.query('DELETE FROM applications WHERE applicationid = $1', [applicationId]);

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
