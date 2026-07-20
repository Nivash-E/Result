import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import Layout from '../components/Layout';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import './result-detail.css';

const REVAL_FEE = 400;

export default function ResultDetail() {
  const { semesterId } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const studentId = searchParams.get('studentId') || user.id; // admins can view any student via ?studentId=
  const isOwnResult = user.role === 'student' && String(studentId) === String(user.id);

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const reportRef = useRef(null);

  // subject_id -> revaluation record (PENDING or PAID)
  const [revaluations, setRevaluations] = useState({});
  const [activeRevalSubjectId, setActiveRevalSubjectId] = useState(null); // which subject's payment panel is open
  const [payingRef, setPayingRef] = useState('');
  const [revalBusy, setRevalBusy] = useState(false);
  const [revalError, setRevalError] = useState('');

  useEffect(() => {
    setLoading(true);
    api.get(`/results/student/${studentId}/semester/${semesterId}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Could not load this result.'))
      .finally(() => setLoading(false));
  }, [studentId, semesterId]);

  const loadRevaluations = () => {
    if (!isOwnResult) return;
    api.get('/revaluation/mine').then((res) => {
      const map = {};
      res.data.forEach((r) => { map[r.subject_id] = r; });
      setRevaluations(map);
    });
  };
  useEffect(loadRevaluations, [isOwnResult]);

  const applyForRevaluation = async (subjectId) => {
    setRevalError('');
    setRevalBusy(true);
    try {
      const { data: reval } = await api.post('/revaluation', { subjectId });
      setRevaluations((prev) => ({ ...prev, [subjectId]: reval }));
      setActiveRevalSubjectId(subjectId);
    } catch (err) {
      setRevalError(err.response?.data?.message || 'Could not start the revaluation request.');
    } finally {
      setRevalBusy(false);
    }
  };

  const confirmPayment = async (revalId, subjectId) => {
    setRevalBusy(true);
    setRevalError('');
    try {
      const { data: updated } = await api.post(`/revaluation/${revalId}/pay`, { paymentReference: payingRef || undefined });
      setRevaluations((prev) => ({ ...prev, [subjectId]: updated }));
      setPayingRef('');
    } catch (err) {
      setRevalError(err.response?.data?.message || 'Could not confirm the payment.');
    } finally {
      setRevalBusy(false);
    }
  };

  const downloadReceipt = async (revalId) => {
    try {
      const { data: receipt } = await api.get(`/revaluation/${revalId}/receipt`);
      const pdf = new jsPDF('p', 'pt', 'a4');
      let y = 60;
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(18);
      pdf.text('Result Portal — Revaluation Payment Receipt', 40, y); y += 30;
      pdf.setDrawColor(200); pdf.line(40, y, 555, y); y += 30;

      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(12);
      const rows = [
        ['Receipt Number', receipt.receiptNumber],
        ['Student Name', receipt.studentName],
        ['Student Email', receipt.studentEmail],
        ['Subject', `${receipt.subjectCode} — ${receipt.subjectName}`],
        ['Semester', `${receipt.semesterLabel} (${receipt.academicYear})`],
        ['Amount Paid', `$${Number(receipt.amount).toFixed(2)}`],
        ['Payment Reference', receipt.paymentReference || '—'],
        ['Paid On', new Date(receipt.paidAt).toLocaleString()]
      ];
      rows.forEach(([label, value]) => {
        pdf.setFont('helvetica', 'bold'); pdf.text(`${label}:`, 40, y);
        pdf.setFont('helvetica', 'normal'); pdf.text(String(value), 220, y);
        y += 26;
      });

      y += 20;
      pdf.setFontSize(10); pdf.setTextColor(120);
      pdf.text('This is a system-generated receipt for an exam revaluation fee payment.', 40, y);

      pdf.save(`Receipt_${receipt.receiptNumber}.pdf`);
    } catch (err) {
      setRevalError(err.response?.data?.message || 'Could not download the receipt.');
    }
  };

  const downloadPdf = async () => {
    if (!reportRef.current) return;
    setExporting(true);
    try {
      const canvas = await html2canvas(reportRef.current, { scale: 2, backgroundColor: '#ffffff' });
      const imgData = canvas.toDataURL('image/png');

      const pdf = new jsPDF('p', 'pt', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      const fileName = `${data.student.name.replace(/\s+/g, '_')}_${data.gradeCard.semester_label.replace(/\s+/g, '_')}.pdf`;
      pdf.save(fileName);
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <Layout><p>Loading result…</p></Layout>;
  if (error) return <Layout><p className="error-text">{error}</p></Layout>;
  if (!data) return null;

  if (!data.resultReady) {
    const { gradeCard } = data;
    return (
      <Layout>
        <Link to="/results" style={{ fontSize: 13, color: 'var(--ink-400)' }}>← Back to Results</Link>
        <div className="card pending-card">
          <div className="pending-icon">⏳</div>
          <h2>Your result is pending</h2>
          <p className="page-sub" style={{ marginTop: 6 }}>{gradeCard.semester_label} · {gradeCard.academic_year}</p>
          <p className="pending-note">
            {gradeCard.overall_result === 'PENDING'
              ? "Your institution hasn't finalized this result yet. Check back once it's published."
              : gradeCard.release_at
                ? <>This result will become available on <strong>{new Date(gradeCard.release_at).toLocaleString()}</strong>.</>
                : "This result isn't available yet."}
          </p>
        </div>
      </Layout>
    );
  }

  const { student, gradeCard, subjects, arrearCount, placementEligible } = data;
  const totalObtained = subjects.reduce((sum, s) => sum + Number(s.marks_obtained), 0);
  const totalMax = subjects.reduce((sum, s) => sum + Number(s.max_marks), 0);

  return (
    <Layout>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <Link to="/results" style={{ fontSize: 13, color: 'var(--ink-400)' }}>← Back to Results</Link>
          <h1 style={{ marginTop: 6 }}>{gradeCard.semester_label}</h1>
          <p className="page-sub">{gradeCard.academic_year}</p>
        </div>
        <button className="btn btn-accent" onClick={downloadPdf} disabled={exporting}>
          {exporting ? 'Preparing PDF…' : '⬇ Download PDF'}
        </button>
      </div>

      {arrearCount > 0 && (
        <div className={`placement-banner ${placementEligible ? 'placement-warn' : 'placement-block'}`}>
          <strong>{arrearCount} arrear{arrearCount === 1 ? '' : 's'} this semester.</strong>
          {' '}
          {placementEligible
            ? 'Clear them soon — 3 or more arrears in a semester makes you ineligible for placement.'
            : 'You are NOT ELIGIBLE for placement this semester (3 or more arrears).'}
        </div>
      )}

      <div ref={reportRef} className="report-sheet">
        <div className="report-header">
          <div>
            <h2>Semester Result</h2>
            <p>{gradeCard.semester_label} · {gradeCard.academic_year}</p>
          </div>
          <span className={`badge badge-${gradeCard.overall_result === 'PASS' ? 'pass' : gradeCard.overall_result === 'PENDING' ? 'pending' : 'fail'}`} style={{ fontSize: 14, padding: '6px 14px' }}>
            {gradeCard.overall_result}
          </span>
        </div>

        <div className="info-grid">
          <div className="info-block">
            <h4>Student Information</h4>
            <dl>
              <div><dt>Name</dt><dd>{student.name}</dd></div>
              <div><dt>Registration No.</dt><dd>{student.registrationNumber || '—'}</dd></div>
              <div><dt>Course</dt><dd>{student.course || '—'}</dd></div>
              <div><dt>Batch</dt><dd>{student.batch || '—'}</dd></div>
            </dl>
          </div>
          <div className="info-block">
            <h4>Exam Information</h4>
            <dl>
              <div><dt>Exam Type</dt><dd>Regular</dd></div>
              <div><dt>Result Date</dt><dd>{new Date(gradeCard.published_at).toLocaleDateString()}</dd></div>
              <div><dt>Total Credits</dt><dd>{gradeCard.total_credits}</dd></div>
              <div><dt>Academic Rank</dt><dd>{gradeCard.academic_rank || '—'}</dd></div>
            </dl>
          </div>
          <div className="info-block gpa-block">
            <span className="badge badge-pass" style={{ marginBottom: 8 }}>{gradeCard.overall_result}</span>
            <div className="gpa-value">{Number(gradeCard.sgpa).toFixed(2)}</div>
            <span className="stat-label">SGPA / 10</span>
          </div>
        </div>

        <h4 className="sheet-section-title">Subject-wise Mark Sheet</h4>
        <table className="mark-table">
          <thead>
            <tr>
              <th>Subject Code</th>
              <th>Subject Name</th>
              <th>Credits</th>
              <th>Marks Obtained</th>
              <th>Max Marks</th>
              <th>Grade</th>
              <th>Grade Point</th>
              <th>Status</th>
              {isOwnResult && <th>Revaluation</th>}
            </tr>
          </thead>
          <tbody>
            {subjects.map((s) => {
              const reval = revaluations[s.id];
              return (
                <tr key={s.id}>
                  <td>{s.subject_code}</td>
                  <td>{s.subject_name}</td>
                  <td>{s.credits}</td>
                  <td>{s.marks_obtained}</td>
                  <td>{s.max_marks}</td>
                  <td>{s.grade}</td>
                  <td>{s.grade_point}</td>
                  <td><span className={`badge badge-${s.status === 'Excellent' ? 'excellent' : s.status === 'Pending' ? 'pending' : s.status === 'Failed' ? 'fail' : 'pass'}`}>{s.status}</span></td>
                  {isOwnResult && (
                    <td>
                      {s.status !== 'Failed' ? '—' : reval?.status === 'PAID' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                          <button className="btn btn-outline" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => downloadReceipt(reval.id)}>
                            🧾 Receipt
                          </button>
                          {reval.review_date ? (
                            <span style={{ fontSize: 11, color: 'var(--ink-600)' }}>
                              Paper review: {new Date(reval.review_date).toLocaleString()}
                            </span>
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--ink-400)' }}>Review date not set yet</span>
                          )}
                          {reval.admin_remarks && (
                            <span style={{ fontSize: 11, color: 'var(--ink-400)' }}>Note: {reval.admin_remarks}</span>
                          )}
                        </div>
                      ) : reval?.status === 'PENDING' ? (
                        <button className="btn btn-accent" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => setActiveRevalSubjectId(s.id)}>
                          Pay ${REVAL_FEE}
                        </button>
                      ) : (
                        <button className="btn btn-outline" style={{ padding: '6px 10px', fontSize: 12 }} disabled={revalBusy} onClick={() => applyForRevaluation(s.id)}>
                          Apply for Revaluation
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>Total Summary</td>
              <td>{totalObtained}</td>
              <td>{totalMax}</td>
              <td colSpan={isOwnResult ? 4 : 3}></td>
            </tr>
          </tfoot>
        </table>

        <div className="report-footer">
          <div><span className="stat-label">Final CGPA</span><div className="footer-value">{Number(gradeCard.cgpa).toFixed(2)} / 10</div></div>
          <div><span className="stat-label">Current SGPA</span><div className="footer-value">{Number(gradeCard.sgpa).toFixed(2)} / 10</div></div>
          <div className="footer-note">This is a system-generated report from Result Portal.</div>
        </div>
      </div>

      {activeRevalSubjectId && revaluations[activeRevalSubjectId] && revaluations[activeRevalSubjectId].status === 'PENDING' && (
        <QrPaymentModal
          reval={revaluations[activeRevalSubjectId]}
          subject={subjects.find((s) => s.id === activeRevalSubjectId)}
          paymentRef={payingRef}
          setPaymentRef={setPayingRef}
          busy={revalBusy}
          error={revalError}
          onClose={() => { setActiveRevalSubjectId(null); setRevalError(''); }}
          onConfirm={() => confirmPayment(revaluations[activeRevalSubjectId].id, activeRevalSubjectId)}
        />
      )}
    </Layout>
  );
}

function QrPaymentModal({ reval, subject, paymentRef, setPaymentRef, busy, error, onClose, onConfirm }) {
  const qrData = encodeURIComponent(reval.qrPayload || `Result Portal Revaluation | Subject: ${subject?.subject_code} | Amount: $${REVAL_FEE}`);
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${qrData}`;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <h3>Revaluation Payment</h3>
        <p className="page-sub" style={{ marginBottom: 16 }}>
          {subject?.subject_code} — {subject?.subject_name}
        </p>

        <div className="qr-box">
          <img src={qrImageUrl} alt="Payment QR code" width={200} height={200} />
        </div>
        <div className="qr-amount">${REVAL_FEE.toFixed(2)}</div>
        <p className="qr-note">Scan with any UPI/payment app to pay the revaluation fee, then confirm below.</p>

        <div className="field" style={{ marginTop: 16 }}>
          <label>Payment reference (optional)</label>
          <input type="text" value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} placeholder="Transaction ID from your payment app" />
        </div>

        {error && <p className="error-text" style={{ marginBottom: 10 }}>{error}</p>}

        <button className="btn btn-primary" style={{ width: '100%' }} onClick={onConfirm} disabled={busy}>
          {busy ? 'Confirming…' : "I've completed the payment"}
        </button>
      </div>
    </div>
  );
}
