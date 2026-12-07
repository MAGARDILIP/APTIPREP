import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { registerUser, verifyEmailOtp, clearError } from '../store/authSlice';
import api from '../utils/api';

export default function Register() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLoading, error, pendingVerification, pendingEmail } = useSelector(state => state.auth);

  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [form, setForm] = useState({
    name: '', email: '', password: '', confirmPassword: '', college: '',
  });
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');
  const [resending, setResending] = useState(false);

  // If we arrive with pendingVerification already set (e.g. from login redirect), jump to OTP step
  useEffect(() => {
    if (pendingVerification && pendingEmail) {
      setForm(prev => ({ ...prev, email: pendingEmail }));
      setStep('otp');
    }
  }, [pendingVerification, pendingEmail]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (error) dispatch(clearError());
    if (localError) setLocalError('');
  };

  // Step 1: Submit registration form
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (form.password !== form.confirmPassword) {
      setLocalError('Passwords do not match');
      return;
    }

    if (form.password.length < 8) {
      setLocalError('Password must be at least 8 characters');
      return;
    }

    const result = await dispatch(registerUser({
      name: form.name,
      email: form.email,
      password: form.password,
      college: form.college,
    }));

    if (registerUser.fulfilled.match(result)) {
      setStep('otp');
      if (result.payload?.emailSent === false) {
        toast.error(result.payload.message || 'Failed to send OTP email.');
      } else {
        toast.success(result.payload?.message || 'OTP sent to your email!');
      }
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();

    if (otp.length !== 6) {
      setLocalError('OTP must be 6 digits');
      return;
    }

    const emailToVerify = pendingEmail || form.email;
    const result = await dispatch(verifyEmailOtp({ email: emailToVerify, otp }));

    if (verifyEmailOtp.fulfilled.match(result)) {
      toast.success('Email verified! Welcome to AptiPrep 🎉');
      navigate('/dashboard');
    }
  };

  // Resend OTP
  const handleResend = async () => {
    setResending(true);
    try {
      const emailToResend = pendingEmail || form.email;
      const { data } = await api.post('/auth/resend-email-otp', { email: emailToResend });
      toast.success(data.message || 'OTP resent!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to resend OTP');
    } finally {
      setResending(false);
    }
  };

  const displayError = localError || error;
  const displayEmail = pendingEmail || form.email;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-hero-pattern" />
      <div className="absolute top-1/3 right-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl animate-float" />
      <div className="absolute bottom-1/3 left-1/4 w-96 h-96 bg-pink-500/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '1.5s' }} />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative w-full max-w-md"
      >
        <div className="card glass p-8 rounded-2xl">
          {/* Header */}
          <div className="text-center mb-8">
            <Link to="/" className="inline-flex items-center gap-2 mb-6">
              <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-glow">
                <span className="text-white font-bold text-xl">A</span>
              </div>
            </Link>
            <h1 className="text-2xl font-bold text-[rgb(var(--text-primary))]">
              {step === 'form' ? 'Create Account' : 'Verify Your Email'}
            </h1>
            <p className="text-[rgb(var(--text-secondary))] mt-1">
              {step === 'form'
                ? 'Start your preparation journey'
                : `Enter the 6-digit code sent to ${displayEmail}`}
            </p>
          </div>

          {/* Progress Steps */}
          <div className="flex items-center justify-center gap-2 mb-6">
            {['Register', 'Verify'].map((label, i) => (
              <div key={label} className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                    (step === 'form' && i === 0) || step === 'otp'
                      ? 'gradient-primary text-white shadow-glow'
                      : 'bg-[rgb(var(--bg-tertiary))] text-[rgb(var(--text-tertiary))]'
                  }`}
                >
                  {step === 'otp' && i === 0 ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    i + 1
                  )}
                </div>
                {i < 1 && (
                  <div
                    className={`w-8 h-0.5 rounded transition-all duration-300 ${
                      step === 'otp' ? 'bg-violet-500' : 'bg-[rgb(var(--border-primary))]'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Error */}
          {displayError && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20"
            >
              <p className="text-sm text-red-600 dark:text-red-400">{displayError}</p>
            </motion.div>
          )}

          <AnimatePresence mode="wait">
            {/* Step 1: Registration Form */}
            {step === 'form' && (
              <motion.form
                key="form"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                onSubmit={handleSubmit}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Full Name</label>
                  <input
                    type="text"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="John Doe"
                    required
                    className="input-field"
                    autoComplete="name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Email</label>
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    required
                    className="input-field"
                    autoComplete="email"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">College / Institution</label>
                  <input
                    type="text"
                    name="college"
                    value={form.college}
                    onChange={handleChange}
                    placeholder="e.g. IIT Delhi"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      value={form.password}
                      onChange={handleChange}
                      placeholder="Min 8 chars, uppercase, lowercase, number"
                      required
                      minLength={8}
                      className="input-field pr-10"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[rgb(var(--text-tertiary))] hover:text-[rgb(var(--text-secondary))]"
                    >
                      {showPassword ? (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                      ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Confirm Password</label>
                  <input
                    type="password"
                    name="confirmPassword"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    placeholder="Re-enter your password"
                    required
                    className="input-field"
                    autoComplete="new-password"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-primary w-full py-3 text-center flex items-center justify-center gap-2 disabled:opacity-70 mt-2"
                >
                  {isLoading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Sending OTP...
                    </>
                  ) : (
                    'Create Account'
                  )}
                </button>
              </motion.form>
            )}

            {/* Step 2: OTP Verification */}
            {step === 'otp' && (
              <motion.form
                key="otp"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                onSubmit={handleVerifyOtp}
                className="space-y-5"
              >
                <div>
                  <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">
                    6-Digit OTP
                  </label>
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setOtp(val);
                      if (error) dispatch(clearError());
                      if (localError) setLocalError('');
                    }}
                    placeholder="000000"
                    required
                    maxLength={6}
                    className="input-field text-center text-2xl tracking-[0.5em] font-mono font-bold"
                    autoFocus
                  />
                  <p className="text-xs text-[rgb(var(--text-tertiary))] mt-2">
                    Sent to <span className="font-medium text-[rgb(var(--text-secondary))]">{displayEmail}</span>
                    {' · '}
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={resending}
                      className="text-violet-500 hover:text-violet-600 font-medium disabled:opacity-50"
                    >
                      {resending ? 'Resending...' : 'Resend'}
                    </button>
                  </p>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setStep('form')}
                    className="flex-1 py-3 rounded-xl border border-[rgb(var(--border-primary))] text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-secondary))] transition-colors font-medium"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading || otp.length !== 6}
                    className="flex-[2] btn-primary py-3 text-center flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isLoading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Verifying...
                      </>
                    ) : (
                      'Verify & Continue'
                    )}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Footer */}
          <p className="text-center text-sm text-[rgb(var(--text-secondary))] mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-violet-500 hover:text-violet-600 font-semibold">
              Sign in
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
