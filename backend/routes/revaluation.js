const express = require('express');
const crypto = require('crypto');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const nameFromEmail = require('../utils/nameFromEmail');

const router = express.Router();
router.use(authenticate);

const REVAL_FEE = 400.0; // per arrear paper

function generateReceiptNumber() {
  return `RCPT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

// Student applies for revaluation of one of their own failed (arrear) subjects.
router.post('/', async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ message: 'Only students can apply for revaluation.' });
    }
    const { subjectId } = req.body;
    if (!subjectId) return res.status(400).json({ message: 'subjectId is required.' });

    const [[subject]] = await pool.query(
      'SELECT * FROM subjects WHERE id = ? AND student_id = ?',
      [subjectId, req.user.id]
    );
    if (!subject) return res.status(404).json({ message: 'Subject not found on your record.' });
    if (subject.status !== 'Failed') {
      return res.status(400).json({ message: 'Revaluation can only be requested for an arrear (failed) subject.' });
    }

    const [[existing]] = await pool.query(
      `SELECT * FROM revaluations WHERE student_id = ? AND subject_id = ? ORDER BY id DESC LIMIT 1`,
      [req.user.id, subjectId]
    );
    if (existing) {
      // Already requested (whether pending or paid) — return it instead of creating a duplicate.
      return res.status(200).json(existing);
    }

    const [result] = await pool.query(
      `INSERT INTO revaluations (student_id, subject_id, semester_id, amount, status)
       VALUES (?, ?, ?, ?, 'PENDING')`,
      [req.user.id, subjectId, subject.semester_id, REVAL_FEE]
    );

    const [[created]] = await pool.query('SELECT * FROM revaluations WHERE id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not create the revaluation request.' });
  }
});

// List the logged-in student's own revaluation requests (with subject/semester context, and a QR payload for pending ones)
router.get('/mine', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, sub.subject_code, sub.subject_name, sem.label AS semester_label
       FROM revaluations r
       JOIN subjects sub ON sub.id = r.subject_id
       JOIN semesters sem ON sem.id = r.semester_id
       WHERE r.student_id = ?
       ORDER BY r.requested_at DESC`,
      [req.user.id]
    );

    const shaped = rows.map((r) => ({
      ...r,
      qrPayload: r.status === 'PENDING'
        ? `Result Portal Revaluation Fee | Subject: ${r.subject_code} | Amount: $${Number(r.amount).toFixed(2)} | Ref: REVAL-${r.id}`
        : null
    }));

    res.json(shaped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load your revaluation requests.' });
  }
});

// Simulated payment confirmation — marks the request paid and generates a receipt number.
// (In a real deployment this would be a webhook/callback from an actual payment gateway.)
router.post('/:id/pay', async (req, res) => {
  try {
    const { paymentReference } = req.body;
    const [[reval]] = await pool.query('SELECT * FROM revaluations WHERE id = ?', [req.params.id]);
    if (!reval) return res.status(404).json({ message: 'Revaluation request not found.' });
    if (reval.student_id !== req.user.id) {
      return res.status(403).json({ message: "You can't pay for someone else's request." });
    }
    if (reval.status === 'PAID') {
      return res.status(200).json(reval); // already paid, idempotent
    }

    const receiptNumber = generateReceiptNumber();
    await pool.query(
      `UPDATE revaluations SET status = 'PAID', payment_reference = ?, receipt_number = ?, paid_at = NOW() WHERE id = ?`,
      [paymentReference || null, receiptNumber, req.params.id]
    );

    const [[updated]] = await pool.query('SELECT * FROM revaluations WHERE id = ?', [req.params.id]);
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not confirm the payment.' });
  }
});

// Receipt data for the download button (student's own, or admin viewing any)
router.get('/:id/receipt', async (req, res) => {
  try {
    const [[row]] = await pool.query(
      `SELECT r.*, sub.subject_code, sub.subject_name, sub.credits, sem.label AS semester_label, sem.academic_year,
              u.email, u.full_name, u.display_name
       FROM revaluations r
       JOIN subjects sub ON sub.id = r.subject_id
       JOIN semesters sem ON sem.id = r.semester_id
       JOIN users u ON u.id = r.student_id
       WHERE r.id = ?`,
      [req.params.id]
    );
    if (!row) return res.status(404).json({ message: 'Not found.' });
    if (req.user.role !== 'admin' && row.student_id !== req.user.id) {
      return res.status(403).json({ message: "You can't view someone else's receipt." });
    }
    if (row.status !== 'PAID') {
      return res.status(400).json({ message: 'This request has not been paid yet.' });
    }

    res.json({
      receiptNumber: row.receipt_number,
      studentName: row.display_name || row.full_name || nameFromEmail(row.email),
      studentEmail: row.email,
      subjectCode: row.subject_code,
      subjectName: row.subject_name,
      semesterLabel: row.semester_label,
      academicYear: row.academic_year,
      amount: row.amount,
      paymentReference: row.payment_reference,
      paidAt: row.paid_at
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load the receipt.' });
  }
});

module.exports = router;
