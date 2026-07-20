import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import './dashboard.css';

export default function Profile() {
  const { user, updateName } = useAuth();
  const [profile, setProfile] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMessage, setPwMessage] = useState('');
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    api.get('/profile').then((res) => {
      setProfile(res.data);
      setDisplayName(res.data.displayName);
    });
  }, []);

  const saveName = async (e) => {
    e.preventDefault();
    setMessage(''); setError(''); setSaving(true);
    try {
      const { data } = await api.put('/profile/display-name', { displayName });
      setProfile((p) => ({ ...p, name: data.name, displayName: data.displayName }));
      updateName(data.name);
      setMessage(data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save your name.');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPwMessage(''); setPwError('');
    try {
      const { data } = await api.put('/profile/password', { currentPassword, newPassword });
      setPwMessage(data.message);
      setCurrentPassword(''); setNewPassword('');
    } catch (err) {
      setPwError(err.response?.data?.message || 'Could not update your password.');
    }
  };

  if (!profile) return <Layout><p>Loading profile…</p></Layout>;

  return (
    <Layout>
      <header className="page-header">
        <h1>Profile</h1>
        <p className="page-sub">{profile.email}</p>
      </header>

      <div className="card" style={{ padding: 24, maxWidth: 520, marginBottom: 20 }}>
        <div className="section-heading"><h3>Display Name</h3></div>
        <p style={{ fontSize: 13, color: 'var(--ink-600)', marginBottom: 16 }}>
          By default your name is taken from your email address (<strong>{profile.fallbackName}</strong>).
          Set a display name to override it — leave it blank to go back to the email-based name.
        </p>

        <form onSubmit={saveName}>
          <div className="field">
            <label htmlFor="displayName">Display name</label>
            <input
              id="displayName"
              type="text"
              placeholder={profile.fallbackName}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          {message && <p className="success-text" style={{ marginBottom: 12 }}>{message}</p>}
          {error && <p className="error-text" style={{ marginBottom: 12 }}>{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </form>
      </div>

      <div className="card" style={{ padding: 24, maxWidth: 520 }}>
        <div className="section-heading"><h3>Change Password</h3></div>
        <form onSubmit={changePassword}>
          <div className="field">
            <label htmlFor="currentPassword">Current password</label>
            <input id="currentPassword" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="newPassword">New password</label>
            <input id="newPassword" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} />
          </div>
          {pwMessage && <p className="success-text" style={{ marginBottom: 12 }}>{pwMessage}</p>}
          {pwError && <p className="error-text" style={{ marginBottom: 12 }}>{pwError}</p>}
          <button className="btn btn-outline" type="submit">Update password</button>
        </form>
      </div>
    </Layout>
  );
}
