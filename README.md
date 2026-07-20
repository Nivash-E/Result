# Exam Result Portal

A full-stack student exam result portal: React frontend + Node/Express API + MySQL database.

**Features**
- Admin-only account creation — there is no public sign-up. Only an admin can create student (or other admin) accounts.
- Student names are auto-derived from their email address (e.g. `julian.sterling23@college.edu` → "Julian Sterling"), unless an admin types a name in, or the student sets their own display name.
- Every student has a grade card (SGPA/CGPA/rank/overall result) and a subject-wise mark sheet per semester.
- Result detail pages have a **Download PDF** button that exports a formatted report of that semester's result.
- Profile page lets a user set/edit their own display name. Clearing it reverts to the email-derived (or admin-entered) name automatically.
- JWT authentication, role-based access (admin vs student).

---

## 1. Database setup (MySQL)

```bash
mysql -u root -p < backend/schema.sql
```

This creates the `exam_portal` database with tables: `users`, `semesters`, `subjects`, `grade_cards`.

## 2. Backend setup

```bash
cd backend
cp .env.example .env
# edit .env with your MySQL credentials and a JWT secret
npm install
npm run seed     # creates the first admin account using FIRST_ADMIN_EMAIL / FIRST_ADMIN_PASSWORD from .env
npm run dev       # starts the API on http://localhost:5000
```

Log in with the admin email/password you set in `.env`, then use the Admin Dashboard to create student accounts and publish results — nobody else can create accounts.

## 3. Frontend setup

```bash
cd frontend
cp .env.example .env
npm install
npm start         # opens http://localhost:3000
```

## 4. Using the app

1. Log in as the seeded admin.
2. Go to **Admin Dashboard → Accounts** and create a student account (email required; name is optional and auto-generated from the email if left blank).
3. Go to **Publish Results**, add a semester, pick the student, fill in SGPA/CGPA and subject-wise marks, and publish.
4. Log out and log in as that student (share the temporary password shown once at creation, or set one explicitly when creating the account).
5. The student can view their Dashboard, Results list, open a semester's full grade card + mark sheet, click **Download PDF** to export it, and go to **Profile** to set a custom display name (leave it blank to fall back to the name derived from their email).

## Project structure

```
backend/
  config/db.js          MySQL connection pool
  middleware/auth.js     JWT auth + admin gate
  routes/auth.js         Login
  routes/admin.js        Create/list accounts, publish results (admin-only)
  routes/results.js      Fetch a student's results / mark sheet
  routes/profile.js      View/edit own profile + display name + password
  utils/nameFromEmail.js Derives a display name from an email address
  utils/seed.js          Creates the first admin account
  schema.sql             MySQL schema

frontend/
  src/pages/             Login, StudentDashboard, ResultsList, ResultDetail, Profile, AdminDashboard
  src/components/        Layout (sidebar), ProtectedRoute
  src/context/           Auth context (JWT + user in localStorage)
  src/api/axios.js        Axios instance with auth header + 401 handling
```

## Notes on security for production use

- Change `JWT_SECRET` to a long random value and never commit `.env`.
- Serve the frontend over HTTPS and set `REACT_APP_API_URL` to your deployed API's HTTPS URL.
- Consider adding rate limiting on `/api/auth/login` and a password-reset flow.
- The temporary password shown after creating an account is displayed once — it is not stored in plain text and is hashed like any other password before saving.
