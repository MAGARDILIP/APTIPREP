import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Target, CheckCircle2, RotateCcw, LayoutDashboard, ArrowRight, ArrowLeft, PlayCircle } from 'lucide-react';
import api from '../utils/api';
import useExamStore from '../store/examStore';

import ExamHeader from '../components/exam/ExamHeader';
import QuestionRenderer from '../components/exam/QuestionRenderer';
import QuestionNav from '../components/exam/QuestionNav';
import Modal from '../components/common/Modal';

export default function PracticePage() {
  const { testId } = useParams();
  const navigate = useNavigate();

  const { exam, initExam, isSubmitted, result, submitExam, resetExam } = useExamStore();
  const [testData, setTestData] = useState(null);
  const [phase, setPhase] = useState('loading');
  const [loading, setLoading] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showNavPanel, setShowNavPanel] = useState(true);

  const [hasActiveAttempt, setHasActiveAttempt] = useState(false);

  // Load test data — check for resumable attempt but always show instructions
  useEffect(() => {
    const fetchTest = async () => {
      try {
        const { data } = await api.get(`/tests/${testId}`);
        setTestData(data.test);

        // Check for an active in-progress attempt (lightweight probe — no side effects)
        try {
          const { data: activeData } = await api.get(`/attempts/test/${testId}/active?isPractice=true`);
          if (activeData.hasActive) {
            setHasActiveAttempt(true);
          }
        } catch {
          // No active attempt
        }

        setPhase('instructions');
      } catch (err) {
        toast.error(err.response?.data?.message || 'Test not found');
        navigate('/dashboard');
      }
    };

    fetchTest();
    return () => resetExam();
  }, [testId, navigate, resetExam]);

  // Handle submit
  useEffect(() => {
    if (isSubmitted && result) {
      setPhase('submitted');
    }
  }, [isSubmitted, result]);

  // Start or resume practice
  const handleStart = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.post('/attempts/start', { testId, isPractice: true });
      initExam(data.exam, data.attempt);
      setHasActiveAttempt(false);
      setPhase('exam');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start practice');
    } finally {
      setLoading(false);
    }
  }, [testId, initExam]);

  // ── Back button interception + beforeunload for practice ──
  useEffect(() => {
    if (phase !== 'exam') return;

    // Push a dummy history state to trap the back button
    window.history.pushState({ practiceActive: true }, '', window.location.href);

    let isIntentionalRefresh = false;

    const handlePopState = (e) => {
      e.preventDefault();
      window.history.pushState({ practiceActive: true }, '', window.location.href);
      setShowSubmitModal(true);
    };

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = 'Are you sure you want to leave? Your practice session is still active.';
      isIntentionalRefresh = true;
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        isIntentionalRefresh = false;
      }
    };

    const handlePageHide = (e) => {
      if (!e.persisted && !isIntentionalRefresh) {
        submitExam().catch(() => {});
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [phase, submitExam]);

  const handleSubmitClick = () => setShowSubmitModal(true);

  const handleConfirmSubmit = async () => {
    setShowSubmitModal(false);
    try {
      await submitExam();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Submit failed');
    }
  };

  const responses = useExamStore((s) => s.responses);
  const counts = { answered: 0, review: 0, 'not-answered': 0, 'not-visited': 0 };
  Object.values(responses).forEach((r) => {
    counts[r.status] = (counts[r.status] || 0) + 1;
  });

  // ── LOADING ──
  if (phase === 'loading') {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-3 border-green-200 border-t-green-600 rounded-full animate-spin mx-auto" />
          <p className="text-slate-400 mt-4 text-sm font-medium">Loading practice test...</p>
        </div>
      </div>
    );
  }

  // ── INSTRUCTIONS (always shown first) ──
  if (phase === 'instructions') {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-2xl">
          {/* Header */}
          <div className="p-6 border-b border-slate-700 bg-gradient-to-r from-green-900/40 to-emerald-900/40">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs px-2.5 py-1 rounded-md bg-green-500/20 text-green-400 font-bold uppercase tracking-wide flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" /> Practice Mode
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white">{testData?.title || 'Practice Test'}</h1>
            <p className="text-sm text-slate-400 mt-2 leading-relaxed">{testData?.description || ''}</p>
          </div>

          <div className="p-6">
            {/* Resume Banner */}
            {hasActiveAttempt && (
              <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                    <PlayCircle className="w-4 h-4" /> In-Progress Session Found
                  </h4>
                  <p className="text-xs text-amber-300/80 mt-1">You have an unfinished practice session. Resume where you left off.</p>
                </div>
                <button
                  onClick={handleStart}
                  disabled={loading}
                  className="ml-4 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-colors flex-shrink-0 disabled:opacity-60"
                >
                  Resume
                </button>
              </div>
            )}

            {/* Test Info */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <div className="text-center p-4 rounded-xl bg-slate-700/50 border border-slate-600/50">
                <p className="text-2xl font-bold text-white">{testData?.totalQuestions || 0}</p>
                <p className="text-xs font-medium text-slate-400 mt-1 uppercase tracking-wider">Questions</p>
              </div>
              <div className="text-center p-4 rounded-xl bg-slate-700/50 border border-slate-600/50">
                <p className="text-2xl font-bold text-white">{testData?.duration || 60} <span className="text-sm font-normal text-slate-400">min</span></p>
                <p className="text-xs font-medium text-slate-400 mt-1 uppercase tracking-wider">Duration</p>
              </div>
              <div className="text-center p-4 rounded-xl bg-slate-700/50 border border-slate-600/50">
                <p className="text-2xl font-bold text-white">{testData?.totalMarks || 0}</p>
                <p className="text-xs font-medium text-slate-400 mt-1 uppercase tracking-wider">Max Score</p>
              </div>
              <div className="text-center p-4 rounded-xl bg-slate-700/50 border border-slate-600/50">
                <p className="text-2xl font-bold text-white">{testData?.sections?.length || 1}</p>
                <p className="text-xs font-medium text-slate-400 mt-1 uppercase tracking-wider">Sections</p>
              </div>
            </div>

            {/* Practice Mode Info */}
            <div className="mb-8 p-5 rounded-xl bg-green-500/10 border border-green-500/20">
              <h3 className="text-sm font-bold text-green-400 mb-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Practice Mode Benefits
              </h3>
              <ul className="space-y-2 text-sm text-green-300/90 ml-6 list-disc">
                <li>No fullscreen enforcement</li>
                <li>No webcam monitoring or tab tracking</li>
                <li>Keyboard shortcuts are allowed</li>
                <li>Instant results available on submission</li>
              </ul>
            </div>


            {/* Start Button */}
            <button
              onClick={handleStart}
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-green-600 hover:bg-green-500 text-white font-bold transition-all disabled:opacity-60 flex items-center justify-center gap-2 shadow-glow text-lg"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Starting Practice...
                </>
              ) : (
                <>
                  <Target className="w-5 h-5" /> {hasActiveAttempt ? 'Start New Practice' : 'Start Practice'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── SUBMITTED ──
  if (phase === 'submitted' && result) {
    const percentage = result.percentage?.toFixed(1);
    const passed = result.percentage >= 40;

    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-xl w-full bg-slate-800 rounded-2xl border border-slate-700 p-8 text-center shadow-2xl">
          <div className="mx-auto w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mb-6">
             <Target className="w-10 h-10 text-green-400" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Practice Complete!</h1>
          <p className="text-slate-400 mb-8 font-medium">{passed ? 'Great job! You\'re doing well.' : 'Keep practicing to improve your score.'}</p>

          {/* Score Circle */}
          <div className="w-36 h-36 rounded-full mx-auto mb-8 flex items-center justify-center border-[6px] shadow-glow"
            style={{
              borderColor: passed ? '#22c55e' : '#ef4444',
              background: `conic-gradient(${passed ? '#22c55e' : '#ef4444'} ${percentage}%, transparent ${percentage}%)`,
            }}
          >
            <div className="w-28 h-28 rounded-full bg-slate-800 flex items-center justify-center flex-col">
              <span className="text-3xl font-black text-white">{percentage}%</span>
              <span className="text-sm font-semibold text-slate-400 mt-1 uppercase tracking-wide">Score</span>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20">
              <p className="text-2xl font-bold text-green-400">{result.correct}</p>
              <p className="text-xs font-semibold text-slate-400 mt-1 uppercase tracking-wider">Correct</p>
            </div>
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20">
              <p className="text-2xl font-bold text-red-400">{result.wrong}</p>
              <p className="text-xs font-semibold text-slate-400 mt-1 uppercase tracking-wider">Wrong</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-700/50 border border-slate-600/50">
              <p className="text-2xl font-bold text-slate-300">{result.unanswered}</p>
              <p className="text-xs font-semibold text-slate-400 mt-1 uppercase tracking-wider">Unanswered</p>
            </div>
          </div>

          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-700/50 border border-slate-600/50 mb-8">
            <span className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Total Score</span>
            <span className="text-xl font-bold text-white">{result.score} <span className="text-slate-500 text-sm">/ {result.maxScore}</span></span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 justify-center">
            <button
              onClick={() => navigate(`/result/${result.attemptId || useExamStore.getState().attemptId}`)}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-bold transition-colors shadow-glow"
            >
              View Detailed Review
            </button>
            <button
              onClick={handleStart}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold transition-colors flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" /> Practice Again
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-sm font-bold transition-colors flex items-center justify-center gap-2"
            >
              <LayoutDashboard className="w-4 h-4" /> Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── PRACTICE EXAM ──
  return (
    <div className="h-screen flex flex-col bg-slate-900 text-white overflow-hidden">
      <ExamHeader onSubmit={handleSubmitClick} />

      {/* Practice Mode Banner */}
      <div className="fixed top-14 left-0 right-0 z-40 bg-green-600/90 text-white text-center py-2 text-xs font-bold tracking-wide uppercase flex items-center justify-center gap-2 shadow-md">
        <Target className="w-3.5 h-3.5" /> Practice Mode — No proctoring • Timer is informational only
      </div>

      <div className="flex flex-1 pt-24 pb-4 overflow-hidden">
        <QuestionRenderer />

        <button
          onClick={() => setShowNavPanel(!showNavPanel)}
          className="md:hidden fixed right-0 top-1/2 z-30 bg-slate-700 hover:bg-slate-600 text-white p-3 rounded-l-xl transition-colors shadow-lg border border-r-0 border-slate-600"
        >
          {showNavPanel ? <ArrowRight className="w-5 h-5" /> : <ArrowLeft className="w-5 h-5" />}
        </button>

        {showNavPanel && <QuestionNav />}
      </div>

      {/* No ProctoringOverlay in practice mode */}

      {/* Submit Modal */}
      <Modal isOpen={showSubmitModal} onClose={() => setShowSubmitModal(false)} title="Leave Practice?" size="sm">
        <div className="text-center p-2">
          <p className="text-[rgb(var(--text-secondary))] mb-6 text-sm font-medium">
            Are you sure you want to submit and leave? Your practice session will end.
          </p>

          <div className="grid grid-cols-3 gap-3 mb-8">
            <div className="p-3 rounded-xl bg-green-50 dark:bg-green-500/10 border border-green-100 dark:border-green-500/20">
              <p className="text-xl font-bold text-green-600 dark:text-green-400">{counts.answered}</p>
              <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] uppercase tracking-wider mt-1">Answered</p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20">
              <p className="text-xl font-bold text-amber-600 dark:text-amber-400">{counts.review}</p>
              <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] uppercase tracking-wider mt-1">Review</p>
            </div>
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20">
              <p className="text-xl font-bold text-red-600 dark:text-red-400">{counts['not-visited'] + counts['not-answered']}</p>
              <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] uppercase tracking-wider mt-1">Unanswered</p>
            </div>
          </div>

          <div className="flex items-center gap-3 justify-center">
            <button onClick={() => setShowSubmitModal(false)} className="btn-secondary py-2.5 px-5 text-sm font-semibold flex-1">
              Keep Practicing
            </button>
            <button onClick={handleConfirmSubmit} className="bg-green-600 hover:bg-green-500 text-white py-2.5 px-5 text-sm rounded-xl font-bold transition-colors shadow-sm flex-1">
              Submit & Leave
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
