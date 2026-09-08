import { io } from 'socket.io-client';
import tokenManager from './tokenManager';

let socket = null;

export const getSocket = () => {
  if (socket && socket.connected) {
    return socket;
  }

  const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
  const socketUrl = rawBaseUrl.replace(/\/api\/?$/, '').replace(/\/$/, '');
  const token = tokenManager.getToken() || localStorage.getItem('token');

  if (!socket) {
    socket = io(socketUrl, {
      auth: {
        token: token || '',
      },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socket.on('connect', () => {
      console.log('Socket connected:', socket.id);
    });

    socket.on('socket:connected', (data) => {
      console.log('Backend socket verified:', data);
    });

    socket.on('connect_error', (error) => {
      console.log('Socket connection error:', error.message);
    });
  } else if (!socket.connected) {
    socket.auth = { token: token || '' };
    socket.connect();
  }

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export default {
  getSocket,
  disconnectSocket,
};
