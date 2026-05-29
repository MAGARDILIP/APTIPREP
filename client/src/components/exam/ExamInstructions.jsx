import { motion } from 'framer-motion';
import { formatDuration } from '../../utils/formatters';

export default function ExamInstructions({ test, onStart, loading }) {
  const settings = test?.settings || {};
  const proctoring = {
    fullscreen: settings.fullscreenEnforced ?? true,
    tabSwitch: settings.tabSwitchDetection ?? true,
    webcam: settings.cameraProctoring ?? false,
    blockKeyboard: settings.blockKeyboard ?? true,
    cameraRequired: settings.cameraRequired ?? false,
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-2xl w-full bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-700 bg-gradient-to-r from-violet-600/20 to-indigo-600/20">
          <h1 className="text-xl font-bold text-white">{test?.title || 'Aptitude Test'}</h1>
          <p className="text-sm text-slate-400 mt-1">{test?.description || ''}</p>
        </div>

        {/* Test Info */}
        <div className="p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <div className="text-center p-3 rounded-lg bg-slate-700/50">
              <p className="text-lg font-bold text-white">{test?.totalQuestions || 0}</p>
              <p className="text-xs text-slate-400">Questions</p>
            </div>
            <div className="text-center p-3 rounded-lg bg-slate-700/50">
              <p className="text-lg font-bold text-white">{formatDuration(test?.duration || 60)}</p>
              <p className="text-xs text-slate-400">Duration</p>
            </div>
            <div className="text-center p-3 rounded-lg bg-slate-700/50">
              <p className="text-lg font-bold text-white">{test?.maxScore || 0}</p>
              <p className="text-xs text-slate-400">Max Score</p>
            </div>
            <div className="text-center p-3 rounded-lg bg-slate-700/50">
              <p className="text-lg font-bold text-white">{test?.sections?.length || 1}</p>
              <p className="text-xs text-slate-400">Sections</p>
            </div>
          </div>

          {/* Instructions */}
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-white mb-3">📋 Instructions</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li className="flex items-start gap-2">
                <span className="text-violet-400 mt-0.5">•</span>
                The test will auto-submit when the timer expires.
              </li>
              <li className="flex items-start gap-2">
                <span className="text-violet-400 mt-0.5">•</span>
                Use the question palette on the right to navigate between questions.
              </li>
              <li className="flex items-start gap-2">
                <span className="text-violet-400 mt-0.5">•</span>
                You can mark questions for review and return to them later.
              </li>
              {test?.instructions && (
                <li className="flex items-start gap-2">
                  <span className="text-violet-400 mt-0.5">•</span>
                  {test.instructions}
                </li>
              )}
            </ul>
          </div>

          {/* Proctoring Info */}
          {(proctoring.fullscreen || proctoring.webcam || proctoring.tabSwitch) && (
            <div className="mb-6 p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <h3 className="text-sm font-semibold text-amber-400 mb-2">🔒 Proctoring Enabled</h3>
              <ul className="space-y-1.5 text-xs text-amber-300/80">
                {proctoring.fullscreen && <li>• Test runs in fullscreen mode</li>}
                {proctoring.tabSwitch && <li>• Tab switching will be detected and logged</li>}
                {proctoring.webcam && <li>• Camera will be active for monitoring</li>}
                {proctoring.blockKeyboard && <li>• Copy/paste and keyboard shortcuts are disabled</li>}
              </ul>
            </div>
          )}

          {/* Camera Required Warning */}
          {proctoring.cameraRequired && (
            <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/20">
              <h3 className="text-sm font-semibold text-red-400 mb-1">📸 Camera Access Required</h3>
              <p className="text-xs text-red-300/80">
                This test requires camera access for proctoring. You will be prompted to allow your camera when you click Start. The test cannot begin if camera access is denied.
              </p>
            </div>
          )}

          {/* Section Info */}
          {test?.sections?.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-white mb-2">📂 Sections</h3>
              <div className="space-y-1.5">
                {test.sections.map((section, i) => (
                  <div key={i} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-700/50 text-sm">
                    <span className="text-slate-300">{section.name}</span>
                    <span className="text-xs text-slate-500">
                      {section.questions?.length || 0} Qs • {section.marksPerQuestion || 1} marks • -{section.negativeMarks || 0}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Start Button */}
          <button
            onClick={onStart}
            disabled={loading}
            className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Starting...
              </>
            ) : (
              <>
                🚀 Start Test
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
