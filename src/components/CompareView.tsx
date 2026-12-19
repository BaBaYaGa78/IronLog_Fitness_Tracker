import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Minus } from 'lucide-react';
import { ExerciseDef, WorkoutLog } from '../types';
import {
  computeExerciseTrendSeries,
  computeMultiWeekTrend,
  computeWeeklyComparison,
  formatDeltaPct,
  formatNumber,
  getAvailableIsoWeeks,
  getIsoWeekRangeLabel,
  shiftIsoWeek,
  shortWeekLabel,
} from '../lib/math';

interface CompareViewProps {
  logs: WorkoutLog[];
  exercises: ExerciseDef[];
  selectedWeek: string;
  onChangeWeek: (isoWeek: string) => void;
  onJumpToLog: () => void;
}

type SortKey = 'volume' | 'e1rm' | 'sets' | 'name';

export function CompareView({
  logs,
  exercises,
  selectedWeek,
  onChangeWeek,
  onJumpToLog,
}: CompareViewProps) {
  const [chartMode, setChartMode] = useState<'volume' | 'exercise_e1rm'>('volume');
  const [selectedExercise, setSelectedExercise] = useState<string>('');
  const [sortKey, setSortKey] = useState<SortKey>('volume');

  const availableWeeks = useMemo(
    () => getAvailableIsoWeeks(logs, selectedWeek),
    [logs, selectedWeek]
  );

  const comparison = useMemo(
    () => computeWeeklyComparison(logs, selectedWeek, exercises),
    [logs, selectedWeek, exercises]
  );

  const trendSeries = useMemo(
    () => computeMultiWeekTrend(logs, selectedWeek, 8),
    [logs, selectedWeek]
  );

  const loggedExerciseNames = useMemo(() => {
    const names = new Set<string>();
    logs.forEach((l) => {
      if (l.set_type !== 'warmup') names.add(l.exercise);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [logs]);

  const activeTrendExercise =
    selectedExercise && loggedExerciseNames.includes(selectedExercise)
      ? selectedExercise
      : loggedExerciseNames[0] ?? '';

  const exerciseTrend = useMemo(
    () =>
      activeTrendExercise
        ? computeExerciseTrendSeries(logs, activeTrendExercise, selectedWeek, 8)
        : [],
    [logs, activeTrendExercise, selectedWeek]
  );

  const sortedExerciseRows = useMemo(() => {
    const rows = [...comparison.exerciseRows];
    rows.sort((a, b) => {
      if (sortKey === 'name') return a.exercise.localeCompare(b.exercise);
      if (sortKey === 'e1rm') return b.currentBestE1rm - a.currentBestE1rm || b.prevBestE1rm - a.prevBestE1rm;
      if (sortKey === 'sets') return b.currentWorkingSets - a.currentWorkingSets;
      return b.currentVolume - a.currentVolume || b.prevVolume - a.prevVolume;
    });
    return rows;
  }, [comparison.exerciseRows, sortKey]);

  const hasAnyLogs = logs.some((l) => l.set_type !== 'warmup');
  const setDelta = comparison.currentWorkingSets - comparison.prevWorkingSets;
  const maxMuscleSets = Math.max(
    12,
    ...comparison.muscleGroupRows.map((m) => Math.max(m.currentSets, m.prevSets))
  );

  const renderDeltaBadge = (val: number | null, suffix = '') => {
    if (val === null) {
      return <span className="text-[#71717A] font-mono tabular-nums">—</span>;
    }
    if (val > 0) {
      return (
        <span className="inline-flex items-center gap-0.5 text-emerald-400 font-mono tabular-nums">
          <ArrowUpRight className="h-3.5 w-3.5" />+{formatNumber(val)}
          {suffix}
        </span>
      );
    }
    if (val < 0) {
      return (
        <span className="inline-flex items-center gap-0.5 text-rose-400 font-mono tabular-nums">
          <ArrowDownRight className="h-3.5 w-3.5" />
          {formatNumber(val)}
          {suffix}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-0.5 text-[#A1A1AA] font-mono tabular-nums">
        <Minus className="h-3 w-3" />0{suffix}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + ISO Week Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#24242B]">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F4F4F5]">
            Weekly Intensity Comparison
          </h1>
          <p className="mt-0.5 text-xs text-[#A1A1AA]">
            Comparing <span className="font-mono text-amber-400">{selectedWeek}</span> vs{' '}
            <span className="font-mono text-[#D4D4D8]">{comparison.prevWeek}</span>
            <span aria-hidden="true"> · </span>
            Warmup sets excluded
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeWeek(shiftIsoWeek(selectedWeek, -1))}
            aria-label="Previous ISO week"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#24242B] bg-[#121216] text-[#A1A1AA] hover:border-[#3A3A46] hover:text-[#F4F4F5] transition-colors shrink-0"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <select
            value={selectedWeek}
            onChange={(e) => onChangeWeek(e.target.value)}
            aria-label="Select ISO week"
            className="min-h-[44px] rounded-xl border border-[#24242B] bg-[#121216] px-3 text-sm font-mono tabular-nums text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
          >
            {availableWeeks.map((w) => (
              <option key={w} value={w}>
                {w} ({getIsoWeekRangeLabel(w)})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onChangeWeek(shiftIsoWeek(selectedWeek, 1))}
            aria-label="Next ISO week"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#24242B] bg-[#121216] text-[#A1A1AA] hover:border-[#3A3A46] hover:text-[#F4F4F5] transition-colors shrink-0"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-[#24242B] bg-[#121216] p-4 sm:p-5">
          <div className="text-xs text-[#A1A1AA]">Weekly Volume</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#F4F4F5]">
            {formatNumber(comparison.currentTotalVolume)}
            <span className="ml-1 text-xs font-normal text-[#71717A]">lb</span>
          </div>
          <div className="mt-1 text-xs flex items-center gap-2">
            <span
              className={
                comparison.volumeDeltaPct === null
                  ? 'text-[#71717A]'
                  : comparison.volumeDeltaPct > 0
                  ? 'text-emerald-400'
                  : comparison.volumeDeltaPct < 0
                  ? 'text-rose-400'
                  : 'text-[#A1A1AA]'
              }
            >
              {formatDeltaPct(comparison.currentTotalVolume, comparison.prevTotalVolume)}
            </span>
            <span className="text-[#71717A] font-mono tabular-nums">
              vs {formatNumber(comparison.prevTotalVolume)}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#24242B] bg-[#121216] p-4 sm:p-5">
          <div className="text-xs text-[#A1A1AA]">Working Sets</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#F4F4F5]">
            {comparison.currentWorkingSets}
          </div>
          <div className="mt-1 text-xs flex items-center gap-2">
            <span
              className={
                setDelta > 0
                  ? 'text-emerald-400 font-mono tabular-nums'
                  : setDelta < 0
                  ? 'text-rose-400 font-mono tabular-nums'
                  : 'text-[#A1A1AA] font-mono tabular-nums'
              }
            >
              {setDelta > 0 ? `+${setDelta}` : setDelta} sets
            </span>
            <span className="text-[#71717A] font-mono tabular-nums">
              vs {comparison.prevWorkingSets}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#24242B] bg-[#121216] p-4 sm:p-5">
          <div className="text-xs text-[#A1A1AA]">Muscles Trained</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-[#F4F4F5]">
            {comparison.activeMuscleGroups}
            <span className="ml-1 text-sm font-normal text-[#71717A]">/ 10</span>
          </div>
          <div className="mt-1 text-xs text-[#71717A]">
            Across all tracked groups
          </div>
        </div>

        <div className="rounded-2xl border border-[#24242B] bg-[#121216] p-4 sm:p-5">
          <div className="text-xs text-[#A1A1AA]">Under 6 Sets</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-amber-400">
            {comparison.laggingMuscleGroups.length}
            <span className="ml-1 text-sm font-normal text-[#71717A]">/ 10</span>
          </div>
          <div className="mt-1 text-xs text-[#71717A] truncate">
            {comparison.laggingMuscleGroups.length === 0
              ? 'All groups on target'
              : `${comparison.laggingMuscleGroups.slice(0, 2).join(', ')}${
                  comparison.laggingMuscleGroups.length > 2 ? '…' : ''
                }`}
          </div>
        </div>
      </div>

      {!hasAnyLogs ? (
        <div className="rounded-2xl border border-dashed border-[#2A2A33] bg-[#0F0F13] px-6 py-12 text-center">
          <h2 className="text-base font-semibold text-[#F4F4F5]">
            No working sets recorded yet
          </h2>
          <p className="mt-1.5 text-sm text-[#A1A1AA] max-w-md mx-auto">
            Log your first session and weekly volume deltas, Best e1RM shifts, and 8-week trend charts will populate automatically.
          </p>
          <button
            type="button"
            onClick={onJumpToLog}
            className="mt-5 min-h-[44px] px-5 rounded-xl bg-amber-500 text-[#09090B] text-sm font-semibold hover:bg-amber-400 transition-colors"
          >
            Go to Log Workout
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Multi-Week Trend Chart */}
          <section className="lg:col-span-7 rounded-2xl border border-[#24242B] bg-[#121216] p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-semibold text-[#F4F4F5]">
                  8-Week Trend
                </h2>
                <p className="text-xs text-[#71717A]">
                  Ending {selectedWeek} ({getIsoWeekRangeLabel(selectedWeek)})
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0C0C0F] border border-[#24242B] self-start">
                <button
                  type="button"
                  onClick={() => setChartMode('volume')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    chartMode === 'volume'
                      ? 'bg-[#1B1B22] text-amber-400'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  Total Volume
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('exercise_e1rm')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    chartMode === 'exercise_e1rm'
                      ? 'bg-[#1B1B22] text-amber-400'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  Exercise e1RM
                </button>
              </div>
            </div>

            {chartMode === 'exercise_e1rm' && loggedExerciseNames.length > 0 && (
              <div className="mb-4">
                <select
                  value={activeTrendExercise}
                  onChange={(e) => setSelectedExercise(e.target.value)}
                  aria-label="Select exercise for e1RM trend"
                  className="w-full sm:w-auto min-h-[40px] rounded-xl border border-[#2A2A33] bg-[#0C0C0F] px-3 text-sm text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
                >
                  {loggedExerciseNames.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                {chartMode === 'volume' ? (
                  <BarChart data={trendSeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#22222A" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#71717A"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#71717A"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v))}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(245, 158, 11, 0.08)' }}
                      contentStyle={{
                        backgroundColor: '#121216',
                        borderColor: '#2A2A33',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#F4F4F5',
                      }}
                      formatter={(val) => [`${formatNumber(Number(val ?? 0))} lb`, 'Volume']}
                      labelFormatter={(lbl) => `ISO Week ${lbl}`}
                    />
                    <Bar dataKey="volume" fill="#F59E0B" radius={[6, 6, 0, 0]} maxBarSize={42} />
                  </BarChart>
                ) : (
                  <LineChart data={exerciseTrend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#22222A" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#71717A"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#71717A"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      domain={['auto', 'auto']}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#121216',
                        borderColor: '#2A2A33',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#F4F4F5',
                      }}
                      formatter={(val) => [`${formatNumber(Number(val ?? 0))} lb`, 'Best e1RM']}
                      labelFormatter={(lbl) => `${activeTrendExercise} · ${lbl}`}
                    />
                    <Line
                      type="monotone"
                      dataKey="bestE1rm"
                      stroke="#F59E0B"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#F59E0B', strokeWidth: 0 }}
                      activeDot={{ r: 6, fill: '#FBBF24' }}
                      connectNulls
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </section>

          {/* All 10 Muscle Groups Weekly Working Sets */}
          <section className="lg:col-span-5 rounded-2xl border border-[#24242B] bg-[#121216] p-5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <h2 className="text-base font-semibold text-[#F4F4F5]">
                Working Sets by Muscle Group
              </h2>
              <span className="text-xs font-mono text-[#71717A]">
                {shortWeekLabel(selectedWeek)}
              </span>
            </div>
            <p className="text-xs text-[#71717A] mb-4">
              All 10 muscle groups. Highlighted rows are under 6 working sets.
            </p>

            <div className="space-y-3">
              {comparison.muscleGroupRows.map((mg) => {
                const curPct = Math.min(100, (mg.currentSets / maxMuscleSets) * 100);
                const prevPct = Math.min(100, (mg.prevSets / maxMuscleSets) * 100);
                const delta = mg.currentSets - mg.prevSets;
                return (
                  <div key={mg.muscle_group} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-[#E4E4E7] flex items-center gap-2 min-w-0">
                        <span className="truncate">{mg.muscle_group}</span>
                        {mg.isLagging && (
                          <span className="text-[11px] font-normal text-amber-400 whitespace-nowrap">
                            Low (&lt;6)
                          </span>
                        )}
                      </span>
                      <span className="font-mono tabular-nums flex items-center gap-2 shrink-0">
                        <span className={mg.isLagging ? 'text-amber-300' : 'text-emerald-400'}>
                          {mg.currentSets}
                        </span>
                        <span className="text-[#52525B]">vs {mg.prevSets}</span>
                        <span
                          className={`w-8 text-right ${
                            delta > 0
                              ? 'text-emerald-400'
                              : delta < 0
                              ? 'text-rose-400'
                              : 'text-[#52525B]'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </span>
                      </span>
                    </div>
                    <div className="relative h-2 w-full rounded-full bg-[#1B1B22] overflow-hidden">
                      {prevPct > 0 && (
                        <div
                          className="absolute inset-y-0 left-0 bg-[#32323C] rounded-full"
                          style={{ width: `${prevPct}%` }}
                        />
                      )}
                      {curPct > 0 && (
                        <div
                          className={`absolute inset-y-0 left-0 rounded-full ${
                            mg.isLagging ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${curPct}%` }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Muscle Group Cumulative Scoreboard (All 10 Groups — Current vs Last Week) */}
      {hasAnyLogs && (
        <section className="rounded-2xl border border-[#24242B] bg-[#121216] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1E1E25]">
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Muscle Group Cumulative Totals ({selectedWeek} vs {comparison.prevWeek})
            </h2>
            <p className="text-xs text-[#71717A] mt-0.5">
              Compare cumulative working volume (lb), working sets, and summed Best e1RM across every exercise in each muscle group. Warmups excluded.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E1E25] text-[11px] font-medium text-[#71717A]">
                  <th className="py-3 px-5">Muscle Group</th>
                  <th className="py-3 px-3 text-right">This Wk Sets</th>
                  <th className="py-3 px-3 text-right">Last Wk Sets</th>
                  <th className="py-3 px-3 text-right">This Wk Volume</th>
                  <th className="py-3 px-3 text-right">Last Wk Volume</th>
                  <th className="py-3 px-3 text-right">Volume Δ</th>
                  <th className="py-3 px-5 text-right">e1RM Sum Δ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A1A21] text-xs">
                {comparison.muscleGroupRows.map((mg) => {
                  const setsDeltaStr =
                    mg.setsDelta > 0 ? `+${mg.setsDelta}` : String(mg.setsDelta);
                  return (
                    <tr key={mg.muscle_group} className="hover:bg-[#17171D] transition-colors">
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-2 font-medium text-[#F4F4F5]">
                          <span>{mg.muscle_group}</span>
                          {mg.isLagging && (
                            <span className="text-[11px] font-normal text-amber-400">
                              Low (&lt;6)
                            </span>
                          )}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-medium ${
                          mg.isLagging ? 'text-amber-300' : 'text-emerald-400'
                        }`}
                      >
                        {mg.currentSets}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#A1A1AA]">
                        {mg.prevSets}
                        <span
                          className={`ml-1.5 text-[11px] ${
                            mg.setsDelta > 0
                              ? 'text-emerald-400'
                              : mg.setsDelta < 0
                              ? 'text-rose-400'
                              : 'text-[#52525B]'
                          }`}
                        >
                          ({setsDeltaStr})
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#F4F4F5]">
                        {formatNumber(mg.currentVolume)} lb
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#A1A1AA]">
                        {formatNumber(mg.prevVolume)} lb
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {mg.currentVolume === 0 && mg.prevVolume === 0 ? (
                          <span className="text-[#52525B]">—</span>
                        ) : (
                          <span
                            className={
                              mg.volumeDelta > 0
                                ? 'text-emerald-400'
                                : mg.volumeDelta < 0
                                ? 'text-rose-400'
                                : 'text-[#A1A1AA]'
                            }
                          >
                            {mg.volumeDelta > 0 ? '+' : ''}
                            {formatNumber(mg.volumeDelta)}
                            {mg.volumeDeltaPct !== null
                              ? ` (${mg.volumeDeltaPct > 0 ? '+' : ''}${mg.volumeDeltaPct}%)`
                              : mg.prevVolume === 0 && mg.currentVolume > 0
                              ? ' (New)'
                              : ''}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums">
                        {mg.currentBestE1rmSum === 0 && mg.prevBestE1rmSum === 0 ? (
                          <span className="text-[#52525B]">—</span>
                        ) : (
                          <div>
                            <span className="text-[#E4E4E7]">
                              {formatNumber(mg.currentBestE1rmSum)}
                            </span>
                            <span className="text-[#71717A]">
                              {' '}
                              / {formatNumber(mg.prevBestE1rmSum)}
                            </span>
                            {mg.e1rmSumDelta !== null && (
                              <span
                                className={`ml-1.5 ${
                                  mg.e1rmSumDelta > 0
                                    ? 'text-emerald-400'
                                    : mg.e1rmSumDelta < 0
                                    ? 'text-rose-400'
                                    : 'text-[#71717A]'
                                }`}
                              >
                                {mg.e1rmSumDelta > 0 ? '+' : ''}
                                {formatNumber(mg.e1rmSumDelta)}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#2A2A33] bg-[#0E0E12] text-xs font-semibold">
                  <td className="py-3 px-5 text-[#F4F4F5]">Cumulative Total</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#F4F4F5]">
                    {comparison.currentWorkingSets}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#A1A1AA]">
                    {comparison.prevWorkingSets}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-400">
                    {formatNumber(comparison.currentTotalVolume)} lb
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#A1A1AA]">
                    {formatNumber(comparison.prevTotalVolume)} lb
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    <span
                      className={
                        comparison.currentTotalVolume - comparison.prevTotalVolume > 0
                          ? 'text-emerald-400'
                          : comparison.currentTotalVolume - comparison.prevTotalVolume < 0
                          ? 'text-rose-400'
                          : 'text-[#A1A1AA]'
                      }
                    >
                      {comparison.currentTotalVolume - comparison.prevTotalVolume > 0 ? '+' : ''}
                      {formatNumber(comparison.currentTotalVolume - comparison.prevTotalVolume)} lb (
                      {formatDeltaPct(comparison.currentTotalVolume, comparison.prevTotalVolume)})
                    </span>
                  </td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-[#E4E4E7]">
                    {formatNumber(
                      comparison.muscleGroupRows.reduce((s, m) => s + m.currentBestE1rmSum, 0)
                    )}{' '}
                    <span className="text-[#71717A]">
                      /{' '}
                      {formatNumber(
                        comparison.muscleGroupRows.reduce((s, m) => s + m.prevBestE1rmSum, 0)
                      )}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {/* Per-Exercise Comparison Table */}
      {comparison.exerciseRows.length > 0 && (
        <section className="rounded-2xl border border-[#24242B] bg-[#121216] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1E1E25] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F4F4F5]">
                Per-Exercise Progression ({selectedWeek} vs {comparison.prevWeek})
              </h2>
              <p className="text-xs text-[#71717A]">
                Warmup sets excluded from Best e1RM, volume, and set counts.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[#71717A]">Sort:</span>
              {(
                [
                  ['volume', 'Volume'],
                  ['e1rm', 'Best e1RM'],
                  ['sets', 'Sets'],
                  ['name', 'Name'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSortKey(key)}
                  className={`min-h-[34px] px-2.5 rounded-lg font-medium transition-colors whitespace-nowrap ${
                    sortKey === key
                      ? 'bg-[#1B1B22] text-amber-400'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E1E25] text-[11px] font-medium text-[#71717A]">
                  <th className="py-3 px-5">Exercise</th>
                  <th className="py-3 px-3">Best Set</th>
                  <th className="py-3 px-3 text-right">Best e1RM (lb)</th>
                  <th className="py-3 px-3 text-right">e1RM Δ</th>
                  <th className="py-3 px-3 text-right">Volume (lb)</th>
                  <th className="py-3 px-3 text-right">Volume Δ%</th>
                  <th className="py-3 px-5 text-right">Sets</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A1A21] text-sm">
                {sortedExerciseRows.map((row) => (
                  <tr
                    key={row.exercise}
                    className="hover:bg-[#17171D] transition-colors"
                  >
                    <td className="py-3 px-5">
                      <div className="font-medium text-[#F4F4F5]">{row.exercise}</div>
                      <div className="text-xs text-[#71717A]">
                        {row.muscle_group}
                        <span aria-hidden="true"> · </span>
                        {row.is_compound ? 'Compound' : 'Isolation'}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs tabular-nums text-[#D4D4D8] whitespace-nowrap">
                      {row.bestSetLabel}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#F4F4F5]">
                      {row.currentBestE1rm > 0 ? formatNumber(row.currentBestE1rm) : '—'}
                      {row.prevBestE1rm > 0 && (
                        <div className="text-[11px] text-[#71717A]">
                          prev {formatNumber(row.prevBestE1rm)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right text-xs">
                      {renderDeltaBadge(row.e1rmDeltaLbs, ' lb')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#F4F4F5]">
                      {formatNumber(row.currentVolume)}
                      <div className="text-[11px] text-[#71717A]">
                        prev {formatNumber(row.prevVolume)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right text-xs font-mono tabular-nums">
                      {row.prevVolume <= 0 ? (
                        <span className="text-[#71717A]">New</span>
                      ) : row.volumeDeltaPct !== null ? (
                        <span
                          className={
                            row.volumeDeltaPct > 0
                              ? 'text-emerald-400'
                              : row.volumeDeltaPct < 0
                              ? 'text-rose-400'
                              : 'text-[#A1A1AA]'
                          }
                        >
                          {row.volumeDeltaPct > 0 ? '+' : ''}
                          {row.volumeDeltaPct}%
                        </span>
                      ) : (
                        <span className="text-[#71717A]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-5 text-right font-mono text-xs tabular-nums text-[#D4D4D8]">
                      {row.currentWorkingSets}
                      <span className="text-[#52525B]"> / {row.prevWorkingSets}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
