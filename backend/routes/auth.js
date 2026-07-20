const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const nameFromEmail = require('../utils/nameFromEmail');

const router = express.Router();

// There is intentionally no public "register" route.
// Only an existing admin can create accounts (see routes/admin.js).

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Enter your email and password.' });
    }

    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    const user = rows[0];

    if (!user) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    const resolvedName = user.display_name || user.full_name || nameFromEmail(user.email);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        name: resolvedName,
        registrationNumber: user.registration_number,
        course: user.course,
        batch: user.batch
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Something went wrong while logging in.' });
  }
});

module.exports = router;
