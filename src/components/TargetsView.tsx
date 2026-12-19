import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  TrendingUp,
} from 'lucide-react';
import {
  BumpPreset,
  DeloadMode,
  ExerciseDef,
  MUSCLE_GROUPS,
  ProgressionSuggestion,
  RepStyle,
  SuggestedSet,
  WorkoutLog,
} from '../types';
import {
  buildSuggestedSets,
  computeProgressionSuggestions,
  formatNumber,
  formatShortDate,
  isScoringSet,
  parseLocalDate,
} from '../lib/math';

interface TargetsViewProps {
  logs: WorkoutLog[];
  exercises: ExerciseDef[];
  currentWeek: string;
  bumpPreset: BumpPreset;
  onChangeBumpPreset: (preset: BumpPreset) => void;
  repStyle: RepStyle;
  onChangeRepStyle: (style: RepStyle) => void;
  onApplySuggestion: (exercise: ExerciseDef, sets: SuggestedSet[]) => void;
  onApplySession: (
    items: Array<{ exercise: ExerciseDef; sets: SuggestedSet[] }>,
    label: string
  ) => void;
  onJumpToLog: () => void;
}

type TargetFilter = 'all' | 'lagging' | 'increase_weight' | 'deload';
type LayoutMode = 'routine' | 'cards';

const BUMP_OPTIONS: Array<{ id: BumpPreset; label: string; detail: string }> = [
  { id: 'standard', label: 'Standard (+5 / +2.5)', detail: 'Compounds +5 lb, isolations +2.5 lb' },
  { id: 'small', label: 'Small (+2.5 all)', detail: '+2.5 lb on every lift' },
  { id: 'micro', label: 'Micro (+2.5 / +1.25)', detail: 'Compounds +2.5 lb, isolations +1.25 lb' },
];

const REP_STYLE_OPTIONS: Array<{ id: RepStyle; label: string; detail: string }> = [
  { id: 'first_set', label: 'First Set (+1)', detail: 'e.g., 3×8 → 1×9, 2×8 (+1 total rep)' },
  { id: 'extra_set', label: 'Extra Set (+half)', detail: 'e.g., 3×8 → 3×8 + 1×4 backoff set' },
  { id: 'all_sets', label: 'All Sets (+1)', detail: 'e.g., 3×8 → 3×9 straight sets' },
];

