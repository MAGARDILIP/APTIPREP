import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BrainCircuit, Sparkles, CheckSquare } from 'lucide-react';
import api from '../../utils/api';
import QuestionCard from './QuestionCard';

export default function AIGenerator({ onAcceptQuestions, onClose }) {
  const [form, setForm] = useState({
    topic: '',
    type: 'single',
    difficulty: 'medium',
    count: 5,
    language: '',
    subject: '',
  });
  const [generating, setGenerating] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [error, setError] = useState('');


  const handleGenerate = async () => {
    setError('');

    if (!form.topic.trim()) {
      setError('Topic is required');
      return;
    }


    setGenerating(true);
    setQuestions([]);

    try {
      const { data } = await api.post('/questions/ai-generate', {
        ...form,
        count: parseInt(form.count),
      });

      setQuestions(data.questions || []);
      setSelected(new Set(data.questions?.map((_, i) => i) || []));
    } catch (err) {
      setError(err.response?.data?.message || 'AI generation failed. Make sure OPENAI_API_KEY is set.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleSelect = (index) => {
    const next = new Set(selected);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setSelected(next);
  };

  const handleAccept = () => {
    const accepted = questions.filter((_, i) => selected.has(i));
    if (accepted.length > 0 && onAcceptQuestions) {
      onAcceptQuestions(accepted);
    }
  };

  return (
    <div className="space-y-5">
      <h3 className="text-lg font-bold text-[rgb(var(--text-primary))] flex items-center gap-2">
        <BrainCircuit className="w-6 h-6 text-violet-500" />
        AI Question Generator
      </h3>

      <p className="text-sm text-[rgb(var(--text-secondary))]">
        Generate high-quality questions using GPT-4o. Review and edit before adding to your question bank.
      </p>

      {/* Form */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Topic *</label>
          <input
            type="text"
            value={form.topic}
            onChange={(e) => setForm({ ...form, topic: e.target.value })}
            placeholder="e.g. Time & Work problems, Python list comprehensions, SQL joins..."
            className="input-field"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Question Type</label>
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            className="input-field"
          >
            <option value="single">Single Correct MCQ</option>
            <option value="multiple">Multiple Correct MCQ</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Difficulty</label>
          <select
            value={form.difficulty}
            onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
            className="input-field"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>


        <div>
          <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Count (1-20)</label>
          <input
            type="number"
            value={form.count}
            onChange={(e) => setForm({ ...form, count: Math.min(20, Math.max(1, parseInt(e.target.value) || 1)) })}
            min={1}
            max={20}
            className="input-field"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Subject (optional)</label>
          <input
            type="text"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="e.g. Quantitative Aptitude"
            className="input-field"
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      {/* Generate Button */}
      <button
        onClick={handleGenerate}
        disabled={generating}
        className="btn-primary py-2.5 px-6 flex items-center gap-2 disabled:opacity-60"
      >
        {generating ? (
          <>
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Generating...
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4" />
            Generate {form.count} Questions
          </>
        )}
      </button>

      {/* Generated Questions Review */}
      <AnimatePresence>
        {questions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-[rgb(var(--text-primary))]">
                Generated Questions ({questions.length})
              </h4>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelected(new Set(questions.map((_, i) => i)))}
                  className="text-xs text-violet-500 hover:text-violet-600 font-medium"
                >
                  Select All
                </button>
                <button
                  onClick={() => setSelected(new Set())}
                  className="text-xs text-[rgb(var(--text-tertiary))] hover:text-[rgb(var(--text-secondary))]"
                >
                  Deselect All
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {questions.map((q, idx) => (
                <div key={idx} className="relative">
                  {/* Select Checkbox */}
                  <button
                    onClick={() => toggleSelect(idx)}
                    className={`absolute top-4 right-4 z-10 w-6 h-6 rounded border-2 flex items-center justify-center transition-colors ${
                      selected.has(idx)
                        ? 'bg-violet-500 border-violet-500 text-white'
                        : 'border-[rgb(var(--border-secondary))] hover:border-violet-400'
                    }`}
                  >
                    {selected.has(idx) && (
                      <CheckSquare className="w-4 h-4" />
                    )}
                  </button>

                  <div className={`transition-opacity ${selected.has(idx) ? 'opacity-100' : 'opacity-50'}`}>
                    <QuestionCard question={q} index={idx} showAnswer={true} />
                  </div>
                </div>
              ))}
            </div>

            {/* Accept Button */}
            <div className="flex items-center gap-3 justify-end pt-2">
              {onClose && (
                <button onClick={onClose} className="btn-secondary py-2 px-4 text-sm">Cancel</button>
              )}
              <button
                onClick={handleAccept}
                disabled={selected.size === 0}
                className="btn-primary py-2 px-5 text-sm disabled:opacity-50"
              >
                Add {selected.size} Question{selected.size !== 1 ? 's' : ''} to Bank
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
