import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getSocket } from '../../socket/socket';
import useExamStore from '../../store/examStore';
import api from '../../utils/api';
import { getInitials } from '../../utils/formatters';

export default function Leaderboard({ testId }) {
  const [entries, setEntries] = useState([]);
  const [myRank, setMyRank] = useState(null);
  const [activeCount, setActiveCount] = useState(0);
  const prevEntriesRef = useRef([]);

  // Initial fetch
  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        const { data } = await api.get(`/attempts/test/${testId}/leaderboard`);
        setEntries(data.leaderboard || []);
        setMyRank(data.myRank);
      } catch {
        // Silently fail — leaderboard is optional
      }
    };
    fetchLeaderboard();
  }, [testId]);

  // Socket.io real-time updates
  useEffect(() => {
    const socket = getSocket();
    
    // Join the room for real-time updates
    if (testId) {
      socket.emit('join-test-room', testId);
    }

    const handleLeaderboardUpdate = (data) => {
      // Use function updater to avoid needing 'entries' in dependency array
      setEntries((prevEntries) => {
        prevEntriesRef.current = prevEntries;
        return data;
      });
    };

    const handleActiveCount = (count) => {
      setActiveCount(count);
    };

    socket.on('leaderboard-update', handleLeaderboardUpdate);
    socket.on('active-user-count', handleActiveCount);

    return () => {
      socket.off('leaderboard-update', handleLeaderboardUpdate);
      socket.off('active-user-count', handleActiveCount);
      if (testId) {
        socket.emit('leave-test-room', testId);
      }
    };
  }, [testId]);

  // Determine rank change animation direction
  const getRankChange = (userId) => {
    const prevEntry = prevEntriesRef.current.find((e) => e.userId === userId);
    const currEntry = entries.find((e) => e.userId === userId);
    if (!prevEntry || !currEntry) return 0;
    return prevEntry.rank - currEntry.rank; // positive = moved up
  };

  const currentUserId = useExamStore.getState().exam?.attemptId; // We'll use myRank instead

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-slate-700">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <svg className="w-4 h-4 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
            </svg>
            Leaderboard
          </h3>
          {activeCount > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs text-slate-400">{activeCount} online</span>
            </div>
          )}
        </div>
      </div>

      {/* Entries */}
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence>
          {entries.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500">
              No scores yet. Be the first!
            </div>
          ) : (
            entries.slice(0, 50).map((entry) => {
              const rankChange = getRankChange(entry.userId);
              const isMe = myRank && entry.rank === myRank.rank;
              const isTop3 = entry.rank <= 3;
              const medals = ['🥇', '🥈', '🥉'];

              return (
                <motion.div
                  key={entry.userId}
                  layout
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  className={`flex items-center gap-2.5 px-3 py-2 border-b border-slate-800/50 transition-colors ${
                    isMe ? 'bg-violet-500/10 border-l-2 border-l-violet-500' : ''
                  }`}
                >
                  {/* Rank */}
                  <div className="w-7 text-center flex-shrink-0">
                    {isTop3 ? (
                      <span className="text-lg">{medals[entry.rank - 1]}</span>
                    ) : (
                      <span className="text-xs font-bold text-slate-400">#{entry.rank}</span>
                    )}
                  </div>

                  {/* Avatar */}
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${
                    isMe ? 'bg-violet-500 text-white' : 'bg-slate-700 text-slate-300'
                  }`}>
                    {entry.avatar ? (
                      <img src={entry.avatar} alt="" className="w-full h-full rounded-full object-cover" />
                    ) : (
                      getInitials(entry.name)
                    )}
                  </div>

                  {/* Name */}
                  <div className="flex-1 min-w-0">
                    <span className={`text-xs font-medium truncate block ${
                      isMe ? 'text-violet-300' : 'text-slate-300'
                    }`}>
                      {entry.name} {isMe && '(You)'}
                    </span>
                  </div>

                  {/* Score */}
                  <span className="text-xs font-bold text-white flex-shrink-0">
                    {entry.score}
                  </span>

                  {/* Rank change indicator */}
                  {rankChange !== 0 && (
                    <motion.span
                      initial={{ scale: 1.5, opacity: 1 }}
                      animate={{ scale: 1, opacity: 0.6 }}
                      className={`text-[10px] flex-shrink-0 ${
                        rankChange > 0 ? 'text-green-400' : 'text-red-400'
                      }`}
                    >
                      {rankChange > 0 ? '▲' : '▼'}
                    </motion.span>
                  )}
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </div>

      {/* My Rank Footer (if not in top 50) */}
      {myRank && !entries.find((e) => e.rank === myRank.rank) && (
        <div className="p-2.5 border-t border-slate-700 bg-violet-500/10">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Your Rank</span>
            <div className="flex items-center gap-2">
              <span className="font-bold text-violet-400">#{myRank.rank}</span>
              <span className="text-slate-400">•</span>
              <span className="font-bold text-white">{myRank.score} pts</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
