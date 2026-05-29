import { useEffect, useRef } from 'react';
import useExamStore from '../../store/examStore';
import { formatCountdown } from '../../utils/formatters';

export default function ExamHeader({ onSubmit }) {
  const { exam, timeRemaining, tick, currentSection, goToQuestion, isSubmitting, isPractice } = useExamStore();
  const intervalRef = useRef(null);

  // Timer
  useEffect(() => {
    intervalRef.current = setInterval(() => tick(), 1000);
    return () => clearInterval(intervalRef.current);
  }, [tick]);

  const isLowTime = timeRemaining <= 300; // 5 min warning
  const isCriticalTime = timeRemaining <= 60; // 1 min

  const responses = useExamStore((s) => s.responses);
  const counts = { answered: 0, review: 0, 'not-answered': 0, 'not-visited': 0 };
  Object.values(responses).forEach((r) => {
    counts[r.status] = (counts[r.status] || 0) + 1;
  });

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-slate-900 border-b border-slate-700 shadow-lg">
      <div className="flex items-center justify-between px-4 h-14">
        {/* Test Title */}
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
            isPractice ? 'bg-green-600' : 'bg-violet-600'
          }`}>
            <span className="text-white font-bold text-sm">{isPractice ? 'P' : 'A'}</span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold text-white truncate">{exam?.title}</h1>
              {isPractice && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-500/20 text-green-400 font-medium flex-shrink-0">
                  Practice Mode
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {exam?.totalQuestions} Questions • {exam?.maxScore} Marks
            </p>
          </div>
        </div>

        {/* Section Tabs */}
        {exam?.sections?.length > 1 && (
          <div className="hidden md:flex items-center gap-1 mx-4">
            {exam.sections.map((section, i) => (
              <button
                key={i}
                onClick={() => goToQuestion(i, 0)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  currentSection === i
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                {section.name}
              </button>
            ))}
          </div>
        )}

        {/* Right: Timer + Stats + Submit */}
        <div className="flex items-center gap-3">
          {/* Quick stats */}
          <div className="hidden lg:flex items-center gap-2 text-xs">
            <span className="px-2 py-1 rounded bg-green-500/20 text-green-400">{counts.answered} ✓</span>
            <span className="px-2 py-1 rounded bg-amber-500/20 text-amber-400">{counts.review} ⚑</span>
            <span className="px-2 py-1 rounded bg-slate-700 text-slate-400">{counts['not-visited']} ○</span>
          </div>

          {/* Timer */}
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-mono text-sm font-bold ${
            isPractice
              ? 'bg-green-500/20 text-green-400'
              : isCriticalTime
                ? 'bg-red-500/20 text-red-400 animate-pulse'
                : isLowTime
                  ? 'bg-amber-500/20 text-amber-400'
                  : 'bg-slate-800 text-white'
          }`}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {formatCountdown(timeRemaining)}
          </div>

          {/* Submit */}
          <button
            onClick={onSubmit}
            disabled={isSubmitting}
            className={`px-4 py-1.5 rounded-lg text-white text-sm font-medium transition-colors disabled:opacity-50 flex items-center gap-1.5 ${
              isPractice
                ? 'bg-green-600 hover:bg-green-700'
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {isSubmitting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Submitting...
              </>
            ) : (
              isPractice ? 'Finish Practice' : 'Submit Test'
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
