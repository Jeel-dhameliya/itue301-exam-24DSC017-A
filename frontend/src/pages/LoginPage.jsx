import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { loginApi, registerApi } from '../services/api';

export default function LoginPage() {
  const { token, role: currentRole, login } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (token) {
    return (
      <Navigate
        to={currentRole === 'doctor' ? '/doctor' : '/my-appointments'}
        replace
      />
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }

    if (mode === 'register' && (!name.trim() || !phone.trim())) {
      setError('Please enter your name and 10-digit phone number.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await registerApi({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
        });
      }

      const response = await loginApi({
        email: email.trim(),
        password,
      });

      const payload = response?.data || response;
      const jwtToken = payload?.token;
      const userData = payload?.user;
      const userRole = userData?.role || payload?.role;

      if (!jwtToken || !userData) {
        setError('Invalid authentication response from server.');
        return;
      }

      login({
        user: userData,
        token: jwtToken,
        role: userRole,
      });

      navigate(userRole === 'doctor' ? '/doctor' : '/book', { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoRole) => {
    setMode('login');
    if (demoRole === 'doctor') {
      setEmail('doctor@medislot.clinic');
      setPassword('doctor123');
    } else {
      setEmail('patient@medislot.clinic');
      setPassword('patient123');
    }
    setError('');
  };

  return (
    <section className="auth-split">
      <div className="auth-visual" aria-hidden="true">
        <div className="auth-visual-bg-orb one" />
        <div className="auth-visual-bg-orb two" />

        <div className="auth-visual-copy">
          <span className="eyebrow">Connected Clinic Care</span>
          <h2>Smart scheduling for modern healthcare</h2>
          <p>
            Book in-person or video consultations in seconds, track live
            queue updates, and manage clinic visits effortlessly.
          </p>
        </div>

        <div className="auth-illustration-wrap">
          <svg
            width="160"
            height="140"
            viewBox="0 0 160 140"
            fill="none"
            style={{ marginBottom: '0.75rem' }}
          >
            <circle cx="80" cy="70" r="56" fill="#DBEAFE" />
            <path
              d="M80 108s-36-21.5-36-47c0-11.6 9.4-21 21-21 6.7 0 12.7 3.1 15 8 2.3-4.9 8.3-8 15-8 11.6 0 21 9.4 21 21 0 25.5-36 47-36 47z"
              fill="#2563EB"
            />
            <path
              d="M46 72h18l7-14 9 26 8-18 6 6h20"
              stroke="#FFFFFF"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <div className="floating-ecg-card">
            <div className="floating-ecg-header">
              <span>Clinic Pulse</span>
              <span style={{ color: '#1d4ed8' }}>Live Queue</span>
            </div>
            <svg width="100%" height="34" viewBox="0 0 280 34" fill="none">
              <path
                d="M2 18h46l10-12 12 24 10-16 8 4h54l10-12 12 24 10-16 8 4h96"
                stroke="#1d4ed8"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <div className="floating-mini-row">
          <div className="floating-mini-card">
            <span>Morning Slots</span>
            <strong>09:00 – 12:30</strong>
          </div>
          <div className="floating-mini-card">
            <span>Video Visits</span>
            <strong>20% Fee Benefit</strong>
          </div>
        </div>
      </div>

      <div className="auth-card">
        <div className="auth-header">
          <span className="eyebrow">Welcome Back • MediSlot</span>
          <h1>
            {mode === 'login'
              ? 'Sign in to your account'
              : 'Create patient account'}
          </h1>
          <p className="muted">
            {mode === 'login'
              ? 'Sign in to your account to book or manage clinic appointments.'
              : 'Register as a patient to start scheduling consultations.'}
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
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
          >
            {mode === 'login' ? 'New Patient? Register' : 'Back to Sign In'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-stack" noValidate>
          {mode === 'register' && (
            <>
              <div className="form-field">
                <label htmlFor="register-name">Full Name</label>
                <input
                  id="register-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="register-phone">Phone (10 digits)</label>
                <input
                  id="register-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  required
                />
              </div>
            </>
          )}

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
            <div className="input-wrap">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {mode === 'login' && (
            <div className="remember-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Keep me signed in</span>
              </label>
            </div>
          )}

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={submitting}
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : 'Register & Sign In'}
          </button>
        </form>
      </div>
    </section>
  );
}
