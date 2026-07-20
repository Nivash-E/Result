const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const nameFromEmail = require('../utils/nameFromEmail');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  try {
    const [[user]] = await pool.query(
      `SELECT id, email, role, full_name, display_name, registration_number, course, batch, created_at
       FROM users WHERE id = ?`, [req.user.id]
    );
    if (!user) return res.status(404).json({ message: 'Account not found.' });

    const fallbackName = user.full_name || nameFromEmail(user.email);

    res.json({
      id: user.id,
      email: user.email,
      role: user.role,
      // What's actually shown: their own edited name, or the fallback derived from email/admin entry
      name: user.display_name || fallbackName,
      displayName: user.display_name || '',   // raw value, so the edit form can show it empty if unset
      fallbackName,
      registrationNumber: user.registration_number,
      course: user.course,
      batch: user.batch
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load your profile.' });
  }
});

// Edit display name. Sending an empty string clears it, reverting to the email-derived fallback.
router.put('/display-name', async (req, res) => {
  try {
    const { displayName } = req.body;
    const trimmed = (displayName ?? '').trim();

    await pool.query('UPDATE users SET display_name = ? WHERE id = ?', [trimmed || null, req.user.id]);

    const [[user]] = await pool.query('SELECT email, full_name FROM users WHERE id = ?', [req.user.id]);
    const fallbackName = user.full_name || nameFromEmail(user.email);

    res.json({
      message: trimmed ? 'Display name updated.' : 'Display name cleared — using the name from your email again.',
      name: trimmed || fallbackName,
      displayName: trimmed,
      fallbackName
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not update your display name.' });
  }
});

router.put('/password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Enter your current and new password.' });
    }
    const [[user]] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    const match = await bcrypt.compare(currentPassword, user.password_hash);
    if (!match) return res.status(401).json({ message: 'Current password is incorrect.' });

    const hash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.user.id]);
    res.json({ message: 'Password updated.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not update your password.' });
  }
});

module.exports = router;
