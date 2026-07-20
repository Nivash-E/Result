import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './layout.css';

const studentNav = [
  { to: '/dashboard', label: 'Dashboard', icon: '🏠' },
  { to: '/results', label: 'Results', icon: '📄' },
  { to: '/profile', label: 'Profile', icon: '👤' }
];

const adminNav = [
  { to: '/admin', label: 'Admin Dashboard', icon: '🛠️' },
  { to: '/profile', label: 'Profile', icon: '👤' }
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const nav = user?.role === 'admin' ? adminNav : studentNav;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">RP</div>
          <div>
            <div className="brand-name">Result Portal</div>
            <div className="brand-sub">{user?.role === 'admin' ? 'Administration' : 'Student Access'}</div>
          </div>
        </div>

        <nav className="nav-list">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="mini-profile">
            <div className="avatar">{(user?.name || '?').charAt(0).toUpperCase()}</div>
            <div>
              <div className="mini-name">{user?.name}</div>
              <div className="mini-role">{user?.role}</div>
            </div>
          </div>
          <button
            className="btn btn-ghost logout-btn"
            onClick={() => { logout(); navigate('/login'); }}
          >
            ⏻ Log out
          </button>
        </div>
      </aside>

      <main className="content">{children}</main>
    </div>
  );
}
