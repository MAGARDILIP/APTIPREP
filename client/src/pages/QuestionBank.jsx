import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { 
  Library, 
  PenSquare, 
  FolderUp, 
  Search, 
  X, 
  Mailbox, 
  Trash2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import api from '../utils/api';
import QuestionBuilder from '../components/test/QuestionBuilder';
import QuestionCard from '../components/test/QuestionCard';
import BulkImport from '../components/test/BulkImport';
import Modal from '../components/common/Modal';
import Loader from '../components/common/Loader';

const TABS = [
  { key: 'bank', label: 'My Questions', icon: <Library className="w-4 h-4" /> },
  { key: 'create', label: 'Create', icon: <PenSquare className="w-4 h-4" /> },
  { key: 'import', label: 'Bulk Import', icon: <FolderUp className="w-4 h-4" /> },
];

export default function QuestionBank() {
  const [activeTab, setActiveTab] = useState('bank');
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filters, setFilters] = useState({
    search: '', type: '', difficulty: '', subject: '', topic: '', group: '',
  });
  const [availableGroups, setAvailableGroups] = useState([]);
  const [showAnswers, setShowAnswers] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(null);

  const fetchQuestions = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 20 });
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params.set(k, v);
      });

      const { data } = await api.get(`/questions?${params.toString()}`);
      setQuestions(data.questions || []);
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      toast.error('Failed to load questions');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    if (activeTab === 'bank') {
      fetchQuestions();
    }
  }, [activeTab, fetchQuestions]);

  // Fetch available groups
  const refreshGroups = () => {
    api.get('/questions/groups')
      .then(({ data }) => setAvailableGroups(data.groups || []))
      .catch(() => {});
  };

  // Fetch available groups on mount
  useEffect(() => {
    refreshGroups();
  }, []);

  const handleCreateQuestion = async (questionData) => {
    try {
      const { data } = await api.post('/questions', questionData);
      toast.success('Question created!');
      setActiveTab('bank');
      fetchQuestions();
      refreshGroups(); // New group may have been created
    } catch (err) {
      toast.error(err.response?.data?.errors?.[0]?.msg || err.response?.data?.message || 'Failed to create question');
    }
  };

  const handleUpdateQuestion = async (questionData) => {
    try {
      await api.put(`/questions/${editingQuestion._id}`, questionData);
      toast.success('Question updated!');
      setEditingQuestion(null);
      fetchQuestions();
      refreshGroups();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update question');
    }
  };

  const handleDeleteQuestion = async () => {
    if (!showDeleteModal) return;
    try {
      await api.delete(`/questions/${showDeleteModal}`);
      toast.success('Question deleted');
      setShowDeleteModal(null);
      fetchQuestions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete question');
    }
  };

  const handleBulkImportComplete = () => {
    toast.success('Questions imported!');
    setActiveTab('bank');
    fetchQuestions();
    refreshGroups(); // CSV import may introduce new groups
  };


  const clearFilters = () => {
    setFilters({ search: '', type: '', difficulty: '', subject: '', topic: '', group: '' });
  };

  const hasActiveFilters = Object.values(filters).some(v => v);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[rgb(var(--text-primary))]">
            Question Bank
          </h1>
          <p className="text-[rgb(var(--text-secondary))] mt-1">
            Create, import, and manage your question library
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm font-medium px-3 py-1 bg-[rgb(var(--bg-secondary))] text-[rgb(var(--text-secondary))] rounded-lg">
            {pagination.total} question{pagination.total !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 mb-6 p-1 rounded-xl" style={{ backgroundColor: 'rgb(var(--bg-secondary))' }}>
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.key
                ? 'bg-white dark:bg-slate-700 text-[rgb(var(--text-primary))] shadow-sm'
                : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
            }`}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === 'bank' && (
          <motion.div
            key="bank"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {/* Filters */}
            <div className="card p-5 mb-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="lg:col-span-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[rgb(var(--text-tertiary))]" />
                    <input
                      type="text"
                      value={filters.search}
                      onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                      placeholder="Search questions..."
                      className="input-field pl-10 py-2 text-sm"
                    />
                  </div>
                </div>
                <select
                  value={filters.type}
                  onChange={(e) => setFilters({ ...filters, type: e.target.value })}
                  className="input-field py-2 text-sm"
                >
                  <option value="">All Types</option>
                  <option value="single">Single Correct</option>
                  <option value="multiple">Multiple Correct</option>
                </select>
                <select
                  value={filters.difficulty}
                  onChange={(e) => setFilters({ ...filters, difficulty: e.target.value })}
                  className="input-field py-2 text-sm"
                >
                  <option value="">All Difficulties</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
                <select
                  value={filters.group}
                  onChange={(e) => setFilters({ ...filters, group: e.target.value })}
                  className="input-field py-2 text-sm"
                >
                  <option value="">All Groups</option>
                  {availableGroups.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchQuestions()}
                    className="btn-primary py-2 px-4 text-sm flex-1 flex items-center justify-center gap-2"
                  >
                    Search
                  </button>
                  {hasActiveFilters && (
                    <button
                      onClick={clearFilters}
                      className="p-2 rounded-lg text-[rgb(var(--text-tertiary))] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                      title="Clear filters"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Toggle answers */}
              <div className="mt-4 flex items-center gap-2 pt-4 border-t" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={showAnswers}
                    onChange={(e) => setShowAnswers(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span className="text-sm font-medium text-[rgb(var(--text-secondary))] group-hover:text-[rgb(var(--text-primary))] transition-colors">Show answers & explanations</span>
                </label>
              </div>
            </div>

            {/* Questions List */}
            {loading ? (
              <div className="py-20">
                <Loader text="Loading questions..." />
              </div>
            ) : questions.length === 0 ? (
              <div className="card p-12 flex flex-col items-center text-center">
                <div className="w-20 h-20 rounded-full bg-[rgb(var(--bg-secondary))] flex items-center justify-center mb-6">
                  <Mailbox className="w-10 h-10 text-[rgb(var(--text-tertiary))]" />
                </div>
                <h3 className="text-xl font-bold text-[rgb(var(--text-primary))] mb-2">No Questions Yet</h3>
                <p className="text-sm text-[rgb(var(--text-secondary))] mb-8 max-w-md">
                  Start building your question bank by creating, importing, or generating questions with AI.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <button onClick={() => setActiveTab('create')} className="btn-primary py-2 px-4 text-sm flex items-center gap-2 shadow-glow">
                    <PenSquare className="w-4 h-4" /> Create Question
                  </button>
                  <button onClick={() => setActiveTab('import')} className="btn-secondary py-2 px-4 text-sm flex items-center gap-2 hover:border-violet-500/50 hover:text-violet-500 transition-colors">
                    <FolderUp className="w-4 h-4" /> Bulk Import
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {questions.map((q, idx) => (
                  <QuestionCard
                    key={q._id}
                    question={q}
                    index={(pagination.page - 1) * 20 + idx}
                    showAnswer={showAnswers}
                    onEdit={(question) => setEditingQuestion(question)}
                    onDelete={(id) => setShowDeleteModal(id)}
                  />
                ))}

                {/* Pagination */}
                {pagination.pages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-6">
                    <button
                      onClick={() => fetchQuestions(pagination.page - 1)}
                      disabled={pagination.page <= 1}
                      className="p-2 rounded-lg bg-[rgb(var(--bg-secondary))] text-[rgb(var(--text-secondary))] disabled:opacity-50 hover:bg-[rgb(var(--border-primary))] transition-colors"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <span className="text-sm font-semibold text-[rgb(var(--text-secondary))] bg-[rgb(var(--bg-secondary))] px-3 py-1.5 rounded-md">
                      Page {pagination.page} of {pagination.pages}
                    </span>
                    <button
                      onClick={() => fetchQuestions(pagination.page + 1)}
                      disabled={pagination.page >= pagination.pages}
                      className="p-2 rounded-lg bg-[rgb(var(--bg-secondary))] text-[rgb(var(--text-secondary))] disabled:opacity-50 hover:bg-[rgb(var(--border-primary))] transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'create' && (
          <motion.div
            key="create"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <QuestionBuilder
              onSave={handleCreateQuestion}
              onCancel={() => setActiveTab('bank')}
            />
          </motion.div>
        )}

        {activeTab === 'import' && (
          <motion.div
            key="import"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <div className="card p-6 border shadow-sm">
              <BulkImport
                onImportComplete={handleBulkImportComplete}
                onClose={() => setActiveTab('bank')}
              />
            </div>
          </motion.div>
        )}

      </AnimatePresence>

      {/* Edit Modal */}
      <Modal
        isOpen={!!editingQuestion}
        onClose={() => setEditingQuestion(null)}
        title="Edit Question"
        size="lg"
      >
        {editingQuestion && (
          <QuestionBuilder
            initialData={editingQuestion}
            isEditing={true}
            onSave={handleUpdateQuestion}
            onCancel={() => setEditingQuestion(null)}
          />
        )}
      </Modal>

      {/* Delete Confirmation */}
      <Modal
        isOpen={!!showDeleteModal}
        onClose={() => setShowDeleteModal(null)}
        title="Delete Question"
        size="sm"
      >
        <div className="text-center p-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mb-6">
            <Trash2 className="w-8 h-8 text-red-600 dark:text-red-400" />
          </div>
          <p className="text-[rgb(var(--text-secondary))] mb-8 font-medium">
            Are you sure you want to delete this question? This action cannot be undone.
          </p>
          <div className="flex items-center gap-3 justify-center">
            <button onClick={() => setShowDeleteModal(null)} className="btn-secondary py-2.5 px-6 font-semibold flex-1">
              Cancel
            </button>
            <button onClick={handleDeleteQuestion} className="btn-danger py-2.5 px-6 font-semibold flex-1">
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
