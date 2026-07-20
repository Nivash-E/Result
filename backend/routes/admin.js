const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const pool = require('../config/db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const nameFromEmail = require('../utils/nameFromEmail');

const router = express.Router();

// Every route below requires a logged-in admin.
router.use(authenticate, requireAdmin);

// ------------------------------------------------------------
// Create a student (or admin) account. Only admins can do this.
// If no password is supplied, a temporary one is generated and
// returned once so the admin can share it with the student.
// ------------------------------------------------------------
router.post('/users', async (req, res) => {
  try {
    const { email, password, role = 'student', fullName, registrationNumber, course, batch } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'An email address is required.' });
    }
    if (!['admin', 'student'].includes(role)) {
      return res.status(400).json({ message: 'Role must be admin or student.' });
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const tempPassword = password || crypto.randomBytes(6).toString('base64url');
    const hash = await bcrypt.hash(tempPassword, 10);

    // Name is derived from the email address unless the admin typed one in.
    const derivedName = fullName?.trim() || nameFromEmail(email);

    const [result] = await pool.query(
      `INSERT INTO users (email, password_hash, role, full_name, registration_number, course, batch, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [email, hash, role, derivedName, registrationNumber || null, course || null, batch || null, req.user.id]
    );

    res.status(201).json({
      message: 'Account created.',
      user: {
        id: result.insertId,
        email,
        role,
        name: derivedName,
        registrationNumber,
        course,
        batch
      },
      // Only returned when the admin didn't set one — shown once, not stored in plain text.
      temporaryPassword: password ? undefined : tempPassword
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not create the account.' });
  }
});

// List all student accounts
router.get('/users', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, email, role, full_name, display_name, registration_number, course, batch, created_at
       FROM users ORDER BY created_at DESC`
    );
    const users = rows.map((u) => ({
      id: u.id,
      email: u.email,
      role: u.role,
      name: u.display_name || u.full_name || nameFromEmail(u.email),
      registrationNumber: u.registration_number,
      course: u.course,
      batch: u.batch,
      createdAt: u.created_at
    }));
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load accounts.' });
  }
});

router.delete('/users/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: 'Account removed.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not remove the account.' });
  }
});

// ------------------------------------------------------------
// Semesters
// ------------------------------------------------------------
router.post('/semesters', async (req, res) => {
  try {
    const { label, academicYear } = req.body;
    const [result] = await pool.query(
      'INSERT INTO semesters (label, academic_year) VALUES (?, ?)',
      [label, academicYear]
    );
    res.status(201).json({ id: result.insertId, label, academicYear });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not create the semester.' });
  }
});

router.get('/semesters', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM semesters ORDER BY id DESC');
  res.json(rows);
});

// Returns the distinct subjects already entered for this semester (from any student),
// so the admin can reuse the same subject list instead of retyping it for every student.
router.get('/semesters/:semesterId/subjects-template', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT subject_code, subject_name, MAX(credits) AS credits, MAX(max_marks) AS max_marks
       FROM subjects WHERE semester_id = ?
       GROUP BY subject_code, subject_name
       ORDER BY subject_code`,
      [req.params.semesterId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load the subject list for this semester.' });
  }
});

// ------------------------------------------------------------
// Publish/update a full grade card + subject-wise marks for a student
// ------------------------------------------------------------
router.post('/results', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const {
      studentId, semesterId, sgpa, cgpa, totalCredits,
      academicRank, overallResult, publishedAt, releaseAt, subjects
    } = req.body;

    if (!studentId || !semesterId || !subjects?.length) {
      return res.status(400).json({ message: 'studentId, semesterId and subjects are required.' });
    }

    await connection.beginTransaction();

    await connection.query(
      `INSERT INTO grade_cards (student_id, semester_id, sgpa, cgpa, total_credits, academic_rank, overall_result, published_at, release_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE sgpa=VALUES(sgpa), cgpa=VALUES(cgpa), total_credits=VALUES(total_credits),
         academic_rank=VALUES(academic_rank), overall_result=VALUES(overall_result), published_at=VALUES(published_at),
         release_at=VALUES(release_at)`,
      [studentId, semesterId, sgpa, cgpa, totalCredits, academicRank || null, overallResult || 'PASS', publishedAt, releaseAt || null]
    );

    await connection.query('DELETE FROM subjects WHERE student_id = ? AND semester_id = ?', [studentId, semesterId]);

    for (const s of subjects) {
      await connection.query(
        `INSERT INTO subjects (student_id, semester_id, subject_code, subject_name, credits, marks_obtained, max_marks, grade, grade_point, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [studentId, semesterId, s.subjectCode, s.subjectName, s.credits, s.marksObtained, s.maxMarks || 100, s.grade, s.gradePoint, s.status || 'Passed']
      );
    }

    await connection.commit();
    res.status(201).json({ message: 'Result published.' });
  } catch (err) {
    await connection.rollback();
    console.error(err);
    res.status(500).json({ message: 'Could not publish the result.' });
  } finally {
    connection.release();
  }
});

