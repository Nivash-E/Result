-- ============================================================
-- Exam Result Portal — MySQL Schema
-- ============================================================
CREATE DATABASE IF NOT EXISTS exam_portal CHARACTER SET utf8mb4;
USE exam_portal;

-- ------------------------------------------------------------
-- Users (admins + students)
-- ------------------------------------------------------------
CREATE TABLE users (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  email             VARCHAR(150) NOT NULL UNIQUE,
  password_hash     VARCHAR(255) NOT NULL,
  role              ENUM('admin', 'student') NOT NULL DEFAULT 'student',
  -- name typed in manually by an admin (optional)
  full_name         VARCHAR(150) NULL,
  -- name the user has personally set on their profile (optional, overrides everything)
  display_name      VARCHAR(150) NULL,
  registration_number VARCHAR(50) NULL,
  course            VARCHAR(150) NULL,
  batch             VARCHAR(50) NULL,
  created_by        INT NULL,               -- which admin created this account
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ------------------------------------------------------------
-- Semesters
-- ------------------------------------------------------------
CREATE TABLE semesters (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  label        VARCHAR(50) NOT NULL,        -- e.g. "Semester 2 - 2023/24"
  academic_year VARCHAR(20) NOT NULL
);

-- ------------------------------------------------------------
-- Subjects taken by a student in a given semester
-- ------------------------------------------------------------
CREATE TABLE subjects (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  student_id    INT NOT NULL,
  semester_id   INT NOT NULL,
  subject_code  VARCHAR(20) NOT NULL,
  subject_name  VARCHAR(150) NOT NULL,
  credits       DECIMAL(4,1) NOT NULL DEFAULT 3.0,
  marks_obtained DECIMAL(5,2) NOT NULL,
  max_marks     DECIMAL(5,2) NOT NULL DEFAULT 100,
  grade         VARCHAR(5) NOT NULL,         -- A, A-, B+, ...
  grade_point   DECIMAL(3,1) NOT NULL,       -- 9, 8, 7 ...
  status        ENUM('Excellent','Passed','Pending','Failed') NOT NULL DEFAULT 'Passed',
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (semester_id) REFERENCES semesters(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- One grade-card / result summary row per student per semester
-- ------------------------------------------------------------
CREATE TABLE grade_cards (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  student_id        INT NOT NULL,
  semester_id       INT NOT NULL,
  sgpa              DECIMAL(3,2) NOT NULL,
  cgpa              DECIMAL(3,2) NOT NULL,
  total_credits     DECIMAL(5,1) NOT NULL,
  academic_rank     VARCHAR(50) NULL,        -- e.g. "Top 5%"
  overall_result    ENUM('PASS','FAIL','PENDING') NOT NULL DEFAULT 'PASS',
  published_at      DATE NOT NULL,
  release_at        DATETIME NULL,           -- students can't see this result until this date/time (NULL = visible immediately once not PENDING)
  UNIQUE KEY uniq_student_semester (student_id, semester_id),
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (semester_id) REFERENCES semesters(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- Revaluation requests — a student pays to get an arrear (failed) subject re-checked
-- ------------------------------------------------------------
CREATE TABLE revaluations (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  student_id        INT NOT NULL,
  subject_id        INT NOT NULL,
  semester_id       INT NOT NULL,
  amount            DECIMAL(10,2) NOT NULL DEFAULT 400.00,
  status            ENUM('PENDING','PAID') NOT NULL DEFAULT 'PENDING',
  payment_reference VARCHAR(100) NULL,
  receipt_number    VARCHAR(50) NULL UNIQUE,
  requested_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  paid_at           DATETIME NULL,
  review_date       DATETIME NULL,       -- when the admin will re-check this paper — shown to the student once payment is done
  admin_remarks     VARCHAR(255) NULL,   -- optional note from the admin shown alongside the review date
  outcome           ENUM('PASS','FAIL') NULL,  -- result of the re-check, set by admin after review_date has passed
  outcome_at        DATETIME NULL,
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (semester_id) REFERENCES semesters(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- Seed: one admin (password: Admin@123 — hash generated with bcrypt, change after first login)
-- ------------------------------------------------------------
-- Run backend/utils/seed.js to insert this with a properly hashed password instead of pasting a hash here.

-- ------------------------------------------------------------
-- MIGRATION for existing databases (already ran schema.sql before release_at/revaluations existed):
--   ALTER TABLE grade_cards ADD COLUMN release_at DATETIME NULL AFTER published_at;
--   CREATE TABLE revaluations ( ... );   -- copy the CREATE TABLE above
--   -- If you already created revaluations without review_date/admin_remarks:
--   ALTER TABLE revaluations ADD COLUMN review_date DATETIME NULL AFTER paid_at;
--   ALTER TABLE revaluations ADD COLUMN admin_remarks VARCHAR(255) NULL AFTER review_date;
--   ALTER TABLE revaluations ADD COLUMN outcome ENUM('PASS','FAIL') NULL AFTER admin_remarks;
--   ALTER TABLE revaluations ADD COLUMN outcome_at DATETIME NULL AFTER outcome;
-- ------------------------------------------------------------
