import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, Trash2, ArrowLeft, Filter } from 'lucide-react';
import api from '../utils/api';
import { timeAgo } from '../utils/formatters';
import InviteDetailCard from '../components/dashboard/InviteDetailCard';

const typeIcons = {
  test_invite: '📩',
  test_starting_soon: '⏰',
  test_live: '🟢',
  result_unlocked: '📊',
  rank_achieved: '🏆',
  question_flagged: '🚩',
  platform_test_new: '🆕',
  test_rescheduled: '📅',
  friends_attempted: '👥',
  daily_challenge: '🎯',
  reschedule_confirmed: '✅',
  emergency_ended: '⚠️',
  general: '📢',
};

const typeLabels = {
  test_invite: 'Invitation',
  test_starting_soon: 'Starting Soon',
  test_live: 'Live Now',
  result_unlocked: 'Result',
  rank_achieved: 'Achievement',
  question_flagged: 'Flagged',
  platform_test_new: 'New Test',
  test_rescheduled: 'Rescheduled',
  friends_attempted: 'Activity',
  daily_challenge: 'Challenge',
  reschedule_confirmed: 'Confirmed',
  emergency_ended: 'Emergency',
  general: 'General',
};

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all | unread
  const [expandedInvite, setExpandedInvite] = useState(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 20 });
      if (filter === 'unread') params.append('unreadOnly', 'true');
      const { data } = await api.get(`/notifications?${params}`);
      setNotifications(data.notifications || []);
      setPagination(data.pagination || { total: 0, pages: 1 });
    } catch {
      // fail silently
    } finally {
      setLoading(false);
    }
  }, [page, filter]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {}
  };

  const handleMarkRead = async (notif) => {
    if (notif.isRead) return;
    try {
      await api.put('/notifications/read', { ids: [notif._id] });
      setNotifications((prev) =>
        prev.map((n) => n._id === notif._id ? { ...n, isRead: true } : n)
      );
    } catch {}
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
    } catch {}
  };

  const handleClick = (notif) => {
    handleMarkRead(notif);

    // For test invites: expand to show invite code
    if (notif.type === 'test_invite') {
      setExpandedInvite(expandedInvite === notif._id ? null : notif._id);
      return;
    }

    // For others: navigate
    if (notif.actionUrl) {
      navigate(notif.actionUrl);
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-lg hover:bg-[rgb(var(--bg-secondary))] text-[rgb(var(--text-secondary))] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-[rgb(var(--text-primary))] flex items-center gap-2">
              <Bell className="w-6 h-6 text-violet-500" />
              Notifications
            </h1>
            <p className="text-sm text-[rgb(var(--text-secondary))] mt-0.5">
              {pagination.total} total • {unreadCount} unread
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-violet-500 hover:bg-violet-500/10 transition-colors"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all read
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 mb-4 p-1 rounded-xl bg-[rgb(var(--bg-secondary))] border border-[rgb(var(--border-primary))] w-fit">
        <button
          onClick={() => { setFilter('all'); setPage(1); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            filter === 'all'
              ? 'gradient-primary text-white shadow-sm'
              : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
          }`}
        >
          All
        </button>
        <button
          onClick={() => { setFilter('unread'); setPage(1); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
            filter === 'unread'
              ? 'gradient-primary text-white shadow-sm'
              : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          Unread
        </button>
      </div>

      {/* Notification List */}
      <div className="space-y-2">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-16">
            <Bell className="w-12 h-12 text-[rgb(var(--text-tertiary))] opacity-30 mx-auto mb-3" />
            <p className="text-[rgb(var(--text-secondary))] font-medium">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </p>
            <p className="text-xs text-[rgb(var(--text-tertiary))] mt-1">
              You'll see test invitations, results, and updates here.
            </p>
          </div>
        ) : (
          notifications.map((notif) => (
            <div key={notif._id} className="rounded-xl border overflow-hidden transition-all hover:shadow-md"
              style={{ borderColor: 'rgb(var(--border-primary))' }}
            >
              <div
                onClick={() => handleClick(notif)}
                className={`flex items-start gap-4 p-4 cursor-pointer transition-colors ${
                  !notif.isRead
                    ? 'bg-violet-500/5 hover:bg-violet-500/10'
                    : 'bg-[rgb(var(--bg-card))] hover:bg-[rgb(var(--bg-secondary))]'
                }`}
              >
                {/* Icon */}
                <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-xl"
                  style={{ backgroundColor: 'rgb(var(--bg-secondary))' }}
                >
                  {typeIcons[notif.type] || '📌'}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className={`text-sm font-semibold ${
                      !notif.isRead ? 'text-[rgb(var(--text-primary))]' : 'text-[rgb(var(--text-secondary))]'
                    }`}>
                      {notif.title}
                    </p>
                    {!notif.isRead && (
                      <span className="w-2 h-2 rounded-full bg-violet-500 flex-shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-[rgb(var(--text-tertiary))] mb-1">
                    {notif.message}
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-medium"
                      style={{ backgroundColor: 'rgb(var(--bg-tertiary))', color: 'rgb(var(--text-secondary))' }}
                    >
                      {typeLabels[notif.type] || notif.type}
                    </span>
                    <span className="text-[10px] text-[rgb(var(--text-tertiary))]">
                      {timeAgo(notif.createdAt)}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 flex-shrink-0">
                  {!notif.isRead && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleMarkRead(notif); }}
                      className="p-1.5 rounded-lg hover:bg-green-500/10 text-[rgb(var(--text-tertiary))] hover:text-green-500 transition-colors"
                      title="Mark as read"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(notif._id); }}
                    className="p-1.5 rounded-lg hover:bg-red-500/10 text-[rgb(var(--text-tertiary))] hover:text-red-500 transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Expanded invite card */}
              {notif.type === 'test_invite' && expandedInvite === notif._id && (
                <InviteDetailCard metadata={notif.metadata} />
              )}
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="px-3 py-1.5 rounded-lg text-sm font-medium bg-[rgb(var(--bg-secondary))] text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-tertiary))] disabled:opacity-40 disabled:cursor-not-allowed transition-colors border border-[rgb(var(--border-primary))]"
          >
            ← Prev
          </button>
          <span className="text-xs text-[rgb(var(--text-tertiary))]">
            Page {page} of {pagination.pages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
            disabled={page >= pagination.pages}
            className="px-3 py-1.5 rounded-lg text-sm font-medium bg-[rgb(var(--bg-secondary))] text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-tertiary))] disabled:opacity-40 disabled:cursor-not-allowed transition-colors border border-[rgb(var(--border-primary))]"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
