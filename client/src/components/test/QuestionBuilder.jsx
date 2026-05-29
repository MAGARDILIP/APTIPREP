import { useState, useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import CodeBlock from './CodeBlock';
import api from '../../utils/api';

// Simple toolbar button
const ToolbarButton = ({ onClick, active, children, title }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className={`p-1.5 rounded transition-colors text-sm ${
      active
        ? 'bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400'
        : 'text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-tertiary))]'
    }`}
  >
    {children}
  </button>
);

// TipTap Editor Toolbar
const EditorToolbar = ({ editor }) => {
  if (!editor) return null;

  return (
    <div className="flex flex-wrap items-center gap-0.5 p-2 border-b" style={{ borderColor: 'rgb(var(--border-primary))' }}>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBold().run()}
        active={editor.isActive('bold')}
        title="Bold (Ctrl+B)"
      >
        <strong>B</strong>
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleItalic().run()}
        active={editor.isActive('italic')}
        title="Italic (Ctrl+I)"
      >
        <em>I</em>
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        active={editor.isActive('underline')}
        title="Underline (Ctrl+U)"
      >
        <span className="underline">U</span>
      </ToolbarButton>
      <div className="w-px h-5 bg-[rgb(var(--border-primary))] mx-1" />
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        active={editor.isActive('bulletList')}
        title="Bullet List"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        active={editor.isActive('orderedList')}
        title="Numbered List"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
        </svg>
      </ToolbarButton>
      <div className="w-px h-5 bg-[rgb(var(--border-primary))] mx-1" />
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        active={editor.isActive('codeBlock')}
        title="Code Block"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
        </svg>
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleCode().run()}
        active={editor.isActive('code')}
        title="Inline Code"
      >
        <code className="text-xs">{`</>`}</code>
      </ToolbarButton>
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        active={editor.isActive('blockquote')}
        title="Quote"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
        </svg>
      </ToolbarButton>
    </div>
  );
};

