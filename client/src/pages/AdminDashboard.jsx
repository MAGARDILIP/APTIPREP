import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { 
  BarChart2, Users, FileText, Megaphone, TrendingUp,
  ShieldAlert, CheckCircle, XCircle, ChevronLeft, ChevronRight,
  Plus, Edit3, Trash2, ChevronDown, ChevronUp, X, Save
} from 'lucide-react';
import api from '../utils/api';
import { formatDate, timeAgo, getInitials } from '../utils/formatters';

const tabs = [
  { key: 'overview', label: 'Overview', icon: <BarChart2 className="w-4 h-4" /> },
  { key: 'users', label: 'Users', icon: <Users className="w-4 h-4" /> },
  { key: 'categories', label: 'Categories', icon: <FileText className="w-4 h-4" /> },
  { key: 'broadcast', label: 'Broadcast', icon: <Megaphone className="w-4 h-4" /> },
];

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [userPage, setUserPage] = useState(1);
  const [userPagination, setUserPagination] = useState(null);
  const [broadcastForm, setBroadcastForm] = useState({ title: '', message: '' });

  // Category CRUD state
  const [showCatModal, setShowCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState({ name: '', icon: '📚', description: '' });
  const [expandedCat, setExpandedCat] = useState(null);

  // Subcategory CRUD state
  const [showSubModal, setShowSubModal] = useState(false);
  const [editingSub, setEditingSub] = useState(null);
  const [subForm, setSubForm] = useState({ name: '', description: '' });
  const [subParentId, setSubParentId] = useState(null);

  // Fetch stats
  useEffect(() => {
    const fetchStats = async () => {
      try {
        const { data } = await api.get('/admin/stats');
        setStats(data);
      } catch (err) {
        toast.error('Failed to load stats');
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  // Fetch users
  useEffect(() => {
    if (activeTab !== 'users') return;
    const fetchUsers = async () => {
      try {
        const { data } = await api.get(`/admin/users?page=${userPage}&limit=15&search=${userSearch}`);
        setUsers(data.users);
        setUserPagination(data.pagination);
      } catch { }
    };
    fetchUsers();
  }, [activeTab, userPage, userSearch]);

  // Fetch categories
  const fetchCategories = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/categories');
      setCategories(data.categories);
    } catch { }
  }, []);

  useEffect(() => {
    if (activeTab === 'categories') fetchCategories();
  }, [activeTab, fetchCategories]);

  const handleToggleRole = async (userId, currentRole) => {
    const newRole = currentRole === 'admin' ? 'student' : 'admin';
    try {
      await api.put(`/admin/users/${userId}`, { role: newRole });
      setUsers((prev) => prev.map((u) => u._id === userId ? { ...u, role: newRole } : u));
      toast.success(`Role changed to ${newRole}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    }
  };

  const handleToggleActive = async (userId, isActive) => {
    try {
      await api.put(`/admin/users/${userId}`, { isActive: !isActive });
      setUsers((prev) => prev.map((u) => u._id === userId ? { ...u, isActive: !isActive } : u));
      toast.success(isActive ? 'User deactivated' : 'User activated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    }
  };

  const handleToggleCategoryActive = async (categoryId, isActive) => {
    try {
      await api.put(`/categories/${categoryId}`, { isActive: !isActive });
      setCategories((prev) => prev.map((c) => c._id === categoryId ? { ...c, isActive: !isActive } : c));
      toast.success(isActive ? 'Category archived' : 'Category unarchived');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    }
  };

  // Category CRUD
  const openCreateCat = () => { setCatForm({ name: '', icon: '📚', description: '' }); setEditingCat(null); setShowCatModal(true); };
  const openEditCat = (cat) => { setCatForm({ name: cat.name, icon: cat.icon || '📚', description: cat.description || '' }); setEditingCat(cat._id); setShowCatModal(true); };
  
  const handleSaveCat = async (e) => {
    e.preventDefault();
    if (!catForm.name.trim()) return toast.error('Category name is required');
    try {
      if (editingCat) {
        await api.put(`/categories/${editingCat}`, catForm);
        toast.success('Category updated');
      } else {
        await api.post('/categories', catForm);
        toast.success('Category created');
      }
      setShowCatModal(false);
      fetchCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save');
    }
  };

  // Subcategory CRUD
  const openCreateSub = (catId) => { setSubForm({ name: '', description: '' }); setEditingSub(null); setSubParentId(catId); setShowSubModal(true); };
  const openEditSub = (sub) => { setSubForm({ name: sub.name, description: sub.description || '' }); setEditingSub(sub._id); setSubParentId(sub.categoryId); setShowSubModal(true); };

  const handleSaveSub = async (e) => {
    e.preventDefault();
    if (!subForm.name.trim()) return toast.error('Subcategory name is required');
    try {
      if (editingSub) {
        await api.put(`/categories/subcategories/${editingSub}`, subForm);
        toast.success('Subcategory updated');
      } else {
        await api.post('/categories/subcategories', { ...subForm, categoryId: subParentId });
        toast.success('Subcategory created');
      }
      setShowSubModal(false);
      fetchCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save');
    }
  };

  const handleDeleteSub = async (subId) => {
    if (!confirm('Delete this subcategory?')) return;
    try {
      await api.delete(`/categories/subcategories/${subId}`);
      toast.success('Subcategory deleted');
      fetchCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete');
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastForm.title.trim() || !broadcastForm.message.trim()) {
      return toast.error('Title and message are required');
    }
    try {
      const { data } = await api.post('/admin/broadcast', broadcastForm);
      toast.success(data.message);
      setBroadcastForm({ title: '', message: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Broadcast failed');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
      </div>
    );
  }

  const s = stats?.stats;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold text-[rgb(var(--text-primary))] mb-1">Admin Dashboard</h1>
        <p className="text-sm text-[rgb(var(--text-tertiary))] mb-6">Platform management & analytics</p>
      </motion.div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 mb-6 p-1 rounded-xl" style={{ backgroundColor: 'rgb(var(--bg-secondary))' }}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
              activeTab === tab.key
                ? 'bg-violet-600 text-white shadow-md'
                : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
            }`}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {/* ── OVERVIEW ── */}
        {activeTab === 'overview' && s && (
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Users', value: s.users.total, sub: `${s.users.recentSignups} this week`, color: 'violet', icon: <Users className="w-6 h-6 text-violet-500" /> },
                { label: 'Completed Tests', value: s.attempts.total, sub: `${s.attempts.recent} this week`, color: 'blue', icon: <FileText className="w-6 h-6 text-blue-500" /> },
              ].map((stat) => (
                <div key={stat.label} className="card p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div className={`p-2 rounded-lg bg-${stat.color}-50 dark:bg-${stat.color}-500/10`}>
                      {stat.icon}
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full bg-${stat.color}-100 dark:bg-${stat.color}-500/15 text-${stat.color}-600 dark:text-${stat.color}-400`}>
                      {stat.sub}
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-[rgb(var(--text-primary))]">{stat.value?.toLocaleString()}</p>
                  <p className="text-xs font-medium text-[rgb(var(--text-tertiary))] mt-1 uppercase tracking-wide">{stat.label}</p>
                </div>
              ))}
            </div>

            {/* Top Categories */}
            {stats?.topCategories?.length > 0 && (
              <div className="card p-5 border shadow-sm">
                <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))] mb-5 flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-violet-500" />
                  Top Categories
                </h3>
                <div className="space-y-4">
                  {stats.topCategories.map((cat, i) => (
                    <div key={i} className="flex items-center gap-4">
                      <span className="text-sm border text-[rgb(var(--text-secondary))] w-8 h-8 rounded-full flex items-center justify-center font-bold bg-[rgb(var(--bg-secondary))]">{i + 1}</span>
                      <span className="text-sm font-medium text-[rgb(var(--text-primary))] w-32 truncate">{cat.name}</span>
                      <div className="flex-1 h-2 rounded-full" style={{ backgroundColor: 'rgb(var(--bg-tertiary))' }}>
                        <div
                          className="h-full rounded-full bg-violet-500 transition-all"
                          style={{ width: `${Math.min(100, (cat.count / (stats.topCategories[0]?.count || 1)) * 100)}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-[rgb(var(--text-secondary))] w-14 text-right bg-[rgb(var(--bg-secondary))] px-2 py-1 rounded-md">{cat.count} tests</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Daily Signups */}
            {stats?.dailySignups?.length > 0 && (
              <div className="card p-5 border shadow-sm">
                <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))] mb-6 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-violet-500" />
                  Daily Signups (Last 14 Days)
                </h3>
                <div className="flex items-end gap-1.5 h-32">
                  {stats.dailySignups.map((day, i) => {
                    const maxCount = Math.max(...stats.dailySignups.map((d) => d.count));
                    const height = maxCount > 0 ? (day.count / maxCount) * 100 : 0;
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
                        <span className="text-[10px] text-[rgb(var(--text-tertiary))] opacity-0 group-hover:opacity-100 transition-opacity font-medium bg-[rgb(var(--bg-secondary))] px-1.5 py-0.5 rounded">{day.count}</span>
                        <div
                          className="w-full rounded-t-sm bg-violet-500/80 hover:bg-violet-600 transition-all cursor-pointer"
                          style={{ height: `${Math.max(4, height)}%` }}
                        />
                        <span className="text-[9px] text-[rgb(var(--text-tertiary))] truncate w-full text-center mt-1">
                          {day._id.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── USERS ── */}
        {activeTab === 'users' && (
          <div>
            <div className="mb-4">
              <input
                type="text"
                className="input-field py-2 text-sm"
                placeholder="Search users by name or email..."
                value={userSearch}
                onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }}
              />
            </div>

            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-[rgb(var(--bg-secondary))]" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                    <th className="text-left p-3.5 text-xs font-semibold text-[rgb(var(--text-primary))] uppercase tracking-wider">User</th>
                    <th className="text-left p-3.5 text-xs font-semibold text-[rgb(var(--text-primary))] uppercase tracking-wider hidden md:table-cell">Email</th>
                    <th className="text-center p-3.5 text-xs font-semibold text-[rgb(var(--text-primary))] uppercase tracking-wider">Role</th>
                    <th className="text-center p-3.5 text-xs font-semibold text-[rgb(var(--text-primary))] uppercase tracking-wider hidden sm:table-cell">Tests</th>
                    <th className="text-center p-3.5 text-xs font-semibold text-[rgb(var(--text-primary))] uppercase tracking-wider hidden md:table-cell">Joined</th>
                    <th className="text-center p-3.5 text-xs font-semibold text-[rgb(var(--text-primary))] uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id} className={`border-b transition-colors hover:bg-[rgb(var(--bg-secondary))] ${!u.isActive ? 'opacity-50' : ''}`} style={{ borderColor: 'rgb(var(--border-primary))' }}>
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full gradient-accent flex items-center justify-center text-white text-xs font-bold shadow-sm">
                            {getInitials(u.name)}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-medium text-[rgb(var(--text-primary))] flex items-center gap-2">
                              {u.name}
                              {!u.isEmailVerified && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-sm font-semibold bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400 uppercase tracking-wider">
                                  Unverified
                                </span>
                              )}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-[rgb(var(--text-secondary))] hidden md:table-cell">{u.email}</td>
                      <td className="p-3 text-center">
                        <span className={`text-xs px-2.5 py-1 rounded-md font-medium ${
                          u.role === 'admin' ? 'bg-violet-100 dark:bg-violet-500/15 text-violet-700 dark:text-violet-400' : 'bg-slate-100 dark:bg-slate-500/15 text-slate-600 dark:text-slate-400'
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="p-3 text-center font-medium text-[rgb(var(--text-secondary))] hidden sm:table-cell">{u.attemptCount || 0}</td>
                      <td className="p-3 text-center text-[rgb(var(--text-tertiary))] text-xs hidden md:table-cell">{timeAgo(u.createdAt)}</td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleToggleRole(u._id, u.role)}
                            title={u.role === 'admin' ? 'Demote to Student' : 'Promote to Admin'}
                            className="p-1.5 rounded-md hover:bg-violet-500/10 text-[rgb(var(--text-secondary))] hover:text-violet-600 transition-colors"
                          >
                            <ShieldAlert className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleToggleActive(u._id, u.isActive)}
                            title={u.isActive ? 'Deactivate' : 'Activate'}
                            className={`p-1.5 rounded-md transition-colors ${
                              u.isActive 
                                ? 'hover:bg-red-500/10 text-[rgb(var(--text-secondary))] hover:text-red-500'
                                : 'hover:bg-green-500/10 text-[rgb(var(--text-secondary))] hover:text-green-500'
                            }`}
                          >
                            {u.isActive ? <XCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {users.length === 0 && (
                <div className="py-12 flex flex-col items-center justify-center text-[rgb(var(--text-tertiary))]">
                  <Users className="w-12 h-12 mb-3 opacity-20" />
                  <p className="text-sm font-medium">No users found</p>
                </div>
              )}
            </div>

            {/* Pagination */}
            {userPagination && userPagination.pages > 1 && (
              <div className="flex items-center justify-center gap-3 mt-6">
                <button
                  onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                  disabled={userPage === 1}
                  className="p-2 rounded-lg bg-[rgb(var(--bg-secondary))] text-[rgb(var(--text-secondary))] disabled:opacity-50 hover:bg-[rgb(var(--border-primary))] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold text-[rgb(var(--text-secondary))] bg-[rgb(var(--bg-secondary))] px-3 py-1.5 rounded-md">
                  Page {userPage} of {userPagination.pages}
                </span>
                <button
                  onClick={() => setUserPage((p) => Math.min(userPagination.pages, p + 1))}
                  disabled={userPage === userPagination.pages}
                  className="p-2 rounded-lg bg-[rgb(var(--bg-secondary))] text-[rgb(var(--text-secondary))] disabled:opacity-50 hover:bg-[rgb(var(--border-primary))] transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── CATEGORIES ── */}
        {activeTab === 'categories' && (
          <div>
            {/* Header: search + create */}
            <div className="flex items-center gap-3 mb-4">
              <input
                type="text"
                className="input-field py-2 text-sm flex-1"
                placeholder="Search categories..."
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
              />
              <button onClick={openCreateCat} className="btn-primary py-2 px-4 text-sm flex items-center gap-1.5 whitespace-nowrap">
                <Plus className="w-4 h-4" /> New Category
              </button>
            </div>

            {/* Category list */}
            <div className="space-y-3">
              {categories.filter(c => c.name.toLowerCase().includes(categorySearch.toLowerCase())).map((c) => (
                <div key={c._id} className={`card overflow-hidden transition-colors ${!c.isActive ? 'opacity-50 grayscale' : 'hover:border-violet-500/30'}`}>
                  {/* Category row */}
                  <div className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer" onClick={() => setExpandedCat(expandedCat === c._id ? null : c._id)}>
                      <span className="text-xl">{c.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))] truncate">{c.name}</h3>
                          {!c.isActive && (
                            <span className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wide bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400">Archived</span>
                          )}
                        </div>
                        <p className="text-xs text-[rgb(var(--text-tertiary))]">
                          <span className="font-medium text-[rgb(var(--text-secondary))]">{c.subcategories?.length || 0}</span> subcategories · <span className="font-medium text-[rgb(var(--text-secondary))]">{c.testCount || 0}</span> tests
                        </p>
                      </div>
                      {expandedCat === c._id ? <ChevronUp className="w-4 h-4 text-[rgb(var(--text-tertiary))]" /> : <ChevronDown className="w-4 h-4 text-[rgb(var(--text-tertiary))]" />}
                    </div>
                    <div className="flex items-center gap-1.5 ml-3">
                      <button onClick={() => openEditCat(c)} title="Edit" className="p-1.5 rounded-md hover:bg-violet-500/10 text-[rgb(var(--text-secondary))] hover:text-violet-600 transition-colors">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleToggleCategoryActive(c._id, c.isActive)}
                        className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                          c.isActive
                            ? 'bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/20'
                            : 'bg-green-50 text-green-600 hover:bg-green-100 dark:bg-green-500/10 dark:hover:bg-green-500/20'
                        }`}
                      >
                        {c.isActive ? 'Archive' : 'Unarchive'}
                      </button>
                    </div>
                  </div>

                  {/* Expanded subcategories */}
                  <AnimatePresence>
                    {expandedCat === c._id && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}>
                        <div className="border-t px-4 pb-4 pt-3" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                          <div className="flex items-center justify-between mb-3">
                            <p className="text-xs font-semibold text-[rgb(var(--text-secondary))] uppercase tracking-wide">Subcategories</p>
                            <button onClick={() => openCreateSub(c._id)} className="text-xs flex items-center gap-1 text-violet-500 hover:text-violet-600 font-medium">
                              <Plus className="w-3 h-3" /> Add
                            </button>
                          </div>
                          {c.subcategories?.length > 0 ? (
                            <div className="space-y-2">
                              {c.subcategories.map((sub) => (
                                <div key={sub._id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-[rgb(var(--bg-secondary))]">
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium text-[rgb(var(--text-primary))] truncate">{sub.name}</p>
                                    {sub.description && <p className="text-xs text-[rgb(var(--text-tertiary))] truncate">{sub.description}</p>}
                                  </div>
                                  <div className="flex items-center gap-1 ml-2">
                                    <button onClick={() => openEditSub(sub)} className="p-1 rounded hover:bg-violet-500/10 text-[rgb(var(--text-tertiary))] hover:text-violet-500 transition-colors">
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => handleDeleteSub(sub._id)} className="p-1 rounded hover:bg-red-500/10 text-[rgb(var(--text-tertiary))] hover:text-red-500 transition-colors">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-[rgb(var(--text-tertiary))] italic">No subcategories yet</p>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}

              {categories.length === 0 && (
                <div className="card p-12 flex flex-col items-center justify-center text-[rgb(var(--text-tertiary))]">
                  <FileText className="w-10 h-10 mb-3 opacity-20" />
                  <p className="text-sm font-medium">No categories found</p>
                </div>
              )}
            </div>

            {/* Category Modal */}
            <AnimatePresence>
              {showCatModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                  <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                    className="card p-6 w-full max-w-md" style={{ backgroundColor: 'rgb(var(--bg-card))' }}>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-bold text-[rgb(var(--text-primary))]">{editingCat ? 'Edit Category' : 'New Category'}</h3>
                      <button onClick={() => setShowCatModal(false)} className="p-1 rounded-lg hover:bg-[rgb(var(--bg-tertiary))]"><X className="w-4 h-4" /></button>
                    </div>
                    <form onSubmit={handleSaveCat} className="space-y-4">
                      <div>
                        <label className="label">Name *</label>
                        <input className="input-field" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} placeholder="e.g. Placement Preparation" required />
                      </div>
                      <div>
                        <label className="label">Icon (emoji)</label>
                        <input className="input-field w-20 text-2xl text-center" value={catForm.icon} onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })} />
                      </div>
                      <div>
                        <label className="label">Description</label>
                        <textarea className="input-field min-h-[80px] resize-y" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} placeholder="Optional description..." />
                      </div>
                      <button type="submit" className="btn-primary w-full py-2.5 text-sm flex items-center justify-center gap-2">
                        <Save className="w-4 h-4" /> {editingCat ? 'Update' : 'Create'} Category
                      </button>
                    </form>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            {/* Subcategory Modal */}
            <AnimatePresence>
              {showSubModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                  <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                    className="card p-6 w-full max-w-md" style={{ backgroundColor: 'rgb(var(--bg-card))' }}>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-bold text-[rgb(var(--text-primary))]">{editingSub ? 'Edit Subcategory' : 'New Subcategory'}</h3>
                      <button onClick={() => setShowSubModal(false)} className="p-1 rounded-lg hover:bg-[rgb(var(--bg-tertiary))]"><X className="w-4 h-4" /></button>
                    </div>
                    <form onSubmit={handleSaveSub} className="space-y-4">
                      <div>
                        <label className="label">Name *</label>
                        <input className="input-field" value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} placeholder="e.g. Logical Reasoning" required />
                      </div>
                      <div>
                        <label className="label">Description</label>
                        <textarea className="input-field min-h-[80px] resize-y" value={subForm.description} onChange={(e) => setSubForm({ ...subForm, description: e.target.value })} placeholder="Optional description..." />
                      </div>
                      <button type="submit" className="btn-primary w-full py-2.5 text-sm flex items-center justify-center gap-2">
                        <Save className="w-4 h-4" /> {editingSub ? 'Update' : 'Create'} Subcategory
                      </button>
                    </form>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* ── BROADCAST ── */}
        {activeTab === 'broadcast' && (
          <div className="max-w-xl mx-auto">
            <div className="card p-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-blue-100 dark:bg-blue-500/20 text-blue-600 rounded-lg">
                  <Megaphone className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-[rgb(var(--text-primary))]">Send Broadcast</h3>
              </div>
              <p className="text-sm text-[rgb(var(--text-secondary))] mb-8 font-medium">
                Send a global notification to all active users on the platform.
              </p>

              <form onSubmit={handleBroadcast} className="space-y-5">
                <div>
                  <label className="label">Announcement Title</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="e.g. Platform update: New features available!"
                    value={broadcastForm.title}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, title: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Message Body</label>
                  <textarea
                    className="input-field min-h-[120px] resize-y"
                    placeholder="Provide details about the announcement..."
                    value={broadcastForm.message}
                    onChange={(e) => setBroadcastForm({ ...broadcastForm, message: e.target.value })}
                    required
                  />
                </div>
                <button type="submit" className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2 shadow-glow">
                  <Megaphone className="w-4 h-4" />
                  Send Notification
                </button>
              </form>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
