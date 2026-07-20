// One-time script: resets an existing admin's email and/or password.
// Usage:
//   node utils/reset-admin.js old@email.com new@email.com NewPassword123
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const nameFromEmail = require('./nameFromEmail');

(async () => {
  const [oldEmail, newEmail, newPassword] = process.argv.slice(2);

  if (!oldEmail || !newEmail || !newPassword) {
    console.error('Usage: node utils/reset-admin.js <current-email> <new-email> <new-password>');
    process.exit(1);
  }

  try {
    const [rows] = await pool.query('SELECT id FROM users WHERE email = ? AND role = ?', [oldEmail, 'admin']);
    if (!rows.length) {
      console.error(`No admin account found with email ${oldEmail}`);
      process.exit(1);
    }

    const hash = await bcrypt.hash(newPassword, 10);
    const displayName = nameFromEmail(newEmail);

    await pool.query(
      'UPDATE users SET email = ?, password_hash = ?, full_name = ? WHERE id = ?',
      [newEmail, hash, displayName, rows[0].id]
    );

    console.log(`Admin account updated: ${oldEmail} -> ${newEmail}`);
    console.log('You can now log in with the new email and password.');
    process.exit(0);
  } catch (err) {
    console.error('Reset failed:', err.message);
    process.exit(1);
  }
})();
