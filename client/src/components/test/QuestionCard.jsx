import CodeBlock from './CodeBlock';
import { Edit3, Trash2, Check, X, Tag } from 'lucide-react';

const difficultyColors = {
  easy: 'text-green-600 bg-green-50 dark:bg-green-500/10 border-green-200 dark:border-green-500/20',
  medium: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20',
  hard: 'text-red-600 bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20',
};

const typeLabels = {
  single: 'Single Correct',
  multiple: 'Multiple Correct',
};

export default function QuestionCard({ question, index, onEdit, onDelete, showAnswer = false }) {
  const optionLabels = ['A', 'B', 'C', 'D', 'E', 'F'];

  return (
    <div className="card p-5 group border border-[rgb(var(--border-primary))] shadow-sm hover:border-violet-500/30 transition-colors bg-[rgb(var(--bg-primary))]/50">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          {index !== undefined && (
            <span className="w-8 h-8 rounded-lg gradient-primary text-white text-sm font-black flex items-center justify-center shadow-sm">
              {index + 1}
            </span>
          )}
          <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[rgb(var(--bg-secondary))] text-[rgb(var(--text-secondary))] border border-[rgb(var(--border-primary))]">
            {typeLabels[question.type] || question.type}
          </span>
          <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${difficultyColors[question.difficulty] || difficultyColors.medium}`}>
            {question.difficulty}
          </span>
          {question.language && (
            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-500/10 text-blue-600 border border-blue-200 dark:border-blue-500/20">
              {question.language}
            </span>
          )}
          <span className="px-2.5 py-1 rounded-md text-[10px] font-bold tracking-wider bg-[rgb(var(--bg-secondary))] text-[rgb(var(--text-tertiary))] border border-[rgb(var(--border-primary))]">
            {question.marks} MARKS {question.negativeMarks > 0 ? `(-${question.negativeMarks})` : ''}
          </span>
        </div>

        {/* Actions */}
        {(onEdit || onDelete) && (
          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity bg-[rgb(var(--bg-secondary))] p-1 rounded-lg border border-[rgb(var(--border-primary))] shadow-sm">
            {onEdit && (
              <button
                onClick={() => onEdit(question)}
                className="p-1.5 rounded-md text-[rgb(var(--text-secondary))] hover:text-violet-600 hover:bg-violet-100 dark:hover:bg-violet-500/20 transition-colors"
                title="Edit"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => onDelete(question._id)}
                className="p-1.5 rounded-md text-[rgb(var(--text-secondary))] hover:text-red-600 hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors"
                title="Delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Question Text */}
      <div
        className="text-sm font-medium leading-relaxed text-[rgb(var(--text-primary))] mb-4 prose dark:prose-invert prose-sm max-w-none"
        dangerouslySetInnerHTML={{ __html: question.text }}
      />

      {/* Code Snippet */}
      {question.codeSnippet && (
        <div className="mb-4 rounded-xl overflow-hidden border border-[rgb(var(--border-primary))]">
          <CodeBlock code={question.codeSnippet} language={question.language} />
        </div>
      )}

      {/* Options */}
      <div className="space-y-2">
        {question.options?.map((opt, i) => {
          const isCorrectAndShown = showAnswer && opt.isCorrect;
          return (
            <div
              key={i}
              className={`flex items-start gap-3 p-3 rounded-xl text-sm transition-all border-2 ${
                isCorrectAndShown
                  ? 'bg-green-50 dark:bg-green-500/10 border-green-500 shadow-sm shadow-green-500/10'
                  : 'bg-[rgb(var(--bg-secondary))]/50 border-[rgb(var(--border-primary))] hover:border-violet-500/30'
              }`}
            >
              <span className={`w-7 h-7 rounded-${question.type === 'multiple' ? 'md' : 'full'} flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                isCorrectAndShown
                  ? 'bg-green-500 text-white shadow-sm'
                  : 'bg-[rgb(var(--bg-tertiary))] text-[rgb(var(--text-secondary))]'
              }`}>
                {optionLabels[i]}
              </span>
              <span className={`flex-1 pt-0.5 ${isCorrectAndShown ? 'font-bold text-green-700 dark:text-green-400' : 'text-[rgb(var(--text-primary))]'}`}>
                {opt.text}
              </span>
              {isCorrectAndShown && (
                <div className="bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-400 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                  <Check className="w-3 h-3" /> Correct
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Explanation */}
      {showAnswer && question.explanation && (
        <div className="mt-5 p-4 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 relative overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500"></div>
          <h4 className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider mb-2 ml-1">Explanation</h4>
          <p className="text-sm font-medium text-[rgb(var(--text-primary))] ml-1 leading-relaxed">{question.explanation}</p>
        </div>
      )}

      {/* Tags */}
      {question.tags?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2 items-center">
          <Tag className="w-3.5 h-3.5 text-[rgb(var(--text-tertiary))]" />
          {question.tags.map((tag, i) => (
            <span key={i} className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded bg-[rgb(var(--bg-secondary))] border border-[rgb(var(--border-primary))] text-[rgb(var(--text-tertiary))]">
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
