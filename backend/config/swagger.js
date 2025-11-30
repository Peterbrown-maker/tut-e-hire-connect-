const swaggerJSDoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'TUT E-Hiring System API',
      version: '1.0.0',
      description: 'API for the Integrated Student E-Hiring System at Tshwane University of Technology',
      contact: {
        name: 'TUT Development Team',
        email: 'dev@tut.ac.za'
      },
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server',
      },
      {
        url: 'https://api.tut-ehire.ac.za',
        description: 'Production server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            userId: { type: 'string', format: 'uuid' },
            email: { type: 'string', format: 'email' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            role: { type: 'string', enum: ['student', 'admin', 'hiring_manager'] },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' }
          }
        },
        JobPosting: {
          type: 'object',
          properties: {
            jobId: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            description: { type: 'string' },
            requirements: { type: 'array', items: { type: 'string' } },
            department: { type: 'string' },
            deadline: { type: 'string', format: 'date-time' },
            status: { type: 'string', enum: ['active', 'closed'] },
            createdAt: { type: 'string', format: 'date-time' }
          }
        },
        Application: {
          type: 'object',
          properties: {
            applicationId: { type: 'string', format: 'uuid' },
            studentId: { type: 'string', format: 'uuid' },
            jobId: { type: 'string', format: 'uuid' },
            qualifications: { type: 'object' },
            status: { type: 'string', enum: ['pending', 'shortlisted', 'rejected', 'interview_scheduled'] },
            aiScore: { type: 'number', format: 'float' },
            submittedDate: { type: 'string', format: 'date-time' }
          }
        },
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            statusCode: { type: 'integer' },
            error: { type: 'string' },
            message: { type: 'string' },
            details: { type: 'array', items: { type: 'object' } }
          }
        },
        Success: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            statusCode: { type: 'integer' },
            data: { type: 'object' },
            message: { type: 'string' }
          }
        }
      }
    },
    security: [
      {
        bearerAuth: []
      }
    ]
  },
  apis: ['./routes/*.js'], // Path to the API routes
};

const specs = swaggerJSDoc(options);

module.exports = specs;
