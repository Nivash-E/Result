import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import './dashboard.css';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [gradeCards, setGradeCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/results/student/${user.id}`)
      .then((res) => setGradeCards(res.data))
      .catch(() => setError('Could not load your results right now.'))
      .finally(() => setLoading(false));
  }, [user.id]);

  const latest = gradeCards.find((gc) => gc.resultReady) || null;

  return (
    <Layout>
      <header className="page-header">
        <h1>Welcome, {user.name}</h1>
        <p className="page-sub">{user.course || 'Academic Year'} {user.batch ? `· ${user.batch}` : ''}</p>
      </header>

      {loading && <p>Loading your dashboard…</p>}
      {error && <p className="error-text">{error}</p>}

      {!loading && !error && (
        <>
          <div className="stat-row">
            <div className="card stat-card stat-card--dark">
              <span className="stat-label">Current SGPA</span>
              <div className="stat-value">{latest ? Number(latest.sgpa).toFixed(2) : '—'} <span>/10</span></div>
              <span className="stat-foot">{latest ? latest.semester_label : 'No released result yet'}</span>
            </div>
            <div className="card stat-card">
              <span className="stat-label">Cumulative CGPA</span>
              <div className="stat-value">{latest ? Number(latest.cgpa).toFixed(2) : '—'} <span>/10</span></div>
              <span className="stat-foot">Across all semesters</span>
            </div>
            <div className="card stat-card">
              <span className="stat-label">Overall Standing</span>
              <div className="stat-value">{latest ? latest.overall_result : '—'}</div>
              <span className="stat-foot">{latest?.academic_rank || 'Rank not yet published'}</span>
            </div>
          </div>

          <div className="card" style={{ padding: 24, marginTop: 24 }}>
            <div className="section-heading">
              <h3>Recent Results</h3>
              <Link to="/results" className="btn btn-outline">View All</Link>
            </div>

            {gradeCards.length === 0 && <p className="empty-note">No results have been published for your account yet. Check back after your institution updates your grade card.</p>}

            <div className="result-list">
              {gradeCards.slice(0, 4).map((gc) => (
                <Link to={`/results/${gc.semester_id}`} key={gc.id} className="result-row">
                  <div>
                    <div className="result-row-title">{gc.semester_label}</div>
                    <div className="result-row-sub">
                      {gc.resultReady ? `SGPA ${Number(gc.sgpa).toFixed(2)}` : 'Not released yet'} · {gc.academic_year}
                    </div>
                  </div>
                  <span className={`badge badge-${!gc.resultReady || gc.overall_result === 'PENDING' ? 'pending' : gc.overall_result === 'PASS' ? 'pass' : 'fail'}`}>
                    {gc.resultReady ? gc.overall_result : 'PENDING'}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}
