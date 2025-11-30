const { pool } = require('../config/database');
const fs = require('fs');
const path = require('path');

async function runMigrations() {
  const client = await pool.connect();

  try {
    // Create migrations table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        executed_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Get list of migration files
    const migrationsDir = path.join(__dirname, 'migrations');
    const migrationFiles = fs.readdirSync(migrationsDir).sort();

    for (const file of migrationFiles) {
      if (path.extname(file) === '.sql') {
        // Check if migration has already been executed
        const result = await client.query(
          'SELECT id FROM migrations WHERE name = $1',
          [file]
        );

        if (result.rows.length === 0) {
          console.log(`Running migration: ${file}`);

          // Read and execute migration
          const migrationPath = path.join(migrationsDir, file);
          const migrationSQL = fs.readFileSync(migrationPath, 'utf8');

          await client.query(migrationSQL);

          // Record migration as executed
          await client.query(
            'INSERT INTO migrations (name) VALUES ($1)',
            [file]
          );

          console.log(`Migration ${file} completed successfully`);
        } else {
          console.log(`Migration ${file} already executed, skipping`);
        }
      }
    }

    console.log('All migrations completed successfully');

  } catch (error) {
    console.error('Migration error:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

// Create migrations directory and initial migration
function createInitialMigration() {
  const migrationsDir = path.join(__dirname, 'migrations');

  if (!fs.existsSync(migrationsDir)) {
    fs.mkdirSync(migrationsDir, { recursive: true });
  }

  const initialMigration = path.join(migrationsDir, '001_initial_schema.sql');

  if (!fs.existsSync(initialMigration)) {
    const migrationSQL = `
-- Initial database schema for TUT E-Hiring System

-- Users table
CREATE TABLE IF NOT EXISTS users (
  userid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  passwordhash VARCHAR(255) NOT NULL,
  firstname VARCHAR(50) NOT NULL,
  lastname VARCHAR(50) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('student', 'admin', 'hiring_manager')),
  createdat TIMESTAMP DEFAULT NOW(),
  updatedat TIMESTAMP DEFAULT NOW()
);

-- Students table
CREATE TABLE IF NOT EXISTS students (
  studentid UUID PRIMARY KEY REFERENCES users(userid) ON DELETE CASCADE,
  studentnumber VARCHAR(20) UNIQUE NOT NULL,
  department VARCHAR(100) NOT NULL,
  tutstatus VARCHAR(20) DEFAULT 'active' CHECK (tutstatus IN ('active', 'inactive'))
);

-- JobPostings table
CREATE TABLE IF NOT EXISTS jobpostings (
  jobid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  requirements JSONB NOT NULL,
  department VARCHAR(100) NOT NULL,
  adminid UUID REFERENCES users(userid) ON DELETE SET NULL,
  createddate DATE DEFAULT CURRENT_DATE,
  deadline TIMESTAMP NOT NULL,
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  createdat TIMESTAMP DEFAULT NOW(),
  updatedat TIMESTAMP DEFAULT NOW()
);

-- Applications table
CREATE TABLE IF NOT EXISTS applications (
  applicationid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  studentid UUID REFERENCES students(studentid) ON DELETE CASCADE,
  jobid UUID REFERENCES jobpostings(jobid) ON DELETE CASCADE,
  cvpath VARCHAR(500),
  qualifications JSONB,
  status VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending', 'shortlisted', 'rejected', 'interview_scheduled')),
  aiscore DECIMAL(3,2),
  submitteddate TIMESTAMP DEFAULT NOW(),
  createdat TIMESTAMP DEFAULT NOW(),
  updatedat TIMESTAMP DEFAULT NOW()
);

-- AcademicRecords table
CREATE TABLE IF NOT EXISTS academicrecords (
  recordid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  studentid UUID REFERENCES students(studentid) ON DELETE CASCADE,
  coursecode VARCHAR(20) NOT NULL,
  grade VARCHAR(2) NOT NULL CHECK (grade IN ('A', 'B', 'C', 'D', 'F')),
  credits INTEGER NOT NULL,
  semester VARCHAR(20) NOT NULL,
  academicaverage DECIMAL(3,2),
  createdat TIMESTAMP DEFAULT NOW(),
  updatedat TIMESTAMP DEFAULT NOW()
);

-- Interviews table
CREATE TABLE IF NOT EXISTS interviews (
  interviewid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicationid UUID REFERENCES applications(applicationid) ON DELETE CASCADE,
  scheduleddate TIMESTAMP NOT NULL,
  interviewerid UUID REFERENCES users(userid) ON DELETE SET NULL,
  status VARCHAR(20) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  feedback TEXT,
  result VARCHAR(10) CHECK (result IN ('pass', 'fail', 'pending')),
  createdat TIMESTAMP DEFAULT NOW(),
  updatedat TIMESTAMP DEFAULT NOW()
);

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
  notificationid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  userid UUID REFERENCES users(userid) ON DELETE CASCADE,
  message TEXT NOT NULL,
  type VARCHAR(50) NOT NULL,
  read BOOLEAN DEFAULT FALSE,
  createdat TIMESTAMP DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_jobpostings_status ON jobpostings(status);
CREATE INDEX IF NOT EXISTS idx_jobpostings_deadline ON jobpostings(deadline);
CREATE INDEX IF NOT EXISTS idx_jobpostings_department ON jobpostings(department);
CREATE INDEX IF NOT EXISTS idx_applications_studentid ON applications(studentid);
CREATE INDEX IF NOT EXISTS idx_applications_jobid ON applications(jobid);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
CREATE INDEX IF NOT EXISTS idx_academicrecords_studentid ON academicrecords(studentid);
CREATE INDEX IF NOT EXISTS idx_interviews_applicationid ON interviews(applicationid);
CREATE INDEX IF NOT EXISTS idx_notifications_userid ON notifications(userid);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updatedat = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_users_updatedat BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_jobpostings_updatedat BEFORE UPDATE ON jobpostings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_applications_updatedat BEFORE UPDATE ON applications FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_interviews_updatedat BEFORE UPDATE ON interviews FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    `;

    fs.writeFileSync(initialMigration, migrationSQL);
    console.log('Initial migration file created');
  }
}

// Run the script
if (require.main === module) {
  createInitialMigration();
  runMigrations().catch(console.error);
}

module.exports = { runMigrations, createInitialMigration };
