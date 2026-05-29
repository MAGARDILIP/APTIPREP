import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../utils/api';
import useExamStore from '../store/examStore';
import { getSocket, connectSocket } from '../socket/socket';
import { useSelector } from 'react-redux';

import ExamInstructions from '../components/exam/ExamInstructions';
import ExamHeader from '../components/exam/ExamHeader';
import QuestionRenderer from '../components/exam/QuestionRenderer';
import QuestionNav from '../components/exam/QuestionNav';
import Leaderboard from '../components/exam/Leaderboard';
import ProctoringOverlay from '../components/exam/ProctoringOverlay';
import Modal from '../components/common/Modal';

export default function ExamPage() {
  const { testId } = useParams();
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);

  const { exam, initExam, isSubmitted, result, submitExam, resetExam, isPractice, stopCamera } = useExamStore();
  const [testData, setTestData] = useState(null);
  const [phase, setPhase] = useState('loading'); // loading, instructions, exam, submitted
  const [loading, setLoading] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showNavPanel, setShowNavPanel] = useState(true);
  const [sidebarTab, setSidebarTab] = useState('questions'); // questions | leaderboard
  const [showSubmittedLeaderboard, setShowSubmittedLeaderboard] = useState(false);

  // Fullscreen & camera gate states
  const [fullscreenBlocked, setFullscreenBlocked] = useState(false);
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [duplicateTab, setDuplicateTab] = useState(false);
  const broadcastRef = useRef(null);

  // Load test data
  useEffect(() => {
    const fetchTest = async () => {
      try {
        const { data } = await api.get(`/tests/${testId}`);
        setTestData(data.test);
        setPhase('instructions');
      } catch (err) {
        toast.error(err.response?.data?.message || 'Test not found');
        navigate('/dashboard');
      }
    };

    fetchTest();
    return () => resetExam();
  }, [testId, navigate, resetExam]);

  // ── Duplicate Tab Detection via BroadcastChannel ──
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;

    const channel = new BroadcastChannel(`exam-${testId}`);
    broadcastRef.current = channel;

    channel.onmessage = (event) => {
      if (event.data.type === 'EXAM_ACTIVE') {
        // Another tab is already running this exam
        setDuplicateTab(true);
      } else if (event.data.type === 'EXAM_CHECK') {
        // Another tab is asking if we're active — respond if we are
        if (phase === 'exam') {
          channel.postMessage({ type: 'EXAM_ACTIVE' });
        }
      }
    };

    return () => {
      channel.close();
      broadcastRef.current = null;
    };
  }, [testId, phase]);

  // Handle submit completion
  useEffect(() => {
    if (isSubmitted && result) {
      setPhase('submitted');
      // Stop camera
      stopCamera();
      // Exit fullscreen
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      // Leave socket room
      const socket = getSocket();
      if (socket?.connected) {
        socket.emit('leave-test-room', testId);
        socket.emit('user-submitted', {
          testId,
          userName: user?.name || 'Anonymous',
        });
      }
    }
  }, [isSubmitted, result, testId, user, stopCamera]);

  // ── Listen for server-side auto-submit via socket ──
  useEffect(() => {
    if (phase !== 'exam') return;

    const socket = getSocket();

    const handleAutoSubmitted = (data) => {
      if (data.testId?.toString() === testId || data.attemptId) {
        // Server auto-submitted our attempt — update local state
        useExamStore.setState({
          isSubmitted: true,
          isSubmitting: false,
          result: {
            score: data.score,
            maxScore: data.maxScore,
            percentage: data.maxScore > 0 ? Math.round((data.score / data.maxScore) * 100 * 100) / 100 : 0,
            correct: 0,
            wrong: 0,
            unanswered: 0,
            attemptId: data.attemptId,
          },
        });
        toast('Your test has been auto-submitted by the server.', { icon: '⏰' });
      }
    };

    socket.on('attempt-auto-submitted', handleAutoSubmitted);
    return () => socket.off('attempt-auto-submitted', handleAutoSubmitted);
  }, [phase, testId]);

  // Start exam
  const handleStart = useCallback(async () => {
    setLoading(true);
    try {
      // ── Step 1: Check duplicate tab ──
      if (broadcastRef.current) {
        broadcastRef.current.postMessage({ type: 'EXAM_CHECK' });
        // Wait briefly for a response
        await new Promise((resolve) => setTimeout(resolve, 300));
        if (duplicateTab) {
          toast.error('This test is already open in another tab');
          setLoading(false);
          return;
        }
      }

      // ── Step 2: Start the attempt on server FIRST ──
      // (if this fails, e.g. max attempts reached, camera never activates)
      const { data } = await api.post('/attempts/start', { testId });
      initExam(data.exam, data.attempt);

      // ── Step 3: Camera permission gate (only after attempt is confirmed) ──
      const cameraRequired = data.exam.proctoring?.cameraRequired || data.exam.proctoring?.webcam;

      if (cameraRequired) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true });
          useExamStore.getState().setCameraStream(stream);
        } catch {
          setCameraBlocked(true);
          setLoading(false);
          return;
        }
      }

      // ── Step 4: Fullscreen enforcement (not practice) ──
      if (data.exam.proctoring?.fullscreen && !data.exam.isPractice) {
        try {
          await document.documentElement.requestFullscreen();
        } catch {
          // User denied fullscreen — block exam
          setFullscreenBlocked(true);
          setLoading(false);
          return;
        }
      }

      setPhase('exam');

      // Broadcast to other tabs that we're active
      if (broadcastRef.current) {
        broadcastRef.current.postMessage({ type: 'EXAM_ACTIVE' });
      }

      // Join socket room for real-time features
      if (user) {
        const socket = connectSocket(user._id || user.id);
        socket.emit('join-test-room', testId);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start exam');
    } finally {
      setLoading(false);
    }
  }, [testId, initExam, user, duplicateTab]);

  // ── Retry fullscreen ──
  const retryFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
      setFullscreenBlocked(false);
      setPhase('exam');

      if (broadcastRef.current) {
        broadcastRef.current.postMessage({ type: 'EXAM_ACTIVE' });
      }

      if (user) {
        const socket = connectSocket(user._id || user.id);
        socket.emit('join-test-room', testId);
      }
    } catch {
      toast.error('Fullscreen is required to take this test');
    }
  };

  // ── Retry camera ──
  const retryCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      useExamStore.getState().setCameraStream(stream);
      setCameraBlocked(false);
      // Restart the exam flow
      handleStart();
    } catch {
      toast.error('Camera access is required for this test');
    }
  };

  // ── Back button interception + beforeunload ──
  useEffect(() => {
    if (phase !== 'exam') return;

    // Push a dummy history state to trap the back button
    window.history.pushState({ examActive: true }, '', window.location.href);

    let isIntentionalRefresh = false;

    const handlePopState = (e) => {
      // User pressed back — block navigation and show submit modal
      e.preventDefault();
      // Re-push the state to keep trapping
      window.history.pushState({ examActive: true }, '', window.location.href);
      setShowSubmitModal(true);
    };

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = 'Are you sure you want to leave? Your test will be submitted automatically.';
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

  // Submit handler
  const handleSubmitClick = () => {
    setShowSubmitModal(true);
  };

  const handleConfirmSubmit = async () => {
    setShowSubmitModal(false);
    try {
      await submitExam();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Submit failed');
    }
  };

  // Get answer counts for submit modal
  const responses = useExamStore((s) => s.responses);
  const counts = { answered: 0, review: 0, 'not-answered': 0, 'not-visited': 0 };
  Object.values(responses).forEach((r) => {
    counts[r.status] = (counts[r.status] || 0) + 1;
  });

  const showLeaderboard = exam?.showLeaderboard && !isPractice;

  // ── DUPLICATE TAB BLOCKED ──
  if (duplicateTab) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-800 rounded-2xl border border-red-500/30 p-8 text-center">
          <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">🚫</span>
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Test Already Open</h1>
          <p className="text-sm text-slate-400 mb-6">
            This test is already open in another browser tab. Please close the other tab or continue your test there.
          </p>
          <button
            onClick={() => navigate('/dashboard')}
            className="px-5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // ── FULLSCREEN BLOCKED ──
  if (fullscreenBlocked) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-800 rounded-2xl border border-amber-500/30 p-8 text-center">
          <div className="w-16 h-16 bg-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">🖥️</span>
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Fullscreen Required</h1>
          <p className="text-sm text-slate-400 mb-6">
            This test must be taken in fullscreen mode. Please allow fullscreen access to continue.
          </p>
          <div className="flex items-center gap-3 justify-center">
            <button
              onClick={() => { setFullscreenBlocked(false); navigate('/dashboard'); }}
              className="px-5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium"
            >
              Cancel
            </button>
            <button
              onClick={retryFullscreen}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium"
            >
              Enable Fullscreen
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── CAMERA BLOCKED ──
  if (cameraBlocked) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-800 rounded-2xl border border-red-500/30 p-8 text-center">
          <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">📷</span>
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Camera Access Required</h1>
          <p className="text-sm text-slate-400 mb-6">
            This test requires camera access for proctoring. Please allow camera permission in your browser settings and try again.
          </p>
          <div className="flex items-center gap-3 justify-center">
            <button
              onClick={() => { setCameraBlocked(false); navigate('/dashboard'); }}
              className="px-5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium"
            >
              Cancel
            </button>
            <button
              onClick={retryCamera}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium"
            >
              Allow Camera
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── LOADING ──
  if (phase === 'loading') {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin mx-auto" />
          <p className="text-slate-400 mt-4 text-sm">Loading test...</p>
        </div>
      </div>
    );
  }

  // ── INSTRUCTIONS ──
  if (phase === 'instructions') {
    return <ExamInstructions test={testData} onStart={handleStart} loading={loading} />;
  }

  // ── SUBMITTED ──
  if (phase === 'submitted' && result) {
    const percentage = result.percentage?.toFixed(1);
    const passed = result.percentage >= 40;

    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-xl w-full bg-slate-800 rounded-2xl border border-slate-700 p-8 text-center">
          <div className="text-6xl mb-4">{passed ? '🎉' : '📝'}</div>
          <h1 className="text-2xl font-bold text-white mb-2">
            {isPractice ? 'Practice Complete!' : (passed ? 'Congratulations!' : 'Test Submitted')}
          </h1>
          <p className="text-slate-400 mb-6">
            {passed ? 'Great performance!' : 'Keep practicing to improve.'}
          </p>

          {/* Score Circle */}
          <div className="w-32 h-32 rounded-full mx-auto mb-6 flex items-center justify-center border-4"
            style={{
              borderColor: passed ? '#22c55e' : '#ef4444',
              background: `conic-gradient(${passed ? '#22c55e' : '#ef4444'} ${percentage}%, transparent ${percentage}%)`,
            }}
          >
            <div className="w-24 h-24 rounded-full bg-slate-800 flex items-center justify-center flex-col">
              <span className="text-2xl font-bold text-white">{percentage}%</span>
              <span className="text-xs text-slate-400">Score</span>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="p-3 rounded-lg bg-green-500/10">
              <p className="text-lg font-bold text-green-400">{result.correct}</p>
              <p className="text-xs text-slate-400">Correct</p>
            </div>
            <div className="p-3 rounded-lg bg-red-500/10">
              <p className="text-lg font-bold text-red-400">{result.wrong}</p>
              <p className="text-xs text-slate-400">Wrong</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-700/50">
              <p className="text-lg font-bold text-slate-300">{result.unanswered}</p>
              <p className="text-xs text-slate-400">Unanswered</p>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-700/50 mb-6 text-sm">
            <span className="text-slate-400">Score</span>
            <span className="font-bold text-white">{result.score} / {result.maxScore}</span>
          </div>

          {/* Section Results */}
          {result.sectionResults?.length > 1 && (
            <div className="mb-6 text-left">
              <h3 className="text-sm font-semibold text-white mb-2">Section Breakdown</h3>
              {result.sectionResults.map((sr, i) => (
                <div key={i} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-700/30 mb-1.5 text-sm">
                  <span className="text-slate-300">{sr.sectionName || sr.name}</span>
                  <span className="text-slate-400">{sr.score}/{sr.total * (sr.marksPerQuestion || 1)} ({sr.correct}✓ {sr.wrong}✗ {sr.skipped}○)</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-3 justify-center">
            <button
              onClick={() => navigate(`/result/${result.attemptId || useExamStore.getState().attemptId}`)}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium"
            >
              View Detailed Review
            </button>
            
            {showLeaderboard && (
              <button
                onClick={() => setShowSubmittedLeaderboard(true)}
                className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium"
              >
                🏆 Leaderboard
              </button>
            )}

            <button
              onClick={() => navigate('/dashboard')}
              className="px-5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium"
            >
              Back to Dashboard
            </button>
          </div>
        </div>

        {/* Submitted Leaderboard Modal */}
        <Modal isOpen={showSubmittedLeaderboard} onClose={() => setShowSubmittedLeaderboard(false)} title="Test Leaderboard" size="2xl">
          <div className="h-[60vh] overflow-y-auto pr-2 bg-slate-900 rounded-lg overflow-hidden">
            <Leaderboard testId={testId} />
          </div>
        </Modal>
      </div>
    );
  }

  // ── EXAM ──
  return (
    <div className="h-screen flex flex-col bg-slate-900 text-white overflow-hidden select-none"
      onDragStart={(e) => e.preventDefault()}
    >
      <ExamHeader onSubmit={handleSubmitClick} />

      <div className="flex flex-1 pt-14 overflow-hidden">
        {/* Question Area */}
        <QuestionRenderer />

        {/* Toggle Nav Panel */}
        <button
          onClick={() => setShowNavPanel(!showNavPanel)}
          className="md:hidden fixed right-0 top-1/2 z-30 bg-slate-700 text-white p-2 rounded-l-lg"
        >
          {showNavPanel ? '→' : '←'}
        </button>

        {/* Right Sidebar */}
        {showNavPanel && (
          <div className="w-64 flex-shrink-0 border-l border-slate-700 flex flex-col h-full overflow-hidden"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.95)' }}
          >
            {/* Tab Toggle (only if leaderboard enabled) */}
            {showLeaderboard && (
              <div className="flex border-b border-slate-700">
                <button
                  onClick={() => setSidebarTab('questions')}
                  className={`flex-1 py-2 text-xs font-medium transition-colors ${
                    sidebarTab === 'questions'
                      ? 'text-violet-400 border-b-2 border-violet-400 bg-violet-400/5'
                      : 'text-slate-400 hover:text-slate-300'
                  }`}
                >
                  Questions
                </button>
                <button
                  onClick={() => setSidebarTab('leaderboard')}
                  className={`flex-1 py-2 text-xs font-medium transition-colors ${
                    sidebarTab === 'leaderboard'
                      ? 'text-amber-400 border-b-2 border-amber-400 bg-amber-400/5'
                      : 'text-slate-400 hover:text-slate-300'
                  }`}
                >
                  🏆 Leaderboard
                </button>
              </div>
            )}

            {/* Content */}
            {sidebarTab === 'questions' || !showLeaderboard ? (
              <QuestionNav />
            ) : (
              <Leaderboard testId={testId} />
            )}
          </div>
        )}
      </div>

      {/* Proctoring (skipped in practice mode by the component itself) */}
      {!isPractice && <ProctoringOverlay />}

      {/* Practice Mode Banner */}
      {isPractice && (
        <div className="fixed top-14 left-0 right-0 z-40 bg-green-600/90 text-white text-center py-1.5 text-xs font-medium">
          🎯 Practice Mode — No proctoring active • Auto-submits when time runs out
        </div>
      )}

      {/* Submit Confirmation Modal */}
      <Modal isOpen={showSubmitModal} onClose={() => setShowSubmitModal(false)} title={isPractice ? 'Finish Practice?' : 'Submit Test?'} size="sm">
        <div className="text-center">
          <p className="text-[rgb(var(--text-secondary))] mb-4 text-sm">
            {isPractice
              ? 'Ready to finish your practice session?'
              : 'Are you sure you want to submit? This action cannot be undone.'
            }
          </p>

          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="p-3 rounded-lg bg-green-50 dark:bg-green-500/10">
              <p className="text-lg font-bold text-green-600 dark:text-green-400">{counts.answered}</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Answered</p>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-500/10">
              <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{counts.review}</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Review</p>
            </div>
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-500/10">
              <p className="text-lg font-bold text-red-600 dark:text-red-400">{counts['not-visited'] + counts['not-answered']}</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Unanswered</p>
            </div>
          </div>

          <div className="flex items-center gap-3 justify-center">
            <button onClick={() => setShowSubmitModal(false)} className="btn-secondary py-2 px-4 text-sm">
              Go Back
            </button>
            <button onClick={handleConfirmSubmit} className={`py-2 px-4 text-sm rounded-lg text-white font-medium ${
              isPractice ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'
            }`}>
              {isPractice ? 'Finish Practice' : 'Submit Test'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
