import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { getErrorMessage, isThrottled } from '../api/errors';
import {
  inputStyle, labelStyle, linkButtonStyle, cardStyle, headingStyle, subheadingStyle, errorBannerStyle,
} from './authStyles';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [searchParams] = useSearchParams();
  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [linkInvalid, setLinkInvalid] = useState(false);

  const invalid = !uid || !token || linkInvalid;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
    setLoading(true);
    try {
      await api.post('/api/auth/password-reset/confirm/', { uid, token, password });
      // Drop any existing session so AuthPage doesn't bounce to /welcome and hide the notice.
      // Both updates are batched, so AuthPage mounts with isAuthenticated already false.
      logout();
      navigate('/auth', { replace: true, state: { passwordReset: true } });
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 400 && data?.token) {
        setLinkInvalid(true);
      } else {
        setError(
          isThrottled(err)
            ? getErrorMessage(err)
            : (err.response?.status === 400 && (data?.password?.[0] || data?.uid?.[0]))
              || 'Something went wrong. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#F0EDE6',
      padding: '2rem 1rem',
      fontFamily: 'var(--font-body)',
    }}>
      <main style={cardStyle}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{
            fontFamily: 'var(--font-accent)',
            fontSize: '2rem',
            color: 'var(--color-orange)',
          }}>Code Platoon</div>
        </div>

        {invalid ? (
          <>
            <h1 style={headingStyle}>Link not valid</h1>
            <p style={subheadingStyle}>This reset link is invalid or has expired.</p>
            <p style={{ textAlign: 'center', fontSize: '0.9rem', lineHeight: 1.5, marginBottom: '1.5rem' }}>
              Go back to sign in and choose "Forgot my password" to get a new link.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => navigate('/auth', { replace: true })}
              style={{ width: '100%', padding: '0.75rem', fontSize: '1rem', letterSpacing: '0.05em' }}
            >
              Back to sign in
            </button>
          </>
        ) : (
          <>
            <h1 style={headingStyle}>Set a new password</h1>
            <p style={subheadingStyle}>Choose a new password (at least 8 characters)</p>

            <form onSubmit={handleSubmit} noValidate>
              <div style={{ marginBottom: '1.25rem' }}>
                <label htmlFor="reset-password" style={labelStyle}>New Password</label>
                <input
                  id="reset-password"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  style={inputStyle}
                  placeholder="Min. 8 characters"
                  autoComplete="new-password"
                />
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label htmlFor="reset-password-confirm" style={labelStyle}>Confirm Password</label>
                <input
                  id="reset-password-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required
                  style={inputStyle}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                />
              </div>

              {error && <div role="alert" style={errorBannerStyle}>{error}</div>}

              <button
                type="submit"
                className="btn-primary"
                disabled={loading}
                style={{ width: '100%', padding: '0.75rem', fontSize: '1rem', marginBottom: '1rem', letterSpacing: '0.05em' }}
              >
                {loading ? 'Please wait…' : 'Reset Password'}
              </button>

              <div style={{ textAlign: 'center' }}>
                <button type="button" onClick={() => navigate('/auth')} style={linkButtonStyle}>
                  Back to sign in
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
