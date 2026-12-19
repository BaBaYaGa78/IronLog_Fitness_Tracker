import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  History,
  MessageSquare,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  BumpPreset,
  ExerciseDef,
  MUSCLE_GROUPS,
  RepStyle,
  SET_TYPES,
  SetType,
  SuggestedSet,
  WorkoutLog,
} from '../types';
import {
  buildLastWeekSetsForExercise,
  computeProgressionSuggestions,
  formatLocalDate,
  formatNumber,
  formatShortDate,
  getIsoWeek,
  getIsoWeekRangeLabel,
  getTodayDateString,
  isScoringSet,
  parseLocalDate,
  shortWeekLabel,
} from '../lib/math';
import { SearchableExercisePicker } from './SearchableExercisePicker';

interface LogWorkoutViewProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  logs: WorkoutLog[];
  exercises: ExerciseDef[];
  bumpPreset: BumpPreset;
  repStyle: RepStyle;
  onCreateExercise: (exercise: ExerciseDef) => void;
  onAddSet: (
    date: string,
    exercise: ExerciseDef,
    preset?: Partial<Pick<WorkoutLog, 'weight_lbs' | 'reps' | 'set_type' | 'rir' | 'notes'>>
  ) => void;
  onUpdateSet: (
    id: string,
    patch: Partial<Pick<WorkoutLog, 'weight_lbs' | 'reps' | 'set_type' | 'rir' | 'notes'>>
  ) => void;
  onDeleteSet: (id: string) => void;
  onDuplicateLastSet: (date: string, exerciseName: string) => void;
  onLoadLastWeekSets: (date: string, exercise: ExerciseDef) => number;
  onApplySession: (
    items: Array<{ exercise: ExerciseDef; sets: SuggestedSet[] }>,
    label: string
  ) => void;
  onJumpToCompare: () => void;
  onJumpToTargets: () => void;
  onNotify: (msg: string) => void;
}

