const express = require('express');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const nameFromEmail = require('../utils/nameFromEmail');

const router = express.Router();
router.use(authenticate);

function canAccess(req, studentId) {
  return req.user.role === 'admin' || req.user.id === Number(studentId);
}

// A result is visible to the student themself only once it's no longer PENDING
// and (if a release date/time was set) that moment has passed. Admins always see everything.
function isReleasedForStudent(gradeCard) {
  if (gradeCard.overall_result === 'PENDING') return false;
  if (gradeCard.release_at && new Date(gradeCard.release_at) > new Date()) return false;
  return true;
}

// List every semester result summary for a student (their dashboard / results list)
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    if (!canAccess(req, studentId)) {
      return res.status(403).json({ message: "You can't view another student's results." });
    }

    const [gradeCards] = await pool.query(
      `SELECT gc.*, s.label AS semester_label, s.academic_year
       FROM grade_cards gc
       JOIN semesters s ON s.id = gc.semester_id
       WHERE gc.student_id = ?
       ORDER BY s.id DESC`,
      [studentId]
    );

    const isAdmin = req.user.role === 'admin';
    const shaped = gradeCards.map((gc) => {
      const ready = isAdmin || isReleasedForStudent(gc);
      return {
        ...gc,
        resultReady: ready,
        // Hide the actual numbers from the student until it's released — only admins or the
        // student-after-release can see SGPA/CGPA/rank. The badge and date stay visible either way.
        sgpa: ready ? gc.sgpa : null,
        cgpa: ready ? gc.cgpa : null,
        academic_rank: ready ? gc.academic_rank : null
      };
    });

    res.json(shaped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load results.' });
  }
});

// Full detail for one semester: grade card + subject-wise mark sheet
router.get('/student/:studentId/semester/:semesterId', async (req, res) => {
  try {
    const { studentId, semesterId } = req.params;
    if (!canAccess(req, studentId)) {
      return res.status(403).json({ message: "You can't view another student's results." });
    }

    const [[student]] = await pool.query(
      `SELECT id, email, full_name, display_name, registration_number, course, batch
       FROM users WHERE id = ?`, [studentId]
    );
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    const [[gradeCard]] = await pool.query(
      `SELECT gc.*, s.label AS semester_label, s.academic_year
       FROM grade_cards gc JOIN semesters s ON s.id = gc.semester_id
       WHERE gc.student_id = ? AND gc.semester_id = ?`,
      [studentId, semesterId]
    );
    if (!gradeCard) return res.status(404).json({ message: 'No published result for this semester yet.' });

    const studentInfo = {
      id: student.id,
      email: student.email,
      name: student.display_name || student.full_name || nameFromEmail(student.email),
      registrationNumber: student.registration_number,
      course: student.course,
      batch: student.batch
    };

    const isAdmin = req.user.role === 'admin';
    const ready = isAdmin || isReleasedForStudent(gradeCard);

    if (!ready) {
      // Don't leak marks/SGPA/subjects — just tell the student their result is pending and when to check back.
      return res.json({
        resultReady: false,
        student: studentInfo,
        gradeCard: {
          semester_label: gradeCard.semester_label,
          academic_year: gradeCard.academic_year,
          overall_result: gradeCard.overall_result,
          release_at: gradeCard.release_at
        },
        subjects: []
      });
    }

    const [subjects] = await pool.query(
      'SELECT * FROM subjects WHERE student_id = ? AND semester_id = ? ORDER BY id',
      [studentId, semesterId]
    );

    const arrearCount = subjects.filter((s) => s.status === 'Failed').length;
    const placementEligible = arrearCount < 3;

    res.json({ resultReady: true, student: studentInfo, gradeCard, subjects, arrearCount, placementEligible });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load the result.' });
  }
});

module.exports = router;
