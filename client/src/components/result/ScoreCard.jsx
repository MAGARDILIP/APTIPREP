import { useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { formatDate } from '../../utils/formatters';
import toast from 'react-hot-toast';

export default function ScoreCard({ result, testTitle, userName, onClose }) {
  const cardRef = useRef(null);
  const [downloading, setDownloading] = useState(false);

  const percentage = result?.percentage?.toFixed(1) || '0';
  const isPassed = parseFloat(percentage) >= 40;

  const handleDownload = async () => {
    if (!cardRef.current) return;
    setDownloading(true);

    try {
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: '#0f172a',
        scale: 2,
        useCORS: true,
        logging: false,
      });

      const link = document.createElement('a');
      link.download = `scorecard-${testTitle?.replace(/\s+/g, '-')?.toLowerCase() || 'test'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast.success('Score card downloaded!');
    } catch (err) {
      toast.error('Failed to generate score card');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    if (!cardRef.current) return;

    try {
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: '#0f172a',
        scale: 2,
        useCORS: true,
        logging: false,
      });

      canvas.toBlob(async (blob) => {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob }),
          ]);
          toast.success('Score card copied to clipboard!');
        } catch {
          toast.error('Copy failed — try download instead');
        }
      });
    } catch {
      toast.error('Failed to generate image');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="max-w-lg w-full">
        {/* Preview Card */}
        <div
          ref={cardRef}
          className="rounded-2xl overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)',
            padding: '2px',
          }}
        >
          <div className="rounded-2xl p-6" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)' }}>
            {/* Brand Header */}
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
                  <span className="text-white font-bold text-sm">A</span>
                </div>
                <span className="text-sm font-bold text-white">AptiPrep</span>
              </div>
              <span className="text-xs text-slate-400">{formatDate(new Date())}</span>
            </div>

            {/* Test Title */}
            <h2 className="text-lg font-bold text-white mb-1 truncate">{testTitle || 'Test'}</h2>
            <p className="text-sm text-violet-300 mb-5">{userName || 'Student'}</p>

            {/* Score Circle */}
            <div className="flex items-center justify-center mb-5">
              <div
                className="w-28 h-28 rounded-full flex items-center justify-center border-4"
                style={{
                  borderColor: isPassed ? '#22c55e' : '#ef4444',
                  background: `conic-gradient(${isPassed ? '#22c55e' : '#ef4444'} ${percentage}%, transparent ${percentage}%)`,
                }}
              >
                <div className="w-20 h-20 rounded-full flex items-center justify-center flex-col"
                  style={{ background: 'linear-gradient(135deg, #0f172a, #1e1b4b)' }}
                >
                  <span className="text-2xl font-bold text-white">{percentage}%</span>
                </div>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-4 gap-2 mb-4">
              <div className="text-center p-2.5 rounded-lg bg-white/5">
                <p className="text-base font-bold text-white">{result?.score || 0}</p>
                <p className="text-[10px] text-slate-400">Score</p>
              </div>
              <div className="text-center p-2.5 rounded-lg bg-green-500/10">
                <p className="text-base font-bold text-green-400">{result?.correct || 0}</p>
                <p className="text-[10px] text-slate-400">Correct</p>
              </div>
              <div className="text-center p-2.5 rounded-lg bg-red-500/10">
                <p className="text-base font-bold text-red-400">{result?.wrong || 0}</p>
                <p className="text-[10px] text-slate-400">Wrong</p>
              </div>
              <div className="text-center p-2.5 rounded-lg bg-white/5">
                <p className="text-base font-bold text-slate-300">{result?.unanswered || 0}</p>
                <p className="text-[10px] text-slate-400">Skipped</p>
              </div>
            </div>

            {/* Rank & Percentile */}
            {(result?.rank > 0 || result?.percentile > 0) && (
              <div className="flex items-center justify-center gap-6 py-3 border-t border-white/10">
                {result.rank > 0 && (
                  <div className="text-center">
                    <p className="text-sm font-bold text-amber-400">#{result.rank}</p>
                    <p className="text-[10px] text-slate-400">Rank</p>
                  </div>
                )}
                {result.percentile > 0 && (
                  <div className="text-center">
                    <p className="text-sm font-bold text-violet-400">{result.percentile}%</p>
                    <p className="text-[10px] text-slate-400">Percentile</p>
                  </div>
                )}
              </div>
            )}

            {/* Watermark */}
            <div className="text-center mt-3">
              <p className="text-[9px] text-slate-500">Generated by AptiPrep • aptiprep.app</p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 mt-4 justify-center">
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium transition-colors disabled:opacity-60 flex items-center gap-2"
          >
            {downloading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            )}
            Download PNG
          </button>
          <button
            onClick={handleCopy}
            className="px-5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
            </svg>
            Copy
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 text-sm font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
