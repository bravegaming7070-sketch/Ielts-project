import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Clock } from 'lucide-react';

interface ExamSessionTopBarProps {
  title: string;
  exitTo: string;
  secondsRemaining: number;
  timerLabel?: string;
  isUrgent?: boolean;
  isTestActive: boolean;
  sticky?: boolean;
  onBeforeExit?: () => void;
  rightActions?: React.ReactNode;
}

export function formatExamClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ExamSessionTopBar: React.FC<ExamSessionTopBarProps> = ({
  title,
  exitTo,
  secondsRemaining,
  timerLabel,
  isUrgent = false,
  isTestActive,
  sticky = false,
  onBeforeExit,
  rightActions,
}) => {
  const navigate = useNavigate();
  const [exitAlertOpen, setExitAlertOpen] = useState(false);
  const confirmedExitRef = useRef(false);

  // Guard browser tab close / reload while test session is active
  useEffect(() => {
    if (!isTestActive) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isTestActive]);

  // Guard browser Back navigation while test session is active and open our Exit Alert Box
  useEffect(() => {
    if (!isTestActive) {
      setExitAlertOpen(false);
      return;
    }

    if (!window.history.state?.lbExamGuard) {
      window.history.pushState({ ...(window.history.state || {}), lbExamGuard: true }, '', window.location.href);
    }

    const handlePopState = () => {
      if (confirmedExitRef.current) return;
      window.history.pushState({ ...(window.history.state || {}), lbExamGuard: true }, '', window.location.href);
      setExitAlertOpen(true);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isTestActive]);

  const handleExitRequest = () => {
    if (!isTestActive) {
      confirmedExitRef.current = true;
      onBeforeExit?.();
      navigate(exitTo);
      return;
    }
    setExitAlertOpen(true);
  };

  const confirmExit = () => {
    confirmedExitRef.current = true;
    setExitAlertOpen(false);
    onBeforeExit?.();
    navigate(exitTo, { replace: true });
  };

  return (
    <>
      <header className={`lb-exam-topbar ${sticky ? 'is-sticky' : ''}`}>
        <div className="lb-exam-topbar-left">
          <button
            type="button"
            className="lb-icon-btn"
            onClick={handleExitRequest}
            data-testid="exam-exit-btn"
          >
            <ArrowLeft size={15} />
            <span>Exit</span>
          </button>
          <strong className="lb-exam-topbar-title" title={title}>
            {title}
          </strong>
        </div>

        <div className="lb-exam-topbar-center">
          <span
            className={`lb-exam-timer ${isUrgent ? 'is-urgent' : ''}`}
            data-testid="exam-center-timer"
            aria-label={timerLabel ? `${timerLabel}: ${formatExamClock(secondsRemaining)}` : formatExamClock(secondsRemaining)}
          >
            <Clock size={16} />
            <span>{formatExamClock(secondsRemaining)}</span>
            {timerLabel && (
              <span style={{ fontSize: '0.72rem', fontWeight: 700, opacity: 0.78 }}>
                {timerLabel}
              </span>
            )}
          </span>
        </div>

        <div className="lb-exam-topbar-right">{rightActions}</div>
      </header>

      {exitAlertOpen && (
        <div
          className="lb-modal-backdrop"
          style={{ zIndex: 120 }}
          onClick={() => setExitAlertOpen(false)}
        >
          <div
            className="lb-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="lb-exit-alert-title"
            aria-describedby="lb-exit-alert-desc"
            style={{ maxWidth: 440 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <span
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: 'var(--lb-red-wash)',
                  color: 'var(--lb-red)',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <AlertTriangle size={22} />
              </span>
              <div>
                <p className="lb-eyebrow" style={{ margin: 0 }}>Test In Progress</p>
                <h3 id="lb-exit-alert-title" style={{ margin: 0, color: 'var(--lb-ink)' }}>
                  Exit Practice Test?
                </h3>
              </div>
            </div>

            <p id="lb-exit-alert-desc" style={{ margin: '0 0 20px', color: 'var(--lb-text)', fontSize: '0.92rem', lineHeight: 1.55 }}>
              Your test session has started. If you exit now, your current progress and unsaved answers will be lost. Are you sure you want to leave?
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="lb-btn lb-btn-light"
                onClick={() => setExitAlertOpen(false)}
              >
                Continue Test
              </button>
              <button
                type="button"
                className="lb-btn"
                onClick={confirmExit}
                data-testid="confirm-exam-exit-btn"
              >
                Yes, Exit Test
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
