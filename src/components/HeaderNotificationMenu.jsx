import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiBell, FiFileText, FiAlertCircle, FiCheckCircle, FiExternalLink, FiRefreshCw } from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import { notificationAPI } from '../api/notification.api';
import { getSocket } from '../utils/socketClient';

export default function HeaderNotificationMenu({ user }) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();

  const userId = user?._id || user?.id || user?.email;

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await notificationAPI.getNotifications({ limit: 20 });
      if (res?.success) {
        const list = (res.notifications || []).map((n) => ({
          id: n._id || n.id,
          title: n.title || 'Notification',
          message: n.body || n.message || '',
          time: n.createdAt
            ? new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : 'Recent',
          type: n.type || 'info',
          link: n.metadata?.link || n.link || null,
          read: Boolean(n.isRead ?? n.read),
          raw: n,
        }));
        setNotifications(list);
        if (typeof res.unreadCount === 'number') {
          setUnreadCount(res.unreadCount);
        } else {
          setUnreadCount(list.filter((item) => !item.read).length);
        }
      }
    } catch (err) {
      console.error('Failed to fetch notifications from backend:', err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  // Fetch initial notifications & unread count on login / page refresh
  useEffect(() => {
    if (userId) {
      fetchNotifications();
    }
  }, [userId, fetchNotifications]);

  // Setup Socket.io real-time listener for incoming backend notifications
  useEffect(() => {
    if (!userId) return;

    const socket = getSocket();

    const handleNewNotification = (notification) => {
      console.log('New real-time notification received:', notification);

      const newNotif = {
        id: notification._id || notification.id || `notif-${Date.now()}`,
        title: notification.title || 'New Notification',
        message: notification.body || notification.message || '',
        time: notification.createdAt
          ? new Date(notification.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : 'Just now',
        type: notification.type || 'info',
        link: notification.metadata?.link || notification.link || null,
        read: Boolean(notification.isRead ?? notification.read),
        raw: notification,
      };

      setNotifications((prev) => [newNotif, ...prev.filter((item) => item.id !== newNotif.id)]);
      setUnreadCount((prev) => prev + 1);

      // Trigger interactive toast alert
      toast.custom(
        (t) => (
          <div
            onClick={() => {
              toast.dismiss(t.id);
              if (newNotif.link) navigate(newNotif.link);
            }}
            className={`${
              t.visible ? 'animate-enter' : 'animate-leave'
            } max-w-md w-full bg-white dark:bg-gray-800 shadow-2xl rounded-2xl pointer-events-auto flex p-4 border border-emerald-500/40 cursor-pointer transition-all hover:scale-[1.02]`}
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <FiBell className="w-4 h-4 text-emerald-500 shrink-0" />
                <p className="text-xs font-black text-gray-900 dark:text-white truncate">
                  {newNotif.title}
                </p>
              </div>
              <p className="mt-1 text-xs text-gray-600 dark:text-gray-300 line-clamp-2">
                {newNotif.message}
              </p>
            </div>
          </div>
        ),
        { duration: 5000 }
      );
    };

    socket.on('notification:new', handleNewNotification);

    return () => {
      socket.off('notification:new', handleNewNotification);
    };
  }, [userId, navigate]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    try {
      await notificationAPI.markAllAsRead();
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err);
    }
  };

  const handleNotificationClick = async (notif) => {
    if (!notif.read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      try {
        if (notif.id && !String(notif.id).startsWith('notif-')) {
          await notificationAPI.markAsRead(notif.id);
        }
      } catch (err) {
        console.error('Failed to mark notification as read:', err);
      }
    }
    setIsOpen(false);
    if (notif.link) {
      navigate(notif.link);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      {/* Bell Button */}
      <button
        onClick={() => {
          setIsOpen((prev) => {
            const nextState = !prev;
            if (nextState) fetchNotifications();
            return nextState;
          });
        }}
        className="relative p-2.5 rounded-xl bg-[var(--bg-tertiary)] hover:bg-[var(--border-primary)] transition-all duration-300 border border-[var(--border-primary)] shadow-sm text-[var(--text-primary)] focus:outline-none"
        title="Notifications"
      >
        <FiBell className="w-5 h-5 text-[var(--text-primary)]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-md animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Notification Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-3 w-80 sm:w-96 rounded-2xl bg-[var(--bg-secondary)] border border-black/10 shadow-2xl z-[100] overflow-hidden animate-fadeIn">
          {/* Header */}
          <div className="p-4 border-b border-black/10 flex items-center justify-between bg-black/5">
            <div className="flex items-center gap-2">
              <FiBell className="w-4 h-4 text-emerald-500" />
              <h3 className="text-xs font-black uppercase tracking-wider text-[var(--text-primary)]">Notifications</h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={fetchNotifications}
                disabled={loading}
                className="p-1 rounded-lg hover:bg-black/10 text-gray-400 hover:text-gray-600 transition-colors"
                title="Refresh"
              >
                <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-[10px] font-bold text-blue-500 hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-black/5 text-xs">
            {loading && notifications.length === 0 ? (
              <div className="p-6 text-center text-gray-400">
                <FiRefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                <p className="text-xs font-medium">Checking notifications…</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-gray-400">
                <FiCheckCircle className="w-6 h-6 mx-auto mb-2 text-emerald-500" />
                <p className="text-xs font-medium">No new notifications</p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-3.5 cursor-pointer transition-colors flex items-start gap-3 ${
                    notif.read ? 'opacity-60 hover:bg-black/5' : 'bg-blue-50/20 dark:bg-gray-800/40 hover:bg-blue-50/40'
                  }`}
                >
                  <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                    notif.type === 'warning'
                      ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                      : notif.type === 'success'
                      ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                      : 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                  }`}>
                    {notif.type === 'warning' ? <FiAlertCircle className="w-4 h-4" /> : <FiFileText className="w-4 h-4" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--text-primary)] truncate">{notif.title}</span>
                      <span className="text-[10px] font-mono text-gray-400 shrink-0">{notif.time}</span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">{notif.message}</p>
                  </div>

                  <FiExternalLink className="w-3.5 h-3.5 text-gray-400 shrink-0 self-center" />
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
