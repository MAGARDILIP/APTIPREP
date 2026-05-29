import { useState, useCallback } from 'react';
import Papa from 'papaparse';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../utils/api';

export default function BulkImport({ onImportComplete, onClose }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [errors, setErrors] = useState([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = useCallback((selectedFile) => {
    if (!selectedFile) return;

    const ext = selectedFile.name.split('.').pop().toLowerCase();
    if (!['csv', 'json'].includes(ext)) {
      setErrors([{ row: 0, message: 'Only CSV and JSON files are supported' }]);
      return;
    }

    setFile(selectedFile);
    setErrors([]);
    setResult(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target.result;

      if (ext === 'csv') {
        // Parse CSV with PapaParse for preview
        const parsed = Papa.parse(content, {
          header: true,
          skipEmptyLines: true,
          transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, '_'),
        });

        if (parsed.errors.length > 0) {
          setErrors(parsed.errors.map((err, i) => ({
            row: err.row || i + 1,
            message: err.message,
          })));
        }

        setPreview({
          type: 'csv',
          columns: parsed.meta.fields || [],
          data: parsed.data.slice(0, 20), // Show first 20 rows
          totalRows: parsed.data.length,
        });
      } else {
        // Parse JSON
        try {
          const data = JSON.parse(content);
          if (!Array.isArray(data)) {
            setErrors([{ row: 0, message: 'JSON must be an array of question objects' }]);
            return;
          }

          setPreview({
            type: 'json',
            data: data.slice(0, 20),
            totalRows: data.length,
          });
        } catch (err) {
          setErrors([{ row: 0, message: `Invalid JSON: ${err.message}` }]);
        }
      }
    };
    reader.readAsText(selectedFile);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    const droppedFile = e.dataTransfer.files[0];
    handleFile(droppedFile);
  }, [handleFile]);

  const handleImport = async () => {
    if (!file) return;
    setImporting(true);
    setErrors([]);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const { data } = await api.post('/questions/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setResult(data);
      if (data.errors?.length > 0) {
        setErrors(data.errors);
      }

      if (data.imported > 0 && onImportComplete) {
        onImportComplete(data.questions);
      }
    } catch (err) {
      setErrors([{ row: 0, message: err.response?.data?.message || 'Import failed' }]);
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = async () => {
    try {
      const { data } = await api.get('/questions/template/csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'question_template.csv';
      link.click();
      window.URL.revokeObjectURL(url);
    } catch {
      // Fallback: create template client-side
      const csv = 'question_text,type,option_a,option_b,option_c,option_d,correct_options,explanation,subject,topic,language,difficulty,marks,negative_marks,tags\n"What is 2 + 2?",single,"3","4","5","6",B,"2+2=4",Math,Arithmetic,,easy,1,0.25,"math,basic"';
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'question_template.csv';
      link.click();
    }
  };

  return (
    <div className="space-y-4">
      {/* Download Template */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-[rgb(var(--text-primary))]">Bulk Import Questions</h3>
        <button onClick={downloadTemplate} className="text-sm text-violet-500 hover:text-violet-600 font-medium flex items-center gap-1">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Download CSV Template
        </button>
      </div>

      {/* Drop Zone */}
      {!preview && (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer ${
            dragOver
              ? 'border-violet-500 bg-violet-50 dark:bg-violet-500/5'
              : 'border-[rgb(var(--border-primary))] hover:border-violet-400'
          }`}
          onClick={() => document.getElementById('bulk-file-input').click()}
        >
          <input
            id="bulk-file-input"
            type="file"
            accept=".csv,.json"
            onChange={(e) => handleFile(e.target.files[0])}
            className="hidden"
          />
          <svg className="w-12 h-12 mx-auto mb-4 text-[rgb(var(--text-tertiary))]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p className="text-[rgb(var(--text-primary))] font-medium">
            Drop your CSV or JSON file here
          </p>
          <p className="text-sm text-[rgb(var(--text-tertiary))] mt-1">
            or click to browse • Max 5MB
          </p>
        </div>
      )}

      {/* Preview Table */}
      {preview && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="badge-official">{preview.type.toUpperCase()}</span>
              <span className="text-sm text-[rgb(var(--text-secondary))]">
                {preview.totalRows} questions found
              </span>
              <span className="text-sm text-[rgb(var(--text-primary))] font-medium">{file?.name}</span>
            </div>
            <button
              onClick={() => { setFile(null); setPreview(null); setErrors([]); setResult(null); }}
              className="text-sm text-red-500 hover:text-red-600"
            >
              Remove
            </button>
          </div>

          {/* Data Preview */}
          <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'rgb(var(--border-primary))' }}>
            <table className="w-full text-xs">
              <thead>
                <tr style={{ backgroundColor: 'rgb(var(--bg-tertiary))' }}>
                  <th className="px-3 py-2 text-left font-medium text-[rgb(var(--text-tertiary))]">#</th>
                  {preview.type === 'csv' ? (
                    preview.columns?.slice(0, 6).map(col => (
                      <th key={col} className="px-3 py-2 text-left font-medium text-[rgb(var(--text-tertiary))]">
                        {col}
                      </th>
                    ))
                  ) : (
                    ['type', 'text', 'options', 'difficulty'].map(col => (
                      <th key={col} className="px-3 py-2 text-left font-medium text-[rgb(var(--text-tertiary))]">
                        {col}
                      </th>
                    ))
                  )}
                </tr>
              </thead>
              <tbody>
                {preview.data.slice(0, 10).map((row, i) => (
                  <tr key={i} className="border-t" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                    <td className="px-3 py-2 text-[rgb(var(--text-tertiary))]">{i + 1}</td>
                    {preview.type === 'csv' ? (
                      preview.columns?.slice(0, 6).map(col => (
                        <td key={col} className="px-3 py-2 text-[rgb(var(--text-primary))] max-w-[200px] truncate">
                          {row[col] || '-'}
                        </td>
                      ))
                    ) : (
                      <>
                        <td className="px-3 py-2 text-[rgb(var(--text-primary))]">{row.type}</td>
                        <td className="px-3 py-2 text-[rgb(var(--text-primary))] max-w-[300px] truncate">{row.text}</td>
                        <td className="px-3 py-2 text-[rgb(var(--text-primary))]">{row.options?.length || 0} opts</td>
                        <td className="px-3 py-2 text-[rgb(var(--text-primary))]">{row.difficulty}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.totalRows > 10 && (
              <div className="px-3 py-2 text-xs text-[rgb(var(--text-tertiary))] border-t" style={{ borderColor: 'rgb(var(--border-primary))' }}>
                Showing 10 of {preview.totalRows} rows
              </div>
            )}
          </div>
        </div>
      )}

      {/* Errors */}
      <AnimatePresence>
        {errors.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="p-4 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20"
          >
            <p className="text-sm font-semibold text-red-600 dark:text-red-400 mb-2">
              {errors.length} error{errors.length > 1 ? 's' : ''} found
            </p>
            <ul className="space-y-1 max-h-32 overflow-y-auto">
              {errors.slice(0, 10).map((err, i) => (
                <li key={i} className="text-xs text-red-500">
                  {err.row > 0 ? `Row ${err.row}: ` : ''}{err.message}
                </li>
              ))}
              {errors.length > 10 && (
                <li className="text-xs text-red-400">...and {errors.length - 10} more</li>
              )}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Result */}
      {result && (
        <div className="p-4 rounded-lg bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/20">
          <p className="text-sm font-semibold text-green-600 dark:text-green-400">
            ✅ {result.imported} questions imported successfully
            {result.errorCount > 0 && ` (${result.errorCount} skipped due to errors)`}
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-3 justify-end pt-2">
        {onClose && (
          <button onClick={onClose} className="btn-secondary py-2 px-4 text-sm">Cancel</button>
        )}
        {preview && !result && (
          <button
            onClick={handleImport}
            disabled={importing || preview.totalRows === 0}
            className="btn-primary py-2 px-5 text-sm flex items-center gap-2 disabled:opacity-50"
          >
            {importing ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Importing...
              </>
            ) : (
              `Import ${preview.totalRows} Questions`
            )}
          </button>
        )}
      </div>
    </div>
  );
}
