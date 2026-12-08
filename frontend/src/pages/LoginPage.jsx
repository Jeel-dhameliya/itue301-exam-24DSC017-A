import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { token, role: currentRole, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('patient');
  const [error, setError] = useState('');

  if (token) {
    return (
      <Navigate
        to={currentRole === 'doctor' ? '/doctor' : '/my-appointments'}
        replace
      />
    );
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }

    const displayName = email.split('@')[0] || 'User';
    login({
      user: { name: displayName, email: email.trim() },
      token: `demo-token-${role}-${Date.now()}`,
      role,
    });

    navigate(role === 'doctor' ? '/doctor' : '/book', { replace: true });
  };

  const fillDemo = (demoRole) => {
    if (demoRole === 'doctor') {
      setEmail('doctor@medislot.clinic');
      setPassword('doctor123');
      setRole('doctor');
    } else {
      setEmail('patient@medislot.clinic');
      setPassword('patient123');
      setRole('patient');
    }
    setError('');
  };

  return (
    <section className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <span className="eyebrow">MediSlot Clinic Portal</span>
          <h1>Sign in to your account</h1>
          <p className="muted">
            Book in-person or video consultations and manage clinic visits.
          </p>
        </div>

        <div className="demo-bar" aria-label="Demo quick fill">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => fillDemo('patient')}
          >
            Fill Patient Demo
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => fillDemo('doctor')}
          >
            Fill Doctor Demo
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-stack" noValidate>
          <div className="form-field">
            <label htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@medislot.clinic"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="login-role">Role</label>
            <select
              id="login-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="patient">Patient</option>
              <option value="doctor">Doctor</option>
            </select>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-full">
            Sign In
          </button>
        </form>
      </div>
    </section>
  );
}
