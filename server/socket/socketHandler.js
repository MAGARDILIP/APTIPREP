import { Server } from 'socket.io';
import { redis, isRedisAvailable } from '../config/redis.js';

let io;

export const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: [
        process.env.CLIENT_URL,
        'http://localhost:5173',
        'http://localhost:5174',
      ].filter(Boolean),
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Redis adapter for horizontal scaling (only if Redis available)
  if (isRedisAvailable()) {
    import('@socket.io/redis-adapter').then(({ createAdapter }) => {
      const pubClient = redis.duplicate();
      const subClient = redis.duplicate();
      io.adapter(createAdapter(pubClient, subClient));
      console.log('✅ Socket.io Redis adapter connected');
    }).catch(err => {
      console.warn('⚠️  Socket.io Redis adapter not available:', err.message);
    });
  }

  io.on('connection', (socket) => {
    console.log(`🔌 Socket connected: ${socket.id}`);

    // Store socket mapping in Redis
    socket.on('register-user', async (userId) => {
      socket.userId = userId;
      if (isRedisAvailable()) {
        await redis.set(`socket:${userId}`, socket.id, 'EX', 3600);
      }
    });

    // Join test room
    socket.on('join-test-room', async (testId) => {
      socket.join(`test:${testId}`);
      socket.testId = testId;

      if (isRedisAvailable()) {
        await redis.sadd(`test:${testId}:activeUsers`, socket.userId || socket.id);
        const count = await redis.scard(`test:${testId}:activeUsers`);
        io.to(`test:${testId}`).emit('active-user-count', count);
      }

      // Notify room
      socket.to(`test:${testId}`).emit('user-joined', {
        userId: socket.userId,
        socketId: socket.id,
      });
    });

    // Leave test room
    socket.on('leave-test-room', async (testId) => {
      socket.leave(`test:${testId}`);

      if (isRedisAvailable() && socket.userId) {
        await redis.srem(`test:${testId}:activeUsers`, socket.userId);
        const count = await redis.scard(`test:${testId}:activeUsers`);
        io.to(`test:${testId}`).emit('active-user-count', count);
      }
    });

    // Answer saved — triggers leaderboard recalculation
    socket.on('answer-saved', async (data) => {
      const { testId, userId, score, attempted } = data;

      if (isRedisAvailable()) {
        // Update sorted set for leaderboard
        await redis.zadd(`leaderboard:${testId}`, score, userId);

        // Get updated leaderboard (top 50)
        const ranked = await redis.zrevrange(
          `leaderboard:${testId}`, 0, 49, 'WITHSCORES'
        );

        // Format leaderboard data
        const leaderboard = [];
        for (let i = 0; i < ranked.length; i += 2) {
          leaderboard.push({
            userId: ranked[i],
            score: parseFloat(ranked[i + 1]),
            rank: Math.floor(i / 2) + 1,
          });
        }

        io.to(`test:${testId}`).emit('leaderboard-update', leaderboard);
      }
    });

    // Violation logged
    socket.on('violation-logged', (data) => {
      // Could store in Redis or forward to admin dashboard
      console.log(`⚠️  Violation: ${data.type} by ${socket.userId} in test ${data.testId}`);
    });

    // User submitted
    socket.on('user-submitted', async (data) => {
      const { testId, userName } = data;
      socket.to(`test:${testId}`).emit('user-submitted', { name: userName });

      if (isRedisAvailable()) {
        await redis.incr(`test:${testId}:submittedCount`);
      }
    });

    // Disconnect
    socket.on('disconnect', async () => {
      console.log(`🔌 Socket disconnected: ${socket.id}`);

      if (isRedisAvailable() && socket.userId) {
        await redis.del(`socket:${socket.userId}`);

        if (socket.testId) {
          await redis.srem(`test:${socket.testId}:activeUsers`, socket.userId);
          const count = await redis.scard(`test:${socket.testId}:activeUsers`);
          io.to(`test:${socket.testId}`).emit('active-user-count', count);
        }
      }
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
};

export default { initSocket, getIO };
