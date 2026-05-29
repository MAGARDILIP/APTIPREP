import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../utils/api';
import { timeAgo } from '../../utils/formatters';
import { getSocket } from '../../socket/socket';
import InviteDetailCard from './InviteDetailCard';
import useNotificationStore from '../../store/notificationStore';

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

export default function NotificationPanel({ isOpen, onClose }) {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const { unreadCount, setUnreadCount, incrementUnread, decrementUnread, resetUnread } = useNotificationStore();
  const [loading, setLoading] = useState(false);
  const [expandedInvite, setExpandedInvite] = useState(null); // track which invite notif is expanded
  const panelRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/notifications?limit=30');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Silently fail
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount]);

  // Fetch on open
  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
      setExpandedInvite(null);
    }
  }, [isOpen, fetchNotifications]);

  // Socket.io listener for real-time notifications
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleNotification = (notif) => {
      setNotifications((prev) => [notif, ...prev]);
      incrementUnread();
    };

    // Listen right away if connected, and also on future connect events
    socket.on('notification', handleNotification);

    return () => {
      socket.off('notification', handleNotification);
    };
  }, [incrementUnread]);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;

    const handleClick = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [isOpen, onClose]);

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      resetUnread();
    } catch { }
  };

  const handleNotificationClick = async (notif) => {
    // Mark as read
    if (!notif.isRead) {
      try {
        await api.put('/notifications/read', { ids: [notif._id] });
        setNotifications((prev) =>
          prev.map((n) => n._id === notif._id ? { ...n, isRead: true } : n)
        );
        decrementUnread();
      } catch { }
    }

    // For test invites: expand in-place to show details instead of auto-joining
    if (notif.type === 'test_invite') {
      setExpandedInvite(expandedInvite === notif._id ? null : notif._id);
      return;
    }

    // For all other types: navigate if actionUrl exists
    if (notif.actionUrl) {
      navigate(notif.actionUrl);
      onClose();
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    try {
      await api.delete(`/notifications/${id}`);
      const removed = notifications.find((n) => n._id === id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      if (removed && !removed.isRead) {
        decrementUnread();
      }
    } catch { }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={panelRef}
          initial={{ opacity: 0, scale: 0.95, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -10 }}
          transition={{ duration: 0.15 }}
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl overflow-hidden z-50 border"
          style={{
            backgroundColor: 'rgb(var(--bg-card))',
            borderColor: 'rgb(var(--border-primary))',
            boxShadow: 'var(--shadow-xl)',
            maxHeight: '70vh',
          }}
        >
          {/* Header */}
          <div className="p-3 border-b flex items-center justify-between" style={{ borderColor: 'rgb(var(--border-primary))' }}>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))]">Notifications</h3>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-500 text-white">
                  {unreadCount}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-xs text-violet-500 hover:text-violet-400 font-medium"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Notification List */}
          <div className="overflow-y-auto" style={{ maxHeight: 'calc(70vh - 80px)' }}>
            {loading ? (
              <div className="p-6 text-center">
                <div className="w-6 h-6 border-2 border-violet-200 border-t-violet-600 rounded-full animate-spin mx-auto" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-3xl mb-2">🔔</p>
                <p className="text-sm text-[rgb(var(--text-tertiary))]">No notifications yet</p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div key={notif._id}>
                  <div
                    onClick={() => handleNotificationClick(notif)}
                    className={`flex items-start gap-3 p-3 border-b cursor-pointer transition-colors hover:bg-[rgb(var(--bg-secondary))] ${
                      !notif.isRead ? 'bg-violet-500/5' : ''
                    }`}
                    style={{ borderColor: 'rgb(var(--border-primary))' }}
                  >
                    {/* Icon */}
                    <span className="text-lg flex-shrink-0 mt-0.5">
                      {typeIcons[notif.type] || '📌'}
                    </span>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-medium line-clamp-1 ${
                        !notif.isRead
                          ? 'text-[rgb(var(--text-primary))]'
                          : 'text-[rgb(var(--text-secondary))]'
                      }`}>
                        {notif.title}
                      </p>
                      <p className="text-xs text-[rgb(var(--text-tertiary))] line-clamp-2 mt-0.5">
                        {notif.message}
                      </p>
                      <p className="text-[10px] text-[rgb(var(--text-tertiary))] mt-1">
                        {timeAgo(notif.createdAt)}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {!notif.isRead && (
                        <span className="w-2 h-2 rounded-full bg-violet-500 flex-shrink-0" />
                      )}
                      <button
                        onClick={(e) => handleDelete(e, notif._id)}
                        className="p-1 rounded hover:bg-red-500/10 text-[rgb(var(--text-tertiary))] hover:text-red-500 transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Expanded invite details card */}
                  {notif.type === 'test_invite' && expandedInvite === notif._id && (
                    <InviteDetailCard metadata={notif.metadata} onClose={onClose} compact />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="p-2 border-t text-center" style={{ borderColor: 'rgb(var(--border-primary))' }}>
              <button
                onClick={() => { navigate('/notifications'); onClose(); }}
                className="text-xs text-violet-500 hover:text-violet-400 font-medium"
              >
                View All Notifications
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Hook for notification badge count.
 * Call from Navbar to show unread badge.
 */
export function useUnreadCount() {
  const { unreadCount, setUnreadCount, incrementUnread } = useNotificationStore();

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) return; // Not logged in — skip

    const fetchCount = async () => {
      try {
        const { data } = await api.get('/notifications/unread-count');
        setUnreadCount(data.count || 0);
      } catch {
        // Silently fail
      }
    };

    fetchCount();

    // Listen for socket events (handle late connection via 'connect' event)
    const socket = getSocket();

    if (socket) {
      socket.on('notification', incrementUnread);

      // If socket reconnects later, re-listen
      const onConnect = () => {
        fetchCount(); // Re-fetch on reconnect to sync count
      };
      socket.on('connect', onConnect);

      return () => {
        socket.off('notification', incrementUnread);
        socket.off('connect', onConnect);
      };
    }
  }, [setUnreadCount, incrementUnread]);

  return unreadCount;
}
