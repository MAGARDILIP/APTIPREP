import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../../utils/api';

const difficultyColors = {
  easy: 'text-green-500 bg-green-50 dark:bg-green-500/10',
  medium: 'text-amber-500 bg-amber-50 dark:bg-amber-500/10',
  hard: 'text-red-500 bg-red-50 dark:bg-red-500/10',
};

export default function StepQuestions({ data, onChange }) {
  const [bankQuestions, setBankQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('');
  const [filterGroup, setFilterGroup] = useState('');
  const [availableGroups, setAvailableGroups] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const MAX_QUESTIONS = 200;
  const selectedIds = new Set((data.selectedQuestions || []).map(q => q._id || q));

  const fetchBank = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 15 });
      if (search) params.set('search', search);
      if (filterType) params.set('type', filterType);
      if (filterDifficulty) params.set('difficulty', filterDifficulty);
      if (filterGroup) params.set('group', filterGroup);

      const { data: res } = await api.get(`/questions?${params.toString()}`);
      setBankQuestions(res.questions || []);
      setTotalPages(res.pagination?.pages || 1);
    } catch {
      setBankQuestions([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, filterType, filterDifficulty, filterGroup]);

  useEffect(() => {
    fetchBank();
  }, [fetchBank]);

  // Fetch available groups on mount
  useEffect(() => {
    api.get('/questions/groups')
      .then(({ data }) => setAvailableGroups(data.groups || []))
      .catch(() => {});
  }, []);

  const toggleQuestion = (question) => {
    const current = data.selectedQuestions || [];
    const exists = current.find(q => (q._id || q) === question._id);

    if (exists) {
      onChange({
        ...data,
        selectedQuestions: current.filter(q => (q._id || q) !== question._id),
      });
    } else {
      if (current.length >= MAX_QUESTIONS) {
        return; // Don't allow more than 200
      }
      onChange({
        ...data,
        selectedQuestions: [...current, question],
      });
    }
  };

  const selectAll = () => {
    const current = data.selectedQuestions || [];
    const remaining = MAX_QUESTIONS - current.length;
    if (remaining <= 0) return;
    const newQuestions = bankQuestions.filter(q => !selectedIds.has(q._id)).slice(0, remaining);
    onChange({ ...data, selectedQuestions: [...current, ...newQuestions] });
  };

  const removeQuestion = (id) => {
    onChange({
      ...data,
      selectedQuestions: (data.selectedQuestions || []).filter(q => (q._id || q) !== id),
    });
  };

  const optionLabels = ['A', 'B', 'C', 'D', 'E', 'F'];

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-[rgb(var(--text-primary))] mb-1">Select Questions</h2>
          <p className="text-sm text-[rgb(var(--text-secondary))]">
            Choose questions from your bank. {selectedIds.size} selected.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="badge-official">
            {selectedIds.size} / {MAX_QUESTIONS} Selected
          </span>
        </div>
      </div>

      {/* Selected Questions Summary */}
      {selectedIds.size > 0 && (
        <div className="p-3 rounded-lg border" style={{ backgroundColor: 'rgb(var(--bg-secondary))', borderColor: 'rgb(var(--border-primary))' }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-[rgb(var(--text-primary))]">
              Selected Questions ({selectedIds.size})
            </span>
            <button
              onClick={() => onChange({ ...data, selectedQuestions: [] })}
              className="text-xs text-red-500 hover:text-red-600"
            >
              Clear All
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(data.selectedQuestions || []).slice(0, 20).map((q) => {
              const qObj = typeof q === 'object' ? q : { _id: q };
              return (
                <span
                  key={qObj._id}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-400"
                >
                  {qObj.text ? qObj.text.replace(/<[^>]*>/g, '').slice(0, 30) + '...' : qObj._id.slice(-6)}
                  <button onClick={() => removeQuestion(qObj._id)} className="hover:text-red-500">×</button>
                </span>
              );
            })}
            {selectedIds.size > 20 && (
              <span className="text-xs text-[rgb(var(--text-tertiary))]">+{selectedIds.size - 20} more</span>
            )}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
        <div className="sm:col-span-2">
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[rgb(var(--text-tertiary))]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search questions..."
              className="input-field pl-10 py-2 text-sm"
            />
          </div>
        </div>
        <select
          value={filterGroup}
          onChange={(e) => { setFilterGroup(e.target.value); setPage(1); }}
          className="input-field py-2 text-sm"
        >
          <option value="">All Groups</option>
          {availableGroups.map(g => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <select
          value={filterType}
          onChange={(e) => { setFilterType(e.target.value); setPage(1); }}
          className="input-field py-2 text-sm"
        >
          <option value="">All Types</option>
          <option value="single">Single</option>
          <option value="multiple">Multiple</option>
        </select>
        <select
          value={filterDifficulty}
          onChange={(e) => { setFilterDifficulty(e.target.value); setPage(1); }}
          className="input-field py-2 text-sm"
        >
          <option value="">All Diff.</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </div>

      {/* Select All */}
      <div className="flex items-center justify-between">
        <button
          onClick={selectAll}
          disabled={selectedIds.size >= MAX_QUESTIONS}
          className="text-sm text-violet-500 hover:text-violet-600 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Select all on this page
        </button>
        <button onClick={fetchBank} className="text-sm text-[rgb(var(--text-tertiary))] hover:text-[rgb(var(--text-secondary))]">
          Refresh
        </button>
      </div>

      {/* Question List */}
      {loading ? (
        <div className="py-10 text-center">
          <div className="w-8 h-8 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-[rgb(var(--text-tertiary))] mt-3">Loading questions...</p>
        </div>
      ) : bankQuestions.length === 0 ? (
        <div className="card p-8 text-center">
          <span className="text-4xl">📭</span>
          <p className="text-[rgb(var(--text-secondary))] mt-2">No questions found. Create some in the Question Bank first.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {bankQuestions.map((q) => {
            const isSelected = selectedIds.has(q._id);
            return (
              <motion.div
                key={q._id}
                layout
                onClick={() => toggleQuestion(q)}
                className={`card p-4 cursor-pointer transition-all ${
                  isSelected
                    ? 'ring-2 ring-violet-500 border-violet-500'
                    : 'hover:border-violet-300 dark:hover:border-violet-700'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Checkbox */}
                  <div className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-violet-500 border-violet-500 text-white'
                      : 'border-[rgb(var(--border-secondary))]'
                  }`}>
                    {isSelected && (
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    {/* Question text */}
                    <div
                      className="text-sm text-[rgb(var(--text-primary))] line-clamp-2"
                      dangerouslySetInnerHTML={{ __html: q.text }}
                    />

                    {/* Meta */}
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      <span className={`badge text-xs ${difficultyColors[q.difficulty] || difficultyColors.medium}`}>
                        {q.difficulty}
                      </span>
                      <span className="text-xs text-[rgb(var(--text-tertiary))]">
                        {q.type === 'single' ? 'Single' : q.type === 'multiple' ? 'Multiple' : q.type}
                      </span>
                      {q.subject && (
                        <span className="text-xs text-[rgb(var(--text-tertiary))]">• {q.subject}</span>
                      )}
                      {q.topic && (
                        <span className="text-xs text-[rgb(var(--text-tertiary))]">• {q.topic}</span>
                      )}
                      <span className="text-xs text-[rgb(var(--text-tertiary))]">• {q.marks || 1} marks</span>
                    </div>

                    {/* Options preview */}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {q.options?.slice(0, 4).map((opt, i) => (
                        <span key={i} className="text-xs px-2 py-0.5 rounded bg-[rgb(var(--bg-tertiary))] text-[rgb(var(--text-secondary))]">
                          {optionLabels[i]}: {opt.text.length > 25 ? opt.text.slice(0, 25) + '...' : opt.text}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-50"
          >
            ← Prev
          </button>
          <span className="text-sm text-[rgb(var(--text-secondary))]">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-50"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
