import axiosInstance from './axiosInstance';

/**
 * notification.api.js
 * -----------------------------------------------------------------------
 * API endpoints for notifications (fetch notifications, unread count, mark read).
 * -----------------------------------------------------------------------
 */

export const notificationAPI = {
  getNotifications: async (params = {}) => {
    const response = await axiosInstance.get('/api/notifications', { params });
    return response.data;
  },

  getUnreadCount: async () => {
    const response = await axiosInstance.get('/api/notifications/unread-count');
    return response.data;
  },

  markAsRead: async (notificationId) => {
    const response = await axiosInstance.patch(`/api/notifications/${notificationId}/read`);
    return response.data;
  },

  markAllAsRead: async () => {
    const response = await axiosInstance.patch('/api/notifications/read-all');
    return response.data;
  },
};

export default notificationAPI;
