import { useState, useEffect, useRef } from 'react';
import api from '../api/axios';
import { getErrorMessage, isThrottled } from '../api/errors';
import {
  inputStyle, labelStyle, linkButtonStyle, cardStyle, headingStyle, subheadingStyle, errorBannerStyle,
} from '../pages/authStyles';

const TITLE_ID = 'forgot-password-title';
const SUCCESS_MESSAGE = 'If an account exists for that email, a reset link has been sent. Check your inbox.';

// Rendering only while open means every reopen starts from a fresh form.
export default function ForgotPasswordModal({ open, onClose }) {
  if (!open) return null;
  return <ModalContent onClose={onClose} />;
}

function ModalContent({ onClose }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const dialogRef = useRef(null);
  const emailRef = useRef(null);
  const closeRef = useRef(null);

  // Focus the email field on open; lock background scroll while open.
  useEffect(() => {
    emailRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prevOverflow; };
  }, []);

  // Once the success state replaces the form, move focus to the Close button.
  useEffect(() => {
    if (sent) closeRef.current?.focus();
  }, [sent]);

  // Escape and the Tab trap live on document so they still work if focus drops to body.
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = dialog.querySelectorAll('button:not(:disabled), input:not(:disabled)');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!dialog.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/api/auth/password-reset/', { email });
      setSent(true);
    } catch (err) {
      // A 429 stays in the form state with the throttle message; only a 200 shows "check your inbox".
      const fieldError = err.response?.status === 400 && err.response?.data?.email?.[0];
      setError(isThrottled(err) ? getErrorMessage(err) : (fieldError || 'Something went wrong. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        backgroundColor: 'rgba(0,48,73,0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        overflowY: 'auto',
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
        tabIndex={-1}
        style={{ ...cardStyle, position: 'relative', margin: 'auto', outline: 'none' }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          style={{
            position: 'absolute',
            top: '0.5rem',
            right: '0.5rem',
            width: 44,
            height: 44,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontSize: '1.5rem',
            lineHeight: 1,
            color: 'var(--color-gray)',
          }}
        >
          ×
        </button>

        <h2 id={TITLE_ID} style={headingStyle}>Reset your password</h2>
        <p style={subheadingStyle}>
          {sent ? 'Check your email' : "Enter your email and we'll send you a reset link"}
        </p>

        {sent ? (
          <>
            <div role="status" style={{ fontSize: '0.95rem', lineHeight: 1.5, marginBottom: '1.5rem', textAlign: 'center' }}>
              {SUCCESS_MESSAGE}
            </div>
            <button
              ref={closeRef}
              type="button"
              className="btn-primary"
              onClick={onClose}
              style={{ width: '100%', padding: '0.75rem', fontSize: '1rem', letterSpacing: '0.05em' }}
            >
              Close
            </button>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <div style={{ marginBottom: '1.25rem' }}>
              <label htmlFor="forgot-password-email" style={labelStyle}>Email Address</label>
              <input
                ref={emailRef}
                id="forgot-password-email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                style={inputStyle}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>

            {error && <div role="alert" style={errorBannerStyle}>{error}</div>}

            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
              style={{ width: '100%', padding: '0.75rem', fontSize: '1rem', marginBottom: '1rem', letterSpacing: '0.05em' }}
            >
              {loading ? 'Sending…' : 'Send reset link'}
            </button>

            <div style={{ textAlign: 'center' }}>
              <button type="button" onClick={onClose} style={linkButtonStyle}>
                Back to sign in
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
