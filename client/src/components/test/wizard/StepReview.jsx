import { formatDuration } from '../../../utils/formatters';

export default function StepReview({ data }) {
  const sections = data.sections || [];
  const totalQuestions = sections.reduce((sum, s) => sum + (s.questions?.length || 0), 0);
  const totalMarks = sections.reduce((sum, s) => sum + (s.questions?.length || 0) * (s.marksPerQuestion || 1), 0);

  const proctoringItems = [];
  if (data.proctoring?.fullscreen) proctoringItems.push('Fullscreen');
  if (data.proctoring?.tabSwitch) proctoringItems.push('Tab Detection');
  if (data.proctoring?.webcam) proctoringItems.push('Webcam');
  if (data.proctoring?.blockKeyboard) proctoringItems.push('Keyboard Blocking');

  return (
    <div className="space-y-5 animate-fade-in">
      <div>
        <h2 className="text-xl font-bold text-[rgb(var(--text-primary))] mb-1">Review & Publish</h2>
        <p className="text-sm text-[rgb(var(--text-secondary))]">
          Review your test configuration before publishing.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="card p-4 text-center">
          <p className="text-2xl font-bold gradient-text">{totalQuestions}</p>
          <p className="text-xs text-[rgb(var(--text-tertiary))] mt-1">Questions</p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-2xl font-bold gradient-text">{totalMarks}</p>
          <p className="text-xs text-[rgb(var(--text-tertiary))] mt-1">Max Score</p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-2xl font-bold gradient-text">{formatDuration(data.duration || 60)}</p>
          <p className="text-xs text-[rgb(var(--text-tertiary))] mt-1">Duration</p>
        </div>
        <div className="card p-4 text-center">
          <p className="text-2xl font-bold gradient-text">{sections.length}</p>
          <p className="text-xs text-[rgb(var(--text-tertiary))] mt-1">Sections</p>
        </div>
      </div>

      {/* Details */}
      <div className="card p-5 space-y-4">
        {/* Basic Info */}
        <div>
          <h3 className="font-semibold text-[rgb(var(--text-primary))] mb-3 text-sm uppercase tracking-wide">Basic Info</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
            <div className="flex justify-between py-1.5 border-b" style={{ borderColor: 'rgb(var(--border-primary))' }}>
              <span className="text-sm text-[rgb(var(--text-tertiary))]">Title</span>
              <span className="text-sm font-medium text-[rgb(var(--text-primary))]">{data.title || 'Untitled'}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b" style={{ borderColor: 'rgb(var(--border-primary))' }}>
              <span className="text-sm text-[rgb(var(--text-tertiary))]">Access</span>
              <span className="text-sm font-medium text-[rgb(var(--text-primary))] capitalize">{data.accessType || 'Public'}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b" style={{ borderColor: 'rgb(var(--border-primary))' }}>
              <span className="text-sm text-[rgb(var(--text-tertiary))]">Attempts</span>
              <span className="text-sm font-medium text-[rgb(var(--text-primary))]">1 live + unlimited practice</span>
            </div>
            <div className="flex justify-between py-1.5 border-b" style={{ borderColor: 'rgb(var(--border-primary))' }}>
              <span className="text-sm text-[rgb(var(--text-tertiary))]">Results</span>
              <span className="text-sm font-medium text-[rgb(var(--text-primary))] capitalize">{data.showResultAfter || 'After Submit'}</span>
            </div>
          </div>
        </div>

        {/* Sections */}
        <div>
          <h3 className="font-semibold text-[rgb(var(--text-primary))] mb-3 text-sm uppercase tracking-wide">Sections</h3>
          <div className="space-y-2">
            {sections.map((section, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg" style={{ backgroundColor: 'rgb(var(--bg-secondary))' }}>
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg gradient-primary text-white text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span className="text-sm font-medium text-[rgb(var(--text-primary))]">{section.name}</span>
                </div>
                <div className="flex items-center gap-4 text-xs text-[rgb(var(--text-tertiary))]">
                  <span>{section.questions?.length || 0} Qs</span>
                  <span>{section.marksPerQuestion || 1} marks</span>
                  <span>-{section.negativeMarks || 0} neg</span>
                  {section.partialMarking && <span className="text-violet-500">Partial</span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Schedule */}
        {(data.scheduledStart || data.scheduledEnd) && (
          <div>
            <h3 className="font-semibold text-[rgb(var(--text-primary))] mb-3 text-sm uppercase tracking-wide">Schedule</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
              {data.scheduledStart && (
                <div className="flex justify-between py-1.5 border-b" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                  <span className="text-sm text-[rgb(var(--text-tertiary))]">Starts</span>
                  <span className="text-sm font-medium text-[rgb(var(--text-primary))]">
                    {new Date(data.scheduledStart).toLocaleString()}
                  </span>
                </div>
              )}
              {data.scheduledEnd && (
                <div className="flex justify-between py-1.5 border-b" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                  <span className="text-sm text-[rgb(var(--text-tertiary))]">Ends</span>
                  <span className="text-sm font-medium text-[rgb(var(--text-primary))]">
                    {new Date(data.scheduledEnd).toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Proctoring */}
        <div>
          <h3 className="font-semibold text-[rgb(var(--text-primary))] mb-3 text-sm uppercase tracking-wide">Proctoring</h3>
          {proctoringItems.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {proctoringItems.map(item => (
                <span key={item} className="badge bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400 text-xs">
                  ✓ {item}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[rgb(var(--text-tertiary))]">No proctoring enabled</p>
          )}
        </div>

        {/* Options */}
        <div>
          <h3 className="font-semibold text-[rgb(var(--text-primary))] mb-3 text-sm uppercase tracking-wide">Options</h3>
          <div className="flex flex-wrap gap-2">
            {data.showLeaderboard !== false && (
              <span className="badge text-xs bg-green-50 dark:bg-green-500/10 text-green-600">✓ Live Leaderboard</span>
            )}
            {data.shuffleQuestions && (
              <span className="badge text-xs bg-blue-50 dark:bg-blue-500/10 text-blue-600">✓ Shuffle Questions</span>
            )}
            {data.shuffleOptions && (
              <span className="badge text-xs bg-blue-50 dark:bg-blue-500/10 text-blue-600">✓ Shuffle Options</span>
            )}
          </div>
        </div>
      </div>

      {/* Warnings */}
      {totalQuestions === 0 && (
        <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20">
          <p className="text-sm text-amber-700 dark:text-amber-400 font-medium">
            ⚠️ No questions have been added. Go back to Step 2 to add questions.
          </p>
        </div>
      )}

      {!data.title?.trim() && (
        <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20">
          <p className="text-sm text-amber-700 dark:text-amber-400 font-medium">
            ⚠️ Test title is required. Go back to Step 1.
          </p>
        </div>
      )}
    </div>
  );
}
