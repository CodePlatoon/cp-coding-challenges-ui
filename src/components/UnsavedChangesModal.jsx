import { useState, useEffect, useRef } from 'react';
import { cardStyle, headingStyle, subheadingStyle, errorBannerStyle } from '../pages/authStyles';

const TITLE_ID = 'unsaved-changes-title';
const DESC_ID = 'unsaved-changes-desc';

// Rendered only while a navigation is blocked, so each open starts fresh.
export default function UnsavedChangesModal({ saving, saveError, onSaveAndLeave, onLeave, onStay }) {
  const [attempted, setAttempted] = useState(false);
  const dialogRef = useRef(null);
  const stayRef = useRef(null);
  const onStayRef = useRef(onStay);

  useEffect(() => {
    onStayRef.current = onStay;
  });

  // Focus Stay (the safe default) on open, restore focus on close, lock background scroll.
  useEffect(() => {
    const previous = document.activeElement;
    stayRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
      if (previous instanceof HTMLElement && document.contains(previous)) previous.focus();
    };
  }, []);

  // Escape means Stay; Tab is trapped inside the dialog.
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onStayRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = dialog.querySelectorAll('button:not(:disabled)');
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }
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
  }, []);

  const handleSave = () => {
    setAttempted(true);
    onSaveAndLeave();
  };

  const buttonStyle = { padding: '0.7rem 0.9rem', fontSize: '0.9rem', letterSpacing: '0.02em', whiteSpace: 'nowrap' };

  return (
    <div
      onMouseDown={(e) => { if (e.target === e.currentTarget) onStay(); }}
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
        aria-describedby={DESC_ID}
        tabIndex={-1}
        className="leave-modal-card"
        style={{ ...cardStyle, maxWidth: '33rem', margin: 'auto', outline: 'none' }}
      >
        <h2 id={TITLE_ID} style={{ ...headingStyle, fontSize: '1.35rem' }}>Unsaved changes</h2>
        <p id={DESC_ID} style={{ ...subheadingStyle, marginBottom: '1.25rem' }}>
          Your latest edits have not been saved. Save them before you leave this challenge?
        </p>

        {attempted && saveError && !saving && (
          <div role="alert" style={errorBannerStyle}>{saveError}</div>
        )}

        <div className="leave-modal-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <button
            ref={stayRef}
            type="button"
            className="btn-secondary"
            onClick={onStay}
            style={{ ...buttonStyle, marginRight: 'auto' }}
          >
            Stay
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={onLeave}
            disabled={saving}
            style={{ ...buttonStyle, backgroundColor: 'var(--color-gray)' }}
          >
            Leave without saving
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handleSave}
            disabled={saving}
            style={buttonStyle}
          >
            {saving ? 'Saving…' : 'Save & leave'}
          </button>
        </div>
      </div>
    </div>
  );
}