export function LogWorkoutView({
  selectedDate,
  onChangeDate,
  logs,
  exercises,
  bumpPreset,
  repStyle,
  onCreateExercise,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onDuplicateLastSet,
  onLoadLastWeekSets,
  onApplySession,
  onJumpToCompare,
  onJumpToTargets,
  onNotify,
}: LogWorkoutViewProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  const [collapsedExercises, setCollapsedExercises] = useState<Record<string, boolean>>({});

  const isoWeek = getIsoWeek(selectedDate);
  const today = getTodayDateString();
  const isToday = selectedDate === today;

  const exerciseMap = useMemo(
    () => new Map(exercises.map((e) => [e.exercise.toLowerCase(), e])),
    [exercises]
  );

  // Group today's logged sets by exercise, newest-added exercise on top
  const sessionGroups = useMemo(() => {
    const todays = logs
      .filter((l) => l.date === selectedDate)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp) || a.set_number - b.set_number);

    const groups = new Map<string, WorkoutLog[]>();
    for (const set of todays) {
      const list = groups.get(set.exercise) ?? [];
      list.push(set);
      groups.set(set.exercise, list);
    }

    return Array.from(groups.entries())
      .map(([name, sets]) => {
        const sortedSets = [...sets].sort((a, b) => a.set_number - b.set_number);
        const firstTimestamp = sets.reduce(
          (min, s) => (s.timestamp < min ? s.timestamp : min),
          sets[0]?.timestamp ?? ''
        );
        const def =
          exerciseMap.get(name.toLowerCase()) ??
          ({
            exercise: name,
            muscle_group: sortedSets[0].muscle_group,
            rep_range_low: 8,
            rep_range_high: 12,
            is_compound: false,
          } satisfies ExerciseDef);
        const priorSets = buildLastWeekSetsForExercise(logs, name, selectedDate);
        return {
          exercise: def,
          sets: sortedSets,
          firstTimestamp,
          priorSets,
          scoringVolume: sortedSets
            .filter(isScoringSet)
            .reduce((s, l) => s + l.volume, 0),
          bestE1rm: sortedSets
            .filter(isScoringSet)
            .reduce((m, l) => Math.max(m, l.e1rm), 0),
        };
      })
      .sort(
        (a, b) =>
          b.firstTimestamp.localeCompare(a.firstTimestamp) ||
          a.exercise.exercise.localeCompare(b.exercise.exercise)
      );
  }, [logs, selectedDate, exerciseMap]);

  // Summary metrics for selectedDate (strictly excluding warmups)
  const sessionSummary = useMemo(() => {
    const scoring = logs.filter((l) => l.date === selectedDate && isScoringSet(l));
    const totalVolume = scoring.reduce((s, l) => s + l.volume, 0);
    const workingSets = scoring.length;
    const warmups = logs.filter((l) => l.date === selectedDate && l.set_type === 'warmup').length;
    const bestLift = scoring.reduce<WorkoutLog | null>(
      (best, curr) => (!best || curr.e1rm > best.e1rm ? curr : best),
      null
    );
    return {
      totalVolume,
      workingSets,
      warmups,
      exercisesCount: sessionGroups.length,
      bestLift,
    };
  }, [logs, selectedDate, sessionGroups.length]);

  // Weekly working sets per muscle group for current isoWeek
  const weeklyMuscleCounts = useMemo(() => {
    const weekScoring = logs.filter((l) => l.iso_week === isoWeek && isScoringSet(l));
    return MUSCLE_GROUPS.map((mg) => {
      const sets = weekScoring.filter((l) => l.muscle_group === mg).length;
      return { muscle_group: mg, sets, isLagging: sets < 6 };
    });
  }, [logs, isoWeek]);

  // Most recent prior session suggestions so users see targets directly in Log Workout
  const nextSuggestedSession = useMemo(() => {
    const all = computeProgressionSuggestions(logs, exercises, isoWeek, bumpPreset, repStyle);
    if (all.length === 0) return null;
    const latestDate = all.reduce((max, s) => (s.lastDate > max ? s.lastDate : max), '');
    const items = all.filter((s) => s.lastDate === latestDate);
    if (items.length === 0) return null;
    return { date: latestDate, isoWeek: items[0].lastWeek, items };
  }, [logs, exercises, isoWeek, bumpPreset, repStyle]);

  const shiftDay = (delta: number) => {
    const dt = parseLocalDate(selectedDate);
    dt.setDate(dt.getDate() + delta);
    onChangeDate(formatLocalDate(dt));
  };

  const expandExercise = (name: string) => {
    setCollapsedExercises((prev) => (prev[name] ? { ...prev, [name]: false } : prev));
  };

  const toggleCollapse = (name: string) => {
    setCollapsedExercises((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const allCollapsed =
    sessionGroups.length > 0 &&
    sessionGroups.every((g) => Boolean(collapsedExercises[g.exercise.exercise]));

  const toggleCollapseAll = () => {
    if (allCollapsed) {
      setCollapsedExercises({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const g of sessionGroups) {
      next[g.exercise.exercise] = true;
    }
    setCollapsedExercises(next);
  };

  const handleSelectExercise = (ex: ExerciseDef) => {
    expandExercise(ex.exercise);
    const alreadyExists = sessionGroups.some(
      (g) => g.exercise.exercise.toLowerCase() === ex.exercise.toLowerCase()
    );
    if (alreadyExists) {
      onDuplicateLastSet(selectedDate, ex.exercise);
      return;
    }
    const prior = buildLastWeekSetsForExercise(logs, ex.exercise, selectedDate);
    const firstPrior = prior.find((s) => s.set_type === 'working') ?? prior[0];
    onAddSet(selectedDate, ex, {
      set_type: 'working',
      weight_lbs: firstPrior ? firstPrior.weight_lbs : 0,
      reps: firstPrior ? firstPrior.reps : ex.rep_range_low,
      rir: null,
      notes: '',
    });
  };

  const handleLoadLastWeek = (ex: ExerciseDef) => {
    expandExercise(ex.exercise);
    const added = onLoadLastWeekSets(selectedDate, ex);
    if (added > 0) {
      onNotify(`Loaded ${added} set${added === 1 ? '' : 's'} from last session of ${ex.exercise}`);
    } else {
      onNotify(`No prior session found for ${ex.exercise}`);
    }
  };

  const toggleNote = (id: string) => {
    setExpandedNotes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Logging Column */}
      <div className="lg:col-span-8 space-y-5">
        {/* Date & ISO Week Control Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#24242B]">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F4F4F5]">
              Log Workout
            </h1>
            <p className="mt-0.5 text-xs text-[#A1A1AA] flex items-center gap-2">
              <span className="font-mono tabular-nums text-amber-400">
                {isoWeek}
              </span>
              <span aria-hidden="true">·</span>
              <span>{getIsoWeekRangeLabel(isoWeek)}</span>
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftDay(-1)}
              aria-label="Previous day"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#24242B] bg-[#121216] text-[#A1A1AA] hover:border-[#3A3A46] hover:text-[#F4F4F5] transition-colors shrink-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onChangeDate(e.target.value)}
              aria-label="Workout date"
              className="min-h-[44px] rounded-xl border border-[#24242B] bg-[#121216] px-3 text-sm font-mono tabular-nums text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => shiftDay(1)}
              aria-label="Next day"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#24242B] bg-[#121216] text-[#A1A1AA] hover:border-[#3A3A46] hover:text-[#F4F4F5] transition-colors shrink-0"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => onChangeDate(today)}
                className="min-h-[44px] px-3 rounded-xl border border-[#24242B] bg-[#1B1B22] text-xs font-medium text-amber-400 hover:bg-[#24242D] transition-colors whitespace-nowrap shrink-0"
              >
                Today
              </button>
            )}
          </div>
        </div>

        {/* Primary Add Exercise Action */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex-1 sm:flex-none min-h-[48px] px-5 rounded-xl bg-amber-500 text-[#09090B] text-sm font-semibold hover:bg-amber-400 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            Add Exercise
          </button>
          <button
            type="button"
            onClick={onJumpToTargets}
            className="min-h-[48px] px-4 rounded-xl border border-[#24242B] bg-[#121216] text-sm font-medium text-[#E4E4E7] hover:border-[#3A3A46] hover:text-amber-300 transition-colors whitespace-nowrap"
          >
            View Next Targets
          </button>
          {sessionGroups.length >= 2 && (
            <button
              type="button"
              onClick={toggleCollapseAll}
              className="min-h-[48px] px-4 rounded-xl border border-[#24242B] bg-[#121216] text-sm font-medium text-[#A1A1AA] hover:border-[#3A3A46] hover:text-[#F4F4F5] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap sm:ml-auto"
            >
              {allCollapsed ? (
                <>
                  <ChevronDown className="h-4 w-4" />
                  Expand All
                </>
              ) : (
                <>
                  <ChevronUp className="h-4 w-4" />
                  Collapse All
                </>
              )}
            </button>
          )}
        </div>

        {/* Session Exercise Blocks */}
        {sessionGroups.length === 0 ? (
          <div className="space-y-4">
            {nextSuggestedSession && (
              <section className="rounded-2xl border border-amber-500/30 bg-[#15120B] p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-amber-400 font-medium">
                      Suggested from {formatShortDate(nextSuggestedSession.date)} ({nextSuggestedSession.isoWeek})
                    </div>
                    <h2 className="mt-0.5 text-base font-semibold text-[#F4F4F5]">
                      Ready to run {nextSuggestedSession.items.length} suggested exercise
                      {nextSuggestedSession.items.length === 1 ? '' : 's'} today
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onApplySession(
                          nextSuggestedSession.items.map((s) => ({
                            exercise: {
                              exercise: s.exercise,
                              muscle_group: s.muscle_group,
                              rep_range_low: s.rep_range_low,
                              rep_range_high: s.rep_range_high,
                              is_compound: s.is_compound,
                            },
                            sets: s.suggestedSets,
                          })),
                          formatShortDate(nextSuggestedSession.date)
                        )
                      }
                      className="min-h-[42px] px-4 rounded-xl bg-amber-500 text-[#09090B] text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap"
                    >
                      Load Suggested Workout
                    </button>
                    <button
                      type="button"
                      onClick={onJumpToTargets}
                      className="min-h-[42px] px-3 rounded-xl border border-[#322B1E] text-xs font-medium text-amber-300 hover:bg-[#1E1A10] transition-colors whitespace-nowrap"
                    >
                      All Targets
                    </button>
                  </div>
                </div>
                <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                  {nextSuggestedSession.items.slice(0, 6).map((s) => (
                    <div
                      key={s.exercise}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#0C0C0F]/80 border border-[#2A251B] px-3 py-2"
                    >
                      <span className="font-sans text-[#F4F4F5] truncate">{s.exercise}</span>
                      <span className="text-amber-300 shrink-0 text-[11px]">
                        {s.targetLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="rounded-2xl border border-dashed border-[#2A2A33] bg-[#0F0F13] px-6 py-10 text-center">
              <h2 className="text-base font-semibold text-[#F4F4F5]">
                No sets logged for {formatShortDate(selectedDate)}
              </h2>
              <p className="mt-1.5 text-sm text-[#A1A1AA] max-w-md mx-auto">
                Pick any of your 30 seeded movements, create a new exercise inline, or load your suggested routine above.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="min-h-[44px] px-5 rounded-xl bg-amber-500 text-[#09090B] text-sm font-semibold hover:bg-amber-400 transition-colors inline-flex items-center gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Pick First Exercise
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {sessionGroups.map(({ exercise, sets, priorSets, scoringVolume, bestE1rm }) => {
              const isCollapsed = Boolean(collapsedExercises[exercise.exercise]);
              return (
              <section
                key={exercise.exercise}
                className="rounded-2xl border border-[#24242B] bg-[#121216] overflow-hidden"
              >
                {/* Exercise Card Header */}
                <div
                  className={`px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    !isCollapsed ? 'border-b border-[#1E1E25]' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleCollapse(exercise.exercise)}
                    aria-expanded={!isCollapsed}
                    className="flex items-start justify-between gap-3 min-w-0 flex-1 text-left group"
                  >
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-[#F4F4F5] truncate group-hover:text-amber-300 transition-colors">
                        {exercise.exercise}
                      </h2>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#A1A1AA]">
                        <span>{exercise.muscle_group}</span>
                        <span aria-hidden="true">·</span>
                        <span>{exercise.is_compound ? 'Compound' : 'Isolation'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#D4D4D8]">
                          {sets.length} set{sets.length === 1 ? '' : 's'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {exercise.rep_range_low}–{exercise.rep_range_high} reps
                        </span>
                        {scoringVolume > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-[#D4D4D8]">
                              {formatNumber(scoringVolume)} lb vol
                            </span>
                          </>
                        )}
                        {bestE1rm > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-amber-400">
                              {formatNumber(bestE1rm)} e1RM
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <span
                      className="flex h-10 w-10 -mr-1.5 sm:mr-0 shrink-0 items-center justify-center rounded-lg border border-[#24242B] bg-[#18181E] text-[#A1A1AA] group-hover:border-[#3A3A46] group-hover:text-[#F4F4F5] transition-colors"
                      aria-hidden="true"
                    >
                      {isCollapsed ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronUp className="h-4 w-4" />
                      )}
                    </span>
                  </button>

                  {!isCollapsed && (
                    <div className="flex items-center gap-2 shrink-0">
                      {priorSets.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleLoadLastWeek(exercise)}
                          className="min-h-[38px] px-3 rounded-lg border border-[#2A2A33] bg-[#1B1B22] text-xs font-medium text-[#E4E4E7] hover:border-amber-500/50 hover:text-amber-300 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <History className="h-3.5 w-3.5" />
                          Load Last ({priorSets.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          expandExercise(exercise.exercise);
                          onDuplicateLastSet(selectedDate, exercise.exercise);
                        }}
                        className="min-h-[38px] px-3 rounded-lg border border-[#2A2A33] bg-[#1B1B22] text-xs font-medium text-amber-400 hover:bg-[#24242D] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Duplicate Last
                      </button>
                    </div>
                  )}
                </div>

                {!isCollapsed && (
                <>
                {/* Desktop Column Header */}
                <div className="hidden sm:grid sm:grid-cols-[44px_104px_92px_74px_76px_1fr_88px] gap-2 px-5 py-2 text-[11px] font-medium text-[#71717A] border-b border-[#1A1A21]">
                  <div>Set</div>
                  <div>Type</div>
                  <div>Weight (lb)</div>
                  <div>Reps</div>
                  <div>RIR</div>
                  <div className="text-right pr-2">Volume / e1RM</div>
                  <div className="text-right">Actions</div>
                </div>

                {/* Set Rows */}
                <div className="divide-y divide-[#1A1A21]">
                  {sets.map((set) => {
                    const hasNote = set.notes.trim().length > 0;
                    const noteOpen = Boolean(expandedNotes[set.id]) || hasNote;

                    return (
                      <div key={set.id} className="px-4 sm:px-5 py-3">
                        {/* Responsive Grid */}
                        <div className="grid grid-cols-12 sm:grid-cols-[44px_104px_92px_74px_76px_1fr_88px] gap-2.5 sm:gap-2 items-center">
                          {/* Set # */}
                          <div className="col-span-2 sm:col-span-1 flex items-center gap-1.5">
                            <span className="font-mono text-sm font-semibold tabular-nums text-[#D4D4D8]">
                              {set.set_number}
                            </span>
                            {set.set_type === 'warmup' && (
                              <span className="sm:hidden text-[11px] text-[#71717A]">
                                W
                              </span>
                            )}
                          </div>

                          {/* Set Type */}
                          <div className="col-span-5 sm:col-span-1">
                            <select
                              value={set.set_type}
                              onChange={(e) =>
                                onUpdateSet(set.id, { set_type: e.target.value as SetType })
                              }
                              aria-label={`Set ${set.set_number} type`}
                              className={`w-full min-h-[42px] sm:min-h-[38px] rounded-lg border px-2 text-xs font-medium capitalize focus:border-amber-500 focus:outline-none ${
                                set.set_type === 'warmup'
                                  ? 'border-[#26262E] bg-[#0F0F13] text-[#71717A]'
                                  : set.set_type === 'drop'
                                  ? 'border-amber-500/30 bg-[#1B1710] text-amber-300'
                                  : set.set_type === 'backoff'
                                  ? 'border-[#32323C] bg-[#18181F] text-[#D4D4D8]'
                                  : 'border-[#2A2A33] bg-[#0C0C0F] text-[#F4F4F5]'
                              }`}
                            >
                              {SET_TYPES.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Mobile quick actions */}
                          <div className="col-span-5 sm:hidden flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => toggleNote(set.id)}
                              aria-label="Toggle set notes"
                              className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                                noteOpen
                                  ? 'bg-amber-500/15 text-amber-400'
                                  : 'text-[#71717A] hover:bg-[#1B1B22] hover:text-[#E4E4E7]'
                              }`}
                            >
                              <MessageSquare className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSet(set.id)}
                              aria-label={`Delete set ${set.set_number}`}
                              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#71717A] hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          {/* Weight */}
                          <div className="col-span-4 sm:col-span-1">
                            <label className="sm:hidden block text-[11px] text-[#71717A] mb-1">
                              Weight (lb)
                            </label>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="any"
                              min={0}
                              value={set.weight_lbs}
                              onChange={(e) => {
                                const raw = e.target.value;
                                onUpdateSet(set.id, {
                                  weight_lbs: raw === '' ? 0 : Math.max(0, Number(raw)),
                                });
                              }}
                              aria-label={`Set ${set.set_number} weight in pounds`}
                              className="w-full min-h-[42px] sm:min-h-[38px] rounded-lg border border-[#2A2A33] bg-[#0C0C0F] px-2.5 text-sm font-mono tabular-nums text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
                            />
                          </div>

                          {/* Reps */}
                          <div className="col-span-4 sm:col-span-1">
                            <label className="sm:hidden block text-[11px] text-[#71717A] mb-1">
                              Reps
                            </label>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              value={set.reps}
                              onChange={(e) => {
                                const raw = e.target.value;
                                onUpdateSet(set.id, {
                                  reps: raw === '' ? 0 : Math.max(0, Math.round(Number(raw))),
                                });
                              }}
                              aria-label={`Set ${set.set_number} reps`}
                              className="w-full min-h-[42px] sm:min-h-[38px] rounded-lg border border-[#2A2A33] bg-[#0C0C0F] px-2.5 text-sm font-mono tabular-nums text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
                            />
                          </div>

                          {/* RIR */}
                          <div className="col-span-4 sm:col-span-1">
                            <label className="sm:hidden block text-[11px] text-[#71717A] mb-1">
                              RIR
                            </label>
                            <select
                              value={set.rir === null ? '' : String(set.rir)}
                              onChange={(e) =>
                                onUpdateSet(set.id, {
                                  rir: e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                              aria-label={`Set ${set.set_number} reps in reserve`}
                              className="w-full min-h-[42px] sm:min-h-[38px] rounded-lg border border-[#2A2A33] bg-[#0C0C0F] px-2 text-sm font-mono tabular-nums text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
                            >
                              <option value="">—</option>
                              <option value="0">0</option>
                              <option value="1">1</option>
                              <option value="2">2</option>
                              <option value="3">3</option>
                              <option value="4">4</option>
                              <option value="5">5</option>
                            </select>
                          </div>

                          {/* Calculated Volume & e1RM */}
                          <div className="col-span-12 sm:col-span-1 flex sm:flex-col items-center sm:items-end justify-between sm:justify-center pt-1 sm:pt-0 sm:pr-2 text-xs font-mono tabular-nums">
                            <span className="text-[#A1A1AA]">
                              <span className="sm:hidden">Volume: </span>
                              {formatNumber(set.volume)} lb
                            </span>
                            <span className={set.set_type === 'warmup' ? 'text-[#52525B]' : 'text-amber-400'}>
                              <span className="sm:hidden">e1RM: </span>
                              {set.set_type === 'warmup' ? 'warmup' : `${formatNumber(set.e1rm)} e1RM`}
                            </span>
                          </div>

                          {/* Desktop Actions */}
                          <div className="hidden sm:flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => toggleNote(set.id)}
                              aria-label="Toggle set notes"
                              className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                                noteOpen
                                  ? 'bg-amber-500/15 text-amber-400'
                                  : 'text-[#71717A] hover:bg-[#1B1B22] hover:text-[#E4E4E7]'
                              }`}
                            >
                              <MessageSquare className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSet(set.id)}
                              aria-label={`Delete set ${set.set_number}`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#71717A] hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {/* Optional Notes Input */}
                        {noteOpen && (
                          <div className="mt-2.5 sm:pl-[52px]">
                            <input
                              type="text"
                              value={set.notes}
                              onChange={(e) => onUpdateSet(set.id, { notes: e.target.value })}
                              placeholder="Optional note (e.g., paused, belt on, felt explosive…)"
                              className="w-full min-h-[38px] rounded-lg border border-[#24242B] bg-[#0C0C0F] px-3 text-xs text-[#E4E4E7] placeholder-[#52525B] focus:border-amber-500 focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Card Footer: + Add Set & + Duplicate Last Set */}
                <div className="px-4 sm:px-5 py-2.5 bg-[#0E0E12] border-t border-[#1E1E25] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const last = sets[sets.length - 1];
                      onAddSet(selectedDate, exercise, {
                        set_type: 'working',
                        weight_lbs: last ? last.weight_lbs : 0,
                        reps: last ? last.reps : exercise.rep_range_low,
                        rir: null,
                        notes: '',
                      });
                    }}
                    className="flex-1 min-h-[42px] rounded-lg border border-[#26262E] bg-[#16161C] text-xs font-medium text-[#E4E4E7] hover:border-[#3A3A46] hover:text-[#F4F4F5] transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Set
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateLastSet(selectedDate, exercise.exercise)}
                    className="flex-1 min-h-[42px] rounded-lg border border-[#26262E] bg-[#16161C] text-xs font-medium text-amber-400 hover:border-amber-500/40 transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate Last Set
                  </button>
                </div>
                </>
                )}
              </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Sidebar Summary */}
      <aside className="lg:col-span-4 space-y-5">
        {/* Session Snapshot */}
        <div className="rounded-2xl border border-[#24242B] bg-[#121216] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F4F4F5]">
              Session Summary
            </h2>
            <span className="text-xs text-[#71717A] font-mono tabular-nums">
              {formatShortDate(selectedDate)}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-[#A1A1AA]">Working Volume</div>
              <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#F4F4F5]">
                {formatNumber(sessionSummary.totalVolume)}
                <span className="ml-1 text-xs font-normal text-[#71717A]">lb</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-[#A1A1AA]">Working Sets</div>
              <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#F4F4F5]">
                {sessionSummary.workingSets}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3.5 border-t border-[#1E1E25] space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#A1A1AA]">Exercises Logged</span>
              <span className="font-mono tabular-nums text-[#E4E4E7]">
                {sessionSummary.exercisesCount}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#A1A1AA]">Warmups Excluded</span>
              <span className="font-mono tabular-nums text-[#71717A]">
                {sessionSummary.warmups}
              </span>
            </div>
            {sessionSummary.bestLift && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#A1A1AA] shrink-0">Top e1RM</span>
                <span className="font-mono tabular-nums text-amber-400 truncate">
                  {sessionSummary.bestLift.exercise} ({formatNumber(sessionSummary.bestLift.e1rm)})
                </span>
              </div>
            )}
          </div>
        </div>

        {/* This Week Muscle Group Volume Tracker */}
        <div className="rounded-2xl border border-[#24242B] bg-[#121216] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F4F4F5]">
              {shortWeekLabel(isoWeek)} Muscle Sets
            </h2>
            <button
              type="button"
              onClick={onJumpToCompare}
              className="text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors"
            >
              Full Compare
            </button>
          </div>
          <p className="mt-1 text-xs text-[#71717A]">
            Groups under 6 working sets are flagged.
          </p>

          <div className="mt-4 space-y-2.5">
            {weeklyMuscleCounts.map((mg) => {
              const pct = Math.min(100, Math.round((mg.sets / 12) * 100));
              return (
                <div key={mg.muscle_group}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#E4E4E7]">{mg.muscle_group}</span>
                    <span className="font-mono tabular-nums flex items-center gap-2">
                      {mg.isLagging && (
                        <span className="text-[11px] font-sans text-amber-400">
                          Low
                        </span>
                      )}
                      <span className={mg.sets >= 6 ? 'text-emerald-400' : 'text-[#A1A1AA]'}>
                        {mg.sets}
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#1B1B22] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        mg.sets >= 6 ? 'bg-emerald-500' : mg.sets > 0 ? 'bg-amber-500' : 'bg-[#2A2A33]'
                      }`}
                      style={{ width: `${Math.max(mg.sets > 0 ? 6 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </aside>

      <SearchableExercisePicker
        open={pickerOpen}
        exercises={exercises}
        onClose={() => setPickerOpen(false)}
        onSelect={handleSelectExercise}
        onCreateExercise={onCreateExercise}
      />
    </div>
  );
}
