import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';

/**
 * Shared invite detail card shown when a test_invite notification is expanded.
 * Displays rich test info from notification metadata.
 * Falls back to fetching test details from the API for older notifications
 * that don't have enriched metadata.
 */
export default function InviteDetailCard({ metadata, onClose, compact = false }) {
  const navigate = useNavigate();
  const m = metadata || {};

  // State for fetched test data (used when metadata is sparse)
  const [testInfo, setTestInfo] = useState(null);
  const [fetching, setFetching] = useState(false);

  // Determine if we already have rich metadata or need to fetch
  const hasRichData = !!(m.testTitle && m.duration);

  useEffect(() => {
    if (hasRichData || !m.testId || fetching || testInfo) return;

    const fetchTestInfo = async () => {
      setFetching(true);
      try {
        const { data } = await api.get(`/tests/${m.testId}`);
        const t = data.test || data;
        setTestInfo({
          testTitle: t.title || '',
          description: t.description || '',
          duration: t.duration || 0,
          totalQuestions: t.totalQuestions || 0,
          totalMarks: t.totalMarks || 0,
          startTime: t.startTime || null,
          endTime: t.endTime || null,
          inviterName: m.inviterName || '',
        });
      } catch {
        // If fetch fails (e.g. test deleted), we just show the invite code
        setTestInfo(null);
      } finally {
        setFetching(false);
      }
    };

    fetchTestInfo();
  }, [m.testId, hasRichData, fetching, testInfo, m.inviterName]);

  // Merge: prefer metadata, fall back to fetched data
  const info = hasRichData ? m : (testInfo || {});

  const formatDate = (dateStr) => {
    if (!dateStr) return null;
    try {
      return new Date(dateStr).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return null;
    }
  };

  const hasAnyInfo = info.testTitle || info.duration || info.totalQuestions || info.startTime;

  return (
    <div
      className={`border-t bg-[rgb(var(--bg-secondary))] ${compact ? 'px-4 py-3' : 'px-5 py-4'}`}
      style={{ borderColor: 'rgb(var(--border-primary))' }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Loading state when fetching test info */}
      {fetching && (
        <div className="flex items-center justify-center py-4 mb-2">
          <div className="w-5 h-5 border-2 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
          <span className={`ml-2 text-[rgb(var(--text-tertiary))] ${compact ? 'text-[10px]' : 'text-xs'}`}>
            Loading test details...
          </span>
        </div>
      )}

      {/* Test Info Grid — only show if we have data */}
      {!fetching && hasAnyInfo && (
        <div className={`rounded-lg bg-[rgb(var(--bg-tertiary))] border border-[rgb(var(--border-primary))] ${compact ? 'p-3 mb-2' : 'p-4 mb-3'}`}>
          {/* Test Title */}
          {info.testTitle && (
            <p className={`font-semibold text-[rgb(var(--text-primary))] ${compact ? 'text-xs mb-1.5' : 'text-sm mb-2'}`}>
              📝 {info.testTitle}
            </p>
          )}

          {/* Description */}
          {info.description && (
            <p className={`text-[rgb(var(--text-tertiary))] mb-2 ${compact ? 'text-[10px] line-clamp-2' : 'text-xs line-clamp-3'}`}>
              {info.description}
            </p>
          )}

          {/* Stats Row */}
          {(info.duration > 0 || info.totalQuestions > 0 || info.totalMarks > 0) && (
            <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {info.duration > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className={compact ? 'text-[10px]' : 'text-xs'}>⏱️</span>
                  <span className={`text-[rgb(var(--text-secondary))] ${compact ? 'text-[10px]' : 'text-xs'}`}>
                    <strong className="text-[rgb(var(--text-primary))]">{info.duration}</strong> min
                  </span>
                </div>
              )}
              {info.totalQuestions > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className={compact ? 'text-[10px]' : 'text-xs'}>📋</span>
                  <span className={`text-[rgb(var(--text-secondary))] ${compact ? 'text-[10px]' : 'text-xs'}`}>
                    <strong className="text-[rgb(var(--text-primary))]">{info.totalQuestions}</strong> questions
                  </span>
                </div>
              )}
              {info.totalMarks > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className={compact ? 'text-[10px]' : 'text-xs'}>🏅</span>
                  <span className={`text-[rgb(var(--text-secondary))] ${compact ? 'text-[10px]' : 'text-xs'}`}>
                    <strong className="text-[rgb(var(--text-primary))]">{info.totalMarks}</strong> marks
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Schedule Row */}
          {(info.startTime || info.endTime) && (
            <div className="border-t mt-2 pt-2 space-y-1" style={{ borderColor: 'rgb(var(--border-primary))' }}>
              {info.startTime && (
                <div className="flex items-center gap-1.5">
                  <span className={compact ? 'text-[10px]' : 'text-xs'}>📅</span>
                  <span className={`text-[rgb(var(--text-secondary))] ${compact ? 'text-[10px]' : 'text-xs'}`}>
                    Starts: <strong className="text-[rgb(var(--text-primary))]">{formatDate(info.startTime)}</strong>
                  </span>
                </div>
              )}
              {info.endTime && (
                <div className="flex items-center gap-1.5">
                  <span className={compact ? 'text-[10px]' : 'text-xs'}>🔚</span>
                  <span className={`text-[rgb(var(--text-secondary))] ${compact ? 'text-[10px]' : 'text-xs'}`}>
                    Ends: <strong className="text-[rgb(var(--text-primary))]">{formatDate(info.endTime)}</strong>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Inviter */}
          {info.inviterName && (
            <div className={`mt-2 ${compact ? 'text-[10px]' : 'text-xs'} text-[rgb(var(--text-tertiary))]`}>
              Invited by <strong className="text-[rgb(var(--text-secondary))]">{info.inviterName}</strong>
            </div>
          )}
        </div>
      )}

      {/* Invite Code + Actions */}
      <p className={`text-[rgb(var(--text-secondary))] mb-2 ${compact ? 'text-[10px]' : 'text-xs'}`}>
        To join this test, use the invite code below:
      </p>

      <div className="flex items-center gap-2 mb-3">
        <span className={`flex-1 text-center rounded-lg bg-[rgb(var(--bg-tertiary))] font-mono font-bold text-violet-600 dark:text-violet-400 border border-dashed border-violet-300 dark:border-violet-600 ${
          compact ? 'py-1.5 px-2 text-xs tracking-widest' : 'py-2.5 px-4 text-base tracking-[0.25em]'
        }`}>
          {m.inviteCode || '------'}
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigator.clipboard.writeText(m.inviteCode || '');
            const btn = e.currentTarget;
            btn.textContent = '✓';
            setTimeout(() => { btn.textContent = '📋'; }, 1200);
          }}
          className={`rounded-lg hover:bg-[rgb(var(--bg-tertiary))] text-[rgb(var(--text-secondary))] transition-colors ${
            compact ? 'p-1.5 text-sm' : 'p-2.5 text-lg'
          }`}
          title="Copy invite code"
        >
          📋
        </button>
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          navigate(`/join/${m.inviteCode}`);
          if (onClose) onClose();
        }}
        className={`w-full rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-medium transition-colors ${
          compact ? 'py-1.5 text-[11px]' : 'py-2.5 text-sm'
        }`}
      >
        Join This Test →
      </button>
    </div>
  );
}
