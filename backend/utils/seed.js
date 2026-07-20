// One-time script: creates the first admin account using credentials from .env
// Run with: npm run seed
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const nameFromEmail = require('./nameFromEmail');

(async () => {
  try {
    const email = process.env.FIRST_ADMIN_EMAIL;
    const password = process.env.FIRST_ADMIN_PASSWORD;

    if (!email || !password) {
      console.error('Set FIRST_ADMIN_EMAIL and FIRST_ADMIN_PASSWORD in .env first.');
      process.exit(1);
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) {
      console.log('An account with this email already exists. Nothing to do.');
      process.exit(0);
    }

    const hash = await bcrypt.hash(password, 10);
    const displayName = nameFromEmail(email);

    await pool.query(
      `INSERT INTO users (email, password_hash, role, full_name, display_name)
       VALUES (?, ?, 'admin', ?, ?)`,
      [email, hash, displayName, displayName]
    );

    console.log(`Admin account created: ${email}`);
    console.log('You can now log in from the frontend and create student accounts.');
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  }
})();
