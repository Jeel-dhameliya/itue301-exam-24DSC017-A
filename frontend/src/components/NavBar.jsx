import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { user, token, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const displayName = user?.name || user?.email || 'User';
  const initial = String(displayName).charAt(0).toUpperCase();

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink
          to={token ? (role === 'doctor' ? '/doctor' : '/my-appointments') : '/'}
          className="brand"
        >
          <span className="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span>MediSlot</span>
        </NavLink>

        {token ? (
          <nav className="nav-links" aria-label="Main navigation">
            {role !== 'doctor' && (
              <>
                <NavLink
                  to="/book"
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'active' : ''}`
                  }
                >
                  Book Appointment
                </NavLink>
                <NavLink
                  to="/my-appointments"
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'active' : ''}`
                  }
                >
                  My Appointments
                </NavLink>
              </>
            )}
            {role === 'doctor' && (
              <NavLink
                to="/doctor"
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'active' : ''}`
                }
              >
                Doctor Panel
              </NavLink>
            )}
          </nav>
        ) : (
          <div className="nav-guest-label">Clinic Appointment Portal</div>
        )}

        {token && (
          <div className="nav-user">
            <div className="user-chip">
              <span className="user-avatar" aria-hidden="true">
                {initial}
              </span>
              <span className="user-name">{displayName}</span>
              <span className="role-badge">{role}</span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-outline btn-sm"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
