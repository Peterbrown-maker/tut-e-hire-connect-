-- Create database (if not exists)
-- Note: Database is already created via POSTGRES_DB environment variable

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create Users table
CREATE TABLE IF NOT EXISTS "Users" (
    "userId" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "email" VARCHAR(255) UNIQUE NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "firstName" VARCHAR(100) NOT NULL,
    "lastName" VARCHAR(100) NOT NULL,
    "role" VARCHAR(50) NOT NULL CHECK ("role" IN ('student', 'admin', 'hiring_manager')),
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create Students table
CREATE TABLE IF NOT EXISTS "Students" (
    "studentId" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "studentNumber" VARCHAR(50) UNIQUE NOT NULL,
    "department" VARCHAR(100),
    "tutStatus" VARCHAR(50) DEFAULT 'active' CHECK ("tutStatus" IN ('active', 'inactive')),
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("studentId") REFERENCES "Users"("userId") ON DELETE CASCADE
);

-- Create JobPostings table
CREATE TABLE IF NOT EXISTS "JobPostings" (
    "jobId" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "requirements" TEXT,
    "department" VARCHAR(100),
    "adminId" UUID NOT NULL,
    "createdDate" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "deadline" TIMESTAMP WITH TIME ZONE NOT NULL,
    "status" VARCHAR(50) DEFAULT 'active' CHECK ("status" IN ('active', 'closed')),
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("adminId") REFERENCES "Users"("userId") ON DELETE CASCADE
);

-- Create Applications table
CREATE TABLE IF NOT EXISTS "Applications" (
    "applicationId" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "studentId" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "cvPath" VARCHAR(500),
    "qualifications" JSONB,
    "status" VARCHAR(50) DEFAULT 'pending' CHECK ("status" IN ('pending', 'shortlisted', 'rejected', 'interview_scheduled')),
    "aiScore" DECIMAL(5,2),
    "submittedDate" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("studentId") REFERENCES "Students"("studentId") ON DELETE CASCADE,
    FOREIGN KEY ("jobId") REFERENCES "JobPostings"("jobId") ON DELETE CASCADE
);

-- Create AcademicRecords table
CREATE TABLE IF NOT EXISTS "AcademicRecords" (
    "recordId" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "studentId" UUID NOT NULL,
    "courseCode" VARCHAR(20) NOT NULL,
    "grade" VARCHAR(5) NOT NULL,
    "credits" DECIMAL(4,1) NOT NULL,
    "semester" VARCHAR(20) NOT NULL,
    "academicAverage" DECIMAL(5,2),
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("studentId") REFERENCES "Students"("studentId") ON DELETE CASCADE
);

-- Create Interviews table
CREATE TABLE IF NOT EXISTS "Interviews" (
    "interviewId" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "applicationId" UUID NOT NULL,
    "scheduledDate" TIMESTAMP WITH TIME ZONE NOT NULL,
    "interviewerId" UUID NOT NULL,
    "status" VARCHAR(50) DEFAULT 'scheduled' CHECK ("status" IN ('scheduled', 'completed', 'cancelled')),
    "feedback" TEXT,
    "result" VARCHAR(50) CHECK ("result" IN ('pass', 'fail', 'pending')),
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("applicationId") REFERENCES "Applications"("applicationId") ON DELETE CASCADE,
    FOREIGN KEY ("interviewerId") REFERENCES "Users"("userId") ON DELETE CASCADE
);

-- Create Notifications table
CREATE TABLE IF NOT EXISTS "Notifications" (
    "notificationId" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "userId" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "type" VARCHAR(50) NOT NULL CHECK ("type" IN ('application_status', 'interview', 'reminder')),
    "read" BOOLEAN DEFAULT FALSE,
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("userId") REFERENCES "Users"("userId") ON DELETE CASCADE
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_users_email ON "Users"("email");
CREATE INDEX IF NOT EXISTS idx_students_student_number ON "Students"("studentNumber");
CREATE INDEX IF NOT EXISTS idx_job_postings_admin_id ON "JobPostings"("adminId");
CREATE INDEX IF NOT EXISTS idx_job_postings_status ON "JobPostings"("status");
CREATE INDEX IF NOT EXISTS idx_job_postings_deadline ON "JobPostings"("deadline");
CREATE INDEX IF NOT EXISTS idx_applications_student_id ON "Applications"("studentId");
CREATE INDEX IF NOT EXISTS idx_applications_job_id ON "Applications"("jobId");
CREATE INDEX IF NOT EXISTS idx_applications_status ON "Applications"("status");
CREATE INDEX IF NOT EXISTS idx_academic_records_student_id ON "AcademicRecords"("studentId");
CREATE INDEX IF NOT EXISTS idx_interviews_application_id ON "Interviews"("applicationId");
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON "Notifications"("userId");

-- Insert sample data
-- Sample admin user
INSERT INTO "Users" ("userId", "email", "passwordHash", "firstName", "lastName", "role")
VALUES ('550e8400-e29b-41d4-a716-446655440000', 'admin@tut.ac.za', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPjYQmLxZhUe', 'Admin', 'User', 'admin')
ON CONFLICT ("email") DO NOTHING;

-- Sample hiring manager
INSERT INTO "Users" ("userId", "email", "passwordHash", "firstName", "lastName", "role")
VALUES ('550e8400-e29b-41d4-a716-446655440001', 'manager@tut.ac.za', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPjYQmLxZhUe', 'Hiring', 'Manager', 'hiring_manager')
ON CONFLICT ("email") DO NOTHING;

-- Sample student
INSERT INTO "Users" ("userId", "email", "passwordHash", "firstName", "lastName", "role")
VALUES ('550e8400-e29b-41d4-a716-446655440002', 'student@tut.ac.za', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPjYQmLxZhUe', 'John', 'Doe', 'student')
ON CONFLICT ("email") DO NOTHING;

INSERT INTO "Students" ("studentId", "studentNumber", "department", "tutStatus")
VALUES ('550e8400-e29b-41d4-a716-446655440002', '12345678', 'Computer Science', 'active')
ON CONFLICT ("studentId") DO NOTHING;

-- Sample job posting
INSERT INTO "JobPostings" ("jobId", "title", "description", "requirements", "department", "adminId", "deadline", "status")
VALUES (
    '550e8400-e29b-41d4-a716-446655440003',
    'Computer Science Tutor',
    'We are seeking an experienced Computer Science tutor to assist students with programming fundamentals, data structures, and algorithms.',
    'Strong knowledge of Java and Python, excellent communication skills, minimum GPA of 3.0',
    'Computer Science',
    '550e8400-e29b-41d4-a716-446655440001',
    '2025-12-31 23:59:59+00',
    'active'
)
ON CONFLICT ("jobId") DO NOTHING;

-- Create function to update updatedAt timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW."updatedAt" = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updatedAt
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON "Users" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_students_updated_at BEFORE UPDATE ON "Students" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_job_postings_updated_at BEFORE UPDATE ON "JobPostings" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_applications_updated_at BEFORE UPDATE ON "Applications" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_academic_records_updated_at BEFORE UPDATE ON "AcademicRecords" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_interviews_updated_at BEFORE UPDATE ON "Interviews" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
