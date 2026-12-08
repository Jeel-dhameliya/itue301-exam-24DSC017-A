import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { user, token, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to={token ? '/my-appointments' : '/'} className="brand">
          <span className="brand-mark">+</span>
          <span>MediSlot</span>
        </NavLink>

        {token ? (
          <nav className="nav-links" aria-label="Main navigation">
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
              <span className="user-name">{user?.name || user?.email}</span>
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
