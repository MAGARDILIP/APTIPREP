import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { getSocket } from '../socket/socket';
import { getCountdownParts } from '../utils/formatters';
import api from '../utils/api';
import Leaderboard from '../components/exam/Leaderboard';

export default function WaitingRoom() {
  const { testId } = useParams();
  const navigate = useNavigate();
  const [test, setTest] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [resultUnlocked, setResultUnlocked] = useState(false);

  // Fetch test details
  useEffect(() => {
    const fetchTest = async () => {
      try {
        const { data } = await api.get(`/tests/${testId}`);
        setTest(data.test);
      } catch {
        navigate('/dashboard');
      }
    };
    fetchTest();
  }, [testId, navigate]);

  // Countdown timer
  useEffect(() => {
    if (!test?.endTime) return;

    const interval = setInterval(() => {
      const parts = getCountdownParts(test.endTime);
      setCountdown(parts);

      if (parts.total <= 0) {
        setResultUnlocked(true);
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [test]);

  // Listen for result-unlocked event and join room
  useEffect(() => {
    const socket = getSocket();
    
    // Join the room to receive test-specific events
    socket.emit('join-test-room', testId);

    const handleResultUnlocked = (data) => {
      if (data.testId === testId) {
        setResultUnlocked(true);
      }
    };

    socket.on('result-unlocked', handleResultUnlocked);
    
    return () => {
      socket.off('result-unlocked', handleResultUnlocked);
      socket.emit('leave-test-room', testId);
    };
  }, [testId]);

  // Auto-navigate when results unlock
  useEffect(() => {
    if (resultUnlocked) {
      // Find the user's attempt and navigate to result
      const findAttempt = async () => {
        try {
          const { data } = await api.get(`/attempts/test/${testId}/leaderboard`);
          if (data.myRank) {
            // Navigate to dashboard — user can find their result there
            navigate('/dashboard');
          }
        } catch {
          navigate('/dashboard');
        }
      };

      // Give a moment for the server to process
      setTimeout(findAttempt, 2000);
    }
  }, [resultUnlocked, testId, navigate]);

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden"
        >
          {/* Header */}
          <div className="p-6 border-b border-slate-700 bg-gradient-to-r from-violet-600/20 to-indigo-600/20 text-center">
            <div className="text-4xl mb-3">⏳</div>
            <h1 className="text-xl font-bold text-white mb-1">Test Submitted!</h1>
            <p className="text-sm text-slate-400">{test?.title || 'Loading...'}</p>
          </div>

          <div className="p-6">
            {resultUnlocked ? (
              <div className="text-center py-6">
                <div className="text-5xl mb-4">🎉</div>
                <h2 className="text-lg font-bold text-white mb-2">Results are available!</h2>
                <p className="text-sm text-slate-400 mb-4">Redirecting to your results...</p>
                <div className="w-8 h-8 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin mx-auto" />
              </div>
            ) : (
              <>
                {/* Countdown */}
                {countdown && countdown.total > 0 && (
                  <div className="mb-6">
                    <p className="text-sm text-slate-400 text-center mb-3">Results available in</p>
                    <div className="flex items-center justify-center gap-3">
                      {[
                        { label: 'Hours', value: countdown.hours },
                        { label: 'Minutes', value: countdown.minutes },
                        { label: 'Seconds', value: countdown.seconds },
                      ].map((item) => (
                        <div key={item.label} className="text-center">
                          <div className="w-16 h-16 rounded-xl bg-slate-700 flex items-center justify-center mb-1">
                            <span className="text-2xl font-bold font-mono text-white">
                              {item.value.toString().padStart(2, '0')}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 uppercase">{item.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!countdown || countdown.total <= 0 ? (
                  <div className="text-center py-4">
                    <p className="text-sm text-slate-400">Waiting for results to be released...</p>
                  </div>
                ) : null}

                {/* Info */}
                <div className="p-4 rounded-lg bg-violet-500/10 border border-violet-500/20 mb-6">
                  <p className="text-xs text-violet-300">
                    💡 Results will be calculated and available after the test window closes. 
                    You'll be automatically redirected when results are ready.
                  </p>
                </div>
              </>
            )}

            {/* Leaderboard Preview */}
            <div className="border border-slate-700 rounded-xl overflow-hidden h-72">
              <Leaderboard testId={testId} />
            </div>

            {/* Back to Dashboard */}
            <div className="text-center mt-4">
              <button
                onClick={() => navigate('/dashboard')}
                className="text-sm text-violet-400 hover:text-violet-300 transition-colors"
              >
                ← Back to Dashboard
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
