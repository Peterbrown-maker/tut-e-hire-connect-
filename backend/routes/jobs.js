const express = require('express');
const { pool } = require('../config/database');
const { logger } = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/jobs - List jobs with filtering and pagination
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      department,
      status = 'active',
      search,
      sortBy = 'createdat',
      sortOrder = 'desc'
    } = req.query;

    const offset = (page - 1) * limit;
    let query = `
      SELECT j.jobid, j.title, j.description, j.requirements, j.department,
             j.deadline, j.status, j.createdat, j.updatedat,
             u.firstname as adminfirstname, u.lastname as adminlastname,
             COUNT(a.applicationid) as applicationcount
      FROM jobpostings j
      LEFT JOIN users u ON j.adminid = u.userid
      LEFT JOIN applications a ON j.jobid = a.jobid
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    if (department) {
      query += ` AND j.department = $${paramIndex}`;
      params.push(department);
      paramIndex++;
    }

    if (status) {
      query += ` AND j.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    if (search) {
      query += ` AND (j.title ILIKE $${paramIndex} OR j.description ILIKE $${paramIndex} OR j.requirements ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    query += ` GROUP BY j.jobid, u.firstname, u.lastname`;

    // Add sorting
    const validSortFields = ['createdat', 'deadline', 'title'];
    const validSortOrders = ['asc', 'desc'];

    if (validSortFields.includes(sortBy) && validSortOrders.includes(sortOrder.toLowerCase())) {
      query += ` ORDER BY j.${sortBy} ${sortOrder.toUpperCase()}`;
    } else {
      query += ` ORDER BY j.createdat DESC`;
    }

    query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM jobpostings j WHERE 1=1';
    const countParams = [];
    let countParamIndex = 1;

    if (department) {
      countQuery += ` AND j.department = $${countParamIndex}`;
      countParams.push(department);
      countParamIndex++;
    }

    if (status) {
      countQuery += ` AND j.status = $${countParamIndex}`;
      countParams.push(status);
      countParamIndex++;
    }

    if (search) {
      countQuery += ` AND (j.title ILIKE $${countParamIndex} OR j.description ILIKE $${countParamIndex} OR j.requirements ILIKE $${countParamIndex})`;
      countParams.push(`%${search}%`);
    }

    const countResult = await pool.query(countQuery, countParams);
    const totalJobs = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalJobs / limit);

    const jobs = result.rows.map(job => ({
      jobId: job.jobid,
      title: job.title,
      description: job.description,
      requirements: JSON.parse(job.requirements || '[]'),
      department: job.department,
      deadline: job.deadline,
      status: job.status,
      createdAt: job.createdat,
      updatedAt: job.updatedat,
      admin: {
        firstName: job.adminfirstname,
        lastName: job.adminlastname
      },
      applicationCount: parseInt(job.applicationcount)
    }));

    res.json({
      success: true,
      statusCode: 200,
      data: {
        jobs,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalJobs,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      },
      message: 'Jobs retrieved successfully'
    });

  } catch (error) {
    logger.error('Jobs retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving jobs'
    });
  }
});

// POST /api/jobs - Create job (Admin/Hiring Manager only)
router.post('/', authenticateToken, async (req, res) => {
  try {
    // Check permissions
    if (req.user.role !== 'admin' && req.user.role !== 'hiring_manager') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins and hiring managers can create jobs'
      });
    }

    const { title, description, requirements, department, deadline } = req.body;

    if (!title || !description || !requirements || !department || !deadline) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'MISSING_FIELDS',
        message: 'All fields are required'
      });
    }

    // Validate deadline
    const deadlineDate = new Date(deadline);
    if (deadlineDate <= new Date()) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'INVALID_DEADLINE',
        message: 'Deadline must be in the future'
      });
    }

    const result = await pool.query(
      `INSERT INTO jobpostings (title, description, requirements, department, adminid, deadline, status, createdat, updatedat)
       VALUES ($1, $2, $3, $4, $5, $6, 'active', NOW(), NOW())
       RETURNING jobid, title, description, requirements, department, deadline, status, createdat, updatedat`,
      [title, description, JSON.stringify(requirements), department, req.user.userId, deadline]
    );

    const job = result.rows[0];

    logger.info(`Job created: ${job.jobid} by ${req.user.email}`);

    res.status(201).json({
      success: true,
      statusCode: 201,
      data: {
        job: {
          jobId: job.jobid,
          title: job.title,
          description: job.description,
          requirements: JSON.parse(job.requirements),
          department: job.department,
          deadline: job.deadline,
          status: job.status,
          createdAt: job.createdat,
          updatedAt: job.updatedat
        }
      },
      message: 'Job created successfully'
    });

  } catch (error) {
    logger.error('Job creation error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while creating the job'
    });
  }
});

// GET /api/jobs/:jobId - Get job details
router.get('/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;

    const result = await pool.query(
      `SELECT j.jobid, j.title, j.description, j.requirements, j.department,
              j.deadline, j.status, j.createdat, j.updatedat,
              u.firstname as adminfirstname, u.lastname as adminlastname,
              COUNT(a.applicationid) as applicationcount
       FROM jobpostings j
       LEFT JOIN users u ON j.adminid = u.userid
       LEFT JOIN applications a ON j.jobid = a.jobid
       WHERE j.jobid = $1
       GROUP BY j.jobid, u.firstname, u.lastname`,
      [jobId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'JOB_NOT_FOUND',
        message: 'Job not found'
      });
    }

    const job = result.rows[0];

    res.json({
      success: true,
      statusCode: 200,
      data: {
        job: {
          jobId: job.jobid,
          title: job.title,
          description: job.description,
          requirements: JSON.parse(job.requirements || '[]'),
          department: job.department,
          deadline: job.deadline,
          status: job.status,
          createdAt: job.createdat,
          updatedAt: job.updatedat,
          admin: {
            firstName: job.adminfirstname,
            lastName: job.adminlastname
          },
          applicationCount: parseInt(job.applicationcount)
        }
      },
      message: 'Job details retrieved successfully'
    });

  } catch (error) {
    logger.error('Job retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving job details'
    });
  }
});

// PATCH /api/jobs/:jobId - Update job (Admin/Hiring Manager only)
router.patch('/:jobId', authenticateToken, async (req, res) => {
  try {
    const { jobId } = req.params;
    const updates = req.body;

    // Check permissions
    if (req.user.role !== 'admin' && req.user.role !== 'hiring_manager') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins and hiring managers can update jobs'
      });
    }

    // Get current job to check ownership
    const jobCheck = await pool.query(
      'SELECT adminid FROM jobpostings WHERE jobid = $1',
      [jobId]
    );

    if (jobCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'JOB_NOT_FOUND',
        message: 'Job not found'
      });
    }

    if (req.user.role === 'hiring_manager' && jobCheck.rows[0].adminid !== req.user.userId) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only update jobs you created'
      });
    }

    // Build update query
    const updateFields = [];
    const params = [];
    let paramIndex = 1;

    if (updates.title) {
      updateFields.push(`title = $${paramIndex}`);
      params.push(updates.title);
      paramIndex++;
    }

    if (updates.description) {
      updateFields.push(`description = $${paramIndex}`);
      params.push(updates.description);
      paramIndex++;
    }

    if (updates.requirements) {
      updateFields.push(`requirements = $${paramIndex}`);
      params.push(JSON.stringify(updates.requirements));
      paramIndex++;
    }

    if (updates.department) {
      updateFields.push(`department = $${paramIndex}`);
      params.push(updates.department);
      paramIndex++;
    }

    if (updates.deadline) {
      const deadlineDate = new Date(updates.deadline);
      if (deadlineDate <= new Date()) {
        return res.status(400).json({
          success: false,
          statusCode: 400,
          error: 'INVALID_DEADLINE',
          message: 'Deadline must be in the future'
        });
      }
      updateFields.push(`deadline = $${paramIndex}`);
      params.push(updates.deadline);
      paramIndex++;
    }

    if (updates.status) {
      const validStatuses = ['active', 'closed'];
      if (!validStatuses.includes(updates.status)) {
        return res.status(400).json({
          success: false,
          statusCode: 400,
          error: 'INVALID_STATUS',
          message: 'Invalid status value'
        });
      }
      updateFields.push(`status = $${paramIndex}`);
      params.push(updates.status);
      paramIndex++;
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'NO_UPDATES',
        message: 'No valid fields to update'
      });
    }

    updateFields.push(`updatedat = NOW()`);

    const query = `UPDATE jobpostings SET ${updateFields.join(', ')} WHERE jobid = $${paramIndex} RETURNING *`;
    params.push(jobId);

    const result = await pool.query(query, params);

    logger.info(`Job updated: ${jobId} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        job: {
          jobId: result.rows[0].jobid,
          title: result.rows[0].title,
          description: result.rows[0].description,
          requirements: JSON.parse(result.rows[0].requirements || '[]'),
          department: result.rows[0].department,
          deadline: result.rows[0].deadline,
          status: result.rows[0].status,
          updatedAt: result.rows[0].updatedat
        }
      },
      message: 'Job updated successfully'
    });

  } catch (error) {
    logger.error('Job update error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while updating the job'
    });
  }
});

