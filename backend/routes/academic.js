const express = require('express');
const admin = require('firebase-admin');
const { db } = require('../config/database');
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

    const recordsSnapshot = await db.collection('academicRecords')
      .where('studentId', '==', studentId)
      .orderBy('semester', 'desc')
      .orderBy('courseCode', 'asc')
      .get();

    const records = recordsSnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        recordId: doc.id,
        courseCode: data.courseCode,
        grade: data.grade,
        credits: data.credits,
        semester: data.semester,
        academicAverage: data.academicAverage,
        createdAt: data.createdAt ? data.createdAt.toDate() : null
      };
    });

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

    // Get student info
    const userDoc = await db.collection('users').doc(studentId).get();
    const studentDoc = await db.collection('students').doc(studentId).get();

    if (!userDoc.exists || !studentDoc.exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'STUDENT_NOT_FOUND',
        message: 'Student not found'
      });
    }

    const userData = userDoc.data();
    const studentData = studentDoc.data();

    // Calculate GPA
    const recordsSnapshot = await db.collection('academicRecords')
      .where('studentId', '==', studentId)
      .get();

    let totalPoints = 0;
    let totalCredits = 0;

    recordsSnapshot.docs.forEach(doc => {
      const record = doc.data();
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

    const recordsSnapshot = await db.collection('academicRecords')
      .where('studentId', '==', studentId)
      .get();

    if (recordsSnapshot.empty) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        error: 'NO_RECORDS_FOUND',
        message: 'No academic records found for this student'
      });
    }

    let totalPoints = 0;
    let totalCredits = 0;

    recordsSnapshot.docs.forEach(doc => {
      const record = doc.data();
      const gradePoints = { 'A': 4.0, 'B': 3.0, 'C': 2.0, 'D': 1.0, 'F': 0.0 }[record.grade] || 0;
      totalPoints += gradePoints * record.credits;
      totalCredits += record.credits;
    });

    const average = totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : 0;

    // Update academic average in all records for this student
    const batch = db.batch();
    recordsSnapshot.docs.forEach(doc => {
      batch.update(doc.ref, {
        academicAverage: parseFloat(average),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    });
    await batch.commit();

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
