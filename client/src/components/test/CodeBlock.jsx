import { useEffect } from 'react';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import python from 'highlight.js/lib/languages/python';
import java from 'highlight.js/lib/languages/java';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import sql from 'highlight.js/lib/languages/sql';
import 'highlight.js/styles/github-dark.css';

// Register languages
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('python', python);
hljs.registerLanguage('java', java);
hljs.registerLanguage('c', c);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('sql', sql);

export default function CodeBlock({ code, language = 'javascript', showLineNumbers = true }) {
  const langLabel = {
    javascript: 'JavaScript', python: 'Python', java: 'Java',
    c: 'C', cpp: 'C++', sql: 'SQL', js: 'JavaScript',
  };

  let highlighted;
  try {
    highlighted = hljs.highlight(code, { language: language || 'javascript' }).value;
  } catch {
    highlighted = hljs.highlightAuto(code).value;
  }

  const lines = code.split('\n');

  return (
    <div className="rounded-lg overflow-hidden my-3 border border-slate-700">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700">
        <span className="text-xs font-medium text-slate-400">
          {langLabel[language] || language?.toUpperCase() || 'Code'}
        </span>
        <button
          onClick={() => navigator.clipboard.writeText(code)}
          className="text-xs text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          Copy
        </button>
      </div>

      {/* Code */}
      <div className="overflow-x-auto">
        <pre className="!bg-slate-900 !m-0 !p-0">
          <code className="block p-4 text-sm font-mono leading-relaxed">
            {showLineNumbers ? (
              <table className="border-collapse w-full">
                <tbody>
                  {lines.map((line, i) => (
                    <tr key={i} className="hover:bg-slate-800/50">
                      <td className="text-right pr-4 select-none text-slate-600 text-xs w-8 align-top">
                        {i + 1}
                      </td>
                      <td
                        className="text-slate-200"
                        dangerouslySetInnerHTML={{
                          __html: hljs.highlight(line || ' ', { language: language || 'javascript' }).value,
                        }}
                      />
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <span dangerouslySetInnerHTML={{ __html: highlighted }} />
            )}
          </code>
        </pre>
      </div>
    </div>
  );
}
