import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../utils/api';
import Modal from '../components/common/Modal';
import { formatDuration } from '../utils/formatters';
import { getSocket } from '../socket/socket';

const statusColors = {
  draft: 'bg-gray-100 dark:bg-gray-500/20 text-gray-600 dark:text-gray-400',
  scheduled: 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400',
  live: 'bg-green-50 dark:bg-green-500/10 text-green-600 dark:text-green-400',
  ended: 'bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400',
  completed: 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400',
};

export default function MyTests() {
  const navigate = useNavigate();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [deleteId, setDeleteId] = useState(null);

  const fetchTests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ mine: 'true', limit: 50 });
      if (filter !== 'all') params.set('status', filter);

      const { data } = await api.get(`/tests?${params.toString()}`);
      setTests(data.tests || []);
    } catch {
      toast.error('Failed to load tests');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  // Listen for real-time test status transitions
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleStatusChanged = () => fetchTests();
    socket.on('test-status-changed', handleStatusChanged);
    return () => socket.off('test-status-changed', handleStatusChanged);
  }, [fetchTests]);

  const handleDuplicate = async (testId) => {
    try {
      await api.post(`/tests/${testId}/duplicate`);
      toast.success('Test duplicated!');
      fetchTests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Duplicate failed');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/tests/${deleteId}`);
      toast.success('Test deleted');
      setDeleteId(null);
      fetchTests();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  const copyInviteCode = (code) => {
    navigator.clipboard.writeText(code);
    toast.success(`Invite code copied: ${code}`);
  };

  const filters = [
    { key: 'all', label: 'All Tests' },
    { key: 'draft', label: 'Drafts' },
    { key: 'scheduled', label: 'Scheduled' },
    { key: 'live', label: 'Live' },
    { key: 'ended', label: 'Ended' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Back to Dashboard */}
      <button
        onClick={() => navigate('/dashboard')}
        className="flex items-center text-sm font-semibold text-violet-500 hover:text-violet-600 mb-4 transition-colors gap-1.5"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back to Dashboard
      </button>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[rgb(var(--text-primary))]">My Tests</h1>
          <p className="text-[rgb(var(--text-secondary))] mt-1">Manage your created tests</p>
        </div>
        <Link to="/create-test" className="btn-primary py-2.5 px-5 text-sm flex items-center gap-2 w-fit">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Create Test
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-1 mb-6 p-1 rounded-xl" style={{ backgroundColor: 'rgb(var(--bg-secondary))' }}>
        {filters.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              filter === f.key
                ? 'bg-white dark:bg-slate-700 text-[rgb(var(--text-primary))] shadow-sm'
                : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Tests Grid */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="w-8 h-8 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-[rgb(var(--text-tertiary))] mt-3">Loading tests...</p>
        </div>
      ) : tests.length === 0 ? (
        <div className="card p-12 text-center">
          <span className="text-5xl mb-4 block">📋</span>
          <h3 className="text-lg font-semibold text-[rgb(var(--text-primary))] mb-2">No Tests Yet</h3>
          <p className="text-sm text-[rgb(var(--text-secondary))] mb-4">
            Create your first test to get started.
          </p>
          <Link to="/create-test" className="btn-primary py-2 px-5 text-sm inline-flex items-center gap-2">
            + Create Test
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tests.map((test, i) => (
            <motion.div
              key={test._id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, duration: 0.3 }}
              className="card p-5 group"
            >
              {/* Status & Actions */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className={`badge text-xs ${statusColors[test.status] || statusColors.draft}`}>
                    {test.status === 'live' ? '● LIVE' : test.status?.charAt(0).toUpperCase() + test.status?.slice(1)}
                  </span>
                  {test.isPlatformTest && <span className="badge-official text-xs">Official</span>}
                  {test.accessType === 'invite' && (
                    <span className="badge text-xs bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400">🔑 Invite</span>
                  )}
                </div>

                {/* Dropdown actions */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleDuplicate(test._id)}
                    className="p-1.5 rounded-lg text-[rgb(var(--text-tertiary))] hover:text-violet-500 hover:bg-violet-50 dark:hover:bg-violet-500/10"
                    title="Duplicate"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  </button>
                  {test.status !== 'live' && (
                    <button
                      onClick={() => setDeleteId(test._id)}
                      className="p-1.5 rounded-lg text-[rgb(var(--text-tertiary))] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                      title="Delete"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>

              {/* Test Info */}
              <h3 className="font-semibold text-[rgb(var(--text-primary))] mb-1 line-clamp-2">{test.title}</h3>
              {test.description && (
                <p className="text-xs text-[rgb(var(--text-tertiary))] mb-3 line-clamp-2">{test.description}</p>
              )}

              {/* Stats */}
              <div className="flex items-center gap-4 text-xs text-[rgb(var(--text-secondary))] mb-3">
                <span>{test.totalQuestions || 0} Qs</span>
                <span>{formatDuration(test.duration || 60)}</span>
                <span>{test.maxScore || 0} marks</span>
              </div>

              {/* Invite Code */}
              {test.inviteCode && (
                <button
                  onClick={() => copyInviteCode(test.inviteCode)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs w-fit mb-3 transition-colors bg-[rgb(var(--bg-secondary))] hover:bg-[rgb(var(--bg-tertiary))]"
                >
                  <span className="font-mono font-bold tracking-wider text-violet-600 dark:text-violet-400">
                    {test.inviteCode}
                  </span>
                  <svg className="w-3.5 h-3.5 text-[rgb(var(--text-tertiary))]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
              )}

              {/* Footer */}
              <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                <span className="text-xs text-[rgb(var(--text-tertiary))]">
                  {test.attemptCount || 0} attempts
                </span>
                <button
                  onClick={() => navigate(test.status === 'draft' ? `/edit-test/${test._id}` : `/test/${test._id}/dashboard`)}
                  className="px-4 py-1.5 text-sm font-medium bg-violet-600 hover:bg-violet-700 text-white rounded-lg transition-colors"
                >
                  {test.status === 'draft' ? 'Edit' : 'View'}
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Delete Confirmation */}
      <Modal isOpen={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Test" size="sm">
        <div className="text-center">
          <div className="text-5xl mb-4">🗑️</div>
          <p className="text-[rgb(var(--text-secondary))] mb-6">
            Are you sure? This will permanently delete the test and all associated data.
          </p>
          <div className="flex items-center gap-3 justify-center">
            <button onClick={() => setDeleteId(null)} className="btn-secondary py-2 px-4 text-sm">Cancel</button>
            <button onClick={handleDelete} className="btn-danger py-2 px-4 text-sm">Delete Test</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
