import useExamStore from '../../store/examStore';

const statusStyles = {
  answered: 'bg-green-500 text-white',
  review: 'bg-amber-500 text-white',
  'not-answered': 'bg-red-500/70 text-white',
  'not-visited': 'bg-slate-700 text-slate-400',
};

export default function QuestionNav() {
  const { exam, currentSection, currentQuestion, responses, goToQuestion } = useExamStore();

  if (!exam) return null;

  const counts = { answered: 0, review: 0, 'not-answered': 0, 'not-visited': 0 };
  Object.values(responses).forEach((r) => {
    counts[r.status] = (counts[r.status] || 0) + 1;
  });

  return (
    <div className="w-64 flex-shrink-0 bg-slate-850 border-l border-slate-700 flex flex-col h-full overflow-hidden"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.95)' }}
    >
      {/* Legend */}
      <div className="p-3 border-b border-slate-700">
        <div className="grid grid-cols-2 gap-1.5 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-sm bg-green-500" />
            <span className="text-slate-400">Answered ({counts.answered})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-sm bg-amber-500" />
            <span className="text-slate-400">Review ({counts.review})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-sm bg-red-500/70" />
            <span className="text-slate-400">Visited ({counts['not-answered']})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-sm bg-slate-700" />
            <span className="text-slate-400">Not Visited ({counts['not-visited']})</span>
          </div>
        </div>
      </div>

      {/* Question Grid per Section */}
      <div className="flex-1 overflow-y-auto">
        {exam.sections.map((section, sIdx) => (
          <div key={sIdx} className="p-3 border-b border-slate-800">
            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">
              {section.name}
            </h4>
            <div className="grid grid-cols-5 gap-1.5">
              {section.questions.map((q, qIdx) => {
                const resp = responses[q._id] || { status: 'not-visited' };
                const isActive = currentSection === sIdx && currentQuestion === qIdx;

                // Calculate global number
                let num = 1;
                for (let s = 0; s < sIdx; s++) {
                  num += exam.sections[s].questions.length;
                }
                num += qIdx;

                return (
                  <button
                    key={q._id}
                    onClick={() => goToQuestion(sIdx, qIdx)}
                    className={`w-9 h-9 rounded-md text-xs font-bold flex items-center justify-center transition-all ${
                      statusStyles[resp.status]
                    } ${isActive ? 'ring-2 ring-violet-400 ring-offset-1 ring-offset-slate-900 scale-110' : 'hover:scale-105'}`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
