import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { 
  ArrowLeft, 
  Share2, 
  ClipboardList, 
  BarChart2, 
  Search, 
  Check, 
  X, 
  ChevronDown 
} from 'lucide-react';
import api from '../utils/api';
import { useSelector } from 'react-redux';
import CodeBlock from '../components/test/CodeBlock';
import Charts from '../components/result/Charts';
import ScoreCard from '../components/result/ScoreCard';
import Leaderboard from '../components/exam/Leaderboard';

const optionLabels = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function ResultPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedQ, setExpandedQ] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [activeTab, setActiveTab] = useState('overview'); // overview | charts | review
  const [showScoreCard, setShowScoreCard] = useState(false);

  useEffect(() => {
    const fetchReview = async () => {
      try {
        const { data } = await api.get(`/attempts/${attemptId}/review`);
        setReview(data);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Cannot load review');
        navigate('/dashboard');
      } finally {
        setLoading(false);
      }
    };
    fetchReview();
  }, [attemptId, navigate]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!review) return null;

  // Handle restricted results (showResultAfter = 'end' or 'manual' and test still live)
  if (review.restricted) {
    const { result, test: testInfo, restrictionReason } = review;
    const percentage = result.percentage?.toFixed(1);
    const passed = result.percentage >= 40;

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <Link to="/dashboard" className="text-sm font-semibold text-violet-500 hover:text-violet-600 flex items-center gap-1.5 mb-4 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="card p-8 text-center"
        >
          <div className="text-5xl mb-4">{passed ? '🎉' : '📝'}</div>
          <h1 className="text-2xl font-bold text-[rgb(var(--text-primary))] mb-2">
            {testInfo?.title || 'Test'} — Results
          </h1>

          {/* Score Circle */}
          <div className="w-32 h-32 rounded-full mx-auto my-6 flex items-center justify-center border-4"
            style={{
              borderColor: passed ? '#22c55e' : '#ef4444',
              background: `conic-gradient(${passed ? '#22c55e' : '#ef4444'} ${percentage}%, transparent ${percentage}%)`,
            }}
          >
            <div className="w-24 h-24 rounded-full bg-[rgb(var(--bg-primary))] flex items-center justify-center flex-col">
              <span className="text-2xl font-bold text-[rgb(var(--text-primary))]">{percentage}%</span>
              <span className="text-xs text-[rgb(var(--text-tertiary))]">Score</span>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="p-3 rounded-lg bg-green-500/10">
              <p className="text-lg font-bold text-green-400">{result.correct}</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Correct</p>
            </div>
            <div className="p-3 rounded-lg bg-red-500/10">
              <p className="text-lg font-bold text-red-400">{result.wrong}</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Wrong</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-500/10">
              <p className="text-lg font-bold text-[rgb(var(--text-secondary))]">{result.unanswered}</p>
              <p className="text-xs text-[rgb(var(--text-tertiary))]">Unanswered</p>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-[rgb(var(--bg-secondary))] mb-6 text-sm">
            <span className="text-[rgb(var(--text-tertiary))]">Score</span>
            <span className="font-bold text-[rgb(var(--text-primary))]">{result.score} / {result.maxScore}</span>
          </div>

          {/* Restriction Notice */}
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-center">
            <p className="text-sm font-medium text-amber-400 flex items-center justify-center gap-2">
              🔒 {restrictionReason}
            </p>
          </div>

          {/* Leaderboard — always visible even when results are restricted */}
          <div className="mt-6 text-left">
            <h3 className="text-sm font-bold text-[rgb(var(--text-primary))] mb-3 uppercase tracking-wide text-center">🏆 Leaderboard</h3>
            <div className="rounded-xl border border-[rgb(var(--border-primary))] overflow-hidden">
              <Leaderboard testId={review.testId || review.result?.testId} />
            </div>
          </div>

          <button
            onClick={() => navigate('/dashboard')}
            className="mt-6 px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium transition-colors"
          >
            Back to Dashboard
          </button>
        </motion.div>
      </div>
    );
  }

  const { result, sections, test } = review;
  const percentage = result.percentage?.toFixed(1);
  const passed = result.percentage >= 40;

  // Flatten questions for filtering
  const allQuestions = sections.flatMap((s, sIdx) =>
    s.questions.map((q, qIdx) => ({ ...q, sectionName: s.name, sectionIdx: sIdx, questionIdx: qIdx }))
  );

  const filteredQuestions = filterStatus === 'all' ? allQuestions
    : filterStatus === 'correct' ? allQuestions.filter((q) => q.isCorrect)
    : filterStatus === 'wrong' ? allQuestions.filter((q) => !q.isCorrect && q.userSelected?.length > 0)
    : allQuestions.filter((q) => !q.userSelected || q.userSelected.length === 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <Link to="/dashboard" className="text-sm font-semibold text-violet-500 hover:text-violet-600 flex items-center gap-1.5 mb-4 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[rgb(var(--text-primary))]">
              {test?.title}
            </h1>
            <p className="text-sm font-medium text-[rgb(var(--text-tertiary))] mt-1 uppercase tracking-wider">Detailed Result Overview</p>
          </div>
          <button
            onClick={() => setShowScoreCard(true)}
            className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold transition-all flex items-center justify-center gap-2 shadow-glow"
          >
            <Share2 className="w-4 h-4" />
            Share Score
          </button>
        </div>
      </motion.div>

      {/* Score Overview */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="card p-6 mb-8 border shadow-sm"
      >
        <div className="flex flex-col md:flex-row items-center gap-8">
          {/* Score Circle */}
          <div className="w-32 h-32 rounded-full flex items-center justify-center border-[6px] flex-shrink-0 shadow-sm"
            style={{ borderColor: passed ? '#22c55e' : '#ef4444' }}
          >
            <div className="text-center">
              <span className="text-3xl font-black text-[rgb(var(--text-primary))]">{percentage}%</span>
              <p className="text-xs font-bold text-[rgb(var(--text-tertiary))] mt-0.5 uppercase tracking-wider">Score</p>
            </div>
          </div>

          {/* Stats */}
          <div className="flex-1 grid grid-cols-2 md:grid-cols-6 gap-3 w-full">
            <div className="text-center p-3.5 rounded-xl border border-[rgb(var(--border-primary))] bg-[rgb(var(--bg-secondary))]/50">
              <p className="text-xl font-bold text-[rgb(var(--text-primary))]">{result.score}</p>
              <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] uppercase tracking-wider mt-1">Score / {result.maxScore}</p>
            </div>
            <div className="text-center p-3.5 rounded-xl bg-green-50 dark:bg-green-500/10 border border-green-100 dark:border-green-500/20">
              <p className="text-xl font-bold text-green-600 dark:text-green-400">{result.correct}</p>
              <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] uppercase tracking-wider mt-1">Correct</p>
            </div>
            <div className="text-center p-3.5 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20">
              <p className="text-xl font-bold text-red-600 dark:text-red-400">{result.wrong}</p>
              <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] uppercase tracking-wider mt-1">Wrong</p>
            </div>
            <div className="text-center p-3.5 rounded-xl border border-[rgb(var(--border-primary))] bg-[rgb(var(--bg-secondary))]/50">
              <p className="text-xl font-bold text-[rgb(var(--text-primary))]">{result.unanswered}</p>
              <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] uppercase tracking-wider mt-1">Unanswered</p>
            </div>
            {result.rank > 0 && (
              <div className="text-center p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20">
                <p className="text-xl font-bold text-amber-600 dark:text-amber-400">#{result.rank}</p>
                <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] uppercase tracking-wider mt-1">of {result.totalParticipants}</p>
              </div>
            )}
            {result.percentile > 0 && (
              <div className="text-center p-3.5 rounded-xl bg-violet-50 dark:bg-violet-500/10 border border-violet-100 dark:border-violet-500/20">
                <p className="text-xl font-bold text-violet-600 dark:text-violet-400">{result.percentile}%</p>
                <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] uppercase tracking-wider mt-1">Percentile</p>
              </div>
            )}
          </div>
        </div>

        {/* Section Breakdown */}
        {result.sectionResults?.length > 1 && (
          <div className="mt-8 pt-6 border-t" style={{ borderColor: 'rgb(var(--border-primary))' }}>
            <h3 className="text-xs font-bold text-[rgb(var(--text-primary))] mb-4 uppercase tracking-wide">Section Breakdown</h3>
            <div className="space-y-3">
              {result.sectionResults.map((sr, i) => {
                const maxSec = (sr.total || 1) * (sections[i]?.marksPerQuestion || 1);
                return (
                  <div key={i} className="flex items-center gap-4">
                    <span className="text-sm font-semibold text-[rgb(var(--text-secondary))] w-36 truncate">{sr.sectionName || sr.name}</span>
                    <div className="flex-1 h-3 rounded-full bg-[rgb(var(--bg-secondary))] overflow-hidden border border-[rgb(var(--border-primary))]">
                      <div
                        className="h-full rounded-r-full transition-all"
                        style={{
                          width: `${maxSec > 0 ? (sr.score / maxSec) * 100 : 0}%`,
                          backgroundColor: sr.score / maxSec >= 0.4 ? '#22c55e' : '#ef4444',
                        }}
                      />
                    </div>
                    <span className="text-xs font-bold text-[rgb(var(--text-secondary))] w-20 text-right bg-[rgb(var(--bg-secondary))] px-2 py-1 rounded">
                      {sr.score} / {maxSec}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Time Taken */}
        <div className="mt-6 pt-5 border-t flex items-center justify-between" style={{ borderColor: 'rgb(var(--border-primary))' }}>
          <span className="text-xs font-bold text-[rgb(var(--text-tertiary))] uppercase tracking-wide">Time Taken</span>
          <span className="text-sm font-black text-[rgb(var(--text-primary))] bg-[rgb(var(--bg-secondary))] px-3 py-1.5 rounded-lg border border-[rgb(var(--border-primary))]">
            {Math.floor((result.timeTaken || 0) / 60)}m {(result.timeTaken || 0) % 60}s
          </span>
        </div>
      </motion.div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 mb-6 p-1.5 rounded-2xl bg-[rgb(var(--bg-secondary))] border border-[rgb(var(--border-primary))]">
        {[
          { key: 'overview', label: 'Overview', icon: <ClipboardList className="w-4 h-4" /> },
          { key: 'charts', label: 'Analytics', icon: <BarChart2 className="w-4 h-4" /> },
          { key: 'review', label: 'Answer Review', icon: <Search className="w-4 h-4" /> },
          { key: 'leaderboard', label: '🏆 Leaderboard', icon: null },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 min-w-[120px] py-2.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === tab.key
                ? 'bg-violet-600 text-white shadow-md'
                : 'text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-tertiary))] hover:text-[rgb(var(--text-primary))]'
            }`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Leaderboard Tab */}
      {activeTab === 'leaderboard' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div className="card p-6 border shadow-sm">
            <Leaderboard testId={review.testId} />
          </div>
        </motion.div>
      )}

      {/* Tab Content */}
      <motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            {/* Quick Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="card p-5 text-center border shadow-sm">
                <p className="text-3xl font-black text-[rgb(var(--text-primary))]">
                  {result.correct + result.wrong + result.unanswered}
                </p>
                <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] mt-1.5 uppercase tracking-wider">Total Questions</p>
              </div>
              <div className="card p-5 text-center border shadow-sm border-green-500/20 bg-green-500/5">
                <p className="text-3xl font-black text-green-500">
                  {result.correct > 0 ? Math.round((result.correct / (result.correct + result.wrong + result.unanswered)) * 100) : 0}%
                </p>
                <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] mt-1.5 uppercase tracking-wider">Overall Accuracy</p>
              </div>
              <div className="card p-5 text-center border shadow-sm border-violet-500/20 bg-violet-500/5">
                <p className="text-3xl font-black text-violet-500">
                  {result.correct > 0 ? Math.round((result.correct / (result.correct + result.wrong)) * 100) : 0}%
                </p>
                <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] mt-1.5 uppercase tracking-wider">Attempted Accuracy</p>
              </div>
              <div className="card p-5 text-center border shadow-sm border-amber-500/20 bg-amber-500/5">
                <p className="text-3xl font-black text-amber-500">
                  {result.timeTaken > 0 ? Math.round(result.timeTaken / (result.correct + result.wrong + result.unanswered)) : 0}s
                </p>
                <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] mt-1.5 uppercase tracking-wider">Avg Time/Question</p>
              </div>
            </div>
          </div>
        )}

        {/* Charts Tab */}
        {activeTab === 'charts' && (
          <div className="card p-6 border shadow-sm">
            <Charts sections={sections} result={result} />
          </div>
        )}

        {/* Answer Review Tab */}
        {activeTab === 'review' && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4 bg-[rgb(var(--bg-secondary))] p-3 rounded-2xl border border-[rgb(var(--border-primary))]">
              <h2 className="text-sm font-bold text-[rgb(var(--text-primary))] uppercase tracking-wide ml-2">Question Analysis</h2>
              <div className="flex flex-wrap gap-1.5">
                {['all', 'correct', 'wrong', 'unanswered'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilterStatus(f)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                      filterStatus === f
                        ? 'bg-violet-600 text-white shadow-sm'
                        : 'bg-white dark:bg-slate-800 text-[rgb(var(--text-secondary))] hover:text-violet-600 shadow-sm border border-[rgb(var(--border-primary))]'
                    }`}
                  >
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {filteredQuestions.map((q) => {
                const isExpanded = expandedQ === q._id;
                const correctIndices = q.options?.map((o, i) => o.isCorrect ? i : -1).filter((i) => i >= 0) || [];

                return (
                  <div key={q._id} className="card overflow-hidden border shadow-sm transition-all hover:border-violet-500/30">
                    {/* Question Header */}
                    <button
                      onClick={() => setExpandedQ(isExpanded ? null : q._id)}
                      className="w-full flex items-start gap-4 p-5 text-left hover:bg-[rgb(var(--bg-secondary))]/50 transition-colors"
                    >
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold flex-shrink-0 shadow-sm ${
                        q.isCorrect
                          ? 'bg-green-500 text-white shadow-green-500/20'
                          : q.userSelected?.length > 0
                            ? 'bg-red-500 text-white shadow-red-500/20'
                            : 'bg-slate-300 dark:bg-slate-600 text-white shadow-slate-500/20'
                      }`}>
                        {q.isCorrect ? <Check className="w-5 h-5" /> : q.userSelected?.length > 0 ? <X className="w-5 h-5" /> : '—'}
                      </span>

                      <div className="flex-1 min-w-0 pt-0.5">
                        <div
                          className="text-sm font-medium text-[rgb(var(--text-primary))] line-clamp-2 leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: q.text }}
                        />
                        <div className="flex flex-wrap items-center gap-2 mt-2.5">
                          <span className="text-xs font-bold text-[rgb(var(--text-secondary))] bg-[rgb(var(--bg-secondary))] px-2 py-1 rounded truncate max-w-[150px]">
                            {q.sectionName}
                          </span>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded ${
                            q.difficulty === 'easy' ? 'bg-green-50 dark:bg-green-500/10 text-green-600 dark:text-green-400' :
                            q.difficulty === 'hard' ? 'bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400' :
                            'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400'
                          }`}>{q.difficulty}</span>
                          <span className="text-xs font-bold text-[rgb(var(--text-tertiary))] border border-[rgb(var(--border-primary))] px-2 py-1 rounded">
                            {q.marksObtained ?? 0} / {q.marks || 1} marks
                          </span>
                        </div>
                      </div>

                      <ChevronDown className={`w-5 h-5 text-[rgb(var(--text-tertiary))] transition-transform flex-shrink-0 mt-1 ${isExpanded ? 'rotate-180 text-violet-500' : ''}`} />
                    </button>

                    {/* Expanded Detail */}
                    {isExpanded && (
                      <div className="px-5 pb-5 border-t bg-[rgb(var(--bg-secondary))]/30" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                        {/* Code Snippet */}
                        {q.codeSnippet && (
                          <div className="mt-4 mb-4 rounded-xl overflow-hidden border border-[rgb(var(--border-primary))]">
                            <CodeBlock code={q.codeSnippet} language={q.language} />
                          </div>
                        )}

                        {/* Options */}
                        <div className="space-y-2.5 mt-5">
                          <p className="text-[10px] font-bold text-[rgb(var(--text-tertiary))] uppercase tracking-wider mb-2 ml-1">Options</p>
                          {q.options?.map((opt, i) => {
                            const isCorrect = opt.isCorrect;
                            const isUserSelected = q.userSelected?.includes(i);

                            let style = 'border-[rgb(var(--border-primary))] bg-white dark:bg-slate-800';
                            if (isCorrect && isUserSelected) style = 'border-green-500 bg-green-50 dark:bg-green-500/10 shadow-sm shadow-green-500/10';
                            else if (isCorrect) style = 'border-green-500 bg-green-50/50 dark:bg-green-500/5 stroke-dashed';
                            else if (isUserSelected) style = 'border-red-500 bg-red-50 dark:bg-red-500/10 shadow-sm shadow-red-500/10';

                            return (
                              <div key={opt._id || i} className={`flex items-start gap-4 p-3.5 rounded-xl border-2 transition-all ${style}`}>
                                <span className={`w-7 h-7 rounded-${q.type?.includes('multiple') ? 'md' : 'full'} flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                                  isCorrect ? 'bg-green-500 text-white' :
                                  isUserSelected ? 'bg-red-500 text-white' :
                                  'bg-[rgb(var(--bg-tertiary))] text-[rgb(var(--text-secondary))]'
                                }`}>
                                  {optionLabels[i]}
                                </span>
                                <span className={`flex-1 text-sm pt-0.5 ${isCorrect ? 'font-medium text-[rgb(var(--text-primary))]' : 'text-[rgb(var(--text-secondary))]'}`}>{opt.text}</span>
                                
                                <div className="flex flex-col items-end gap-1">
                                  {isCorrect && <span className="bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider flex items-center gap-1"><Check className="w-3 h-3"/> Correct</span>}
                                  {isUserSelected && !isCorrect && <span className="bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider flex items-center gap-1"><X className="w-3 h-3"/> Your answer</span>}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Explanation */}
                        {q.explanation && (
                          <div className="mt-5 p-4 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 relative overflow-hidden">
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500"></div>
                            <h4 className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-2 ml-1">Explanation</h4>
                            <p className="text-sm font-medium text-[rgb(var(--text-primary))] ml-1 leading-relaxed">{q.explanation}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {filteredQuestions.length === 0 && (
                <div className="text-center py-16 bg-[rgb(var(--bg-secondary))] rounded-2xl border border-dashed border-[rgb(var(--border-primary))]">
                  <Search className="w-12 h-12 mx-auto text-[rgb(var(--text-tertiary))] opacity-40 mb-4" />
                  <p className="text-sm font-medium text-[rgb(var(--text-tertiary))]">No questions match this filter</p>
                </div>
              )}
            </div>
          </>
        )}
      </motion.div>

      {/* Score Card Modal */}
      {showScoreCard && (
        <ScoreCard
          result={result}
          testTitle={test?.title}
          userName={user?.name}
          onClose={() => setShowScoreCard(false)}
        />
      )}
    </div>
  );
}
