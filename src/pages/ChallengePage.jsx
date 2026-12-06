import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useBlocker } from 'react-router-dom';
import { useChallenges } from '../hooks/useChallenges';
import ProgressBar from '../components/ProgressBar';
import MiniLesson from '../components/MiniLesson';
import EditorPane from '../components/EditorPane';
import Loader from '../components/Loader';
import UnsavedChangesModal from '../components/UnsavedChangesModal';
import api from '../api/axios';
import { getErrorMessage, getRetryAfterSeconds, isThrottled, waitMessage } from '../api/errors';

export default function ChallengePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { challenges, loading, error, updateChallenge } = useChallenges();

  const [code, setCode] = useState('');
  const [savedCode, setSavedCode] = useState(''); // last code the server confirmed
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [runLoading, setRunLoading] = useState(false);
  const [runResult, setRunResult] = useState(null); // { passed, stdout, stderr }
  const [runNotice, setRunNotice] = useState(null); // { title, until (ms) | null } for a 429; not a failed result
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 768px)').matches);
  const [noticeNow, setNoticeNow] = useState(() => Date.now());
  const [lastRunCode, setLastRunCode] = useState(null); // last code that got a run response
  const [mobileTab, setMobileTab] = useState('lesson');

  const seededIdRef = useRef(null);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const blockerRef = useRef(null); // latest blocker, so a stale proceed() can't fire after Stay
  const saveRef = useRef(null); // always points at the latest handleSave (Monaco command)

  const current = challenges.find(sc => sc.id === id);

  const dirty = code !== savedCode;
  const runBlocked = lastRunCode !== null && code === lastRunCode;

  useEffect(() => {
    if (!loading && challenges.length > 0 && !current) {
      const first = challenges.find(sc => !sc.passed) || challenges[0];
      navigate(`/challenges/${first.id}`, { replace: true });
    }
  }, [loading, challenges, current, navigate]);

  // Block real location changes away from this path while there are unsaved edits (Back/Forward,
  // Next, links, another /challenges/:id). Same-path changes (search/hash) are not blocked.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    blockerRef.current = blocker;
  });

  // Tick the run-limit countdown each second; clear the notice at 0. The cleanup also covers
  // unmount, challenge switch (notice reset) and a new run (notice cleared).
  const noticeUntil = runNotice?.until ?? null;
  useEffect(() => {
    if (noticeUntil === null) return;
    const timer = setInterval(() => {
      const now = Date.now();
      if (now >= noticeUntil) {
        setRunNotice(null);
      } else {
        setNoticeNow(now);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [noticeUntil]);

  useEffect(() => {
    if (!current || seededIdRef.current === current.id) return;
    const nextCode = current.submission || current.challenge.init_temp || '';
    Promise.resolve().then(() => {
      setCode(nextCode);
      setSavedCode(nextCode);
      setSaveError('');
      setRunResult(null);
      setRunNotice(null);
      setLastRunCode(null);
      seededIdRef.current = current.id;
    });
  }, [current]);

  // Warn before closing or reloading the tab with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const handleSave = async () => {
    if (!current || saving) return false;
    if (code === savedCode) return true;
    const challengeId = current.id;
    const submitted = code;
    setSaving(true);
    setSaveError('');
    try {
      await api.patch(`/api/challenges/${challengeId}/save/`, { submission: submitted });
      // Keep the cached copy current so reseeding on Back doesn't load a stale submission.
      updateChallenge(challengeId, { submission: submitted });
      if (seededIdRef.current === challengeId) setSavedCode(submitted);
      return true;
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Your code could not be saved.'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    saveRef.current = handleSave;
  });

  const handleEditorMount = (editor, monaco) => {
    // Runs only while the editor has focus, and prevents the browser's save dialog.
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => saveRef.current?.());
  };

  const handleRunCode = async () => {
    if (!current || runLoading || runBlocked) return;
    const challengeId = current.id;
    const submitted = code;
    setRunLoading(true);
    setRunResult(null);
    setRunNotice(null);
    try {
      const { data } = await api.post(`/api/challenges/${challengeId}/run/`, {
        submission: submitted,
      });
      updateChallenge(challengeId, { submission: submitted });
      if (data.passed) {
        updateChallenge(challengeId, { passed: true });
      }
      if (seededIdRef.current !== challengeId) return;
      setRunResult(data);
      setLastRunCode(submitted);
      setSavedCode(submitted); // the server saves the submission before running it
      setSaveError('');
    } catch (err) {
      if (isThrottled(err)) {
        const fromRefresh = err.config?.url?.includes('/api/auth/refresh/');
        const seconds = getRetryAfterSeconds(err);
        const now = Date.now();
        setNoticeNow(now);
        setRunNotice({
          title: fromRefresh ? 'Too many requests' : 'Run limit reached',
          until: seconds ? now + seconds * 1000 : null,
        });
      } else {
        setRunResult({
          passed: false,
          stdout: '',
          stderr: getErrorMessage(err, 'An error occurred while running your code.'),
        });
      }
    } finally {
      setRunLoading(false);
    }
  };

  const handleNext = () => {
    const nextIncomplete = challenges.find(sc => !sc.passed && sc.id !== current?.id);
    if (nextIncomplete) {
      navigate(`/challenges/${nextIncomplete.id}`);
    } else {
      navigate('/complete');
    }
  };

  // Save & leave: always read the latest handler through the ref (never a stale closure).
  const handleSaveAndLeave = async () => {
    const ok = await saveRef.current?.();
    // Stay/Esc/backdrop while saving resets the blocker; don't navigate after that.
    if (ok && blockerRef.current?.state === 'blocked') blockerRef.current.proceed();
  };

  // The mobile hint bar renders only on the Editor tab (the toolbar hint is hidden at <= 768px).
  const showMobileHint = runBlocked && !runLoading && mobileTab === 'editor';

  const statusKind = saving ? 'saving' : saveError ? 'error' : dirty ? 'dirty' : 'saved';
  const statusLabel = { saving: 'Saving', error: 'Save failed', dirty: 'Unsaved changes', saved: 'Saved' }[statusKind];
  const statusColor = {
    saving: 'var(--color-orange)',
    error: 'var(--color-danger)',
    dirty: 'var(--color-amber)',
    saved: '#4caf50',
  }[statusKind];

  if (loading) return <Loader />;
  if (error) return <div style={{ padding: '2rem', color: 'red' }}>{error}</div>;
  if (!current) return <Loader />;

  return (
    <div className="challenge-page" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Progress Bar */}
      <ProgressBar challenges={challenges} currentId={id} />

      {/* Header toolbar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 1rem',
        height: 44,
        backgroundColor: 'var(--color-blue)',
        color: '#fff',
        flexShrink: 0,
        borderBottom: '2px solid rgba(59,127,130,0.3)',
      }}>
        {/* Brand + counter */}
        <div className="toolbar-brand" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{
            fontFamily: 'var(--font-accent)',
            fontSize: '1.1rem',
            color: 'var(--color-orange)',
            lineHeight: 1,
          }}>
            Code Platoon
          </span>
          <div style={{ width: 1, height: 16, background: 'rgba(255,255,255,0.2)' }} />
          <span style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '0.78rem',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            opacity: 0.7,
          }}>
            Challenge {challenges.indexOf(current)+1} / {challenges.length}
          </span>
        </div>

        {/* Actions */}
        <div className="toolbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
          <span
            role={statusKind === 'error' ? 'alert' : 'status'}
            aria-label={statusKind === 'error' ? `${statusLabel}: ${saveError}` : statusLabel}
            title={statusKind === 'error' ? saveError : statusLabel}
            style={{
              fontSize: '0.7rem',
              fontFamily: 'var(--font-heading)',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              opacity: 0.9,
            }}
          >
            <span style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: statusColor,
              display: 'inline-block',
              flexShrink: 0,
              animation: statusKind === 'saving' ? 'pulse-dot 0.8s ease-in-out infinite' : 'none',
            }} />
            <span className="toolbar-status-text">{statusLabel}</span>
          </span>
          <button
            className="btn-secondary"
            onClick={handleSave}
            disabled={saving || !dirty}
            style={{ padding: '0.35rem 1rem', fontSize: '0.85rem', letterSpacing: '0.04em' }}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
          {runBlocked && !runLoading && (
            <span id="run-hint" className="toolbar-hint" style={{ fontSize: '0.72rem', opacity: 0.75 }}>
              Edit your code to run it again
            </span>
          )}
          <button
            className="btn-secondary"
            onClick={handleRunCode}
            disabled={runLoading || runBlocked}
            aria-describedby={runBlocked ? (isMobile ? (showMobileHint ? 'run-hint-mobile' : undefined) : 'run-hint') : undefined}
            title={runBlocked ? 'Edit your code to run it again' : undefined}
            style={{ padding: '0.35rem 1rem', fontSize: '0.85rem', letterSpacing: '0.04em' }}
          >
            {runLoading ? 'Running…' : 'Run Code'}
          </button>
          {current.passed && (
            <button
              className="btn-primary"
              onClick={handleNext}
              style={{ padding: '0.35rem 1rem', fontSize: '0.85rem', letterSpacing: '0.04em' }}
            >
              Next &rarr;
            </button>
          )}
        </div>
      </div>

      {/* Mobile tab switcher — hidden on desktop via CSS */}
      <div className="mobile-tabs">
        <button
          className={`mobile-tab ${mobileTab === 'lesson' ? 'active' : ''}`}
          onClick={() => setMobileTab('lesson')}
        >
          Lesson
        </button>
        <button
          className={`mobile-tab ${mobileTab === 'editor' ? 'active' : ''}`}
          onClick={() => setMobileTab('editor')}
        >
          Editor
        </button>
      </div>

      {/* Mobile-only hint while Run is gated (the toolbar hint is hidden at <= 768px) */}
      {showMobileHint && (
        <div id="run-hint-mobile" className="mobile-run-hint">
          Edit your code to run it again
        </div>
      )}

      {/* Main split pane */}
      <div className="challenge-split" style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left pane: mini lesson */}
        <div
          style={{
            width: '38%',
            minWidth: 280,
            borderRight: '2px solid var(--color-green)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
          className={`challenge-left-pane${mobileTab === 'editor' ? ' mobile-hidden' : ''}`}
        >
          <MiniLesson content={current.challenge.mini_lesson} />
        </div>

        {/* Right pane: editor + results */}
        <div className={`challenge-right-pane${mobileTab === 'lesson' ? ' mobile-hidden' : ''}`} style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          backgroundColor: '#1a1a2e',
        }}>
          <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <EditorPane value={code} onChange={(val) => setCode(val || '')} onMount={handleEditorMount} />
          </div>

          {/* Throttle notice: neutral, not a failed run */}
          {runNotice && (
            <div role="status" style={{
              padding: '0.75rem 1.25rem',
              backgroundColor: '#1f1706',
              borderTop: '2px solid var(--color-amber)',
              color: '#e0e0e0',
              fontSize: '0.85rem',
              lineHeight: 1.4,
              animation: 'fade-up 0.25s ease-out',
            }}>
              <div style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '0.85rem',
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                color: 'var(--color-amber)',
                marginBottom: '0.2rem',
              }}>
                {runNotice.title}
              </div>
              {/* aria-live off: the ticking text isn't re-announced every second */}
              <span aria-live="off">
                {waitMessage(runNotice.until === null ? null : Math.max(1, Math.ceil((runNotice.until - noticeNow) / 1000)))}
              </span>
            </div>
          )}

          {/* Test results panel */}
          {runResult && (
            <div style={{
              maxHeight: '38%',
              overflowY: 'auto',
              padding: '0.875rem 1.25rem',
              backgroundColor: runResult.passed ? '#061a06' : '#1a0606',
              borderTop: `2px solid ${runResult.passed ? 'var(--color-green)' : '#c0392b'}`,
              color: '#e0e0e0',
              fontFamily: 'monospace',
              fontSize: '0.85rem',
              animation: 'fade-up 0.25s ease-out',
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                marginBottom: '0.75rem',
                borderBottom: `1px solid ${runResult.passed ? 'rgba(80,119,55,0.3)' : 'rgba(192,57,43,0.3)'}`,
                paddingBottom: '0.6rem',
              }}>
                <span style={{
                  fontSize: '1.25rem',
                  color: runResult.passed ? '#4caf50' : '#f44336',
                  lineHeight: 1,
                }}>
                  {runResult.passed ? '✓' : '✗'}
                </span>
                <div>
                  <div style={{
                    fontFamily: 'var(--font-heading)',
                    fontSize: '0.6rem',
                    letterSpacing: '0.2em',
                    textTransform: 'uppercase',
                    color: runResult.passed ? 'rgba(76,175,80,0.7)' : 'rgba(244,67,54,0.7)',
                    marginBottom: '0.15rem',
                  }}>
                    Objective Status
                  </div>
                  <div style={{
                    fontFamily: 'var(--font-heading)',
                    fontSize: '0.95rem',
                    letterSpacing: '0.05em',
                    textTransform: 'uppercase',
                    color: runResult.passed ? '#4caf50' : '#f44336',
                  }}>
                    {runResult.passed ? 'Complete' : 'Code Review Needed'}
                  </div>
                </div>
              </div>
              {runResult.stdout && (
                <div style={{ marginBottom: '0.5rem' }}>
                  <div style={{ opacity: 0.5, marginBottom: '0.25rem', fontSize: '0.75rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Output</div>
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap', color: '#c8e6c9' }}>{runResult.stdout}</pre>
                </div>
              )}
              {runResult.stderr && (
                <div>
                  <div style={{ opacity: 0.5, color: '#ffab91', marginBottom: '0.25rem', fontSize: '0.75rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Error</div>
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap', color: '#ffab91' }}>{runResult.stderr}</pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {blocker.state === 'blocked' && (
        <UnsavedChangesModal
          saving={saving}
          saveError={saveError}
          onSaveAndLeave={handleSaveAndLeave}
          onLeave={() => blocker.proceed()}
          onStay={() => blocker.reset()}
        />
      )}
    </div>
  );
}
