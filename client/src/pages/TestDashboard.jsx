import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Clock, FileText, ChevronLeft, Calendar, ShieldAlert, Hash, Trophy, CalendarOff, Eye, AlertTriangle, Camera, X, Mail, Send, Unlock, CheckCircle2 } from 'lucide-react';
import api from '../utils/api';
import toast from 'react-hot-toast';
import { formatDateTime, formatDuration } from '../utils/formatters';
import { getInitials } from '../utils/formatters';
import Modal from '../components/common/Modal';
import { getSocket } from '../socket/socket';

export default function TestDashboard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [test, setTest] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('leaderboard'); // leaderboard | proctoring
  const [proctoring, setProctoring] = useState(null);
  const [proctoringLoading, setProctoringLoading] = useState(false);
  const [selectedParticipant, setSelectedParticipant] = useState(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmails, setInviteEmails] = useState('');
  const [inviteSending, setInviteSending] = useState(false);
  const [inviteResult, setInviteResult] = useState(null);
  const [showReleaseConfirm, setShowReleaseConfirm] = useState(false);
  const [releasing, setReleasing] = useState(false);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [testRes, leaderRes] = await Promise.all([
          api.get(`/tests/${id}`),
          api.get(`/attempts/test/${id}/leaderboard`)
        ]);
        setTest(testRes.data.test);
        setLeaderboard(leaderRes.data.leaderboard);
      } catch (err) {
        console.error(err);
        toast.error('Failed to load test dashboard');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, [id]);

  // Fetch proctoring data when tab is switched
  useEffect(() => {
    if (activeTab !== 'proctoring' || proctoring) return;

    const fetchProctoring = async () => {
      setProctoringLoading(true);
      try {
        const { data } = await api.get(`/attempts/test/${id}/proctoring`);
        setProctoring(data);
      } catch (err) {
        if (err.response?.status === 403) {
          toast.error('Only the test creator can view proctoring data');
        } else {
          toast.error('Failed to load proctoring data');
        }
      } finally {
        setProctoringLoading(false);
      }
    };
    fetchProctoring();
  }, [activeTab, id, proctoring]);

  // Real-time socket updates for Admin TestDashboard
  useEffect(() => {
    const socket = getSocket();
    
    // Join the room for real-time updates
    if (id) {
      socket.emit('join-test-room', id);
    }

    const handleStatusChanged = (updatedTest) => {
      if (updatedTest._id === id || updatedTest.id === id) {
        setTest((prev) => (prev ? { ...prev, status: updatedTest.status } : prev));
      }
    };

    const handleNewViolation = (data) => {
      if (data.testId === id) {
        setProctoring((prev) => {
          if (!prev) return prev;
          
          const newParticipants = prev.participants.map(p => {
            if (p.attemptId === data.attemptId || (p.userId && p.userId._id === data.userId)) {
              return {
                ...p,
                violations: [data.violation, ...(p.violations || [])],
                violationCount: (p.violationCount || 0) + 1
              };
            }
            return p;
          });
          
          return { ...prev, participants: newParticipants };
        });
      }
    };

    socket.on('test-status-changed', handleStatusChanged);
    socket.on('new-violation', handleNewViolation);

    return () => {
      socket.off('test-status-changed', handleStatusChanged);
      socket.off('new-violation', handleNewViolation);
      if (id) {
        socket.emit('leave-test-room', id);
      }
    };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[rgb(var(--bg-primary))] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500"></div>
      </div>
    );
  }

  if (!test) {
    return (
      <div className="min-h-screen bg-[rgb(var(--bg-primary))] flex flex-col items-center justify-center">
        <h1 className="text-xl font-bold text-[rgb(var(--text-primary))]">Test Not Found</h1>
        <button onClick={() => navigate('/my-tests')} className="mt-4 text-violet-500">Back to My Tests</button>
      </div>
    );
  }

  const statusBadge = {
    draft: 'bg-slate-100 dark:bg-slate-500/15 text-slate-600 dark:text-slate-400',
    scheduled: 'bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400',
    live: 'bg-green-100 dark:bg-green-500/15 text-green-600 dark:text-green-400',
    ended: 'bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400',
  };

  const violationTypeLabels = {
    fullscreen_exit: '🖥️ Fullscreen Exit',
    tab_switch: '📑 Tab Switch',
    window_blur: '🔄 Window Blur',
    window_focus_lost: '🔄 Focus Lost',
    keyboard_shortcut: '⌨️ Keyboard Shortcut',
    screenshot_attempt: '📸 Screenshot Attempt',
    devtools_suspected: '🔧 DevTools Suspected',
    webcam_denied: '📷 Camera Denied',
    no_face: '👤 No Face',
    multiple_faces: '👥 Multiple Faces',
    face_away: '🙈 Face Away',
  };

  return (
    <div className="min-h-screen bg-[rgb(var(--bg-primary))]">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <button
          onClick={() => navigate('/my-tests')}
          className="flex items-center text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] mb-6 transition-colors"
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          Back to Tests
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Test Details */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-[rgb(var(--bg-secondary))] border border-[rgb(var(--border-color))] rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-3">
                <h1 className="text-2xl font-bold text-[rgb(var(--text-primary))]">{test.title}</h1>
              </div>
              <span className={`inline-block text-xs px-2.5 py-0.5 rounded-full font-medium mb-3 ${statusBadge[test.status] || statusBadge.draft}`}>
                {test.status === 'live' ? '● LIVE' : test.status?.toUpperCase()}
              </span>
              {test.description && (
                <p className="text-[rgb(var(--text-secondary))] text-sm">{test.description}</p>
              )}
              
              <div className="mt-6 space-y-3">
                <div className="flex items-center text-[rgb(var(--text-secondary))]">
                  <Clock className="w-5 h-5 mr-3 text-violet-400 flex-shrink-0" />
                  <span className="text-sm">Duration: <strong className="text-[rgb(var(--text-primary))]">{formatDuration(test.duration)}</strong></span>
                </div>
                <div className="flex items-center text-[rgb(var(--text-secondary))]">
                  <FileText className="w-5 h-5 mr-3 text-blue-400 flex-shrink-0" />
                  <span className="text-sm">Questions: <strong className="text-[rgb(var(--text-primary))]">{test.totalQuestions || '—'}</strong> • Max Score: <strong className="text-[rgb(var(--text-primary))]">{test.totalMarks || test.maxScore || '—'}</strong></span>
                </div>
                <div className="flex items-center text-[rgb(var(--text-secondary))]">
                  <Hash className="w-5 h-5 mr-3 text-emerald-400 flex-shrink-0" />
                  <span className="text-sm">Invite Code: <strong className="text-[rgb(var(--text-primary))] bg-[rgb(var(--bg-tertiary))] px-2 py-0.5 rounded font-mono text-xs">{test.inviteCode}</strong></span>
                </div>
                <div className="flex items-center text-[rgb(var(--text-secondary))]">
                  <Calendar className="w-5 h-5 mr-3 text-amber-400 flex-shrink-0" />
                  <span className="text-sm">Starts: <strong className="text-[rgb(var(--text-primary))]">{test.startTime ? formatDateTime(test.startTime) : '—'}</strong></span>
                </div>
                <div className="flex items-center text-[rgb(var(--text-secondary))]">
                  <CalendarOff className="w-5 h-5 mr-3 text-red-400 flex-shrink-0" />
                  <span className="text-sm">Ends: <strong className="text-[rgb(var(--text-primary))]">{test.endTime ? formatDateTime(test.endTime) : '—'}</strong></span>
                </div>
                <div className="flex items-center text-[rgb(var(--text-secondary))]">
                  <Trophy className="w-5 h-5 mr-3 text-yellow-400 flex-shrink-0" />
                  <span className="text-sm">Attempts: <strong className="text-[rgb(var(--text-primary))]">{test.totalAttempts || 0}</strong></span>
                </div>
                {test.settings?.cameraRequired && (
                  <div className="flex items-center text-amber-400">
                    <ShieldAlert className="w-5 h-5 mr-3" />
                    <span className="text-sm">Camera Proctoring Enforced</span>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-[rgb(var(--bg-secondary))] border border-[rgb(var(--border-color))] rounded-2xl p-6">
              <h3 className="font-semibold text-[rgb(var(--text-primary))] mb-4">Quick Actions</h3>
              <div className="space-y-3">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(test.inviteCode);
                    toast.success('Invite code copied!');
                  }}
                  className="w-full py-2.5 bg-[rgb(var(--bg-tertiary))] hover:opacity-80 rounded-xl text-[rgb(var(--text-primary))] font-medium transition-colors border border-[rgb(var(--border-color))]"
                >
                  Copy Invite Code
                </button>
                <button
                  onClick={() => navigate(`/join/${test.inviteCode}`)}
                  className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 rounded-xl text-white font-medium transition-colors"
                >
                  View Candidate Preview
                </button>
                <button
                  onClick={() => { setShowInviteModal(true); setInviteResult(null); }}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 rounded-xl text-white font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Mail className="w-4 h-4" />
                  Invite Users by Email
                </button>

                {/* Release Results — only for manual release tests */}
                {test.showResultAfter === 'manual' && (
                  test.resultsReleased ? (
                    <div className="w-full py-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-500 font-medium flex items-center justify-center gap-2 text-sm">
                      <CheckCircle2 className="w-4 h-4" />
                      Results Released
                      {test.resultsReleasedAt && (
                        <span className="text-xs text-emerald-400/70 ml-1">
                          ({new Date(test.resultsReleasedAt).toLocaleDateString()})
                        </span>
                      )}
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowReleaseConfirm(true)}
                      className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 rounded-xl text-white font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <Unlock className="w-4 h-4" />
                      Release Results
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Leaderboard / Proctoring */}
          <div className="lg:col-span-2">
            {/* Tab Switcher */}
            <div className="flex items-center gap-2 mb-4 p-1 rounded-xl bg-[rgb(var(--bg-secondary))] border border-[rgb(var(--border-color))] w-fit">
              <button
                onClick={() => setActiveTab('leaderboard')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  activeTab === 'leaderboard'
                    ? 'bg-violet-600 text-white shadow-md'
                    : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
                }`}
              >
                <Trophy className="w-4 h-4" /> Leaderboard
              </button>
              <button
                onClick={() => setActiveTab('proctoring')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  activeTab === 'proctoring'
                    ? 'bg-red-600 text-white shadow-md'
                    : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
                }`}
              >
                <ShieldAlert className="w-4 h-4" /> Proctoring
              </button>
            </div>

            {/* Leaderboard Tab */}
            {activeTab === 'leaderboard' && (
              <div className="bg-[rgb(var(--bg-secondary))] border border-[rgb(var(--border-color))] rounded-2xl p-6 min-h-[500px]">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-[rgb(var(--text-primary))] flex items-center">
                    <Users className="w-6 h-6 mr-2 text-violet-500" />
                    Candidate Leaderboard
                  </h2>
                  <span className="text-sm text-[rgb(var(--text-secondary))]">
                    {leaderboard?.length || 0} Participants
                  </span>
                </div>

                {leaderboard?.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="border-b border-[rgb(var(--border-color))] text-[rgb(var(--text-secondary))] text-sm">
                        <tr>
                          <th className="pb-3 px-2">Rank</th>
                          <th className="pb-3 px-2">Name</th>
                          <th className="pb-3 px-2 text-center">Score</th>
                          <th className="pb-3 px-2 text-center">Accuracy</th>
                          <th className="pb-3 px-2 text-right">Submitted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[rgb(var(--border-color))]">
                        {leaderboard.map((entry, index) => {
                          const accuracy = test.maxScore > 0
                            ? Math.round((entry.score / test.maxScore) * 100)
                            : 0;
                          return (
                            <tr key={entry.userId || index} className="hover:bg-[rgb(var(--bg-tertiary))] transition-colors">
                              <td className="py-4 px-2">
                                <span className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                                  index === 0 ? 'bg-yellow-500/20 text-yellow-500' :
                                  index === 1 ? 'bg-slate-300/20 text-slate-300' :
                                  index === 2 ? 'bg-amber-700/20 text-amber-500' :
                                  'text-[rgb(var(--text-secondary))]'
                                }`}>
                                  {entry.rank || index + 1}
                                </span>
                              </td>
                              <td className="py-4 px-2">
                                <div className="font-medium text-[rgb(var(--text-primary))]">{entry.name || 'Unknown'}</div>
                              </td>
                              <td className="py-4 px-2 text-center font-semibold text-violet-400">
                                {entry.score} / {test.maxScore || '—'}
                              </td>
                              <td className="py-4 px-2 text-center">
                                <span className={`inline-flex px-2 py-1 rounded text-xs font-medium ${
                                  accuracy >= 80 ? 'bg-green-500/10 text-green-400' :
                                  accuracy >= 50 ? 'bg-amber-500/10 text-amber-400' :
                                  'bg-red-500/10 text-red-400'
                                }`}>
                                  {accuracy}%
                                </span>
                              </td>
                              <td className="py-4 px-2 text-right text-sm text-[rgb(var(--text-secondary))]">
                                {entry.submittedAt ? new Date(entry.submittedAt).toLocaleString() : 'In Progress'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-center">
                    <div className="w-16 h-16 bg-[rgb(var(--bg-tertiary))] rounded-full flex items-center justify-center mb-4">
                      <Users className="w-8 h-8 text-slate-500" />
                    </div>
                    <h3 className="text-lg font-medium text-[rgb(var(--text-primary))]">No participants yet</h3>
                    <p className="text-[rgb(var(--text-secondary))] mt-1 max-w-sm">
                      Once candidates complete this test, their scores and rankings will appear here automatically.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Proctoring Tab */}
            {activeTab === 'proctoring' && (
              <div className="bg-[rgb(var(--bg-secondary))] border border-[rgb(var(--border-color))] rounded-2xl p-6 min-h-[500px]">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-[rgb(var(--text-primary))] flex items-center">
                    <ShieldAlert className="w-6 h-6 mr-2 text-red-500" />
                    Proctoring Report
                  </h2>
                  {proctoring && (
                    <div className="flex items-center gap-4 text-sm">
                      <span className="text-red-400 flex items-center gap-1">
                        <AlertTriangle className="w-4 h-4" />
                        {proctoring.totalViolations} violations
                      </span>
                      <span className="text-blue-400 flex items-center gap-1">
                        <Camera className="w-4 h-4" />
                        {proctoring.totalSnapshots} snapshots
                      </span>
                    </div>
                  )}
                </div>

                {proctoringLoading ? (
                  <div className="flex items-center justify-center h-64">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
                  </div>
                ) : proctoring?.participants?.length > 0 ? (
                  <div className="space-y-3">
                    {proctoring.participants.map((p) => (
                      <div
                        key={p.attemptId}
                        className="border border-[rgb(var(--border-color))] rounded-xl overflow-hidden"
                      >
                        {/* Participant Row */}
                        <button
                          onClick={() => setSelectedParticipant(selectedParticipant === p.attemptId ? null : p.attemptId)}
                          className="w-full flex items-center justify-between p-4 hover:bg-[rgb(var(--bg-tertiary))]/50 transition-colors text-left"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-[rgb(var(--bg-tertiary))] flex items-center justify-center text-xs font-bold text-[rgb(var(--text-secondary))]">
                              {p.user.avatar ? (
                                <img src={p.user.avatar} alt="" className="w-full h-full rounded-full object-cover" />
                              ) : (
                                getInitials(p.user.name)
                              )}
                            </div>
                            <div>
                              <span className="text-sm font-medium text-[rgb(var(--text-primary))]">{p.user.name}</span>
                              <div className="text-xs text-[rgb(var(--text-tertiary))]">{p.user.email}</div>
                            </div>
                          </div>

                          <div className="flex items-center gap-4">
                            {p.isActive && (
                              <span className="flex items-center gap-1 text-xs text-green-400 bg-green-500/10 px-2 py-1 rounded-full">
                                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                                Active
                              </span>
                            )}
                            {p.violationCount > 0 && (
                              <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                                p.violationCount >= 5 ? 'bg-red-500/20 text-red-400' :
                                p.violationCount >= 3 ? 'bg-amber-500/20 text-amber-400' :
                                'bg-slate-500/20 text-slate-400'
                              }`}>
                                {p.violationCount} violation{p.violationCount > 1 ? 's' : ''}
                              </span>
                            )}
                            {p.snapshotCount > 0 && (
                              <span className="text-xs px-2 py-1 rounded-full bg-blue-500/20 text-blue-400">
                                {p.snapshotCount} 📷
                              </span>
                            )}
                            {p.score !== undefined && (
                              <span className="text-xs font-bold text-violet-400">
                                {p.score} pts
                              </span>
                            )}
                          </div>
                        </button>

                        {/* Expanded Details */}
                        <AnimatePresence>
                          {selectedParticipant === p.attemptId && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="border-t border-[rgb(var(--border-color))] bg-[rgb(var(--bg-tertiary))]/30 overflow-hidden"
                            >
                              <div className="p-4 space-y-4">
                                {/* Violations List */}
                                {p.violations.length > 0 && (
                                  <div>
                                    <h4 className="text-xs font-bold text-red-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                                      <AlertTriangle className="w-3.5 h-3.5" /> Violations
                                    </h4>
                                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                                      {p.violations.map((v, i) => (
                                        <div key={i} className="flex items-center justify-between text-xs bg-[rgb(var(--bg-secondary))] p-2 rounded-lg">
                                          <span className="text-[rgb(var(--text-primary))]">
                                            {violationTypeLabels[v.type] || v.type}
                                          </span>
                                          <span className="text-[rgb(var(--text-tertiary))] ml-2">
                                            {v.timestamp ? new Date(v.timestamp).toLocaleTimeString() : '—'}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Snapshots Grid */}
                                {p.recentSnapshots?.length > 0 && (
                                  <div>
                                    <h4 className="text-xs font-bold text-blue-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                                      <Camera className="w-3.5 h-3.5" /> Recent Snapshots ({p.snapshotCount} total)
                                    </h4>
                                    <div className="grid grid-cols-5 gap-2">
                                      {p.recentSnapshots.map((s, i) => (
                                        <div key={i} className="relative group">
                                          <img
                                            src={s.url}
                                            alt={`Snapshot ${i + 1}`}
                                            className="w-full aspect-[4/3] object-cover rounded-lg border border-[rgb(var(--border-color))]"
                                          />
                                          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent rounded-b-lg px-1 py-0.5">
                                            <span className="text-[8px] text-white">
                                              {s.timestamp ? new Date(s.timestamp).toLocaleTimeString() : ''}
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {p.violations.length === 0 && (!p.recentSnapshots || p.recentSnapshots.length === 0) && (
                                  <p className="text-sm text-[rgb(var(--text-tertiary))] text-center py-4">
                                    No violations or snapshots recorded for this participant.
                                  </p>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-center">
                    <div className="w-16 h-16 bg-[rgb(var(--bg-tertiary))] rounded-full flex items-center justify-center mb-4">
                      <ShieldAlert className="w-8 h-8 text-slate-500" />
                    </div>
                    <h3 className="text-lg font-medium text-[rgb(var(--text-primary))]">No proctoring data yet</h3>
                    <p className="text-[rgb(var(--text-secondary))] mt-1 max-w-sm">
                      Proctoring data will appear here once participants start the test.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Invite Modal */}
      <Modal
        isOpen={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        title="Invite Users by Email"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[rgb(var(--text-secondary))]">
            Enter email addresses to invite users. They'll receive an email with the test details and join code.
            Platform users will also get an in-app notification.
          </p>

          <div className="bg-[rgb(var(--bg-secondary))] p-3 rounded-xl border border-[rgb(var(--border-color))]">
            <div className="flex items-center gap-2 text-sm text-[rgb(var(--text-primary))] font-medium mb-1">
              <Hash className="w-4 h-4 text-violet-500" />
              Invite Code: <span className="font-mono font-bold text-violet-600 dark:text-violet-400">{test?.inviteCode}</span>
            </div>
            <p className="text-xs text-[rgb(var(--text-tertiary))]">This code will be included in the invitation email</p>
          </div>

          <textarea
            value={inviteEmails}
            onChange={(e) => setInviteEmails(e.target.value)}
            placeholder="Enter emails (comma or newline separated)&#10;e.g. user1@email.com, user2@email.com"
            rows={4}
            className="input-field text-sm resize-none"
          />

          {inviteResult && (
            <div className={`p-3 rounded-xl text-sm ${
              inviteResult.failed > 0
                ? 'bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400'
                : 'bg-green-500/10 border border-green-500/20 text-green-600 dark:text-green-400'
            }`}>
              <p className="font-medium">
                ✅ {inviteResult.sent} invitation(s) sent
                {inviteResult.failed > 0 && ` • ⚠️ ${inviteResult.failed} failed`}
              </p>
              {inviteResult.errors?.length > 0 && (
                <ul className="mt-1 text-xs list-disc ml-4">
                  {inviteResult.errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              )}
            </div>
          )}

          <div className="flex items-center gap-3 justify-end">
            <button
              onClick={() => setShowInviteModal(false)}
              className="btn-secondary py-2 px-4 text-sm"
            >
              Close
            </button>
            <button
              onClick={async () => {
                const emails = inviteEmails
                  .replaceAll(',', '\n')
                  .split('\n')
                  .map(e => e.trim())
                  .filter(e => e.includes('@'));

                if (emails.length === 0) {
                  toast.error('Please enter at least one valid email');
                  return;
                }
                if (emails.length > 50) {
                  toast.error('Maximum 50 emails per batch');
                  return;
                }

                setInviteSending(true);
                try {
                  const { data } = await api.post('/invites/send-email', {
                    testId: test._id,
                    emails,
                  });
                  setInviteResult({
                    sent: data.results?.filter(r => r.status === 'sent').length || emails.length,
                    failed: data.results?.filter(r => r.status !== 'sent').length || 0,
                    errors: data.results?.filter(r => r.status !== 'sent').map(r => `${r.email}: ${r.reason}`) || [],
                  });
                  setInviteEmails('');
                  toast.success(`Invitations sent to ${emails.length} recipient(s)!`);
                } catch (err) {
                  toast.error(err.response?.data?.message || 'Failed to send invitations');
                } finally {
                  setInviteSending(false);
                }
              }}
              disabled={inviteSending || !inviteEmails.trim()}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {inviteSending ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Send Invitations
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* Release Results Confirmation Modal */}
      <Modal
        isOpen={showReleaseConfirm}
        onClose={() => setShowReleaseConfirm(false)}
        title="Release Test Results"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl">
            <AlertTriangle className="w-6 h-6 text-amber-500 flex-shrink-0" />
            <div>
              <p className="text-sm font-bold text-[rgb(var(--text-primary))]">This action cannot be undone</p>
              <p className="text-xs text-[rgb(var(--text-secondary))] mt-1">
                Once released, all participants will be able to view their detailed results and correct answers.
              </p>
            </div>
          </div>

          <p className="text-sm text-[rgb(var(--text-secondary))]">
            All <strong className="text-[rgb(var(--text-primary))]">{leaderboard?.length || 0}</strong> participant(s) will be notified via in-app notification.
          </p>

          <div className="flex items-center gap-3 justify-end pt-2">
            <button
              onClick={() => setShowReleaseConfirm(false)}
              className="btn-secondary py-2 px-4 text-sm"
            >
              Cancel
            </button>
            <button
              onClick={async () => {
                setReleasing(true);
                try {
                  const { data } = await api.put(`/tests/${test._id}/release-results`);
                  toast.success(`Results released! ${data.notified} participant(s) notified.`);
                  setTest(prev => ({ ...prev, resultsReleased: true, resultsReleasedAt: new Date().toISOString() }));
                  setShowReleaseConfirm(false);
                } catch (err) {
                  toast.error(err.response?.data?.message || 'Failed to release results');
                } finally {
                  setReleasing(false);
                }
              }}
              disabled={releasing}
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {releasing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Releasing...
                </>
              ) : (
                <>
                  <Unlock className="w-4 h-4" />
                  Confirm Release
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