// DELETE /api/jobs/:jobId - Delete job (Admin only)
router.delete('/:jobId', authenticateToken, async (req, res) => {
  try {
    const { jobId } = req.params;

    // Only admins can delete jobs
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins can delete jobs'
      });
    }

    // Check if job exists
    const jobCheck = await pool.query(
      'SELECT jobid FROM jobpostings WHERE jobid = $1',
      [jobId]
    );

    if (jobCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'JOB_NOT_FOUND',
        message: 'Job not found'
      });
    }

    // Delete job
    await pool.query('DELETE FROM jobpostings WHERE jobid = $1', [jobId]);

    logger.info(`Job deleted: ${jobId} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      message: 'Job deleted successfully'
    });

  } catch (error) {
    logger.error('Job deletion error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while deleting the job'
    });
  }
});

// GET /api/jobs/search - Advanced job search
router.get('/search', async (req, res) => {
  try {
    const { q, department, experience, location, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT j.jobid, j.title, j.description, j.requirements, j.department,
             j.deadline, j.status, j.createdat,
             u.firstname as adminfirstname, u.lastname as adminlastname,
             COUNT(a.applicationid) as applicationcount
      FROM jobpostings j
      LEFT JOIN users u ON j.adminid = u.userid
      LEFT JOIN applications a ON j.jobid = a.jobid
      WHERE j.status = 'active' AND j.deadline > NOW()
    `;
    const params = [];
    let paramIndex = 1;

    if (q) {
      query += ` AND (j.title ILIKE $${paramIndex} OR j.description ILIKE $${paramIndex} OR j.requirements ILIKE $${paramIndex})`;
      params.push(`%${q}%`);
      paramIndex++;
    }

    if (department) {
      query += ` AND j.department = $${paramIndex}`;
      params.push(department);
      paramIndex++;
    }

    query += ` GROUP BY j.jobid, u.firstname, u.lastname ORDER BY j.createdat DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM jobpostings j WHERE j.status = \'active\' AND j.deadline > NOW()';
    const countParams = [];
    let countParamIndex = 1;

    if (q) {
      countQuery += ` AND (j.title ILIKE $${countParamIndex} OR j.description ILIKE $${countParamIndex} OR j.requirements ILIKE $${countParamIndex})`;
      countParams.push(`%${q}%`);
      countParamIndex++;
    }

    if (department) {
      countQuery += ` AND j.department = $${countParamIndex}`;
      countParams.push(department);
    }

    const countResult = await pool.query(countQuery, countParams);
    const totalJobs = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalJobs / limit);

    const jobs = result.rows.map(job => ({
      jobId: job.jobid,
      title: job.title,
      description: job.description,
      requirements: JSON.parse(job.requirements || '[]'),
      department: job.department,
      deadline: job.deadline,
      createdAt: job.createdat,
      admin: {
        firstName: job.adminfirstname,
        lastName: job.adminlastname
      },
      applicationCount: parseInt(job.applicationcount)
    }));

    res.json({
      success: true,
      statusCode: 200,
      data: {
        jobs,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalJobs,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      },
      message: 'Job search completed successfully'
    });

  } catch (error) {
    logger.error('Job search error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while searching jobs'
    });
  }
});

// GET /api/jobs/:jobId/analytics - Job analytics (Admin/Hiring Manager only)
router.get('/:jobId/analytics', authenticateToken, async (req, res) => {
  try {
    const { jobId } = req.params;

    // Check permissions
    if (req.user.role !== 'admin' && req.user.role !== 'hiring_manager') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins and hiring managers can view job analytics'
      });
    }

    // Check job ownership for hiring managers
    if (req.user.role === 'hiring_manager') {
      const jobCheck = await pool.query(
        'SELECT adminid FROM jobpostings WHERE jobid = $1',
        [jobId]
      );

      if (jobCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          statusCode: 404,
          error: 'JOB_NOT_FOUND',
          message: 'Job not found'
        });
      }

      if (jobCheck.rows[0].adminid !== req.user.userId) {
        return res.status(403).json({
          success: false,
          statusCode: 403,
          error: 'INSUFFICIENT_PERMISSIONS',
          message: 'You can only view analytics for jobs you created'
        });
      }
    }

    // Get application statistics
    const statsResult = await pool.query(
      `SELECT
        COUNT(*) as total_applications,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_applications,
        COUNT(CASE WHEN status = 'shortlisted' THEN 1 END) as shortlisted_applications,
        COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected_applications,
        COUNT(CASE WHEN status = 'interview_scheduled' THEN 1 END) as interview_scheduled_applications,
        AVG(aiscore) as average_ai_score,
        MIN(aiscore) as min_ai_score,
        MAX(aiscore) as max_ai_score
       FROM applications WHERE jobid = $1`,
      [jobId]
    );

    const stats = statsResult.rows[0];

    // Get daily application trends (last 30 days)
    const trendsResult = await pool.query(
      `SELECT DATE(submitteddate) as date, COUNT(*) as count
       FROM applications
       WHERE jobid = $1 AND submitteddate >= NOW() - INTERVAL '30 days'
       GROUP BY DATE(submitteddate)
       ORDER BY DATE(submitteddate)`,
      [jobId]
    );

    const trends = trendsResult.rows.map(row => ({
      date: row.date,
      count: parseInt(row.count)
    }));

    res.json({
      success: true,
      statusCode: 200,
      data: {
        analytics: {
          totalApplications: parseInt(stats.total_applications),
          pendingApplications: parseInt(stats.pending_applications),
          shortlistedApplications: parseInt(stats.shortlisted_applications),
          rejectedApplications: parseInt(stats.rejected_applications),
          interviewScheduledApplications: parseInt(stats.interview_scheduled_applications),
          averageAIScore: parseFloat(stats.average_ai_score) || 0,
          minAIScore: parseFloat(stats.min_ai_score) || 0,
          maxAIScore: parseFloat(stats.max_ai_score) || 0,
          applicationTrends: trends
        }
      },
      message: 'Job analytics retrieved successfully'
    });

  } catch (error) {
    logger.error('Job analytics error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving job analytics'
    });
  }
});

module.exports = router;
