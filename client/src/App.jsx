import { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import { refreshAccessToken } from './store/authSlice';
import useTheme from './hooks/useTheme';
import { Search } from 'lucide-react';
import { connectSocket, disconnectSocket } from './socket/socket';

// Layout
import Navbar from './components/common/Navbar';
import ProtectedRoute from './components/common/ProtectedRoute';
import ErrorBoundary from './components/common/ErrorBoundary';

// Eagerly loaded (lightweight, used on every session)
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import MyTests from './pages/MyTests';
import TestDashboard from './pages/TestDashboard';
import CreateTest from './pages/CreateTest';
import Dashboard from './pages/Dashboard';

// Lazy loaded (heavy pages — code-split for smaller initial bundle)
const QuestionBank = lazy(() => import('./pages/QuestionBank'));
const ExamPage = lazy(() => import('./pages/ExamPage'));
const PracticePage = lazy(() => import('./pages/PracticePage'));
const WaitingRoom = lazy(() => import('./pages/WaitingRoom'));
const ResultPage = lazy(() => import('./pages/ResultPage'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const JoinTest = lazy(() => import('./pages/JoinTest'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));

// Full-page loading spinner for Suspense
function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin mx-auto" />
        <p className="text-[rgb(var(--text-tertiary))] mt-4 text-sm">Loading...</p>
      </div>
    </div>
  );
}

function AppContent() {
  const dispatch = useDispatch();
  const { accessToken, isAuthenticated, user } = useSelector(state => state.auth);
  const location = useLocation();

  // Manage global socket connection
  useEffect(() => {
    if (isAuthenticated && user?._id) {
      connectSocket(user._id);
    } else if (!isAuthenticated) {
      disconnectSocket();
    }
    
    // Cleanup on unmount
    return () => {
      disconnectSocket();
    };
  }, [isAuthenticated, user?._id]);

  // Initialize theme
  useTheme();

  // Try to restore session on mount
  useEffect(() => {
    const storedToken = localStorage.getItem('accessToken');
    if (storedToken) {
      dispatch(refreshAccessToken());
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Hide navbar on exam, practice, and waiting room pages
  const hideNavbar = location.pathname.startsWith('/exam/')
    || location.pathname.startsWith('/practice/')
    || location.pathname.startsWith('/waiting/');

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'rgb(var(--bg-primary))' }}>
      {!hideNavbar && <Navbar />}

      <main className={hideNavbar ? '' : 'flex-1'}>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />

            {/* Protected Routes */}
            <Route path="/dashboard" element={
              <ProtectedRoute><Dashboard /></ProtectedRoute>
            } />

            <Route path="/question-bank" element={
              <ProtectedRoute><QuestionBank /></ProtectedRoute>
            } />

            <Route path="/test/:id/dashboard" element={
              <ProtectedRoute>
                <TestDashboard />
              </ProtectedRoute>
            } />
            <Route path="/create-test" element={
              <ProtectedRoute><CreateTest /></ProtectedRoute>
            } />
            <Route path="/edit-test/:id" element={
              <ProtectedRoute><CreateTest /></ProtectedRoute>
            } />
            <Route path="/my-tests" element={
              <ProtectedRoute><MyTests /></ProtectedRoute>
            } />
            <Route path="/profile" element={
              <ProtectedRoute><ProfilePage /></ProtectedRoute>
            } />
            <Route path="/notifications" element={
              <ProtectedRoute><NotificationsPage /></ProtectedRoute>
            } />

            {/* Join by Invite Code */}
            <Route path="/join/:code" element={
              <ProtectedRoute><JoinTest /></ProtectedRoute>
            } />

            {/* Exam Routes */}
            <Route path="/exam/:testId" element={
              <ProtectedRoute><ExamPage /></ProtectedRoute>
            } />
            <Route path="/practice/:testId" element={
              <ProtectedRoute><PracticePage /></ProtectedRoute>
            } />
            <Route path="/waiting/:testId" element={
              <ProtectedRoute><WaitingRoom /></ProtectedRoute>
            } />
            <Route path="/result/:attemptId" element={
              <ProtectedRoute><ResultPage /></ProtectedRoute>
            } />

            {/* Admin */}
            <Route path="/admin" element={
              <ProtectedRoute adminOnly>
                <AdminDashboard />
              </ProtectedRoute>
            } />

            {/* 404 */}
            <Route path="*" element={
              <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
                <Search className="w-16 h-16 text-[rgb(var(--text-tertiary))] opacity-20" />
                <h1 className="text-2xl font-bold text-[rgb(var(--text-primary))]">Page Not Found</h1>
                <p className="text-[rgb(var(--text-secondary))]">The page you're looking for doesn't exist.</p>
              </div>
            } />
          </Routes>
        </Suspense>
      </main>

      {/* Toast notifications */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: 'rgb(var(--bg-card))',
            color: 'rgb(var(--text-primary))',
            borderRadius: '12px',
            border: '1px solid rgb(var(--border-primary))',
            boxShadow: 'var(--shadow-lg)',
          },
          success: {
            iconTheme: { primary: '#22c55e', secondary: '#fff' },
          },
          error: {
            iconTheme: { primary: '#ef4444', secondary: '#fff' },
          },
        }}
      />
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <AppContent />
      </Router>
    </ErrorBoundary>
  );
}

export default App;