// ------------------------------------------------------------
// Revaluation payments — admin can see every student's requests/payments
// ------------------------------------------------------------
router.get('/payments', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, sub.subject_code, sub.subject_name, sem.label AS semester_label, sem.academic_year,
              u.email, u.full_name, u.display_name
       FROM revaluations r
       JOIN subjects sub ON sub.id = r.subject_id
       JOIN semesters sem ON sem.id = r.semester_id
       JOIN users u ON u.id = r.student_id
       ORDER BY r.requested_at DESC`
    );
    const shaped = rows.map((r) => ({
      id: r.id,
      studentName: r.display_name || r.full_name || nameFromEmail(r.email),
      studentEmail: r.email,
      subjectCode: r.subject_code,
      subjectName: r.subject_name,
      semesterLabel: r.semester_label,
      academicYear: r.academic_year,
      amount: r.amount,
      status: r.status,
      paymentReference: r.payment_reference,
      receiptNumber: r.receipt_number,
      requestedAt: r.requested_at,
      paidAt: r.paid_at,
      reviewDate: r.review_date,
      adminRemarks: r.admin_remarks,
      outcome: r.outcome,
      outcomeAt: r.outcome_at
    }));
    res.json(shaped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load payments.' });
  }
});

// Admin sets/updates when a paid revaluation's paper will be re-checked — the student sees this once set.
router.put('/payments/:id/schedule', async (req, res) => {
  try {
    const { reviewDate, adminRemarks } = req.body;
    const [[reval]] = await pool.query('SELECT * FROM revaluations WHERE id = ?', [req.params.id]);
    if (!reval) return res.status(404).json({ message: 'Revaluation request not found.' });
    if (reval.status !== 'PAID') {
      return res.status(400).json({ message: 'A review date can only be set after the student has paid.' });
    }

    await pool.query(
      'UPDATE revaluations SET review_date = ?, admin_remarks = ? WHERE id = ?',
      [reviewDate || null, adminRemarks || null, req.params.id]
    );
    res.json({ message: 'Review date updated. The student will now see it on their result page.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not update the review date.' });
  }
});

// Admin records the outcome once the review date has passed — updates the subject's status
// and recalculates the semester's overall result (PASS once no Failed subjects remain).
router.put('/payments/:id/outcome', async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const { outcome } = req.body; // 'PASS' or 'FAIL'
    if (!['PASS', 'FAIL'].includes(outcome)) {
      return res.status(400).json({ message: "outcome must be 'PASS' or 'FAIL'." });
    }

    const [[reval]] = await connection.query('SELECT * FROM revaluations WHERE id = ?', [req.params.id]);
    if (!reval) return res.status(404).json({ message: 'Revaluation request not found.' });
    if (reval.status !== 'PAID') {
      return res.status(400).json({ message: 'This request has not been paid yet.' });
    }
    if (!reval.review_date) {
      return res.status(400).json({ message: 'Set a paper review date first.' });
    }
    if (new Date(reval.review_date) > new Date()) {
      return res.status(400).json({ message: "The review date/time hasn't passed yet." });
    }

    await connection.beginTransaction();

    const newStatus = outcome === 'PASS' ? 'Passed' : 'Failed';
    await connection.query('UPDATE subjects SET status = ? WHERE id = ?', [newStatus, reval.subject_id]);
    await connection.query(
      'UPDATE revaluations SET outcome = ?, outcome_at = NOW() WHERE id = ?',
      [outcome, req.params.id]
    );

    // Recalculate the semester's overall result: PASS once no Failed subjects remain, otherwise FAIL.
    const [remaining] = await connection.query(
      "SELECT COUNT(*) AS c FROM subjects WHERE student_id = ? AND semester_id = ? AND status = 'Failed'",
      [reval.student_id, reval.semester_id]
    );
    const stillHasArrears = remaining[0].c > 0;
    await connection.query(
      "UPDATE grade_cards SET overall_result = ? WHERE student_id = ? AND semester_id = ?",
      [stillHasArrears ? 'FAIL' : 'PASS', reval.student_id, reval.semester_id]
    );

    await connection.commit();
    res.json({ message: `Outcome recorded as ${outcome}. The student's semester result was updated accordingly.` });
  } catch (err) {
    await connection.rollback();
    console.error(err);
    res.status(500).json({ message: 'Could not record the outcome.' });
  } finally {
    connection.release();
  }
});

module.exports = router;
