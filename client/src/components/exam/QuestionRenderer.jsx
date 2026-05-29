import useExamStore from '../../store/examStore';
import CodeBlock from '../test/CodeBlock';

export default function QuestionRenderer() {
  const { exam, currentSection, currentQuestion, responses, selectOption, markForReview, clearResponse } = useExamStore();

  const section = exam?.sections?.[currentSection];
  const question = section?.questions?.[currentQuestion];

  if (!question) {
    return (
      <div className="flex items-center justify-center h-full text-slate-400">
        No question loaded
      </div>
    );
  }

  const response = responses[question._id] || { selected: [], status: 'not-answered' };
  const isMultiple = question.type === 'multiple';
  const optionLabels = ['A', 'B', 'C', 'D', 'E', 'F'];

  // Calculate global question number
  let globalNum = 0;
  for (let s = 0; s < currentSection; s++) {
    globalNum += exam.sections[s].questions.length;
  }
  globalNum += currentQuestion + 1;

  return (
    <div className="flex-1 overflow-y-auto p-6" onDragStart={(e) => e.preventDefault()}>
      <div className="max-w-3xl mx-auto">
        {/* Question Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-violet-600 text-white text-sm font-bold flex items-center justify-center">
              {globalNum}
            </span>
            <div>
              <span className="text-xs text-slate-400">{section.name}</span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`text-xs px-2 py-0.5 rounded ${
                  question.difficulty === 'easy' ? 'bg-green-500/20 text-green-400' :
                  question.difficulty === 'hard' ? 'bg-red-500/20 text-red-400' :
                  'bg-amber-500/20 text-amber-400'
                }`}>
                  {question.difficulty}
                </span>
                <span className="text-xs text-slate-500">
                  {section.marksPerQuestion} marks 
                  {section.negativeMarks > 0 && ` | -${section.negativeMarks}`}
                </span>
                <span className="text-xs text-slate-500">
                  {isMultiple ? '(Multiple Correct)' : '(Single Correct)'}
                </span>
              </div>
            </div>
          </div>

          {/* Mark for Review + Clear */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => clearResponse(question._id)}
              className="text-xs text-slate-400 hover:text-slate-200 transition-colors px-2 py-1"
            >
              Clear
            </button>
            <button
              onClick={() => markForReview(question._id)}
              className={`text-xs px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 ${
                response.status === 'review'
                  ? 'bg-amber-500/20 text-amber-400'
                  : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill={response.status === 'review' ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
              </svg>
              {response.status === 'review' ? 'Marked' : 'Mark for Review'}
            </button>
          </div>
        </div>

        {/* Question Text */}
        <div
          className="text-base text-slate-100 mb-5 prose prose-invert prose-sm max-w-none leading-relaxed"
          dangerouslySetInnerHTML={{ __html: question.text }}
        />

        {/* Code Snippet */}
        {question.codeSnippet && (
          <div className="mb-5">
            <CodeBlock code={question.codeSnippet} language={question.language} />
          </div>
        )}

        {/* Image */}
        {question.imageUrl && (
          <div className="mb-5">
            <img src={question.imageUrl} alt="Question" className="max-w-full rounded-lg border border-slate-700" />
          </div>
        )}

        {/* Options — now using index-based selection */}
        <div className="space-y-2.5">
          {question.options?.map((opt, i) => {
            const isSelected = response.selected.includes(i);
            return (
              <button
                key={opt._id || i}
                onClick={() => selectOption(question._id, i, question.type)}
                className={`w-full flex items-start gap-3 p-4 rounded-xl border-2 text-left transition-all ${
                  isSelected
                    ? 'border-violet-500 bg-violet-500/10'
                    : 'border-slate-700 bg-slate-800/50 hover:border-slate-500 hover:bg-slate-800'
                }`}
              >
                {/* Option label */}
                <span className={`w-8 h-8 rounded-${isMultiple ? 'md' : 'full'} flex items-center justify-center text-sm font-bold flex-shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-violet-500 text-white'
                    : 'bg-slate-700 text-slate-400'
                }`}>
                  {optionLabels[i]}
                </span>

                <span className={`flex-1 text-sm ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                  {opt.text}
                </span>

                {/* Selected indicator */}
                {isSelected && (
                  <svg className="w-5 h-5 text-violet-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-slate-700">
          <button
            onClick={() => useExamStore.getState().prevQuestion()}
            disabled={currentSection === 0 && currentQuestion === 0}
            className="px-4 py-2 rounded-lg bg-slate-700 text-slate-300 text-sm hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Previous
          </button>

          <span className="text-xs text-slate-500">
            Question {globalNum} of {exam.totalQuestions}
          </span>

          <button
            onClick={() => useExamStore.getState().nextQuestion()}
            disabled={
              currentSection === exam.sections.length - 1 &&
              currentQuestion === section.questions.length - 1
            }
            className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
          >
            Next
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