export default function QuestionBuilder({
  initialData = null,
  onSave,
  onCancel,
  isEditing = false,
}) {
  const [type, setType] = useState(initialData?.type || 'single');
  const [options, setOptions] = useState(
    initialData?.options || [
      { text: '', isCorrect: false },
      { text: '', isCorrect: false },
      { text: '', isCorrect: false },
      { text: '', isCorrect: false },
    ]
  );
  const [explanation, setExplanation] = useState(initialData?.explanation || '');
  const [subject, setSubject] = useState(initialData?.subject || '');
  const [topic, setTopic] = useState(initialData?.topic || '');
  const [language, setLanguage] = useState(initialData?.language || '');
  const [difficulty, setDifficulty] = useState(initialData?.difficulty || 'medium');
  const [marks, setMarks] = useState(initialData?.marks || 1);
  const [negativeMarks, setNegativeMarks] = useState(initialData?.negativeMarks || 0.25);
  const [tags, setTags] = useState(initialData?.tags?.join(', ') || '');
  const [codeSnippet, setCodeSnippet] = useState(initialData?.codeSnippet || '');
  const [group, setGroup] = useState(initialData?.group || '');
  const [availableGroups, setAvailableGroups] = useState([]);
  const [isNewGroup, setIsNewGroup] = useState(false);
  const [error, setError] = useState('');

  // Fetch available groups on mount
  useEffect(() => {
    api.get('/questions/groups')
      .then(({ data }) => setAvailableGroups(data.groups || []))
      .catch(() => {});
  }, []);

  const isMultiple = type === 'multiple';

  // TipTap editor
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Placeholder.configure({
        placeholder: 'Write your question here... (supports bold, italic, code blocks, lists)',
      }),
    ],
    content: initialData?.text || '',
    editorProps: {
      attributes: {
        class: 'prose dark:prose-invert prose-sm max-w-none p-4 min-h-[120px] focus:outline-none',
      },
    },
  });

  const addOption = () => {
    if (options.length < 6) {
      setOptions([...options, { text: '', isCorrect: false }]);
    }
  };

  const removeOption = (index) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index));
    }
  };

  const updateOption = (index, field, value) => {
    const updated = [...options];
    if (field === 'isCorrect' && !isMultiple) {
      // Single correct: deselect all others
      updated.forEach((opt, i) => { opt.isCorrect = i === index ? value : false; });
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    setOptions(updated);
  };

  const handleSave = () => {
    setError('');
    const text = editor?.getHTML() || '';

    if (!text || text === '<p></p>') {
      setError('Question text is required');
      return;
    }

    if (options.filter(o => o.text.trim()).length < 2) {
      setError('At least 2 options are required');
      return;
    }

    const correctCount = options.filter(o => o.isCorrect).length;
    if (correctCount === 0) {
      setError('Mark at least one correct answer');
      return;
    }

    if (!isMultiple && correctCount > 1) {
      setError('Single correct type allows only one correct answer');
      return;
    }

    if (!group.trim()) {
      setError('Group is required. Select an existing group or create a new one.');
      return;
    }


    const question = {
      type,
      text,
      options: options.filter(o => o.text.trim()),
      explanation,
      subject,
      topic,
      language: language || '',
      difficulty,
      marks: parseFloat(marks) || 1,
      negativeMarks: parseFloat(negativeMarks) || 0,
      tags: tags.split(',').map(t => t.trim()).filter(Boolean),
      codeSnippet,
      group: group.trim(),
    };

    onSave(question);
  };

  const optionLabels = ['A', 'B', 'C', 'D', 'E', 'F'];

  return (
    <div className="card p-6 animate-fade-in">
      <h3 className="text-lg font-semibold text-[rgb(var(--text-primary))] mb-4">
        {isEditing ? 'Edit Question' : 'Add Question'}
      </h3>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      {/* Type Selector */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">Question Type</label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {[
            { value: 'single', label: 'Single Correct', icon: '○' },
            { value: 'multiple', label: 'Multiple Correct', icon: '☐' },
          ].map(t => (
            <button
              key={t.value}
              type="button"
              onClick={() => setType(t.value)}
              className={`p-3 rounded-lg border text-sm font-medium transition-all ${
                type === t.value
                  ? 'border-violet-500 bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400'
                  : 'border-[rgb(var(--border-primary))] text-[rgb(var(--text-secondary))] hover:bg-[rgb(var(--bg-tertiary))]'
              }`}
            >
              <span className="text-lg">{t.icon}</span>
              <p className="mt-1">{t.label}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Question Text (TipTap Editor) */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">Question Text *</label>
        <div className="rounded-xl border border-[rgb(var(--border-primary))] overflow-hidden bg-[rgb(var(--bg-primary))]">
          <EditorToolbar editor={editor} />
          <EditorContent editor={editor} />
        </div>
      </div>


      {/* Options */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-2">
          Options * ({isMultiple ? 'Select all correct answers' : 'Select the correct answer'})
        </label>
        <div className="space-y-2">
          {options.map((opt, index) => (
            <div key={index} className="flex items-center gap-3">
              <span className="text-sm font-bold text-[rgb(var(--text-tertiary))] w-6">
                {optionLabels[index]}
              </span>

              {/* Correct toggle */}
              <button
                type="button"
                onClick={() => updateOption(index, 'isCorrect', !opt.isCorrect)}
                className={`w-6 h-6 rounded-${isMultiple ? 'md' : 'full'} border-2 flex items-center justify-center transition-colors flex-shrink-0 ${
                  opt.isCorrect
                    ? 'border-green-500 bg-green-500 text-white'
                    : 'border-[rgb(var(--border-secondary))] hover:border-green-400'
                }`}
              >
                {opt.isCorrect && (
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>

              <input
                type="text"
                value={opt.text}
                onChange={(e) => updateOption(index, 'text', e.target.value)}
                placeholder={`Option ${optionLabels[index]}`}
                className="input-field flex-1 py-2 text-sm"
              />

              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => removeOption(index)}
                  className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          ))}
        </div>

        {options.length < 6 && (
          <button
            type="button"
            onClick={addOption}
            className="mt-2 text-sm text-violet-500 hover:text-violet-600 font-medium flex items-center gap-1"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Option
          </button>
        )}
      </div>

      {/* Metadata Row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
        <div>
          <label className="block text-xs font-medium text-[rgb(var(--text-tertiary))] mb-1">Subject</label>
          <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Mathematics" className="input-field py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-[rgb(var(--text-tertiary))] mb-1">Topic</label>
          <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Algebra" className="input-field py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-[rgb(var(--text-tertiary))] mb-1">Group *</label>
          {isNewGroup ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={group}
                onChange={(e) => setGroup(e.target.value)}
                placeholder="Enter new group name"
                className="input-field py-2 text-sm flex-1"
                autoFocus
              />
              <button
                type="button"
                onClick={() => { setIsNewGroup(false); setGroup(''); }}
                className="p-2 rounded-lg text-[rgb(var(--text-tertiary))] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                title="Cancel"
              >
                ✕
              </button>
            </div>
          ) : (
            <select
              value={group}
              onChange={(e) => {
                if (e.target.value === '__new__') {
                  setIsNewGroup(true);
                  setGroup('');
                } else {
                  setGroup(e.target.value);
                }
              }}
              className="input-field py-2 text-sm"
            >
              <option value="">Select a group...</option>
              {availableGroups.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
              <option value="__new__">+ Create new group</option>
            </select>
          )}
        </div>
        <div>
          <label className="block text-xs font-medium text-[rgb(var(--text-tertiary))] mb-1">Difficulty</label>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="input-field py-2 text-sm">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[rgb(var(--text-tertiary))] mb-1">Tags</label>
          <input type="text" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="comma, separated" className="input-field py-2 text-sm" />
        </div>
      </div>

      {/* Marks */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div>
          <label className="block text-xs font-medium text-[rgb(var(--text-tertiary))] mb-1">Marks</label>
          <input type="number" value={marks} onChange={(e) => setMarks(e.target.value)} min={0} step={0.5} className="input-field py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-[rgb(var(--text-tertiary))] mb-1">Negative Marks</label>
          <input type="number" value={negativeMarks} onChange={(e) => setNegativeMarks(e.target.value)} min={0} step={0.25} className="input-field py-2 text-sm" />
        </div>
      </div>

      {/* Explanation */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Explanation / Solution</label>
        <textarea
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          placeholder="Explain why the correct answer is right..."
          rows={3}
          className="input-field text-sm"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 justify-end">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-secondary py-2 px-4 text-sm">Cancel</button>
        )}
        <button type="button" onClick={handleSave} className="btn-primary py-2 px-5 text-sm">
          {isEditing ? 'Update Question' : 'Add Question'}
        </button>
      </div>
    </div>
  );
}
