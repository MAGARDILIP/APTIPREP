import { useState, useEffect, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  FileText, 
  Plus,
  Library,
  FolderOpen
} from 'lucide-react';
import api from '../utils/api';
import { timeAgo, formatDuration, formatDateTime } from '../utils/formatters';
import { getSocket } from '../socket/socket';


const filterSections = [
  { key: 'live', label: 'Live Tests', icon: <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />, statusFilter: 'live', badge: 'badge-live', badgeText: '● LIVE', btnText: 'Join Now', btnRoute: 'exam' },
  { key: 'scheduled', label: 'Upcoming Tests', icon: <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />, statusFilter: 'scheduled', badge: 'badge-upcoming', badgeText: 'Upcoming', btnText: 'Set Reminder', btnRoute: null },
  { key: 'ended', label: 'Completed Tests', icon: <div className="w-2.5 h-2.5 rounded-full bg-green-500" />, statusFilter: 'ended', badge: 'badge-completed', badgeText: 'Ended', btnText: 'Practice', btnRoute: 'practice' },
];

export default function Dashboard() {
  const { user } = useSelector(state => state.auth);
  const navigate = useNavigate();
  const [sections, setSections] = useState({ live: [], scheduled: [], ended: [] });
  const [loading, setLoading] = useState(true);
  const [expandedSections, setExpandedSections] = useState({});

  const toggleExpand = (sectionKey) => {
    setExpandedSections(prev => ({
      ...prev,
      [sectionKey]: !prev[sectionKey]
    }));
  };

  const fetchTests = useCallback(async () => {
    try {
      const [allRes, registeredRes] = await Promise.all([
        api.get('/tests?limit=50'),
        api.get('/tests?registered=true&limit=50'),
      ]);

      const allTests = allRes.data.tests || [];
      const registeredTests = registeredRes.data.tests || [];

      const testMap = new Map();
      allTests.forEach(t => testMap.set(t._id, t));
      registeredTests.forEach(t => testMap.set(t._id, t));
      const mergedTests = Array.from(testMap.values());

      setSections({
        live: mergedTests.filter((t) => t.status === 'live'),
        scheduled: mergedTests.filter((t) => t.status === 'scheduled'),
        ended: mergedTests.filter((t) => t.status === 'ended').slice(0, 6),
      });
    } catch {
      // Silently fail — show empty state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  // Listen for real-time test status transitions (scheduled→live, live→ended)
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleStatusChanged = () => {
      fetchTests();
    };

    socket.on('test-status-changed', handleStatusChanged);
    return () => {
      socket.off('test-status-changed', handleStatusChanged);
    };
  }, [fetchTests]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Welcome Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mb-8"
      >
        <h1 className="text-2xl sm:text-3xl font-bold text-[rgb(var(--text-primary))] flex items-center gap-2">
          Welcome back, <span className="gradient-text">{user?.name?.split(' ')[0]}</span>
        </h1>
        <p className="text-[rgb(var(--text-secondary))] mt-1">Here's your preparation overview</p>
      </motion.div>



      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
        className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-10"
      >
        <Link to="/create-test" className="card p-6 group cursor-pointer border-dashed border-2 flex flex-col items-center justify-center gap-3 min-h-[140px] hover:border-violet-500/50">
          <div className="w-14 h-14 rounded-2xl bg-violet-100 dark:bg-violet-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Plus className="w-6 h-6 text-violet-600 dark:text-violet-400" />
          </div>
          <div className="text-center">
            <p className="font-semibold text-[rgb(var(--text-primary))]">Create Test</p>
            <p className="text-xs text-[rgb(var(--text-tertiary))] mt-0.5">Build a new aptitude test</p>
          </div>
        </Link>

        <Link to="/question-bank" className="card p-6 group cursor-pointer flex flex-col items-center justify-center gap-3 min-h-[140px] hover:border-blue-500/50">
          <div className="w-14 h-14 rounded-2xl bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Library className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-center">
            <p className="font-semibold text-[rgb(var(--text-primary))]">Question Bank</p>
            <p className="text-xs text-[rgb(var(--text-tertiary))] mt-0.5">Manage your questions</p>
          </div>
        </Link>

        <Link to="/my-tests" className="card p-6 group cursor-pointer flex flex-col items-center justify-center gap-3 min-h-[140px] hover:border-emerald-500/50">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center group-hover:scale-110 transition-transform">
            <FolderOpen className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-center">
            <p className="font-semibold text-[rgb(var(--text-primary))]">My Tests</p>
            <p className="text-xs text-[rgb(var(--text-tertiary))] mt-0.5">Manage created tests</p>
          </div>
        </Link>
      </motion.div>

      {/* Test Sections — Real Data */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
        </div>
      ) : (
        filterSections.map((section, i) => {
          const tests = sections[section.key] || [];
          
          return (
            <motion.div
              key={section.key}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + i * 0.1, duration: 0.4 }}
              className="mb-8"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold flex items-center gap-2 text-[rgb(var(--text-primary))] text-shadow-sm">
                  {section.icon}
                  {section.label}
                </h2>
                {tests.length > 6 && (
                  <button
                    onClick={() => toggleExpand(section.key)}
                    className="text-sm text-violet-500 hover:text-violet-600 font-medium"
                  >
                    {expandedSections[section.key] ? 'View Less ↑' : 'View All →'}
                  </button>
                )}
              </div>

              {tests.length === 0 ? (
                <div className="card p-8 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 rounded-full bg-[rgb(var(--bg-secondary))] flex items-center justify-center mb-3">
                    <FileText className="w-5 h-5 text-[rgb(var(--text-tertiary))]" />
                  </div>
                  <p className="text-[rgb(var(--text-secondary))] font-medium">
                    {section.key === 'live' ? 'No live tests at the moment' :
                     section.key === 'scheduled' ? 'No upcoming tests scheduled' :
                     'No completed tests yet — take one!'}
                  </p>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {tests.slice(0, expandedSections[section.key] ? tests.length : 6).map((test) => (
                    <div key={test._id} className="card p-5 hover:border-violet-500/30 transition-colors">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            {test.isPlatformTest && <span className="badge-official">Official</span>}
                            <span className={section.badge}>{section.badgeText}</span>
                            {/* Show "Submitted" badge for live tests user already submitted */}
                            {section.key === 'live' && test.userAttempt?.submitted && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-500/15 text-green-400 font-bold">✓ Submitted</span>
                            )}
                          </div>
                          <h3 className="font-semibold text-[rgb(var(--text-primary))] mb-1 truncate text-shadow-sm">
                            {test.title}
                          </h3>
                          <p className="text-xs font-medium text-[rgb(var(--text-tertiary))]">
                            {test.totalQuestions} Questions • {formatDuration(test.duration)} • {test.category?.name || 'General'}
                          </p>
                        </div>
                      </div>

                      {/* Show schedule info for upcoming tests */}
                      {section.key === 'scheduled' && test.startTime && (
                        <div className="mb-3 p-2 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-xs">
                          <p className="text-blue-600 dark:text-blue-400 font-medium">
                            📅 Starts: {formatDateTime(test.startTime)}
                          </p>
                          {test.endTime && (
                            <p className="text-blue-500 dark:text-blue-300 mt-0.5">
                              Ends: {formatDateTime(test.endTime)}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between mt-4 pt-3 border-t" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                        <div className="flex items-center gap-1">
                          {test.createdBy?.name && (
                            <span className="text-xs text-[rgb(var(--text-tertiary))]">
                              by {test.createdBy.name.split(' ')[0]}
                            </span>
                          )}
                          <span className="text-xs text-[rgb(var(--text-tertiary))]">•</span>
                          <span className="text-xs text-[rgb(var(--text-tertiary))]">
                            {timeAgo(test.createdAt)}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          {/* Live tests: Show "View Results" if already submitted, otherwise "Join Now" */}
                          {section.key === 'live' && test.userAttempt?.submitted && (
                            <button
                              onClick={() => navigate(`/result/${test.userAttempt.attemptId}`)}
                              className="bg-green-100 hover:bg-green-200 text-green-700 dark:bg-green-500/20 dark:hover:bg-green-500/30 dark:text-green-300 transition-colors py-1.5 px-4 text-xs rounded-lg font-semibold"
                            >
                              View Results
                            </button>
                          )}
                          {section.key === 'live' && !test.userAttempt?.submitted && (
                            <button
                              onClick={() => navigate(`/exam/${test._id}`)}
                              className="bg-violet-100 hover:bg-violet-200 text-violet-700 dark:bg-violet-500/20 dark:hover:bg-violet-500/30 dark:text-violet-300 transition-colors py-1.5 px-4 text-xs rounded-lg font-semibold"
                            >
                              Join Now
                            </button>
                          )}

                          {/* Ended tests: Show both "View Results" and "Practice" */}
                          {section.key === 'ended' && test.userAttempt?.submitted && (
                            <button
                              onClick={() => navigate(`/result/${test.userAttempt.attemptId}`)}
                              className="bg-green-100 hover:bg-green-200 text-green-700 dark:bg-green-500/20 dark:hover:bg-green-500/30 dark:text-green-300 transition-colors py-1.5 px-3 text-xs rounded-lg font-semibold"
                            >
                              Results
                            </button>
                          )}
                          {section.key === 'ended' && (
                            <button
                              onClick={() => navigate(`/practice/${test._id}`)}
                              className="bg-violet-100 hover:bg-violet-200 text-violet-700 dark:bg-violet-500/20 dark:hover:bg-violet-500/30 dark:text-violet-300 transition-colors py-1.5 px-3 text-xs rounded-lg font-semibold"
                            >
                              Practice
                            </button>
                          )}

                          {/* Scheduled tests: no action button */}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          );
        })
      )}
    </div>
  );
}
