const { Pool } = require('pg');
require('dotenv').config();

// Create a pool instance
const pool = new Pool({
  host:  'localhost',
  port:  5432,
  database: 'tut_ehire',
  user: 'postgres',
  password:'your_password',
  max: 20, // Maximum number of clients in the pool
  idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
  connectionTimeoutMillis: 2000, // Return an error after 2 seconds if connection could not be established
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Handle pool errors
pool.on('error', (err, client) => {
  console.error('Unexpected error on idle client', err);
  process.exit(-1);
});

// Test database connection
pool.on('connect', (client) => {
  console.log('New client connected to the database');
});

module.exports = { pool };
