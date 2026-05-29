import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

let socket = null;

export const getSocket = () => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      withCredentials: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
};

export const connectSocket = (userId) => {
  const s = getSocket();

  if (!s.connected) {
    s.connect();
  }

  s.on('connect', () => {
    console.log('🔌 Socket connected:', s.id);
    if (userId) {
      s.emit('register-user', userId);
    }
  });

  s.on('disconnect', (reason) => {
    console.log('🔌 Socket disconnected:', reason);
  });

  s.on('connect_error', (err) => {
    console.warn('🔌 Socket connection error:', err.message);
  });

  return s;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export default getSocket;
