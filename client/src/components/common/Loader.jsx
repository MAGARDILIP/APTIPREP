export default function Loader({ size = 'md', text = '' }) {
  const sizes = {
    sm: 'w-6 h-6 border-2',
    md: 'w-10 h-10 border-3',
    lg: 'w-16 h-16 border-4',
  };

  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div
        className={`${sizes[size]} rounded-full border-violet-200 dark:border-violet-900 border-t-violet-600 dark:border-t-violet-400 animate-spin`}
      />
      {text && (
        <p className="text-sm text-[rgb(var(--text-tertiary))] animate-pulse">{text}</p>
      )}
    </div>
  );
}
