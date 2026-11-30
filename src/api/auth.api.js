import axiosInstance from './axiosInstance';

/**
 * auth.api.js
 * -----------------------------------------------------------------------
 * API endpoints for authentication (login, signup, password resets).
 * -----------------------------------------------------------------------
 */

export const authAPI = {
  signup: async (userData) => {
    const response = await axiosInstance.post('/api/auth/signup', userData);
    return response.data;
  },

  login: async (credentials) => {
    // Add timestamp to force fresh request and bypass any browser/network caching
    const response = await axiosInstance.post(`/api/auth/login?_t=${Date.now()}`, credentials);
    return response.data;
  },

  logout: async () => {
    const response = await axiosInstance.post('/api/auth/logout');
    return response.data;
  },

  getUserById: async (userId) => {
    const response = await axiosInstance.get(`/api/users/${userId}`);
    return response.data;
  },

  forgotPassword: async (email) => {
    const response = await axiosInstance.post('/api/auth/forgot-password', { email });
    return response.data;
  },

  resetPassword: async (token, passwordData) => {
    const response = await axiosInstance.post(`/api/auth/reset-password/${token}`, passwordData);
    return response.data;
  },

  verifyLoginOtp: async ({ challengeToken, otp }) => {
    const response = await axiosInstance.post('/api/auth/verify-login-otp', {
      challengeToken,
      otp,
    });
    return response.data;
  },

  resendLoginOtp: async (challengeToken) => {
    const response = await axiosInstance.post('/api/auth/resend-login-otp', {
      challengeToken,
    });
    return response.data;
  },
};

export default authAPI;