import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import './dashboard.css';

export default function ResultsList() {
  const { user } = useAuth();
  const [gradeCards, setGradeCards] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/results/student/${user.id}`)
      .then((res) => setGradeCards(res.data))
      .finally(() => setLoading(false));
  }, [user.id]);

  return (
    <Layout>
      <header className="page-header">
        <h1>Results</h1>
        <p className="page-sub">Semester-wise breakdown</p>
      </header>

      {loading && <p>Loading…</p>}

      {!loading && (
        <div className="card" style={{ padding: 24 }}>
          {gradeCards.length === 0 && <p className="empty-note">No results published yet.</p>}
          <div className="result-list">
            {gradeCards.map((gc) => (
              <Link to={`/results/${gc.semester_id}`} key={gc.id} className="result-row">
                <div>
                  <div className="result-row-title">{gc.semester_label}</div>
                  <div className="result-row-sub">
                    {gc.resultReady
                      ? `SGPA ${Number(gc.sgpa).toFixed(2)} · CGPA ${Number(gc.cgpa).toFixed(2)}`
                      : 'Not released yet'} · {gc.academic_year}
                  </div>
                </div>
                <span className={`badge badge-${!gc.resultReady || gc.overall_result === 'PENDING' ? 'pending' : gc.overall_result === 'PASS' ? 'pass' : 'fail'}`}>
                  {gc.resultReady ? gc.overall_result : 'PENDING'}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </Layout>
  );
}
