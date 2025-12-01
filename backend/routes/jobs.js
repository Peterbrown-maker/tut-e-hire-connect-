const express = require('express');
const { db } = require('../config/database');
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
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    let query = db.collection('jobs');
    let countQuery = db.collection('jobs');

    // Apply filters
    if (status) {
      query = query.where('status', '==', status);
      countQuery = countQuery.where('status', '==', status);
    }

    if (department) {
      query = query.where('department', '==', department);
      countQuery = countQuery.where('department', '==', department);
    }

    // Get total count
    const countSnapshot = await countQuery.get();
    const totalJobs = countSnapshot.size;
    const totalPages = Math.ceil(totalJobs / limit);
    const offset = (page - 1) * limit;

    // Apply sorting
    const validSortFields = ['createdAt', 'deadline', 'title'];
    const validSortOrders = ['asc', 'desc'];

    if (validSortFields.includes(sortBy)) {
      query = query.orderBy(sortBy, sortOrder.toLowerCase());
    } else {
      query = query.orderBy('createdAt', 'desc');
    }

    // Apply pagination
    query = query.limit(parseInt(limit)).offset(offset);

    const snapshot = await query.get();

    const jobs = [];
    for (const doc of snapshot.docs) {
      const jobData = doc.data();

      // Get admin details
      let admin = { firstName: '', lastName: '' };
      if (jobData.adminId) {
        const adminDoc = await db.collection('users').doc(jobData.adminId).get();
        if (adminDoc.exists) {
          const adminData = adminDoc.data();
          admin = {
            firstName: adminData.firstName || '',
            lastName: adminData.lastName || ''
          };
        }
      }

      // Get application count
      const applicationsSnapshot = await db.collection('applications').where('jobId', '==', doc.id).get();
      const applicationCount = applicationsSnapshot.size;

      jobs.push({
        jobId: doc.id,
        title: jobData.title,
        description: jobData.description,
        requirements: jobData.requirements || [],
        department: jobData.department,
        deadline: jobData.deadline,
        status: jobData.status,
        createdAt: jobData.createdAt,
        updatedAt: jobData.updatedAt,
        admin,
        applicationCount
      });
    }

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

    const jobData = {
      title,
      description,
      requirements,
      department,
      adminId: req.user.userId,
      deadline: new Date(deadline),
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const docRef = await db.collection('jobs').add(jobData);

    logger.info(`Job created: ${docRef.id} by ${req.user.email}`);

    res.status(201).json({
      success: true,
      statusCode: 201,
      data: {
        job: {
          jobId: docRef.id,
          title,
          description,
          requirements,
          department,
          deadline: jobData.deadline,
          status: jobData.status,
          createdAt: jobData.createdAt,
          updatedAt: jobData.updatedAt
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

    const doc = await db.collection('jobs').doc(jobId).get();

    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'JOB_NOT_FOUND',
        message: 'Job not found'
      });
    }

    const jobData = doc.data();

    // Get admin details
    let admin = { firstName: '', lastName: '' };
    if (jobData.adminId) {
      const adminDoc = await db.collection('users').doc(jobData.adminId).get();
      if (adminDoc.exists) {
        const adminData = adminDoc.data();
        admin = {
          firstName: adminData.firstName || '',
          lastName: adminData.lastName || ''
        };
      }
    }

    // Get application count
    const applicationsSnapshot = await db.collection('applications').where('jobId', '==', jobId).get();
    const applicationCount = applicationsSnapshot.size;

    res.json({
      success: true,
      statusCode: 200,
      data: {
        job: {
          jobId: doc.id,
          title: jobData.title,
          description: jobData.description,
          requirements: jobData.requirements || [],
          department: jobData.department,
          deadline: jobData.deadline,
          status: jobData.status,
          createdAt: jobData.createdAt,
          updatedAt: jobData.updatedAt,
          admin,
          applicationCount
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

    if (req.user.role === 'hiring_manager' && jobData.adminId !== req.user.userId) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only update jobs you created'
      });
    }

    // Build update object
    const updateData = {};

    if (updates.title !== undefined) {
      updateData.title = updates.title;
    }

    if (updates.description !== undefined) {
      updateData.description = updates.description;
    }

    if (updates.requirements !== undefined) {
      updateData.requirements = updates.requirements;
    }

    if (updates.department !== undefined) {
      updateData.department = updates.department;
    }

    if (updates.deadline !== undefined) {
      const deadlineDate = new Date(updates.deadline);
      if (deadlineDate <= new Date()) {
        return res.status(400).json({
          success: false,
          statusCode: 400,
          error: 'INVALID_DEADLINE',
          message: 'Deadline must be in the future'
        });
      }
      updateData.deadline = new Date(updates.deadline);
    }

    if (updates.status !== undefined) {
      const validStatuses = ['active', 'closed'];
      if (!validStatuses.includes(updates.status)) {
        return res.status(400).json({
          success: false,
          statusCode: 400,
          error: 'INVALID_STATUS',
          message: 'Invalid status value'
        });
      }
      updateData.status = updates.status;
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'NO_UPDATES',
        message: 'No valid fields to update'
      });
    }

    updateData.updatedAt = new Date();

    await db.collection('jobs').doc(jobId).update(updateData);

    logger.info(`Job updated: ${jobId} by ${req.user.email}`);

    res.json({
      success: true,
      statusCode: 200,
      data: {
        job: {
          jobId,
          title: updateData.title || jobData.title,
          description: updateData.description || jobData.description,
          requirements: updateData.requirements || jobData.requirements,
          department: updateData.department || jobData.department,
          deadline: updateData.deadline || jobData.deadline,
          status: updateData.status || jobData.status,
          updatedAt: updateData.updatedAt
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
    const jobDoc = await db.collection('jobs').doc(jobId).get();

    if (!jobDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'JOB_NOT_FOUND',
        message: 'Job not found'
      });
    }

    // Delete job
    await db.collection('jobs').doc(jobId).delete();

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

    let query = db.collection('jobs').where('status', '==', 'active');
    let countQuery = db.collection('jobs').where('status', '==', 'active');

    // Apply filters
    if (department) {
      query = query.where('department', '==', department);
      countQuery = countQuery.where('department', '==', department);
    }

    // Get total count
    const countSnapshot = await countQuery.get();
    const totalJobs = countSnapshot.size;
    const totalPages = Math.ceil(totalJobs / limit);

    // Apply sorting
    query = query.orderBy('createdAt', 'desc');

    // Apply pagination
    query = query.limit(parseInt(limit)).offset(offset);

    const snapshot = await query.get();

    const jobs = [];
    for (const doc of snapshot.docs) {
      const jobData = doc.data();

      // Filter by search query if provided
      if (q) {
        const searchText = `${jobData.title} ${jobData.description} ${JSON.stringify(jobData.requirements)}`.toLowerCase();
        if (!searchText.includes(q.toLowerCase())) {
          continue;
        }
      }

      // Get admin details
      let admin = { firstName: '', lastName: '' };
      if (jobData.adminId) {
        const adminDoc = await db.collection('users').doc(jobData.adminId).get();
        if (adminDoc.exists) {
          const adminData = adminDoc.data();
          admin = {
            firstName: adminData.firstName || '',
            lastName: adminData.lastName || ''
          };
        }
      }

      // Get application count
      const applicationsSnapshot = await db.collection('applications').where('jobId', '==', doc.id).get();
      const applicationCount = applicationsSnapshot.size;

      jobs.push({
        jobId: doc.id,
        title: jobData.title,
        description: jobData.description,
        requirements: jobData.requirements || [],
        department: jobData.department,
        deadline: jobData.deadline,
        createdAt: jobData.createdAt,
        admin,
        applicationCount
      });
    }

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

    // Check if job exists and get job data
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

    // Check job ownership for hiring managers
    if (req.user.role === 'hiring_manager' && jobData.adminId !== req.user.userId) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view analytics for jobs you created'
      });
    }

    // Get all applications for this job
    const applicationsSnapshot = await db.collection('applications').where('jobId', '==', jobId).get();
    const applications = applicationsSnapshot.docs.map(doc => doc.data());

    // Calculate application statistics
    const totalApplications = applications.length;
    const pendingApplications = applications.filter(app => app.status === 'pending').length;
    const shortlistedApplications = applications.filter(app => app.status === 'shortlisted').length;
    const rejectedApplications = applications.filter(app => app.status === 'rejected').length;
    const interviewScheduledApplications = applications.filter(app => app.status === 'interview_scheduled').length;

    // Calculate AI score statistics
    const aiScores = applications.map(app => app.aiScore || 0).filter(score => score > 0);
    const averageAIScore = aiScores.length > 0 ? aiScores.reduce((sum, score) => sum + score, 0) / aiScores.length : 0;
    const minAIScore = aiScores.length > 0 ? Math.min(...aiScores) : 0;
    const maxAIScore = aiScores.length > 0 ? Math.max(...aiScores) : 0;

    // Get daily application trends (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const trendsMap = new Map();

    applications.forEach(app => {
      if (app.submittedDate && app.submittedDate.toDate() >= thirtyDaysAgo) {
        const date = app.submittedDate.toDate().toISOString().split('T')[0]; // YYYY-MM-DD format
        trendsMap.set(date, (trendsMap.get(date) || 0) + 1);
      }
    });

    const applicationTrends = Array.from(trendsMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    res.json({
      success: true,
      statusCode: 200,
      data: {
        analytics: {
          totalApplications,
          pendingApplications,
          shortlistedApplications,
          rejectedApplications,
          interviewScheduledApplications,
          averageAIScore: parseFloat(averageAIScore.toFixed(2)),
          minAIScore,
          maxAIScore,
          applicationTrends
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
