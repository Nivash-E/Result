import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './login.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not log in. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-brand-panel">
        <div className="login-brand-mark">🎓</div>
        <h1>Student Portal</h1>
        <p>Access your academic records securely</p>
      </div>

      <div className="login-form-panel">
        <form className="login-card card" onSubmit={handleSubmit}>
          <h2>Welcome back</h2>
          <p className="login-sub">Log in with the email and password your institution gave you.</p>

          {error && <div className="error-text" style={{ marginBottom: 12 }}>{error}</div>}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              placeholder="you@college.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: '100%', marginTop: 8 }}>
            {loading ? 'Logging in…' : 'Log in to Dashboard'}
          </button>

          <p className="login-footnote">
            Don't have an account? Only an administrator can create one for you — contact your registry office.
          </p>
        </form>
      </div>
    </div>
  );
}
