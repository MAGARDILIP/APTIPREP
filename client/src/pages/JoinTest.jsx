import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { formatDateTime, formatDuration, getInitials } from '../utils/formatters';
import { getSocket } from '../socket/socket';

export default function JoinTest() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [test, setTest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [registering, setRegistering] = useState(false);

  useEffect(() => {
    const fetchTest = async () => {
      try {
        const { data } = await api.get(`/tests/join/${code}`);
        setTest(data.test);

        // Auto-register for all test statuses so test appears on user's dashboard
        if (data.test?._id) {
          try {
            await api.post(`/tests/${data.test._id}/register`);
          } catch { /* silent - may already be registered */ }
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Invalid or expired invite code');
      } finally {
        setLoading(false);
      }
    };
    if (code) fetchTest();
  }, [code]);

  // Real-time socket listener for status changes
  useEffect(() => {
    if (!test) return;
    const socket = getSocket();
    
    const handleStatusChanged = (updatedTest) => {
      if (updatedTest._id === test._id || updatedTest.id === test._id) {
        setTest((prev) => ({ ...prev, status: updatedTest.status }));
      }
    };
    
    socket.on('test-status-changed', handleStatusChanged);
    return () => socket.off('test-status-changed', handleStatusChanged);
  }, [test]);

  // Fallback timer: if scheduled and time arrives, flip to live locally
  useEffect(() => {
    if (!test || test.status !== 'scheduled' || !test.startTime) return;

    const interval = setInterval(() => {
      if (Date.now() >= new Date(test.startTime).getTime()) {
        setTest(prev => ({ ...prev, status: 'live' }));
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [test]);

  const handleJoin = () => {
    if (test) {
      navigate(`/exam/${test._id}`);
    }
  };

  const handlePractice = () => {
    if (test) {
      navigate(`/practice/${test._id}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin mx-auto" />
          <p className="text-[rgb(var(--text-tertiary))] mt-4 text-sm">Looking up invite code...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center max-w-md">
          <span className="text-6xl">⚠️</span>
          <h1 className="text-xl font-bold text-[rgb(var(--text-primary))] mt-4">{error}</h1>
          <p className="text-sm text-[rgb(var(--text-tertiary))] mt-2">
            The invite code "{code}" may be invalid, expired, or already fully used.
          </p>
          <Link to="/dashboard" className="btn-primary inline-block mt-6 py-2.5 px-6 text-sm">
            Go to Dashboard
          </Link>
        </motion.div>
      </div>
    );
  }

  const isLive = test?.status === 'live';
  const isEnded = test?.status === 'ended';
  const isScheduled = test?.status === 'scheduled';

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-lg w-full"
      >
        <div className="card overflow-hidden">
          {/* Gradient Header */}
          <div className="p-6 bg-gradient-to-r from-violet-600/20 to-indigo-600/20 border-b"
            style={{ borderColor: 'rgb(var(--border-primary))' }}
          >
            <div className="flex items-center gap-2 mb-2">
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                isLive ? 'bg-green-100 dark:bg-green-500/15 text-green-600 dark:text-green-400' :
                isScheduled ? 'bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400' :
                isEnded ? 'bg-slate-100 dark:bg-slate-500/15 text-slate-500' :
                'bg-amber-100 dark:bg-amber-500/15 text-amber-600'
              }`}>
                {isLive ? '● LIVE' : test?.status?.toUpperCase()}
              </span>
              <span className="text-xs text-[rgb(var(--text-tertiary))] font-mono">#{code}</span>
            </div>
            <h1 className="text-xl font-bold text-[rgb(var(--text-primary))]">{test?.title}</h1>
            {test?.description && (
              <p className="text-sm text-[rgb(var(--text-secondary))] mt-1 line-clamp-2">{test.description}</p>
            )}
          </div>

          <div className="p-6">
            {/* Test Info */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="p-3 rounded-xl text-center" style={{ backgroundColor: 'rgb(var(--bg-secondary))' }}>
                <p className="text-lg font-bold text-[rgb(var(--text-primary))]">{test?.totalQuestions || '—'}</p>
                <p className="text-xs text-[rgb(var(--text-tertiary))]">Questions</p>
              </div>
              <div className="p-3 rounded-xl text-center" style={{ backgroundColor: 'rgb(var(--bg-secondary))' }}>
                <p className="text-lg font-bold text-[rgb(var(--text-primary))]">{formatDuration(test?.duration)}</p>
                <p className="text-xs text-[rgb(var(--text-tertiary))]">Duration</p>
              </div>
              <div className="p-3 rounded-xl text-center" style={{ backgroundColor: 'rgb(var(--bg-secondary))' }}>
                <p className="text-lg font-bold text-[rgb(var(--text-primary))]">{test?.totalMarks || '—'}</p>
                <p className="text-xs text-[rgb(var(--text-tertiary))]">Max Score</p>
              </div>
              <div className="p-3 rounded-xl text-center" style={{ backgroundColor: 'rgb(var(--bg-secondary))' }}>
                <p className="text-lg font-bold text-[rgb(var(--text-primary))]">{test?.sections?.length || 1}</p>
                <p className="text-xs text-[rgb(var(--text-tertiary))]">Sections</p>
              </div>
            </div>

            {/* Creator */}
            {test?.createdBy && (
              <div className="flex items-center gap-3 mb-6 p-3 rounded-xl" style={{ backgroundColor: 'rgb(var(--bg-secondary))' }}>
                <div className="w-9 h-9 rounded-full gradient-accent flex items-center justify-center text-white text-xs font-bold">
                  {test.createdBy.avatar ? (
                    <img src={test.createdBy.avatar} alt="" className="w-full h-full rounded-full object-cover" />
                  ) : (
                    getInitials(test.createdBy.name)
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium text-[rgb(var(--text-primary))]">Created by {test.createdBy.name}</p>
                  <p className="text-xs text-[rgb(var(--text-tertiary))]">
                    {test.startTime && `Starts: ${formatDateTime(test.startTime)}`}
                  </p>
                </div>
              </div>
            )}

            {/* Schedule Info — redirect to dashboard */}
            {isScheduled && test?.startTime && (
              <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 mb-6">
                <p className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-1">
                  📅 This test is scheduled for <strong>{formatDateTime(test.startTime)}</strong>
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-400">
                  It has been added to your dashboard under "Upcoming Tests". You'll be able to join once it goes live!
                </p>
              </div>
            )}

            {isEnded && (
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-500/10 border border-slate-200 dark:border-slate-500/20 mb-6">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  This test has ended. You can still practice it.
                </p>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-3">
              {isLive && (
                <button onClick={handleJoin} className="btn-primary flex-1 py-3 text-sm font-semibold">
                  🚀 Join Test
                </button>
              )}
              
              {(test?.status === 'ended' || test?.status === 'draft') && (
                <button
                  onClick={handlePractice}
                  className={`py-3 text-sm font-semibold rounded-xl transition-colors ${
                    isLive ? 'flex-1 bg-[rgb(var(--bg-secondary))] text-[rgb(var(--text-primary))] hover:bg-[rgb(var(--bg-tertiary))]'
                      : 'flex-1 bg-green-600 hover:bg-green-700 text-white'
                  }`}
                >
                  🎯 Practice Mode
                </button>
              )}
            </div>
            
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full mt-3 py-3 text-sm font-semibold rounded-xl transition-colors bg-slate-700 hover:bg-slate-600 text-white"
            >
              {isScheduled ? '← Go to Dashboard' : 'Back to Dashboard'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