function formatDayHeading(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function TargetsView({
  logs,
  exercises,
  currentWeek,
  bumpPreset,
  onChangeBumpPreset,
  repStyle,
  onChangeRepStyle,
  onApplySuggestion,
  onApplySession,
  onJumpToLog,
}: TargetsViewProps) {
  const [filter, setFilter] = useState<TargetFilter>('all');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('routine');
  const [deloadModes, setDeloadModes] = useState<Record<string, DeloadMode>>({});

  const suggestions = useMemo(
    () => computeProgressionSuggestions(logs, exercises, currentWeek, bumpPreset, repStyle),
    [logs, exercises, currentWeek, bumpPreset, repStyle]
  );

  // Compute lagging muscle groups (< 6 working sets this week)
  const muscleStatus = useMemo(() => {
    const scoring = logs.filter((l) => l.iso_week === currentWeek && isScoringSet(l));
    return MUSCLE_GROUPS.map((mg) => {
      const sets = scoring.filter((l) => l.muscle_group === mg).length;
      return { muscle_group: mg, sets, isLagging: sets < 6 };
    });
  }, [logs, currentWeek]);

  const laggingMuscles = muscleStatus.filter((m) => m.isLagging);

  const filtered = useMemo(() => {
    return suggestions.filter((s) => {
      if (filter === 'lagging') return s.isMuscleLagging;
      if (filter === 'increase_weight') return s.action === 'increase_weight';
      if (filter === 'deload') return s.action === 'deload';
      return true;
    });
  }, [suggestions, filter]);

  // Group filtered suggestions by their last logged session date so the user sees their actual weekly routine
  const routineByDay = useMemo(() => {
    const map = new Map<string, ProgressionSuggestion[]>();
    for (const s of filtered) {
      const list = map.get(s.lastDate) ?? [];
      list.push(s);
      map.set(s.lastDate, list);
    }
    return Array.from(map.entries())
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([date, items]) => {
        const muscles = Array.from(new Set(items.map((i) => i.muscle_group)));
        return {
          date,
          isoWeek: items[0].lastWeek,
          muscles,
          items: items.sort((a, b) => a.exercise.localeCompare(b.exercise)),
        };
      });
  }, [filtered]);

  const getMode = (exerciseName: string): DeloadMode =>
    deloadModes[exerciseName] ?? 'weight';

  const getTargetSets = (s: ProgressionSuggestion): SuggestedSet[] =>
    buildSuggestedSets(
      s.action,
      s.targetWeight,
      s.targetReps,
      s.targetSetsCount,
      s.deloadAltWeight,
      s.deloadAltSetsCount,
      getMode(s.exercise),
      repStyle,
      s.lastTopReps
    );

  const handleApply = (s: ProgressionSuggestion) => {
    onApplySuggestion(
      {
        exercise: s.exercise,
        muscle_group: s.muscle_group,
        rep_range_low: s.rep_range_low,
        rep_range_high: s.rep_range_high,
        is_compound: s.is_compound,
      },
      getTargetSets(s)
    );
  };

  const handleApplyDay = (date: string, items: ProgressionSuggestion[]) => {
    const payload = items.map((s) => ({
      exercise: {
        exercise: s.exercise,
        muscle_group: s.muscle_group,
        rep_range_low: s.rep_range_low,
        rep_range_high: s.rep_range_high,
        is_compound: s.is_compound,
      },
      sets: getTargetSets(s),
    }));
    onApplySession(payload, formatDayHeading(date));
  };

  const counts = {
    all: suggestions.length,
    lagging: suggestions.filter((s) => s.isMuscleLagging).length,
    increase_weight: suggestions.filter((s) => s.action === 'increase_weight').length,
    deload: suggestions.filter((s) => s.action === 'deload').length,
  };

  const activeBump = BUMP_OPTIONS.find((b) => b.id === bumpPreset) ?? BUMP_OPTIONS[0];
  const activeRepStyle = REP_STYLE_OPTIONS.find((r) => r.id === repStyle) ?? REP_STYLE_OPTIONS[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#24242B]">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F4F4F5]">
            This Week&apos;s Suggested Routine
          </h1>
          <p className="mt-0.5 text-xs text-[#A1A1AA]">
            Built from your last logged sessions — pick a realistic rep progression step and weight bump below.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-amber-400 shrink-0">
          {currentWeek}
        </span>
      </div>

      {/* Progression Controls: Rep Style + Weight Bump Size */}
      <section className="rounded-2xl border border-[#24242B] bg-[#121216] p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div>
            <h2 className="text-xs font-semibold text-[#F4F4F5]">
              How to Build Reps (Mid-Range)
            </h2>
            <p className="text-[11px] text-[#71717A] mt-0.5">
              {activeRepStyle.detail}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0C0C0F] border border-[#24242B] overflow-x-auto max-w-full">
            {REP_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeRepStyle(opt.id)}
                className={`flex-1 min-h-[34px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  repStyle === opt.id
                    ? 'bg-[#1B1B22] text-amber-400'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div>
            <h2 className="text-xs font-semibold text-[#F4F4F5]">
              Weight Bump Size (at Top Reps)
            </h2>
            <p className="text-[11px] text-[#71717A] mt-0.5">
              {activeBump.detail}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0C0C0F] border border-[#24242B] overflow-x-auto max-w-full">
            {BUMP_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeBumpPreset(opt.id)}
                className={`flex-1 min-h-[34px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  bumpPreset === opt.id
                    ? 'bg-[#1B1B22] text-amber-400'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Lagging Muscle Groups Summary (< 6 working sets this week) */}
      <section className="rounded-2xl border border-[#24242B] bg-[#121216] p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {laggingMuscles.length > 0 ? (
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
            ) : (
              <Check className="h-4 w-4 text-emerald-400 shrink-0" />
            )}
            <h2 className="text-sm font-semibold text-[#F4F4F5]">
              {laggingMuscles.length > 0
                ? `${laggingMuscles.length} Muscle Groups Under 6 Working Sets This Week`
                : 'All 10 Muscle Groups Reached 6+ Working Sets This Week'}
            </h2>
          </div>
          {laggingMuscles.length > 0 && counts.lagging > 0 && (
            <button
              type="button"
              onClick={() => setFilter(filter === 'lagging' ? 'all' : 'lagging')}
              className="text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              {filter === 'lagging' ? 'Show All Targets' : 'Filter Lagging Only'}
            </button>
          )}
        </div>

        <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-5 gap-x-4 gap-y-2 text-xs">
          {muscleStatus.map((m) => (
            <div
              key={m.muscle_group}
              className="flex items-center justify-between py-1 border-b border-[#1D1D24]"
            >
              <span className={m.isLagging ? 'text-[#E4E4E7]' : 'text-[#A1A1AA]'}>
                {m.muscle_group}
              </span>
              <span
                className={`font-mono tabular-nums ${
                  m.isLagging ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {m.sets}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Filter & Layout Mode Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              ['all', `All (${counts.all})`],
              ['lagging', `Lagging (${counts.lagging})`],
              ['increase_weight', `Weight Bump (${counts.increase_weight})`],
              ['deload', `Deload (${counts.deload})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                filter === key
                  ? 'bg-amber-500 text-[#09090B] font-semibold'
                  : 'bg-[#121216] border border-[#24242B] text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#121216] border border-[#24242B] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setLayoutMode('routine')}
            className={`min-h-[32px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              layoutMode === 'routine'
                ? 'bg-[#1B1B22] text-amber-400'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            Routine by Day
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode('cards')}
            className={`min-h-[32px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              layoutMode === 'cards'
                ? 'bg-[#1B1B22] text-amber-400'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            Exercise Cards
          </button>
        </div>
      </div>

      {/* Suggestions Content */}
      {suggestions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2A2A33] bg-[#0F0F13] px-6 py-12 text-center">
          <TrendingUp className="h-8 w-8 mx-auto text-[#52525B]" />
          <h2 className="mt-3 text-base font-semibold text-[#F4F4F5]">
            Log a workout to unlock this week&apos;s routine
          </h2>
          <p className="mt-1.5 text-sm text-[#A1A1AA] max-w-md mx-auto">
            Once you record working sets for any day, IronLog automatically builds your next-week routine with exact weight, rep, or deload targets.
          </p>
          <button
            type="button"
            onClick={onJumpToLog}
            className="mt-5 min-h-[44px] px-5 rounded-xl bg-amber-500 text-[#09090B] text-sm font-semibold hover:bg-amber-400 transition-colors"
          >
            Log First Workout
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#24242B] bg-[#121216] px-6 py-10 text-center">
          <p className="text-sm text-[#A1A1AA]">
            No exercises match this filter right now.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-3 text-xs font-medium text-amber-400 hover:text-amber-300"
          >
            Show all {suggestions.length} targets
          </button>
        </div>
      ) : layoutMode === 'routine' ? (
        <div className="space-y-4">
          {routineByDay.map((day) => (
            <section
              key={day.date}
              className="rounded-2xl border border-[#24242B] bg-[#121216] overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#1E1E25] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
                    <Calendar className="h-3.5 w-3.5 text-amber-400" />
                    <span>Based on {formatDayHeading(day.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{day.isoWeek}</span>
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-[#F4F4F5]">
                    {day.muscles.slice(0, 3).join(', ')}
                    {day.muscles.length > 3 ? ` +${day.muscles.length - 3}` : ''}
                    <span className="ml-2 text-xs font-normal text-[#71717A]">
                      ({day.items.length} exercise{day.items.length === 1 ? '' : 's'})
                    </span>
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyDay(day.date, day.items)}
                  className="min-h-[42px] px-4 rounded-xl bg-amber-500 text-[#09090B] text-xs font-semibold hover:bg-amber-400 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  Load Full Day to Today&apos;s Log
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </div>

              <div className="divide-y divide-[#1A1A21]">
                {day.items.map((s) => {
                  const mode = getMode(s.exercise);
                  const activeWeight =
                    s.action === 'deload' && mode === 'sets'
                      ? s.deloadAltWeight
                      : s.targetWeight;
                  const activeSetsCount =
                    s.action === 'deload' && mode === 'sets'
                      ? s.deloadAltSetsCount
                      : s.targetSetsCount;

                  const actionLabel =
                    s.action === 'increase_weight'
                      ? 'Weight Up'
                      : s.action === 'increase_reps'
                      ? '+1 Rep'
                      : s.action === 'deload'
                      ? 'Deload'
                      : 'Hold';

                  const actionColor =
                    s.action === 'increase_weight'
                      ? 'text-emerald-400'
                      : s.action === 'increase_reps'
                      ? 'text-amber-400'
                      : s.action === 'deload'
                      ? 'text-rose-400'
                      : 'text-[#A1A1AA]';

                  return (
                    <div
                      key={s.exercise}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm font-semibold text-[#F4F4F5]">
                            {s.exercise}
                          </span>
                          <span className={`text-xs font-medium ${actionColor}`}>
                            {actionLabel}
                          </span>
                          <span className="text-xs text-[#71717A]">
                            {s.muscle_group}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                          <span className="text-[#A1A1AA]">
                            Last: {s.lastLabel}
                          </span>
                          <ArrowRight className="h-3 w-3 text-[#52525B]" />
                          <span className="text-amber-300 font-semibold">
                            Target: {s.action === 'deload' && mode === 'sets' ? `${activeSetsCount}×${s.targetReps} @ ${formatNumber(activeWeight)} lb` : s.targetLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {s.action === 'deload' && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeloadModes((prev) => ({
                                ...prev,
                                [s.exercise]: mode === 'weight' ? 'sets' : 'weight',
                              }))
                            }
                            className="min-h-[36px] px-2.5 rounded-lg border border-[#2A2A33] bg-[#0C0C0F] text-[11px] font-medium text-rose-300 whitespace-nowrap"
                          >
                            {mode === 'weight' ? '-10% wt' : '-1 set'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleApply(s)}
                          className="min-h-[36px] px-3 rounded-lg border border-[#2A2A33] bg-[#1B1B22] text-xs font-medium text-[#F4F4F5] hover:border-amber-500/60 hover:text-amber-300 transition-colors whitespace-nowrap"
                        >
                          Add to Log
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((s) => {
            const mode = getMode(s.exercise);
            const activeWeight =
              s.action === 'deload' && mode === 'sets' ? s.deloadAltWeight : s.targetWeight;
            const activeSetsCount =
              s.action === 'deload' && mode === 'sets' ? s.deloadAltSetsCount : s.targetSetsCount;

            const actionLabel =
              s.action === 'increase_weight'
                ? 'Weight Increase'
                : s.action === 'increase_reps'
                ? 'Add Rep'
                : s.action === 'deload'
                ? 'Recovery Deload'
                : 'Build Range';

            const actionTextColor =
              s.action === 'increase_weight'
                ? 'text-emerald-400'
                : s.action === 'increase_reps'
                ? 'text-amber-400'
                : s.action === 'deload'
                ? 'text-rose-400'
                : 'text-[#D4D4D8]';

            return (
              <article
                key={s.exercise}
                className="rounded-2xl border border-[#24242B] bg-[#121216] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#A1A1AA]">
                        <span className={`font-medium ${actionTextColor}`}>
                          {actionLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{s.muscle_group}</span>
                        <span aria-hidden="true">·</span>
                        <span>{s.is_compound ? 'Compound' : 'Isolation'}</span>
                        {s.isMuscleLagging && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-400">
                              {s.muscleGroupSetsThisWeek} wk sets (&lt;6)
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 text-lg font-semibold text-[#F4F4F5] truncate">
                        {s.exercise}
                      </h3>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#71717A] shrink-0">
                      {formatShortDate(s.lastDate)}
                    </span>
                  </div>

                  {/* Target prescription */}
                  <div className="mt-4 rounded-xl bg-[#0C0C0F] border border-[#1F1F27] p-3.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="font-mono text-base sm:text-lg font-semibold tabular-nums text-[#F4F4F5]">
                        {s.action === 'deload' && mode === 'sets'
                          ? `${activeSetsCount}×${s.targetReps} @ ${formatNumber(activeWeight)} lb`
                          : s.targetLabel}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[#71717A] shrink-0">
                        {s.rep_range_low}–{s.rep_range_high} reps
                      </div>
                    </div>
                    <div className="mt-1 text-xs text-[#A1A1AA] font-mono tabular-nums">
                      Last top set: {formatNumber(s.lastTopWeight)} × {s.lastTopReps}
                      {s.lastTopRir !== null ? ` @ ${s.lastTopRir} RIR` : ''}
                      <span aria-hidden="true"> · </span>
                      e1RM {formatNumber(s.lastBestE1rm)} lb
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#A1A1AA]">
                    {s.reason}
                  </p>

                  {s.recentE1rms.length > 1 && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono tabular-nums text-[#71717A]">
                      <span>e1RM trend:</span>
                      {s.recentE1rms.map((pt, idx) => (
                        <span key={pt.iso_week} className="inline-flex items-center gap-1.5">
                          <span className={idx === s.recentE1rms.length - 1 ? 'text-[#E4E4E7]' : ''}>
                            {formatNumber(pt.bestE1rm)}
                          </span>
                          {idx < s.recentE1rms.length - 1 && (
                            <span aria-hidden="true" className="text-[#3F3F46]">
                              →
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}

                  {s.action === 'deload' && (
                    <div className="mt-3.5 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0C0C0F] border border-[#24242B]">
                      <button
                        type="button"
                        onClick={() =>
                          setDeloadModes((prev) => ({ ...prev, [s.exercise]: 'weight' }))
                        }
                        className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                          mode === 'weight'
                            ? 'bg-[#1B1B22] text-rose-300'
                            : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                        }`}
                      >
                        -10% Weight ({formatNumber(s.targetWeight)} lb)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeloadModes((prev) => ({ ...prev, [s.exercise]: 'sets' }))
                        }
                        className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                          mode === 'sets'
                            ? 'bg-[#1B1B22] text-rose-300'
                            : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                        }`}
                      >
                        -1 Set ({s.deloadAltSetsCount} sets)
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleApply(s)}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#1B1B22] border border-[#2A2A33] text-sm font-medium text-amber-400 hover:bg-amber-500 hover:text-[#09090B] hover:border-amber-500 transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  Apply Suggestion to Log
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
