export default function StepSettings({ data, onChange }) {
  const update = (field, value) => onChange({ ...data, [field]: value });
  const updateProctoring = (field, value) => {
    onChange({ ...data, proctoring: { ...data.proctoring, [field]: value } });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-xl font-bold text-[rgb(var(--text-primary))] mb-1">Settings</h2>
        <p className="text-sm text-[rgb(var(--text-secondary))]">
          Configure scheduling, proctoring, and display settings.
        </p>
      </div>

      {/* Scheduling */}
      <div className="card p-5">
        <h3 className="font-semibold text-[rgb(var(--text-primary))] mb-4 flex items-center gap-2">
          <span>📅</span> Scheduling
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Start Date & Time *</label>
            <input
              type="datetime-local"
              value={data.scheduledStart || ''}
              onChange={(e) => update('scheduledStart', e.target.value)}
              className="input-field"
              required
            />
            {!data.scheduledStart && (
              <p className="text-xs text-red-400 mt-1">Start time is required</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">End Date & Time *</label>
            <input
              type="datetime-local"
              value={data.scheduledEnd || ''}
              onChange={(e) => {
                const newEnd = e.target.value;
                // Prevent setting end time before start time
                if (data.scheduledStart && newEnd && new Date(newEnd) <= new Date(data.scheduledStart)) {
                  // Still update so user sees the error, but don't silently accept
                  update('scheduledEnd', newEnd);
                } else {
                  update('scheduledEnd', newEnd);
                }
              }}
              className={`input-field ${
                data.scheduledStart && data.scheduledEnd && new Date(data.scheduledEnd) <= new Date(data.scheduledStart)
                  ? '!border-red-500 !ring-2 !ring-red-500/20'
                  : ''
              }`}
              min={data.scheduledStart || ''}
              required
            />
            {!data.scheduledEnd ? (
              <p className="text-xs text-red-400 mt-1">End time is required</p>
            ) : data.scheduledStart && new Date(data.scheduledEnd) <= new Date(data.scheduledStart) ? (
              <p className="text-xs text-red-500 mt-1 font-medium">⚠️ End time must be after start time</p>
            ) : null}
          </div>
        </div>

        {/* Window vs Duration validation */}
        {data.scheduledStart && data.scheduledEnd && (() => {
          const windowMinutes = (new Date(data.scheduledEnd) - new Date(data.scheduledStart)) / 60000;
          const duration = data.duration || 60;
          if (windowMinutes <= 0) {
            return (
              <div className="mt-3 p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20">
                <p className="text-sm text-red-600 dark:text-red-400 font-medium">
                  🚫 Invalid time window — End time is before or equal to start time. Please correct the schedule above.
                </p>
              </div>
            );
          }
          if (windowMinutes < duration) {
            return (
              <div className="mt-3 p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20">
                <p className="text-sm text-red-600 dark:text-red-400 font-medium">
                  ⚠️ Test window ({Math.round(windowMinutes)} min) is shorter than the duration ({duration} min).
                  The window must be at least {duration} minutes so students can complete the test.
                </p>
              </div>
            );
          }
          return null;
        })()}
      </div>

      {/* Proctoring */}
      <div className="card p-5">
        <h3 className="font-semibold text-[rgb(var(--text-primary))] mb-4 flex items-center gap-2">
          <span>🔒</span> Proctoring
        </h3>
        <div className="space-y-4">
          <label className="flex items-center justify-between p-3 rounded-lg cursor-pointer hover:bg-[rgb(var(--bg-secondary))] transition-colors">
            <div>
              <p className="text-sm font-medium text-[rgb(var(--text-primary))]">Fullscreen Mode</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Enforce fullscreen during the test</p>
            </div>
            <div className={`relative w-11 h-6 rounded-full transition-colors ${data.proctoring?.fullscreen ? 'bg-violet-500' : 'bg-gray-300 dark:bg-slate-600'}`}>
              <input
                type="checkbox"
                checked={data.proctoring?.fullscreen ?? true}
                onChange={(e) => updateProctoring('fullscreen', e.target.checked)}
                className="hidden"
              />
              <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform ${data.proctoring?.fullscreen ? 'translate-x-5.5 left-0.5' : 'left-0.5'}`} style={{ transform: data.proctoring?.fullscreen ? 'translateX(22px)' : 'translateX(2px)' }} />
            </div>
          </label>

          <label className="flex items-center justify-between p-3 rounded-lg cursor-pointer hover:bg-[rgb(var(--bg-secondary))] transition-colors">
            <div>
              <p className="text-sm font-medium text-[rgb(var(--text-primary))]">Tab Switch Detection</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Log and warn when student switches tabs</p>
            </div>
            <div className={`relative w-11 h-6 rounded-full transition-colors ${data.proctoring?.tabSwitch ? 'bg-violet-500' : 'bg-gray-300 dark:bg-slate-600'}`}>
              <input
                type="checkbox"
                checked={data.proctoring?.tabSwitch ?? true}
                onChange={(e) => updateProctoring('tabSwitch', e.target.checked)}
                className="hidden"
              />
              <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform`} style={{ transform: data.proctoring?.tabSwitch ? 'translateX(22px)' : 'translateX(2px)' }} />
            </div>
          </label>

          <label className="flex items-center justify-between p-3 rounded-lg cursor-pointer hover:bg-[rgb(var(--bg-secondary))] transition-colors">
            <div>
              <p className="text-sm font-medium text-[rgb(var(--text-primary))]">Webcam Monitoring</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Capture snapshots for proctoring review</p>
            </div>
            <div className={`relative w-11 h-6 rounded-full transition-colors ${data.proctoring?.webcam ? 'bg-violet-500' : 'bg-gray-300 dark:bg-slate-600'}`}>
              <input
                type="checkbox"
                checked={data.proctoring?.webcam ?? false}
                onChange={(e) => updateProctoring('webcam', e.target.checked)}
                className="hidden"
              />
              <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform`} style={{ transform: data.proctoring?.webcam ? 'translateX(22px)' : 'translateX(2px)' }} />
            </div>
          </label>

          <label className="flex items-center justify-between p-3 rounded-lg cursor-pointer hover:bg-[rgb(var(--bg-secondary))] transition-colors">
            <div>
              <p className="text-sm font-medium text-[rgb(var(--text-primary))]">Block Keyboard Shortcuts</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Disable copy, paste, and other shortcuts</p>
            </div>
            <div className={`relative w-11 h-6 rounded-full transition-colors ${data.proctoring?.blockKeyboard ? 'bg-violet-500' : 'bg-gray-300 dark:bg-slate-600'}`}>
              <input
                type="checkbox"
                checked={data.proctoring?.blockKeyboard ?? false}
                onChange={(e) => updateProctoring('blockKeyboard', e.target.checked)}
                className="hidden"
              />
              <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform`} style={{ transform: data.proctoring?.blockKeyboard ? 'translateX(22px)' : 'translateX(2px)' }} />
            </div>
          </label>
        </div>
      </div>

      {/* Display Settings */}
      <div className="card p-5">
        <h3 className="font-semibold text-[rgb(var(--text-primary))] mb-4 flex items-center gap-2">
          <span>⚙️</span> Display Settings
        </h3>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Show Results</label>
              <select
                value={data.showResultAfter || 'submit'}
                onChange={(e) => update('showResultAfter', e.target.value)}
                className="input-field"
              >
                <option value="submit">After Submit</option>
                <option value="end">After Test Window Ends</option>
                <option value="manual">Manual Release</option>
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between p-3 rounded-lg cursor-pointer hover:bg-[rgb(var(--bg-secondary))] transition-colors">
            <div>
              <p className="text-sm font-medium text-[rgb(var(--text-primary))]">Live Leaderboard</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Show real-time rankings to all participants</p>
            </div>
            <div className={`relative w-11 h-6 rounded-full transition-colors ${data.showLeaderboard !== false ? 'bg-violet-500' : 'bg-gray-300 dark:bg-slate-600'}`}>
              <input
                type="checkbox"
                checked={data.showLeaderboard !== false}
                onChange={(e) => update('showLeaderboard', e.target.checked)}
                className="hidden"
              />
              <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md`} style={{ transform: data.showLeaderboard !== false ? 'translateX(22px)' : 'translateX(2px)' }} />
            </div>
          </label>

          <label className="flex items-center justify-between p-3 rounded-lg cursor-pointer hover:bg-[rgb(var(--bg-secondary))] transition-colors">
            <div>
              <p className="text-sm font-medium text-[rgb(var(--text-primary))]">Shuffle Questions</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Randomize question order per student</p>
            </div>
            <div className={`relative w-11 h-6 rounded-full transition-colors ${data.shuffleQuestions ? 'bg-violet-500' : 'bg-gray-300 dark:bg-slate-600'}`}>
              <input
                type="checkbox"
                checked={data.shuffleQuestions ?? false}
                onChange={(e) => update('shuffleQuestions', e.target.checked)}
                className="hidden"
              />
              <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md`} style={{ transform: data.shuffleQuestions ? 'translateX(22px)' : 'translateX(2px)' }} />
            </div>
          </label>

          <label className="flex items-center justify-between p-3 rounded-lg cursor-pointer hover:bg-[rgb(var(--bg-secondary))] transition-colors">
            <div>
              <p className="text-sm font-medium text-[rgb(var(--text-primary))]">Shuffle Options</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Randomize option order within each question</p>
            </div>
            <div className={`relative w-11 h-6 rounded-full transition-colors ${data.shuffleOptions ? 'bg-violet-500' : 'bg-gray-300 dark:bg-slate-600'}`}>
              <input
                type="checkbox"
                checked={data.shuffleOptions ?? false}
                onChange={(e) => update('shuffleOptions', e.target.checked)}
                className="hidden"
              />
              <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md`} style={{ transform: data.shuffleOptions ? 'translateX(22px)' : 'translateX(2px)' }} />
            </div>
          </label>
        </div>
      </div>
    </div>
  );
}
