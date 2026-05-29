import { useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';

const COLORS = {
  correct: '#22c55e',
  wrong: '#ef4444',
  unanswered: '#64748b',
  easy: '#22c55e',
  medium: '#f59e0b',
  hard: '#ef4444',
};

const chartTheme = {
  background: 'transparent',
  textColor: '#94a3b8',
  gridColor: '#1e293b',
  tooltipBg: '#1e293b',
  tooltipBorder: '#334155',
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 shadow-xl">
      <p className="text-xs font-medium text-white mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-xs" style={{ color: p.color }}>
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  );
};

export default function Charts({ sections, result }) {
  // Topic-wise accuracy (group by section)
  const sectionData = useMemo(() => {
    if (!result?.sectionResults) return [];
    return result.sectionResults.map((sr) => ({
      name: sr.sectionName || sr.name || 'Section',
      correct: sr.correct,
      wrong: sr.wrong,
      skipped: sr.skipped || sr.unanswered || 0,
      score: sr.score,
      total: sr.total,
      accuracy: sr.total > 0 ? Math.round((sr.correct / sr.total) * 100) : 0,
    }));
  }, [result]);

  // Difficulty breakdown from questions
  const difficultyData = useMemo(() => {
    if (!sections) return [];
    const stats = { easy: { total: 0, correct: 0 }, medium: { total: 0, correct: 0 }, hard: { total: 0, correct: 0 } };

    sections.forEach((section) => {
      section.questions?.forEach((q) => {
        const diff = q.difficulty || 'medium';
        if (stats[diff]) {
          stats[diff].total++;
          if (q.isCorrect) stats[diff].correct++;
        }
      });
    });

    return Object.entries(stats)
      .filter(([, v]) => v.total > 0)
      .map(([key, val]) => ({
        name: key.charAt(0).toUpperCase() + key.slice(1),
        value: val.total,
        correct: val.correct,
        accuracy: val.total > 0 ? Math.round((val.correct / val.total) * 100) : 0,
        color: COLORS[key],
      }));
  }, [sections]);

  // Overall breakdown pie
  const overallPie = useMemo(() => {
    if (!result) return [];
    return [
      { name: 'Correct', value: result.correct || 0, color: COLORS.correct },
      { name: 'Wrong', value: result.wrong || 0, color: COLORS.wrong },
      { name: 'Unanswered', value: result.unanswered || 0, color: COLORS.unanswered },
    ].filter((d) => d.value > 0);
  }, [result]);

  // Time per question (from review sections)
  const timeData = useMemo(() => {
    if (!sections) return [];
    let qNum = 0;
    const data = [];
    sections.forEach((section) => {
      section.questions?.forEach((q) => {
        qNum++;
        data.push({
          name: `Q${qNum}`,
          time: q.timeTaken || 0,
          correct: q.isCorrect,
        });
      });
    });
    return data.slice(0, 50); // Limit to first 50
  }, [sections]);

  return (
    <div className="space-y-6">
      {/* Row 1: Overall Pie + Difficulty Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Overall Result Pie */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))] mb-4">Overall Breakdown</h3>
          <div className="h-52">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={overallPie}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {overallPie.map((entry, i) => (
                    <Cell key={i} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  formatter={(value) => (
                    <span className="text-xs text-[rgb(var(--text-secondary))]">{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Difficulty Breakdown */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))] mb-4">Difficulty Analysis</h3>
          {difficultyData.length > 0 ? (
            <div className="space-y-4">
              {difficultyData.map((d) => (
                <div key={d.name}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium" style={{ color: d.color }}>{d.name}</span>
                    <span className="text-xs text-[rgb(var(--text-tertiary))]">
                      {d.correct}/{d.value} correct ({d.accuracy}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-700">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${d.accuracy}%`, backgroundColor: d.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[rgb(var(--text-tertiary))] text-center py-8">No difficulty data available</p>
          )}
        </div>
      </div>

      {/* Row 2: Section-wise Performance */}
      {sectionData.length > 1 && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))] mb-4">Section-wise Performance</h3>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={sectionData} barGap={2}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridColor} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: chartTheme.textColor, fontSize: 11 }}
                  axisLine={{ stroke: chartTheme.gridColor }}
                />
                <YAxis
                  tick={{ fill: chartTheme.textColor, fontSize: 11 }}
                  axisLine={{ stroke: chartTheme.gridColor }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="correct" fill={COLORS.correct} name="Correct" radius={[4, 4, 0, 0]} />
                <Bar dataKey="wrong" fill={COLORS.wrong} name="Wrong" radius={[4, 4, 0, 0]} />
                <Bar dataKey="skipped" fill={COLORS.unanswered} name="Skipped" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Row 3: Time per Question */}
      {timeData.length > 0 && timeData.some((d) => d.time > 0) && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))] mb-4">Time per Question (seconds)</h3>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={timeData}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridColor} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: chartTheme.textColor, fontSize: 10 }}
                  axisLine={{ stroke: chartTheme.gridColor }}
                  interval={timeData.length > 20 ? Math.floor(timeData.length / 10) : 0}
                />
                <YAxis
                  tick={{ fill: chartTheme.textColor, fontSize: 11 }}
                  axisLine={{ stroke: chartTheme.gridColor }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="time" name="Time (s)" radius={[2, 2, 0, 0]}>
                  {timeData.map((entry, i) => (
                    <Cell key={i} fill={entry.correct ? COLORS.correct : COLORS.wrong} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center gap-4 mt-2 justify-center text-xs text-[rgb(var(--text-tertiary))]">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-green-500" /> Correct</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-red-500" /> Wrong</span>
          </div>
        </div>
      )}
    </div>
  );
}
