const express = require('express');
const { pool } = require('../config/database');
const { logger } = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/academic-records/:studentId
router.get('/:studentId', authenticateToken, async (req, res) => {
  try {
    const { studentId } = req.params;

    // Check permissions - only the student themselves, admins, or hiring managers can view
    if (req.user.role === 'student' && req.user.userId !== studentId) {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only view your own academic records'
      });
    }

    const result = await pool.query(
      `SELECT recordid, coursecode, grade, credits, semester, academicaverage, createdat
       FROM academicrecords
       WHERE studentid = $1
       ORDER BY semester DESC, coursecode ASC`,
      [studentId]
    );

    const records = result.rows.map(record => ({
      recordId: record.recordid,
      courseCode: record.coursecode,
      grade: record.grade,
      credits: record.credits,
      semester: record.semester,
      academicAverage: record.academicaverage,
      createdAt: record.createdat
    }));

    res.json({
      success: true,
      statusCode: 200,
      data: { records },
      message: 'Academic records retrieved successfully'
    });

  } catch (error) {
    logger.error('Academic records retrieval error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while retrieving academic records'
    });
  }
});

// GET /api/academic-records/verify/:studentId
router.get('/verify/:studentId', authenticateToken, async (req, res) => {
  try {
    const { studentId } = req.params;

    // Only admins and hiring managers can verify academic records
    if (req.user.role !== 'admin' && req.user.role !== 'hiring_manager') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins and hiring managers can verify academic records'
      });
    }

    // Get student info and academic records
    const studentResult = await pool.query(
      'SELECT firstname, lastname, studentnumber, department FROM users u JOIN students s ON u.userid = s.studentid WHERE u.userid = $1',
      [studentId]
    );

    if (studentResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'STUDENT_NOT_FOUND',
        message: 'Student not found'
      });
    }

    const student = studentResult.rows[0];

    // Calculate GPA
    const recordsResult = await pool.query(
      'SELECT grade, credits FROM academicrecords WHERE studentid = $1',
      [studentId]
    );

    let totalPoints = 0;
    let totalCredits = 0;

    recordsResult.rows.forEach(record => {
      const gradePoints = { 'A': 4.0, 'B': 3.0, 'C': 2.0, 'D': 1.0, 'F': 0.0 }[record.grade] || 0;
      totalPoints += gradePoints * record.credits;
      totalCredits += record.credits;
    });

    const gpa = totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : 0;

    res.json({
      success: true,
      statusCode: 200,
      data: {
        student: {
          studentId,
          firstName: student.firstname,
          lastName: student.lastname,
          studentNumber: student.studentnumber,
          department: student.department
        },
        gpa: parseFloat(gpa),
        totalCredits,
        verificationDate: new Date().toISOString()
      },
      message: 'Academic records verified successfully'
    });

  } catch (error) {
    logger.error('Academic records verification error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while verifying academic records'
    });
  }
});

// POST /api/academic-records/calculate-average
router.post('/calculate-average', authenticateToken, async (req, res) => {
  try {
    const { studentId } = req.body;

    // Only admins and hiring managers can calculate averages
    if (req.user.role !== 'admin' && req.user.role !== 'hiring_manager') {
      return res.status(403).json({
        success: false,
        statusCode: 403,
        error: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only admins and hiring managers can calculate academic averages'
      });
    }

    const recordsResult = await pool.query(
      'SELECT grade, credits FROM academicrecords WHERE studentid = $1',
      [studentId]
    );

    if (recordsResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'NO_RECORDS_FOUND',
        message: 'No academic records found for this student'
      });
    }

    let totalPoints = 0;
    let totalCredits = 0;

    recordsResult.rows.forEach(record => {
      const gradePoints = { 'A': 4.0, 'B': 3.0, 'C': 2.0, 'D': 1.0, 'F': 0.0 }[record.grade] || 0;
      totalPoints += gradePoints * record.credits;
      totalCredits += record.credits;
    });

    const average = totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : 0;

    // Update academic average in database
    await pool.query(
      'UPDATE academicrecords SET academicaverage = $1 WHERE studentid = $2',
      [parseFloat(average), studentId]
    );

    res.json({
      success: true,
      statusCode: 200,
      data: {
        studentId,
        academicAverage: parseFloat(average),
        totalCredits,
        calculationDate: new Date().toISOString()
      },
      message: 'Academic average calculated and updated successfully'
    });

  } catch (error) {
    logger.error('Academic average calculation error:', error);
    res.status(500).json({
      success: false,
      statusCode: 500,
      error: 'INTERNAL_ERROR',
      message: 'An error occurred while calculating academic average'
    });
  }
});

module.exports = router;
