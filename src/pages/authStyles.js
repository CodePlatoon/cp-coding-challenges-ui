// Shared style objects for the auth screens (AuthPage, ResetPasswordPage,
// ForgotPasswordModal). Kept in a plain .js file so component files only
// export components (react-refresh).

export const inputStyle = {
  width: '100%',
  padding: '0.65rem 0.875rem',
  border: '1.5px solid var(--color-stealth)',
  borderRadius: '2px',
  fontSize: '1rem',
  fontFamily: 'var(--font-body)',
  outline: 'none',
  transition: 'border-color 0.2s',
  backgroundColor: '#fff',
};

export const labelStyle = {
  display: 'block',
  marginBottom: '0.4rem',
  fontWeight: 600,
  fontSize: '0.8rem',
  color: 'var(--color-gray)',
  letterSpacing: '0.05em',
  textTransform: 'uppercase',
};

export const linkButtonStyle = {
  background: 'none',
  border: 'none',
  color: 'var(--color-teal)',
  cursor: 'pointer',
  fontSize: '0.875rem',
  padding: 0,
  textDecoration: 'underline',
  textDecorationColor: 'rgba(59,127,130,0.4)',
  textUnderlineOffset: '3px',
};

export const cardStyle = {
  width: '100%',
  maxWidth: 420,
  backgroundColor: '#fff',
  borderTop: '1px solid #ddd',
  borderRight: '1px solid #ddd',
  borderBottom: '1px solid #ddd',
  borderLeft: '4px solid var(--color-green)',
  borderRadius: '2px',
  padding: '2.5rem',
  boxShadow: '0 2px 16px rgba(0,0,0,0.07)',
};

export const headingStyle = {
  fontFamily: 'var(--font-heading)',
  fontSize: '1.6rem',
  color: 'var(--color-blue)',
  marginBottom: '0.25rem',
  textAlign: 'center',
};

export const subheadingStyle = {
  textAlign: 'center',
  color: 'var(--color-teal)',
  fontSize: '0.875rem',
  marginBottom: '2rem',
};

const bannerBase = {
  borderRadius: '2px',
  padding: '0.75rem 1rem',
  fontSize: '0.875rem',
  marginBottom: '1.25rem',
};

export const errorBannerStyle = {
  ...bannerBase,
  backgroundColor: '#fef2f2',
  borderLeft: '4px solid #dc2626',
  color: '#dc2626',
};

export const successBannerStyle = {
  ...bannerBase,
  backgroundColor: '#f1f7ec',
  borderLeft: '4px solid var(--color-green)',
  color: 'var(--color-green)',
};
