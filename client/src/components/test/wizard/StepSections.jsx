import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function StepSections({ data, onChange }) {
  const questions = data.selectedQuestions || [];
  const sections = data.sections || [{ name: 'Section 1', questions: questions.map(q => q._id || q), marksPerQuestion: 1, negativeMarks: 0.25, partialMarking: false }];
  const [expandedSection, setExpandedSection] = useState(0);

  // Multi-select state per section: { sectionIdx: Set<questionId> }
  const [selectedMap, setSelectedMap] = useState({});
  const [bulkTarget, setBulkTarget] = useState({});

  const getSelected = (sIdx) => selectedMap[sIdx] || new Set();

  const toggleSelect = (sIdx, qId) => {
    setSelectedMap(prev => {
      const next = { ...prev };
      const set = new Set(prev[sIdx] || []);
      if (set.has(qId)) set.delete(qId); else set.add(qId);
      next[sIdx] = set;
      return next;
    });
  };

  const selectAll = (sIdx) => {
    setSelectedMap(prev => ({
      ...prev,
      [sIdx]: new Set(sections[sIdx].questions.map(q => typeof q === 'object' ? q._id : q)),
    }));
  };

  const deselectAll = (sIdx) => {
    setSelectedMap(prev => ({ ...prev, [sIdx]: new Set() }));
  };

  const updateSections = (newSections) => {
    onChange({ ...data, sections: newSections });
  };

  const addSection = () => {
    updateSections([
      ...sections,
      { name: `Section ${sections.length + 1}`, questions: [], marksPerQuestion: 1, negativeMarks: 0.25, partialMarking: false },
    ]);
    setExpandedSection(sections.length);
  };

  const removeSection = (index) => {
    if (sections.length <= 1) return;
    // Move questions back to first section
    const removedQuestions = sections[index].questions;
    const newSections = sections.filter((_, i) => i !== index);
    if (removedQuestions.length > 0) {
      newSections[0].questions = [...newSections[0].questions, ...removedQuestions];
    }
    updateSections(newSections);
    setExpandedSection(Math.min(expandedSection, newSections.length - 1));
    // Clear selection for removed section
    setSelectedMap(prev => { const next = { ...prev }; delete next[index]; return next; });
  };

  const updateSection = (index, field, value) => {
    const updated = sections.map((s, i) => i === index ? { ...s, [field]: value } : s);
    updateSections(updated);
  };

  const moveQuestion = (fromSection, questionIdx, toSection) => {
    const newSections = JSON.parse(JSON.stringify(sections));
    const [moved] = newSections[fromSection].questions.splice(questionIdx, 1);
    newSections[toSection].questions.push(moved);
    updateSections(newSections);
  };

  // Bulk move selected questions from one section to another
  const bulkMoveQuestions = (fromSection, toSection) => {
    const selected = getSelected(fromSection);
    if (selected.size === 0 || toSection === fromSection) return;

    const newSections = JSON.parse(JSON.stringify(sections));
    const toMove = [];
    const remaining = [];

    newSections[fromSection].questions.forEach(qId => {
      const id = typeof qId === 'object' ? qId._id : qId;
      if (selected.has(id)) {
        toMove.push(qId);
      } else {
        remaining.push(qId);
      }
    });

    newSections[fromSection].questions = remaining;
    newSections[toSection].questions = [...newSections[toSection].questions, ...toMove];
    updateSections(newSections);

    // Clear selection
    setSelectedMap(prev => ({ ...prev, [fromSection]: new Set() }));
    setBulkTarget(prev => ({ ...prev, [fromSection]: '' }));
  };

  const removeQuestionFromSection = (sectionIdx, questionIdx) => {
    const newSections = JSON.parse(JSON.stringify(sections));
    newSections[sectionIdx].questions.splice(questionIdx, 1);
    updateSections(newSections);
  };

  // Find question data from selected questions
  const getQuestionData = (qId) => {
    const id = typeof qId === 'object' ? qId._id : qId;
    return questions.find(q => (q._id || q) === id) || { _id: id, text: `Q: ${id?.slice?.(-6) || '?'}` };
  };

  // Calculate totals
  const totalQuestions = sections.reduce((sum, s) => sum + s.questions.length, 0);
  const totalMarks = sections.reduce((sum, s) => sum + s.questions.length * (s.marksPerQuestion || 1), 0);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-[rgb(var(--text-primary))] mb-1">Sections & Marks</h2>
          <p className="text-sm text-[rgb(var(--text-secondary))]">
            Organize questions into sections and set marking scheme.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-[rgb(var(--text-secondary))]">
            {totalQuestions} Qs • {totalMarks} marks
          </span>
          <button onClick={addSection} className="btn-primary py-1.5 px-3 text-sm">
            + Add Section
          </button>
        </div>
      </div>

      {/* Sections */}
      <div className="space-y-3">
        {sections.map((section, sIdx) => {
          const selected = getSelected(sIdx);
          const hasSelection = selected.size > 0;

          return (
            <div
              key={sIdx}
              className="card overflow-hidden"
            >
              {/* Section Header */}
              <div
                onClick={() => setExpandedSection(expandedSection === sIdx ? -1 : sIdx)}
                className="flex items-center justify-between p-4 cursor-pointer hover:bg-[rgb(var(--bg-secondary))] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg gradient-primary text-white text-sm font-bold flex items-center justify-center">
                    {sIdx + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-[rgb(var(--text-primary))]">{section.name}</p>
                    <p className="text-xs text-[rgb(var(--text-tertiary))]">
                      {section.questions.length} questions • {section.marksPerQuestion} marks each • -{section.negativeMarks} negative
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {sections.length > 1 && (
                    <button
                      onClick={(e) => { e.stopPropagation(); removeSection(sIdx); }}
                      className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                      title="Remove section"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                  <svg
                    className={`w-5 h-5 text-[rgb(var(--text-tertiary))] transition-transform ${expandedSection === sIdx ? 'rotate-180' : ''}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>

              {/* Section Body */}
              <AnimatePresence>
                {expandedSection === sIdx && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 border-t" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                      {/* Section Settings */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 py-4">
                        <div>
                          <label className="block text-xs font-medium text-[rgb(var(--text-tertiary))] mb-1">Section Name</label>
                          <input
                            type="text"
                            value={section.name}
                            onChange={(e) => updateSection(sIdx, 'name', e.target.value)}
                            className="input-field py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[rgb(var(--text-tertiary))] mb-1">Marks Per Q</label>
                          <input
                            type="number"
                            value={section.marksPerQuestion}
                            onChange={(e) => updateSection(sIdx, 'marksPerQuestion', parseFloat(e.target.value) || 1)}
                            min={0} step={0.5}
                            className="input-field py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[rgb(var(--text-tertiary))] mb-1">Negative Marks</label>
                          <input
                            type="number"
                            value={section.negativeMarks}
                            onChange={(e) => updateSection(sIdx, 'negativeMarks', parseFloat(e.target.value) || 0)}
                            min={0} step={0.25}
                            className="input-field py-2 text-sm"
                          />
                        </div>
                        <div className="flex items-end">
                          <label className="flex items-center gap-2 cursor-pointer pb-2">
                            <input
                              type="checkbox"
                              checked={section.partialMarking || false}
                              onChange={(e) => updateSection(sIdx, 'partialMarking', e.target.checked)}
                              className="w-4 h-4 rounded border-gray-300 text-violet-600 focus:ring-violet-500"
                            />
                            <span className="text-sm text-[rgb(var(--text-secondary))]">Partial Marking</span>
                          </label>
                        </div>
                      </div>

                      {/* Bulk Action Bar — shows when questions are selected */}
                      {hasSelection && sections.length > 1 && (
                        <div className="flex items-center gap-3 p-3 mb-3 rounded-xl bg-violet-500/10 border border-violet-500/20 animate-fade-in">
                          <span className="text-sm font-medium text-violet-600 dark:text-violet-400 flex-shrink-0">
                            {selected.size} selected
                          </span>
                          <div className="flex items-center gap-2 flex-1">
                            <span className="text-xs text-[rgb(var(--text-tertiary))]">Move to →</span>
                            <select
                              value={bulkTarget[sIdx] || ''}
                              onChange={(e) => setBulkTarget(prev => ({ ...prev, [sIdx]: e.target.value }))}
                              className="text-xs px-2 py-1.5 rounded-lg border bg-transparent flex-1 max-w-[180px]"
                              style={{ borderColor: 'rgb(var(--border-primary))', color: 'rgb(var(--text-primary))' }}
                            >
                              <option value="" disabled>Select section...</option>
                              {sections.map((s, i) => i !== sIdx && (
                                <option key={i} value={i}>{s.name}</option>
                              ))}
                            </select>
                            <button
                              onClick={() => bulkMoveQuestions(sIdx, parseInt(bulkTarget[sIdx]))}
                              disabled={!bulkTarget[sIdx] && bulkTarget[sIdx] !== 0}
                              className="px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              Move
                            </button>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <button
                              onClick={() => selectAll(sIdx)}
                              className="text-xs text-violet-500 hover:text-violet-400 font-medium px-2 py-1"
                            >
                              All
                            </button>
                            <span className="text-[rgb(var(--text-tertiary))]">|</span>
                            <button
                              onClick={() => deselectAll(sIdx)}
                              className="text-xs text-violet-500 hover:text-violet-400 font-medium px-2 py-1"
                            >
                              None
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Questions in section */}
                      {section.questions.length === 0 ? (
                        <div className="py-6 text-center text-sm text-[rgb(var(--text-tertiary))] border-2 border-dashed rounded-lg" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                          No questions in this section. Move questions from other sections or go back to add more.
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-80 overflow-y-auto">
                          {section.questions.map((qId, qIdx) => {
                            const q = getQuestionData(qId);
                            const qIdStr = typeof qId === 'object' ? qId._id : qId;
                            const isSelected = selected.has(qIdStr);
                            return (
                              <div
                                key={qId?._id || qId || qIdx}
                                className={`flex items-center gap-3 p-2.5 rounded-lg transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-violet-500/10 border border-violet-500/30'
                                    : 'border border-transparent'
                                }`}
                                style={!isSelected ? { backgroundColor: 'rgb(var(--bg-secondary))' } : {}}
                                onClick={() => sections.length > 1 && toggleSelect(sIdx, qIdStr)}
                              >
                                {/* Checkbox for multi-select (only when >1 section) */}
                                {sections.length > 1 && (
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => toggleSelect(sIdx, qIdStr)}
                                    onClick={(e) => e.stopPropagation()}
                                    className="w-4 h-4 rounded border-gray-300 text-violet-600 focus:ring-violet-500 cursor-pointer flex-shrink-0"
                                  />
                                )}

                                <span className="text-xs font-bold text-[rgb(var(--text-tertiary))] w-6">
                                  Q{qIdx + 1}
                                </span>
                                <span
                                  className="flex-1 text-sm text-[rgb(var(--text-primary))] truncate"
                                  dangerouslySetInnerHTML={{ __html: q.text?.replace(/<[^>]*>/g, '')?.slice(0, 80) || 'Question' }}
                                />

                                {/* Move to other section (single question fallback) */}
                                {sections.length > 1 && !hasSelection && (
                                  <select
                                    onChange={(e) => {
                                      const target = parseInt(e.target.value);
                                      if (target !== sIdx) moveQuestion(sIdx, qIdx, target);
                                      e.target.value = '';
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-xs px-2 py-1 rounded border bg-transparent"
                                    style={{ borderColor: 'rgb(var(--border-primary))', color: 'rgb(var(--text-tertiary))' }}
                                    defaultValue=""
                                  >
                                    <option value="" disabled>Move to...</option>
                                    {sections.map((s, i) => i !== sIdx && (
                                      <option key={i} value={i}>{s.name}</option>
                                    ))}
                                  </select>
                                )}

                                <button
                                  onClick={(e) => { e.stopPropagation(); removeQuestionFromSection(sIdx, qIdx); }}
                                  className="p-1 rounded text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                                  title="Remove from section"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                  </svg>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
