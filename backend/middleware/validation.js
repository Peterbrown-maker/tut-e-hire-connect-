const { validationResult } = require('express-validator');

// Middleware to handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      error: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details: errors.array().map(error => ({
        field: error.param,
        message: error.msg,
        value: error.value
      }))
    });
  }
  next();
};

// Validation rules for user registration
const validateUserRegistration = [
  require('express-validator').body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  require('express-validator').body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
  require('express-validator').body('firstName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name is required and must be less than 50 characters'),
  require('express-validator').body('lastName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name is required and must be less than 50 characters'),
  require('express-validator').body('role')
    .isIn(['student', 'admin', 'hiring_manager'])
    .withMessage('Role must be student, admin, or hiring_manager'),
  handleValidationErrors
];

// Validation rules for login
const validateLogin = [
  require('express-validator').body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  require('express-validator').body('password')
    .notEmpty()
    .withMessage('Password is required'),
  handleValidationErrors
];

// Validation rules for job posting
const validateJobPosting = [
  require('express-validator').body('title')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Job title is required and must be less than 200 characters'),
  require('express-validator').body('description')
    .trim()
    .isLength({ min: 10 })
    .withMessage('Job description must be at least 10 characters long'),
  require('express-validator').body('requirements')
    .isArray({ min: 1 })
    .withMessage('At least one requirement is needed'),
  require('express-validator').body('department')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Department is required and must be less than 100 characters'),
  require('express-validator').body('deadline')
    .isISO8601()
    .withMessage('Deadline must be a valid date')
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error('Deadline must be in the future');
      }
      return true;
    }),
  handleValidationErrors
];

// Validation rules for application submission
const validateApplication = [
  require('express-validator').body('jobId')
    .isUUID()
    .withMessage('Valid job ID is required'),
  require('express-validator').body('qualifications')
    .isObject()
    .withMessage('Qualifications must be an object'),
  handleValidationErrors
];

// Validation rules for interview scheduling
const validateInterview = [
  require('express-validator').body('applicationId')
    .isUUID()
    .withMessage('Valid application ID is required'),
  require('express-validator').body('scheduledDate')
    .isISO8601()
    .withMessage('Scheduled date must be a valid date')
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error('Scheduled date must be in the future');
      }
      return true;
    }),
  require('express-validator').body('interviewerId')
    .isUUID()
    .withMessage('Valid interviewer ID is required'),
  handleValidationErrors
];

module.exports = {
  validateUserRegistration,
  validateLogin,
  validateJobPosting,
  validateApplication,
  validateInterview,
  handleValidationErrors
};
