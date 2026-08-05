import { useState, useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { 
  User, 
  Bell, 
  Upload,
  Mail,
  BellRing,
  Lock,
  Shield,
  Eye,
  EyeOff,
  Check
} from 'lucide-react';
import api from '../utils/api';
import { setUser } from '../store/authSlice';
import { getInitials } from '../utils/formatters';

export default function ProfilePage() {
  const { user } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const fileRef = useRef(null);

  const [form, setForm] = useState({
    name: '',
    college: '',
    avatar: '',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [activeSection, setActiveSection] = useState('profile');

  // Change password state
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [changingPw, setChangingPw] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({ name: user.name || '', college: user.college || '', avatar: user.avatar || '' });
    }
  }, [user]);

  const handleSaveProfile = async () => {
    if (!form.name.trim()) return toast.error('Name is required');
    setSaving(true);
    try {
      const { data } = await api.put('/users/me', {
        name: form.name.trim(),
        college: form.college.trim(),
        avatar: form.avatar,
      });
      dispatch(setUser(data.user));
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      return toast.error('Please select an image file');
    }
    if (file.size > 2 * 1024 * 1024) {
      return toast.error('Image must be under 2MB');
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      // For now, convert to base64 (Cloudinary integration requires server endpoint)
      const reader = new FileReader();
      reader.onloadend = () => {
        setForm((f) => ({ ...f, avatar: reader.result }));
        setUploading(false);
      };
      reader.readAsDataURL(file);
    } catch {
      setUploading(false);
      toast.error('Upload failed');
    }
  };

  // Password strength checks
  const pwChecks = {
    length: pwForm.newPassword.length >= 8,
    uppercase: /[A-Z]/.test(pwForm.newPassword),
    lowercase: /[a-z]/.test(pwForm.newPassword),
    number: /\d/.test(pwForm.newPassword),
    match: pwForm.newPassword && pwForm.newPassword === pwForm.confirmPassword,
  };
  const allPwValid = Object.values(pwChecks).every(Boolean);

  const handleChangePassword = async () => {
    if (!pwForm.currentPassword) return toast.error('Enter your current password');
    if (!allPwValid) return toast.error('Please fix password requirements');

    setChangingPw(true);
    try {
      const { data } = await api.put('/users/me/change-password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      toast.success(data.message || 'Password changed successfully');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Password change failed');
    } finally {
      setChangingPw(false);
    }
  };

  const sections = [
    { key: 'profile', label: 'Profile', icon: <User className="w-5 h-5" /> },
    { key: 'notifications', label: 'Notifications', icon: <Bell className="w-5 h-5" /> },
    { key: 'security', label: 'Security', icon: <Shield className="w-5 h-5" /> },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold text-[rgb(var(--text-primary))] mb-6">Settings</h1>
      </motion.div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar */}
        <div className="md:w-56 flex-shrink-0">
          <nav className="space-y-1 bg-[rgb(var(--bg-secondary))] p-2 rounded-2xl border border-[rgb(var(--border-primary))]">
            {sections.map((sec) => (
              <button
                key={sec.key}
                onClick={() => setActiveSection(sec.key)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                  activeSection === sec.key
                    ? 'bg-violet-600 text-white shadow-md'
                    : 'text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-tertiary))]'
                }`}
              >
                {sec.icon}
                {sec.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1">
          <motion.div key={activeSection} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>

            {/* ── PROFILE ── */}
            {activeSection === 'profile' && (
              <div className="card p-6 border shadow-sm">
                <h2 className="text-xl font-bold text-[rgb(var(--text-primary))] mb-6 border-b pb-4" style={{ borderColor: 'rgb(var(--border-primary))' }}>Edit Profile</h2>

                {/* Avatar */}
                <div className="flex items-center gap-6 mb-8">
                  <div className="relative group">
                    <div className="w-24 h-24 rounded-2xl overflow-hidden flex items-center justify-center shadow-md bg-[rgb(var(--bg-secondary))]"
                      style={!form.avatar ? { background: 'linear-gradient(135deg, #7c3aed, #4f46e5)' } : {}}
                    >
                      {form.avatar ? (
                        <img src={form.avatar} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-white text-3xl font-bold tracking-wider">{getInitials(form.name)}</span>
                      )}
                    </div>
                    <button
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                      className="absolute inset-0 rounded-2xl bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm"
                    >
                      {uploading ? (
                        <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Upload className="w-6 h-6 text-white" />
                      )}
                    </button>
                    <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-[rgb(var(--text-primary))]">{user?.name || 'User'}</h3>
                    <p className="text-sm text-[rgb(var(--text-secondary))] mb-2">{user?.email}</p>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-400 uppercase tracking-wide">
                      {user?.role}
                    </span>
                  </div>
                </div>

                {/* Form Fields */}
                <div className="space-y-5">
                  <div>
                    <label className="label">Full Name</label>
                    <input
                      type="text"
                      className="input-field"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">College / Organization</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="e.g. MIT, Google"
                      value={form.college}
                      onChange={(e) => setForm({ ...form, college: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label">Email Address</label>
                    <input
                      type="email"
                      className="input-field opacity-60 bg-[rgb(var(--bg-tertiary))] cursor-not-allowed"
                      value={user?.email || ''}
                      disabled
                    />
                    <p className="text-xs font-medium text-[rgb(var(--text-tertiary))] mt-1.5 flex items-center gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-[rgb(var(--text-tertiary))] inline-block"></span> Email cannot be changed here
                    </p>
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                  <button onClick={handleSaveProfile} disabled={saving} className="btn-primary py-2.5 px-8 text-sm shadow-glow">
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            )}

            {/* ── NOTIFICATIONS ── */}
            {activeSection === 'notifications' && (
              <div className="card p-6 border shadow-sm">
                <h2 className="text-xl font-bold text-[rgb(var(--text-primary))] mb-2">Notification Preferences</h2>
                <p className="text-sm font-medium text-[rgb(var(--text-secondary))] mb-8 border-b pb-4" style={{ borderColor: 'rgb(var(--border-primary))' }}>These notifications are always enabled to keep you informed about important events.</p>

                <div className="space-y-4">
                  {/* Test Invitations — forced: email + in-app */}
                  <div className="p-5 rounded-xl border border-[rgb(var(--border-primary))] bg-[rgb(var(--bg-secondary))]/50">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-500/20 flex items-center justify-center flex-shrink-0">
                        <Mail className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm font-bold text-[rgb(var(--text-primary))]">Test Invitations</p>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-violet-100 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400">
                            <Lock className="w-2.5 h-2.5" /> Always On
                          </span>
                        </div>
                        <p className="text-xs text-[rgb(var(--text-tertiary))] mb-3">When someone invites you to a test</p>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                            <Mail className="w-3 h-3" /> Email
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20">
                            <BellRing className="w-3 h-3" /> In-App
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Results Available — forced: in-app only */}
                  <div className="p-5 rounded-xl border border-[rgb(var(--border-primary))] bg-[rgb(var(--bg-secondary))]/50">
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                        <BellRing className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm font-bold text-[rgb(var(--text-primary))]">Results Available</p>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-violet-100 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400">
                            <Lock className="w-2.5 h-2.5" /> Always On
                          </span>
                        </div>
                        <p className="text-xs text-[rgb(var(--text-tertiary))] mb-3">When test results are released by the creator</p>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20">
                            <BellRing className="w-3 h-3" /> In-App Only
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 p-3 rounded-lg bg-[rgb(var(--bg-tertiary))]">
                  <p className="text-xs text-[rgb(var(--text-tertiary))] text-center">
                    These notifications cannot be disabled to ensure you never miss important test events.
                  </p>
                </div>
              </div>
            )}

            {/* ── SECURITY / CHANGE PASSWORD ── */}
            {activeSection === 'security' && (
              <div className="card p-6 border shadow-sm">
                <h2 className="text-xl font-bold text-[rgb(var(--text-primary))] mb-2">Change Password</h2>
                <p className="text-sm font-medium text-[rgb(var(--text-secondary))] mb-8 border-b pb-4" style={{ borderColor: 'rgb(var(--border-primary))' }}>Update your password to keep your account secure.</p>

                <div className="space-y-5">
                  {/* Current Password */}
                  <div>
                    <label className="label">Current Password</label>
                    <div className="relative">
                      <input
                        type={showCurrent ? 'text' : 'password'}
                        className="input-field pr-11"
                        placeholder="Enter current password"
                        value={pwForm.currentPassword}
                        onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrent(!showCurrent)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[rgb(var(--text-tertiary))] hover:text-[rgb(var(--text-secondary))] transition-colors"
                      >
                        {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="label">New Password</label>
                    <div className="relative">
                      <input
                        type={showNew ? 'text' : 'password'}
                        className="input-field pr-11"
                        placeholder="Enter new password"
                        value={pwForm.newPassword}
                        onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew(!showNew)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[rgb(var(--text-tertiary))] hover:text-[rgb(var(--text-secondary))] transition-colors"
                      >
                        {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="label">Confirm New Password</label>
                    <div className="relative">
                      <input
                        type={showConfirm ? 'text' : 'password'}
                        className="input-field pr-11"
                        placeholder="Confirm new password"
                        value={pwForm.confirmPassword}
                        onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm(!showConfirm)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[rgb(var(--text-tertiary))] hover:text-[rgb(var(--text-secondary))] transition-colors"
                      >
                        {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Password Strength Checklist */}
                  {pwForm.newPassword && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="p-4 rounded-xl border border-[rgb(var(--border-primary))] bg-[rgb(var(--bg-secondary))]/50">
                      <p className="text-xs font-bold text-[rgb(var(--text-secondary))] mb-3 uppercase tracking-wider">Password Requirements</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { key: 'length', label: 'At least 8 characters' },
                          { key: 'uppercase', label: 'One uppercase letter' },
                          { key: 'lowercase', label: 'One lowercase letter' },
                          { key: 'number', label: 'One number' },
                          { key: 'match', label: 'Passwords match' },
                        ].map((rule) => (
                          <div key={rule.key} className="flex items-center gap-2">
                            <div className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                              pwChecks[rule.key]
                                ? 'bg-emerald-500 text-white'
                                : 'bg-[rgb(var(--bg-tertiary))] text-[rgb(var(--text-tertiary))]'
                            }`}>
                              <Check className="w-2.5 h-2.5" />
                            </div>
                            <span className={`text-xs font-medium transition-colors ${
                              pwChecks[rule.key]
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-[rgb(var(--text-tertiary))]'
                            }`}>
                              {rule.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </div>

                <div className="mt-8 pt-6 border-t" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                  <button
                    onClick={handleChangePassword}
                    disabled={changingPw || !allPwValid || !pwForm.currentPassword}
                    className="btn-primary py-2.5 px-8 text-sm shadow-glow disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {changingPw ? 'Changing...' : 'Change Password'}
                  </button>
                </div>
              </div>
            )}

          </motion.div>
        </div>
      </div>
    </div>
  );
}
