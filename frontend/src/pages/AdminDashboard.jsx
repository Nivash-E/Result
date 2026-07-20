import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import api from '../api/axios';
import './admin.css';

const emptySubject = () => ({ subjectCode: '', subjectName: '', credits: 4, marksObtained: '', maxMarks: 100, grade: '', gradePoint: '', status: 'Passed' });

export default function AdminDashboard() {
  const [tab, setTab] = useState('users');

  return (
    <Layout>
      <header className="page-header">
        <h1>Admin Dashboard</h1>
        <p className="page-sub">Manage accounts and publish exam results</p>
      </header>

      <div className="tab-bar">
        <button className={`tab ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>Accounts</button>
        <button className={`tab ${tab === 'results' ? 'active' : ''}`} onClick={() => setTab('results')}>Publish Results</button>
        <button className={`tab ${tab === 'payments' ? 'active' : ''}`} onClick={() => setTab('payments')}>Payments</button>
      </div>

      {tab === 'users' && <AccountsPanel />}
      {tab === 'results' && <ResultsPanel />}
      {tab === 'payments' && <PaymentsPanel />}
    </Layout>
  );
}

function AccountsPanel() {
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [course, setCourse] = useState('');
  const [batch, setBatch] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const loadUsers = () => api.get('/admin/users').then((res) => setUsers(res.data));
  useEffect(() => { loadUsers(); }, []);

  const createUser = async (e) => {
    e.preventDefault();
    setMessage(''); setError(''); setCreating(true);
    try {
      const { data } = await api.post('/admin/users', {
        email, role, password: password || undefined, fullName: fullName || undefined, registrationNumber, course, batch
      });
      setMessage(
        data.temporaryPassword
          ? `Account created for ${data.user.name}. Temporary password: ${data.temporaryPassword} (share this with them securely — it won't be shown again).`
          : `Account created for ${data.user.name}. They can log in with the password you set.`
      );
      setEmail(''); setFullName(''); setPassword(''); setRegistrationNumber(''); setCourse(''); setBatch('');
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create the account.');
    } finally {
      setCreating(false);
    }
  };

  const removeUser = async (id) => {
    if (!window.confirm('Remove this account and all its results?')) return;
    await api.delete(`/admin/users/${id}`);
    loadUsers();
  };

  return (
    <div className="admin-grid">
      <div className="card" style={{ padding: 24 }}>
        <div className="section-heading"><h3>Create Account</h3></div>
        <p style={{ fontSize: 13, color: 'var(--ink-600)', marginBottom: 16 }}>
          Only admins can create accounts. If you leave the name blank, it's generated automatically from the email address.
        </p>
        <form onSubmit={createUser}>
          <div className="field">
            <label>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="julian.sterling@college.edu" />
          </div>
          <div className="field">
            <label>Full name (optional — auto-derived from email if blank)</label>
            <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Julian Sterling" />
          </div>
          <div className="field">
            <label>Password (optional — a temporary one is generated if left blank)</label>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Leave blank to auto-generate"
              minLength={6}
            />
          </div>
          <div className="field">
            <label>Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="student">Student</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          {role === 'student' && (
            <>
              <div className="field">
                <label>Registration number</label>
                <input type="text" value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} />
              </div>
              <div className="field">
                <label>Course</label>
                <input type="text" value={course} onChange={(e) => setCourse(e.target.value)} placeholder="B.Tech IT" />
              </div>
              <div className="field">
                <label>Batch</label>
                <input type="text" value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="2023–2027" />
              </div>
            </>
          )}
          {message && <p className="success-text" style={{ marginBottom: 12 }}>{message}</p>}
          {error && <p className="error-text" style={{ marginBottom: 12 }}>{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={creating}>
            {creating ? 'Creating…' : 'Create account'}
          </button>
        </form>
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div className="section-heading"><h3>All Accounts ({users.length})</h3></div>
        <div className="user-table-wrap">
          <table className="mark-table">
            <thead>
              <tr><th>Name</th><th>Email</th><th>Role</th><th>Course</th><th></th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td style={{ textTransform: 'capitalize' }}>{u.role}</td>
                  <td>{u.course || '—'}</td>
                  <td><button className="btn btn-ghost" onClick={() => removeUser(u.id)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ResultsPanel() {
  const [users, setUsers] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [studentId, setStudentId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [newSemesterLabel, setNewSemesterLabel] = useState('');
  const [newSemesterYear, setNewSemesterYear] = useState('');
  const [sgpa, setSgpa] = useState('');
  const [cgpa, setCgpa] = useState('');
  const [totalCredits, setTotalCredits] = useState('');
  const [academicRank, setAcademicRank] = useState('');
  const [overallResult, setOverallResult] = useState('PASS');
  const [publishedAt, setPublishedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [releaseAt, setReleaseAt] = useState('');
  const [subjects, setSubjects] = useState([emptySubject()]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/admin/users').then((res) => setUsers(res.data.filter((u) => u.role === 'student')));
    api.get('/admin/semesters').then((res) => setSemesters(res.data));
  }, []);

  // If this student already has a published result for the chosen semester, load it into the form for editing
  // instead of starting blank — this is what lets you flip PENDING -> PASS/FAIL without retyping every mark.
  const [loadedExisting, setLoadedExisting] = useState(false);
  useEffect(() => {
    if (!studentId || !semesterId) { setLoadedExisting(false); return; }
    api.get(`/results/student/${studentId}/semester/${semesterId}`)
      .then((res) => {
        const { gradeCard, subjects: existingSubjects } = res.data;
        setSgpa(String(gradeCard.sgpa));
        setCgpa(String(gradeCard.cgpa));
        setTotalCredits(String(gradeCard.total_credits));
        setAcademicRank(gradeCard.academic_rank || '');
        setOverallResult(gradeCard.overall_result);
        setPublishedAt(gradeCard.published_at.slice(0, 10));
        setReleaseAt(gradeCard.release_at ? gradeCard.release_at.slice(0, 16) : '');
        setSubjects(existingSubjects.map((s) => ({
          subjectCode: s.subject_code, subjectName: s.subject_name, credits: s.credits,
          marksObtained: s.marks_obtained, maxMarks: s.max_marks, grade: s.grade,
          gradePoint: s.grade_point, status: s.status
        })));
        setLoadedExisting(true);
      })
      .catch(() => setLoadedExisting(false)); // 404 = nothing published yet for this pair, that's fine — stays blank
  }, [studentId, semesterId]);

  const addSemester = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/admin/semesters', { label: newSemesterLabel, academicYear: newSemesterYear });
    setSemesters((s) => [data, ...s]);
    setSemesterId(String(data.id));
    setNewSemesterLabel(''); setNewSemesterYear('');
  };

  const startBlank = () => {
    setSgpa(''); setCgpa(''); setTotalCredits('');
    setAcademicRank(''); setOverallResult('PASS');
    setPublishedAt(new Date().toISOString().slice(0, 10));
    setReleaseAt('');
    setSubjects([emptySubject()]);
    setLoadedExisting(false);
  };

  const [templateNote, setTemplateNote] = useState('');
  const loadSubjectTemplate = async () => {
    if (!semesterId) return;
    setTemplateNote('');
    try {
      const { data } = await api.get(`/admin/semesters/${semesterId}/subjects-template`);
      if (!data.length) {
        setTemplateNote('No subjects have been entered for this semester yet — add them below for the first time.');
        return;
      }
      setSubjects(data.map((s) => ({
        subjectCode: s.subject_code, subjectName: s.subject_name, credits: s.credits,
        marksObtained: '', maxMarks: s.max_marks, grade: '', gradePoint: '', status: 'Passed'
      })));
      setTemplateNote(`Loaded ${data.length} subject${data.length === 1 ? '' : 's'} used elsewhere in this semester. Fill in this student's marks/grades below.`);
    } catch {
      setTemplateNote('Could not load the subject list for this semester.');
    }
  };

  const updateSubject = (idx, field, value) => {
    setSubjects((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s)));
  };
  const addSubjectRow = () => setSubjects((prev) => [...prev, emptySubject()]);
  const removeSubjectRow = (idx) => setSubjects((prev) => prev.filter((_, i) => i !== idx));

  const publish = async (e) => {
    e.preventDefault();
    setMessage(''); setError(''); setSaving(true);
    try {
      await api.post('/admin/results', {
        studentId, semesterId,
        sgpa, cgpa, totalCredits,
        academicRank, overallResult, publishedAt, releaseAt: releaseAt || null,
        subjects: subjects.map((s) => ({
          subjectCode: s.subjectCode, subjectName: s.subjectName, credits: s.credits,
          marksObtained: s.marksObtained, maxMarks: s.maxMarks, grade: s.grade,
          gradePoint: s.gradePoint, status: s.status
        }))
      });
      setMessage(loadedExisting ? 'Result updated successfully.' : 'Result published successfully.');
      setSgpa(''); setCgpa(''); setTotalCredits(''); setReleaseAt('');
      setSubjects([emptySubject()]);
      setLoadedExisting(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not publish the result.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card" style={{ padding: 24 }}>
      <div className="section-heading"><h3>Publish a Semester Result</h3></div>

      <form onSubmit={addSemester} className="inline-form">
        <input placeholder="New semester label e.g. Semester 3" value={newSemesterLabel} onChange={(e) => setNewSemesterLabel(e.target.value)} />
        <input placeholder="Academic year e.g. 2024-25" value={newSemesterYear} onChange={(e) => setNewSemesterYear(e.target.value)} />
        <button className="btn btn-outline" type="submit">+ Add Semester</button>
      </form>

      {loadedExisting && (
        <div className="edit-banner">
          ✎ A result already exists for this student and semester — the marks below were loaded from it. Saving will overwrite it.
          <button type="button" className="btn btn-ghost" onClick={startBlank} style={{ marginLeft: 'auto' }}>Start blank instead</button>
        </div>
      )}

      <form onSubmit={publish} style={{ marginTop: 20 }}>
        <div className="grid-2">
          <div className="field">
            <label>Student</label>
            <select value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
              <option value="">Select a student</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
            </select>
          </div>
          <div className="field">
            <label>Semester</label>
            <select value={semesterId} onChange={(e) => setSemesterId(e.target.value)} required>
              <option value="">Select a semester</option>
              {semesters.map((s) => <option key={s.id} value={s.id}>{s.label} ({s.academic_year})</option>)}
            </select>
          </div>
        </div>

        <div className="grid-4">
          <div className="field"><label>SGPA</label><input type="number" step="0.01" value={sgpa} onChange={(e) => setSgpa(e.target.value)} required /></div>
          <div className="field"><label>CGPA</label><input type="number" step="0.01" value={cgpa} onChange={(e) => setCgpa(e.target.value)} required /></div>
          <div className="field"><label>Total Credits</label><input type="number" step="0.5" value={totalCredits} onChange={(e) => setTotalCredits(e.target.value)} required /></div>
          <div className="field"><label>Result Date</label><input type="date" value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} required /></div>
        </div>

        <div className="field" style={{ maxWidth: 320 }}>
          <label>Release date &amp; time (optional)</label>
          <input type="datetime-local" value={releaseAt} onChange={(e) => setReleaseAt(e.target.value)} />
          <span style={{ fontSize: 11.5, color: 'var(--ink-600)' }}>
            Students won't see this result until this exact date/time — even if Overall Result isn't PENDING. Leave blank to show it as soon as it's not Pending.
          </span>
        </div>

        <div className="grid-2">
          <div className="field"><label>Academic Rank (optional)</label><input type="text" value={academicRank} onChange={(e) => setAcademicRank(e.target.value)} placeholder="Top 5%" /></div>
          <div className="field">
            <label>Overall Result</label>
            <select value={overallResult} onChange={(e) => setOverallResult(e.target.value)}>
              <option value="PASS">PASS</option>
              <option value="FAIL">FAIL</option>
              <option value="PENDING">PENDING</option>
            </select>
          </div>
        </div>

        <div className="section-heading" style={{ marginTop: 12 }}>
          <h4 style={{ fontSize: 14 }}>Subject-wise Marks</h4>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-outline" onClick={loadSubjectTemplate} disabled={!semesterId}>
              ⤓ Load subjects for this semester
            </button>
            <button type="button" className="btn btn-outline" onClick={addSubjectRow}>+ Add Subject</button>
          </div>
        </div>
        {templateNote && <p style={{ fontSize: 12.5, color: 'var(--ink-600)', marginBottom: 10 }}>{templateNote}</p>}

        <div className="subject-rows">
          {subjects.map((s, idx) => (
            <div className="subject-row" key={idx}>
              <input placeholder="Code" value={s.subjectCode} onChange={(e) => updateSubject(idx, 'subjectCode', e.target.value)} required />
              <input placeholder="Subject name" value={s.subjectName} onChange={(e) => updateSubject(idx, 'subjectName', e.target.value)} required />
              <input placeholder="Credits" type="number" step="0.5" value={s.credits} onChange={(e) => updateSubject(idx, 'credits', e.target.value)} required />
              <input placeholder="Marks" type="number" step="0.01" value={s.marksObtained} onChange={(e) => updateSubject(idx, 'marksObtained', e.target.value)} required />
              <input placeholder="Max" type="number" step="0.01" value={s.maxMarks} onChange={(e) => updateSubject(idx, 'maxMarks', e.target.value)} />
              <input placeholder="Grade" value={s.grade} onChange={(e) => updateSubject(idx, 'grade', e.target.value)} required />
              <input placeholder="GP" type="number" step="0.1" value={s.gradePoint} onChange={(e) => updateSubject(idx, 'gradePoint', e.target.value)} required />
              <select value={s.status} onChange={(e) => updateSubject(idx, 'status', e.target.value)}>
                <option>Excellent</option>
                <option>Passed</option>
                <option>Pending</option>
                <option>Failed</option>
              </select>
              <button type="button" className="btn btn-ghost" onClick={() => removeSubjectRow(idx)}>✕</button>
            </div>
          ))}
        </div>

        {message && <p className="success-text" style={{ margin: '16px 0' }}>{message}</p>}
        {error && <p className="error-text" style={{ margin: '16px 0' }}>{error}</p>}

        <button className="btn btn-primary" type="submit" disabled={saving} style={{ marginTop: 16 }}>
          {saving ? 'Publishing…' : 'Publish Result'}
        </button>
      </form>
    </div>
  );
}

function PaymentsPanel() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [reviewDateInput, setReviewDateInput] = useState('');
  const [remarksInput, setRemarksInput] = useState('');
  const [saving, setSaving] = useState(false);

  const loadPayments = () => api.get('/admin/payments').then((res) => setPayments(res.data)).finally(() => setLoading(false));
  useEffect(() => { loadPayments(); }, []);

  const startEditing = (p) => {
    setEditingId(p.id);
    setReviewDateInput(p.reviewDate ? p.reviewDate.slice(0, 16) : '');
    setRemarksInput(p.adminRemarks || '');
  };

  const saveSchedule = async (id) => {
    setSaving(true);
    try {
      await api.put(`/admin/payments/${id}/schedule`, { reviewDate: reviewDateInput || null, adminRemarks: remarksInput || null });
      setEditingId(null);
      loadPayments();
    } finally {
      setSaving(false);
    }
  };

  const [recordingOutcomeId, setRecordingOutcomeId] = useState(null);
  const [outcomeError, setOutcomeError] = useState('');
  const recordOutcome = async (id, outcome) => {
    setOutcomeError('');
    setRecordingOutcomeId(id);
    try {
      await api.put(`/admin/payments/${id}/outcome`, { outcome });
      loadPayments();
    } catch (err) {
      setOutcomeError(err.response?.data?.message || 'Could not record the outcome.');
    } finally {
      setRecordingOutcomeId(null);
    }
  };

  const totalCollected = payments.filter((p) => p.status === 'PAID').reduce((sum, p) => sum + Number(p.amount), 0);
  const pendingCount = payments.filter((p) => p.status === 'PENDING').length;

  return (
    <div>
      <div className="stat-row" style={{ marginBottom: 20 }}>
        <div className="card stat-card">
          <span className="stat-label">Total Requests</span>
          <div className="stat-value">{payments.length}</div>
        </div>
        <div className="card stat-card">
          <span className="stat-label">Collected</span>
          <div className="stat-value">${totalCollected.toFixed(2)}</div>
        </div>
        <div className="card stat-card">
          <span className="stat-label">Awaiting Payment</span>
          <div className="stat-value">{pendingCount}</div>
        </div>
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div className="section-heading"><h3>Revaluation Payments</h3></div>
        <p style={{ fontSize: 12.5, color: 'var(--ink-600)', marginBottom: 14 }}>
          Once a student has paid, set a <strong>paper review date &amp; time</strong> — they'll see it on their result page.
          Once that date passes, mark the outcome as Pass or Fail to update their result automatically.
        </p>
        {outcomeError && <p className="error-text" style={{ marginBottom: 12 }}>{outcomeError}</p>}
        {loading && <p>Loading…</p>}
        {!loading && payments.length === 0 && <p className="empty-note">No revaluation requests yet.</p>}
        {!loading && payments.length > 0 && (
          <div className="user-table-wrap">
            <table className="mark-table">
              <thead>
                <tr>
                  <th>Student</th><th>Subject</th><th>Semester</th><th>Amount</th>
                  <th>Status</th><th>Payment History</th><th>Paper Review Date</th><th>Outcome</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  const reviewPassed = p.reviewDate && new Date(p.reviewDate) <= new Date();
                  return (
                    <tr key={p.id}>
                      <td>{p.studentName}<br /><span style={{ color: 'var(--ink-400)', fontSize: 11.5 }}>{p.studentEmail}</span></td>
                      <td>{p.subjectCode} — {p.subjectName}</td>
                      <td>{p.semesterLabel}</td>
                      <td>${Number(p.amount).toFixed(2)}</td>
                      <td><span className={`badge badge-${p.status === 'PAID' ? 'pass' : 'pending'}`}>{p.status}</span></td>
                      <td style={{ fontSize: 11.5, lineHeight: 1.6 }}>
                        <div>Requested: {new Date(p.requestedAt).toLocaleString()}</div>
                        {p.status === 'PAID' && <div>Paid: {new Date(p.paidAt).toLocaleString()}</div>}
                        {p.paymentReference && <div>Ref: {p.paymentReference}</div>}
                        {p.receiptNumber && <div>Receipt: {p.receiptNumber}</div>}
                      </td>
                      <td>
                        {editingId === p.id ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 200 }}>
                            <input type="datetime-local" value={reviewDateInput} onChange={(e) => setReviewDateInput(e.target.value)} style={{ padding: 6, borderRadius: 6, border: '1px solid var(--line)', fontSize: 12.5 }} />
                            <input type="text" placeholder="Remarks (optional)" value={remarksInput} onChange={(e) => setRemarksInput(e.target.value)} style={{ padding: 6, borderRadius: 6, border: '1px solid var(--line)', fontSize: 12.5 }} />
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button className="btn btn-primary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => saveSchedule(p.id)} disabled={saving}>Save</button>
                              <button className="btn btn-ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => setEditingId(null)}>Cancel</button>
                            </div>
                          </div>
                        ) : p.status !== 'PAID' ? (
                          <span style={{ color: 'var(--ink-400)', fontSize: 12 }}>Awaiting payment</span>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                            <span>{p.reviewDate ? new Date(p.reviewDate).toLocaleString() : <span style={{ color: 'var(--ink-400)' }}>Not set</span>}</span>
                            <button className="btn btn-outline" style={{ padding: '5px 9px', fontSize: 11.5 }} onClick={() => startEditing(p)}>
                              {p.reviewDate ? 'Edit' : 'Set Date'}
                            </button>
                          </div>
                        )}
                      </td>
                      <td>
                        {p.outcome ? (
                          <span className={`badge badge-${p.outcome === 'PASS' ? 'pass' : 'fail'}`}>{p.outcome}</span>
                        ) : p.status !== 'PAID' ? (
                          <span style={{ color: 'var(--ink-400)', fontSize: 12 }}>—</span>
                        ) : !p.reviewDate ? (
                          <span style={{ color: 'var(--ink-400)', fontSize: 12 }}>Set review date first</span>
                        ) : !reviewPassed ? (
                          <span style={{ color: 'var(--ink-400)', fontSize: 12 }}>Review pending</span>
                        ) : (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button className="btn btn-primary" style={{ padding: '6px 10px', fontSize: 12 }} disabled={recordingOutcomeId === p.id} onClick={() => recordOutcome(p.id, 'PASS')}>Mark Pass</button>
                            <button className="btn btn-outline" style={{ padding: '6px 10px', fontSize: 12 }} disabled={recordingOutcomeId === p.id} onClick={() => recordOutcome(p.id, 'FAIL')}>Mark Fail</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
