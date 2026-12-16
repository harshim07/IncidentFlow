import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Siren, LogOut, Zap } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const linkClass = ({ isActive }) =>
    `sidebar-link ${isActive ? 'sidebar-link-active' : ''}`;

  return (
    <aside className="sidebar" aria-label="Main navigation">
      <div className="sidebar-brand">
        <Zap size={26} aria-hidden="true" />
        <span>IncidentFlow</span>
      </div>

      <nav className="sidebar-nav">
        <NavLink to="/dashboard" className={linkClass}>
          <LayoutDashboard size={20} aria-hidden="true" />
          Dashboard
        </NavLink>
        <NavLink to="/incidents" className={linkClass}>
          <Siren size={20} aria-hidden="true" />
          Incidents
        </NavLink>
      </nav>

      <div className="sidebar-footer">
        {user && (
          <div className="sidebar-user">
            <div className="sidebar-user-name">{user.name}</div>
            <div className="sidebar-user-role">
              {user.role === 'admin' ? 'Team lead' : 'Engineer'}
            </div>
            <div className="sidebar-user-email">{user.email}</div>
          </div>
        )}
        <button
          type="button"
          className="sidebar-logout"
          onClick={handleLogout}
        >
          <LogOut size={18} aria-hidden="true" />
          Logout
        </button>
      </div>
    </aside>
  );
}
