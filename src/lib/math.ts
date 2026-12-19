import {
  BumpPreset,
  DeloadMode,
  ExerciseComparisonRow,
  ExerciseDef,
  LOG_HEADERS,
  MUSCLE_GROUPS,
  MultiWeekPoint,
  MuscleGroup,
  MuscleGroupVolumeRow,
  ProgressionSuggestion,
  RepStyle,
  SuggestedSet,
  WeeklyComparison,
  WorkoutLog,
} from '../types';

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function roundToIncrement(value: number, increment = 2.5): number {
  if (value <= 0) return 0;
  return Math.max(0, Math.round(value / increment) * increment);
}

export function calcVolume(weightLbs: number, reps: number): number {
  const w = Number.isFinite(weightLbs) ? Math.max(0, weightLbs) : 0;
  const r = Number.isFinite(reps) ? Math.max(0, Math.round(reps)) : 0;
  return round1(w * r);
}

export function calcE1rm(weightLbs: number, reps: number): number {
  const w = Number.isFinite(weightLbs) ? Math.max(0, weightLbs) : 0;
  const r = Number.isFinite(reps) ? Math.max(0, Math.round(reps)) : 0;
  if (w === 0 || r === 0) return 0;
  return r === 1 ? round1(w) : round1(w * (1 + r / 30));
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function getIsoWeek(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getIsoWeekStartDate(isoWeek: string): Date {
  const match = /^(\d{4})-W(\d{2})$/.exec(isoWeek);
  if (!match) return new Date();
  const year = Number(match[1]);
  const week = Number(match[2]);
  const simple = new Date(Date.UTC(year, 0, 1 + (week - 1) * 7));
  const dow = simple.getUTCDay();
  const isoWeekStart = new Date(simple);
  if (dow <= 4 && dow > 0) {
    isoWeekStart.setUTCDate(simple.getUTCDate() - dow + 1);
  } else {
    isoWeekStart.setUTCDate(simple.getUTCDate() + (dow === 0 ? -6 : 8 - dow));
  }
  return new Date(
    isoWeekStart.getUTCFullYear(),
    isoWeekStart.getUTCMonth(),
    isoWeekStart.getUTCDate()
  );
}

export function shiftIsoWeek(isoWeek: string, deltaWeeks: number): string {
  const start = getIsoWeekStartDate(isoWeek);
  start.setDate(start.getDate() + deltaWeeks * 7);
  return getIsoWeek(formatLocalDate(start));
}

export function getIsoWeekRangeLabel(isoWeek: string): string {
  const start = getIsoWeekStartDate(isoWeek);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${fmt(start)} – ${fmt(end)}`;
}

export function shortWeekLabel(isoWeek: string): string {
  const match = /^(\d{4})-(W\d{2})$/.exec(isoWeek);
  return match ? match[2] : isoWeek;
}

export function getAvailableIsoWeeks(logs: WorkoutLog[], currentWeek: string): string[] {
  const set = new Set<string>([currentWeek, shiftIsoWeek(currentWeek, -1)]);
  for (const log of logs) {
    if (log.iso_week) set.add(log.iso_week);
  }
  return Array.from(set).sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}

export function formatNumber(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return Number.isInteger(val)
    ? val.toLocaleString('en-US')
    : val.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function formatDeltaPct(current: number, prev: number): string {
  if (prev <= 0) return current > 0 ? 'New' : '0%';
  const pct = ((current - prev) / prev) * 100;
  const rounded = round1(pct);
  return `${rounded > 0 ? '+' : ''}${rounded}%`;
}

export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `log_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function isScoringSet(log: WorkoutLog): boolean {
  // Strictly exclude warmup sets from all strength/volume scoring
  return log.set_type !== 'warmup';
}

export function renumberSetsForDateExercise(
  logs: WorkoutLog[],
  date: string,
  exercise: string
): WorkoutLog[] {
  let seq = 1;
  return logs.map((log) => {
    if (log.date === date && log.exercise === exercise) {
      const next = { ...log, set_number: seq };
      seq += 1;
      return next;
    }
    return log;
  });
}

export function buildLastWeekSetsForExercise(
  logs: WorkoutLog[],
  exercise: string,
  currentDate: string
): WorkoutLog[] {
  const prior = logs
    .filter((l) => l.exercise === exercise && l.date < currentDate)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return a.set_number - b.set_number;
    });
  if (prior.length === 0) return [];
  const latestDate = prior[0].date;
  return prior
    .filter((l) => l.date === latestDate)
    .sort((a, b) => a.set_number - b.set_number);
}

export function computeWeeklyComparison(
  logs: WorkoutLog[],
  selectedWeek: string,
  exercises: ExerciseDef[]
): WeeklyComparison {
  const prevWeek = shiftIsoWeek(selectedWeek, -1);
  const exerciseMap = new Map(exercises.map((e) => [e.exercise.toLowerCase(), e]));

  const currentScoring = logs.filter((l) => l.iso_week === selectedWeek && isScoringSet(l));
  const prevScoring = logs.filter((l) => l.iso_week === prevWeek && isScoringSet(l));

  const currentTotalVolume = round1(currentScoring.reduce((s, l) => s + l.volume, 0));
  const prevTotalVolume = round1(prevScoring.reduce((s, l) => s + l.volume, 0));
  const volumeDeltaPct =
    prevTotalVolume > 0
      ? round1(((currentTotalVolume - prevTotalVolume) / prevTotalVolume) * 100)
      : null;

  const currentWorkingSets = currentScoring.length;
  const prevWorkingSets = prevScoring.length;

  // Per-muscle-group cumulative volume, working sets & best e1RM sum (all 10 exact groups)
  const sumExerciseBestE1rms = (items: WorkoutLog[]): number => {
    const byEx = new Map<string, number>();
    for (const item of items) {
      const prev = byEx.get(item.exercise) ?? 0;
      if (item.e1rm > prev) byEx.set(item.exercise, item.e1rm);
    }
    let total = 0;
    for (const v of byEx.values()) total += v;
    return round1(total);
  };

  const muscleGroupRows: MuscleGroupVolumeRow[] = MUSCLE_GROUPS.map((mg) => {
    const cur = currentScoring.filter((l) => l.muscle_group === mg);
    const prv = prevScoring.filter((l) => l.muscle_group === mg);
    const currentVolume = round1(cur.reduce((s, l) => s + l.volume, 0));
    const prevVolume = round1(prv.reduce((s, l) => s + l.volume, 0));
    const currentBestE1rmSum = sumExerciseBestE1rms(cur);
    const prevBestE1rmSum = sumExerciseBestE1rms(prv);

    return {
      muscle_group: mg,
      currentSets: cur.length,
      prevSets: prv.length,
      setsDelta: cur.length - prv.length,
      currentVolume,
      prevVolume,
      volumeDelta: round1(currentVolume - prevVolume),
      volumeDeltaPct:
        prevVolume > 0 ? round1(((currentVolume - prevVolume) / prevVolume) * 100) : null,
      currentBestE1rmSum,
      prevBestE1rmSum,
      e1rmSumDelta:
        currentBestE1rmSum > 0 && prevBestE1rmSum > 0
          ? round1(currentBestE1rmSum - prevBestE1rmSum)
          : null,
      isLagging: cur.length < 6,
    };
  });

  const activeMuscleGroups = muscleGroupRows.filter((m) => m.currentSets > 0).length;
  const laggingMuscleGroups = muscleGroupRows
    .filter((m) => m.isLagging)
    .map((m) => m.muscle_group);

  // Per-exercise comparison
  const exerciseNames = new Set<string>();
  currentScoring.forEach((l) => exerciseNames.add(l.exercise));
  prevScoring.forEach((l) => exerciseNames.add(l.exercise));

  const exerciseRows: ExerciseComparisonRow[] = Array.from(exerciseNames)
    .map((name) => {
      const cur = currentScoring.filter((l) => l.exercise === name);
      const prv = prevScoring.filter((l) => l.exercise === name);
      const def = exerciseMap.get(name.toLowerCase());
      const mg: MuscleGroup =
        def?.muscle_group ?? cur[0]?.muscle_group ?? prv[0]?.muscle_group ?? 'Chest';

      const curVol = round1(cur.reduce((s, l) => s + l.volume, 0));
      const prvVol = round1(prv.reduce((s, l) => s + l.volume, 0));
      const curBest = cur.reduce<WorkoutLog | null>(
        (best, item) => (!best || item.e1rm > best.e1rm ? item : best),
        null
      );
      const prvBest = prv.reduce<WorkoutLog | null>(
        (best, item) => (!best || item.e1rm > best.e1rm ? item : best),
        null
      );
      const curBestE1rm = curBest?.e1rm ?? 0;
      const prvBestE1rm = prvBest?.e1rm ?? 0;

      return {
        exercise: name,
        muscle_group: mg,
        is_compound: def?.is_compound ?? false,
        currentVolume: curVol,
        prevVolume: prvVol,
        volumeDeltaPct:
          prvVol > 0 ? round1(((curVol - prvVol) / prvVol) * 100) : null,
        currentBestE1rm: curBestE1rm,
        prevBestE1rm: prvBestE1rm,
        e1rmDeltaLbs:
          curBestE1rm > 0 && prvBestE1rm > 0 ? round1(curBestE1rm - prvBestE1rm) : null,
        currentWorkingSets: cur.length,
        prevWorkingSets: prv.length,
        bestSetLabel: curBest
          ? `${formatNumber(curBest.weight_lbs)} × ${curBest.reps}`
          : prvBest
          ? `Prev: ${formatNumber(prvBest.weight_lbs)} × ${prvBest.reps}`
          : '—',
      };
    })
    .sort((a, b) => b.currentVolume - a.currentVolume || b.prevVolume - a.prevVolume);

  return {
    selectedWeek,
    prevWeek,
    currentTotalVolume,
    prevTotalVolume,
    volumeDeltaPct,
    currentWorkingSets,
    prevWorkingSets,
    activeMuscleGroups,
    laggingMuscleGroups,
    exerciseRows,
    muscleGroupRows,
  };
}

export function computeMultiWeekTrend(
  logs: WorkoutLog[],
  selectedWeek: string,
  weeksCount = 8
): MultiWeekPoint[] {
  const scoring = logs.filter(isScoringSet);
  const points: MultiWeekPoint[] = [];
  for (let i = weeksCount - 1; i >= 0; i -= 1) {
    const week = shiftIsoWeek(selectedWeek, -i);
    const items = scoring.filter((l) => l.iso_week === week);
    points.push({
      iso_week: week,
      label: shortWeekLabel(week),
      volume: round1(items.reduce((s, l) => s + l.volume, 0)),
      workingSets: items.length,
      bestE1rm: items.reduce((m, l) => Math.max(m, l.e1rm), 0),
    });
  }
  return points;
}

export function computeExerciseTrendSeries(
  logs: WorkoutLog[],
  exerciseName: string,
  selectedWeek: string,
  weeksCount = 8
): MultiWeekPoint[] {
  const scoring = logs.filter(
    (l) => isScoringSet(l) && l.exercise === exerciseName
  );
  const points: MultiWeekPoint[] = [];
  for (let i = weeksCount - 1; i >= 0; i -= 1) {
    const week = shiftIsoWeek(selectedWeek, -i);
    const items = scoring.filter((l) => l.iso_week === week);
    points.push({
      iso_week: week,
      label: shortWeekLabel(week),
      volume: round1(items.reduce((s, l) => s + l.volume, 0)),
      workingSets: items.length,
      bestE1rm: items.reduce((m, l) => Math.max(m, l.e1rm), 0),
    });
  }
  return points;
}

export function getBumpIncrement(isCompound: boolean, preset: BumpPreset): number {
  if (preset === 'small') return 2.5;
  if (preset === 'micro') return isCompound ? 2.5 : 1.25;
  return isCompound ? 5 : 2.5;
}

export function computeProgressionSuggestions(
  logs: WorkoutLog[],
  exercises: ExerciseDef[],
  currentWeek: string,
  bumpPreset: BumpPreset = 'standard',
  repStyle: RepStyle = 'first_set'
): ProgressionSuggestion[] {
  const exerciseMap = new Map(exercises.map((e) => [e.exercise.toLowerCase(), e]));
  const scoring = logs.filter((l) => l.set_type === 'working');
  const scoringAllNonWarmup = logs.filter(isScoringSet);

  // Count working sets per muscle group in currentWeek (excluding warmups)
  const setsByMuscle = new Map<MuscleGroup, number>();
  for (const mg of MUSCLE_GROUPS) {
    setsByMuscle.set(mg, 0);
  }
  for (const l of scoringAllNonWarmup) {
    if (l.iso_week === currentWeek) {
      setsByMuscle.set(l.muscle_group, (setsByMuscle.get(l.muscle_group) ?? 0) + 1);
    }
  }

  // Group working sets by exercise (fallback to non-warmup if no explicit 'working' sets exist)
  const grouped = new Map<string, WorkoutLog[]>();
  for (const log of scoring) {
    const list = grouped.get(log.exercise) ?? [];
    list.push(log);
    grouped.set(log.exercise, list);
  }
  // Include exercises logged only as backoff/drop if they have no 'working' sets
  for (const log of scoringAllNonWarmup) {
    if (!grouped.has(log.exercise)) {
      const list = grouped.get(log.exercise) ?? [];
      list.push(log);
      grouped.set(log.exercise, list);
    }
  }

  const suggestions: ProgressionSuggestion[] = [];

  for (const [exerciseName, exLogs] of grouped.entries()) {
    const def = exerciseMap.get(exerciseName.toLowerCase());
    const repLow = def?.rep_range_low ?? 8;
    const repHigh = def?.rep_range_high ?? 12;
    const isCompound = def?.is_compound ?? false;
    const muscleGroup: MuscleGroup = def?.muscle_group ?? exLogs[0].muscle_group;

    // Weekly Best e1RM history (ascending by ISO week)
    const weekBestMap = new Map<string, number>();
    for (const l of exLogs) {
      const prev = weekBestMap.get(l.iso_week) ?? 0;
      if (l.e1rm > prev) weekBestMap.set(l.iso_week, l.e1rm);
    }
    const recentE1rms = Array.from(weekBestMap.entries())
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
      .slice(-4)
      .map(([iso_week, bestE1rm]) => ({ iso_week, bestE1rm }));

    // Check for 2 consecutive weeks of Best e1RM decline
    let twoWeekDecline = false;
    if (recentE1rms.length >= 3) {
      const w0 = recentE1rms[recentE1rms.length - 3].bestE1rm;
      const w1 = recentE1rms[recentE1rms.length - 2].bestE1rm;
      const w2 = recentE1rms[recentE1rms.length - 1].bestE1rm;
      if (w0 > 0 && w1 < w0 && w2 < w1) {
        twoWeekDecline = true;
      }
    }

    // Most recent session for this exercise
    const sortedByDate = [...exLogs].sort((a, b) =>
      a.date === b.date ? a.set_number - b.set_number : a.date < b.date ? 1 : -1
    );
    const lastDate = sortedByDate[0].date;
    const lastWeek = sortedByDate[0].iso_week;
    const lastSessionSets = exLogs
      .filter((l) => l.date === lastDate)
      .sort((a, b) => a.set_number - b.set_number);

    // Top working set: highest e1rm, tie-break highest weight then highest reps
    const topSet = lastSessionSets.reduce((best, curr) => {
      if (curr.e1rm > best.e1rm) return curr;
      if (curr.e1rm === best.e1rm) {
        if (curr.weight_lbs > best.weight_lbs) return curr;
        if (curr.weight_lbs === best.weight_lbs && curr.reps > best.reps) return curr;
      }
      return best;
    }, lastSessionSets[0]);

    const lastWorkingSetsCount = Math.max(1, lastSessionSets.length);
    const bump = getBumpIncrement(isCompound, bumpPreset);
    const mgSets = setsByMuscle.get(muscleGroup) ?? 0;

    let action: ProgressionSuggestion['action'] = 'hold_build';
    let headline = '';
    let reason = '';
    let targetWeight = topSet.weight_lbs;
    let targetReps = topSet.reps;
    const targetSetsCount = lastWorkingSetsCount;
    const deloadAltWeight = topSet.weight_lbs;
    const deloadAltSetsCount = Math.max(1, lastWorkingSetsCount - 1);

    const lastLabel = `${lastWorkingSetsCount}×${topSet.reps} @ ${formatNumber(topSet.weight_lbs)} lb`;
    let targetLabel = '';

    if (twoWeekDecline) {
      action = 'deload';
      const deloadWeight = roundToIncrement(topSet.weight_lbs * 0.9, 2.5);
      targetWeight = deloadWeight;
      targetReps = topSet.reps;
      targetLabel = `${targetSetsCount}×${targetReps} @ ${formatNumber(deloadWeight)} lb`;
      headline = `Deload: ${formatNumber(deloadWeight)} lbs × ${targetReps}`;
      const [a, b, c] = recentE1rms.slice(-3);
      reason = `Best e1RM declined two consecutive weeks (${formatNumber(a.bestE1rm)} → ${formatNumber(b.bestE1rm)} → ${formatNumber(c.bestE1rm)} lbs). Pull back 10% weight or drop 1 working set to recover.`;
    } else if (
      topSet.reps >= repHigh &&
      (topSet.rir === null || topSet.rir >= 1)
    ) {
      action = 'increase_weight';
      targetWeight = round2(topSet.weight_lbs + bump);
      targetReps = repLow;
      targetLabel = `${targetSetsCount}×${targetReps} @ ${formatNumber(targetWeight)} lb`;
      headline = `Add +${bump} lbs → ${formatNumber(targetWeight)} × ${targetReps}`;
      reason = `Hit ${topSet.reps} reps (top of ${repLow}–${repHigh})${
        topSet.rir !== null ? ` with ${topSet.rir} RIR` : ''
      }. Reset to ${repLow} reps at ${formatNumber(targetWeight)} lbs.`;
    } else if (topSet.reps >= repLow && topSet.reps < repHigh) {
      action = 'increase_reps';
      targetWeight = topSet.weight_lbs;
      targetReps = topSet.reps + 1;
      const extraReps = Math.max(3, Math.ceil(topSet.reps / 2));

      if (repStyle === 'extra_set') {
        targetLabel = `${lastWorkingSetsCount}×${topSet.reps} + 1×${extraReps} @ ${formatNumber(targetWeight)} lb`;
        headline = `Add 1 extra set of ${extraReps} reps`;
        reason = `Keep ${lastWorkingSetsCount}×${topSet.reps} at ${formatNumber(targetWeight)} lb, then add 1 short backoff set of ${extraReps} reps to build volume smoothly without jumping every set to ${topSet.reps + 1}.`;
      } else if (repStyle === 'first_set') {
        targetLabel =
          lastWorkingSetsCount > 1
            ? `1×${targetReps}, ${lastWorkingSetsCount - 1}×${topSet.reps} @ ${formatNumber(targetWeight)} lb`
            : `1×${targetReps} @ ${formatNumber(targetWeight)} lb`;
        headline = `Add +1 rep on Set 1 → ${formatNumber(targetWeight)} × ${targetReps}`;
        reason = `Realistic step up: push just your first working set to ${targetReps} reps (+1 total rep) and repeat ${topSet.reps} reps on your remaining ${Math.max(0, lastWorkingSetsCount - 1)} set(s).`;
      } else {
        targetLabel = `${lastWorkingSetsCount}×${targetReps} @ ${formatNumber(targetWeight)} lb`;
        headline = `Add +1 rep all sets → ${formatNumber(targetWeight)} × ${targetReps}`;
        reason = `Last top set was ${formatNumber(topSet.weight_lbs)} × ${topSet.reps} inside ${repLow}–${repHigh}. Match weight and aim for ${targetReps} reps across all working sets.`;
      }
    } else if (topSet.reps >= repHigh && topSet.rir === 0) {
      action = 'hold_build';
      targetWeight = topSet.weight_lbs;
      targetReps = repHigh;
      targetLabel = `${targetSetsCount}×${repHigh} @ ${formatNumber(targetWeight)} lb`;
      headline = `Own ${formatNumber(targetWeight)} × ${repHigh} (RIR 1+)`;
      reason = `Reached ${repHigh} reps at 0 RIR. Keep weight steady until you hit ${repHigh} reps with at least 1 RIR.`;
    } else {
      action = 'hold_build';
      targetWeight = topSet.weight_lbs;
      targetReps = Math.min(repLow, topSet.reps + 1);
      targetLabel = `${targetSetsCount}×${targetReps} @ ${formatNumber(targetWeight)} lb`;
      headline = `Build toward ${formatNumber(targetWeight)} × ${repLow}`;
      reason = `Last top set (${topSet.reps} reps) was below the ${repLow}–${repHigh} range. Hold weight and add reps cleanly.`;
    }

    const suggestedSets = buildSuggestedSets(
      action,
      targetWeight,
      targetReps,
      targetSetsCount,
      deloadAltWeight,
      deloadAltSetsCount,
      'weight',
      repStyle,
      topSet.reps
    );

    suggestions.push({
      exercise: exerciseName,
      muscle_group: muscleGroup,
      is_compound: isCompound,
      rep_range_low: repLow,
      rep_range_high: repHigh,
      lastDate,
      lastWeek,
      lastTopWeight: topSet.weight_lbs,
      lastTopReps: topSet.reps,
      lastTopRir: topSet.rir,
      lastWorkingSets: lastWorkingSetsCount,
      lastBestE1rm: topSet.e1rm,
      action,
      headline,
      reason,
      targetWeight,
      targetReps,
      targetSetsCount,
      lastLabel,
      targetLabel,
      deloadAltWeight,
      deloadAltSetsCount,
      recentE1rms,
      suggestedSets,
      muscleGroupSetsThisWeek: mgSets,
      isMuscleLagging: mgSets < 6,
    });
  }

  return suggestions.sort((a, b) => {
    const order = { deload: 0, increase_weight: 1, increase_reps: 2, hold_build: 3 };
    if (order[a.action] !== order[b.action]) return order[a.action] - order[b.action];
    if (a.lastDate !== b.lastDate) return a.lastDate < b.lastDate ? 1 : -1;
    return a.exercise.localeCompare(b.exercise);
  });
}

export function buildSuggestedSets(
  action: ProgressionSuggestion['action'],
  targetWeight: number,
  targetReps: number,
  targetSetsCount: number,
  deloadAltWeight: number,
  deloadAltSetsCount: number,
  deloadMode: DeloadMode,
  repStyle: RepStyle = 'first_set',
  baseReps?: number
): SuggestedSet[] {
  if (action === 'increase_reps') {
    const prevReps = baseReps ?? Math.max(1, targetReps - 1);
    if (repStyle === 'extra_set') {
      const extraReps = Math.max(3, Math.ceil(prevReps / 2));
      const sets: SuggestedSet[] = Array.from({ length: targetSetsCount }, (_, idx) => ({
        set_number: idx + 1,
        set_type: 'working' as const,
        weight_lbs: targetWeight,
        reps: prevReps,
        rir: 1,
        notes: 'Match last week',
      }));
      sets.push({
        set_number: targetSetsCount + 1,
        set_type: 'backoff' as const,
        weight_lbs: targetWeight,
        reps: extraReps,
        rir: 2,
        notes: 'Extra volume set',
      });
      return sets;
    }

    if (repStyle === 'first_set') {
      return Array.from({ length: targetSetsCount }, (_, idx) => ({
        set_number: idx + 1,
        set_type: 'working' as const,
        weight_lbs: targetWeight,
        reps: idx === 0 ? targetReps : prevReps,
        rir: idx === 0 ? 1 : 1,
        notes: idx === 0 ? 'Push +1 rep on Set 1' : 'Match last week',
      }));
    }
  }

  const isSetDeload = action === 'deload' && deloadMode === 'sets';
  const count = isSetDeload ? deloadAltSetsCount : targetSetsCount;
  const weight = isSetDeload ? deloadAltWeight : targetWeight;
  const note =
    action === 'deload'
      ? isSetDeload
        ? 'Deload: -1 working set'
        : 'Deload: -10% weight'
      : 'Suggested target';

  return Array.from({ length: count }, (_, idx) => ({
    set_number: idx + 1,
    set_type: 'working' as const,
    weight_lbs: weight,
    reps: targetReps,
    rir: action === 'deload' ? 2 : 1,
    notes: note,
  }));
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvString(logs: WorkoutLog[]): string {
  const sorted = [...logs].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.timestamp !== b.timestamp) return a.timestamp < b.timestamp ? -1 : 1;
    return a.set_number - b.set_number;
  });

  const rows: string[] = [LOG_HEADERS.join(',')];
  for (const log of sorted) {
    rows.push(
      [
        escapeCsvCell(log.timestamp),
        escapeCsvCell(log.date),
        escapeCsvCell(log.iso_week),
        escapeCsvCell(log.exercise),
        escapeCsvCell(log.muscle_group),
        escapeCsvCell(log.set_number),
        escapeCsvCell(log.set_type),
        escapeCsvCell(log.weight_lbs),
        escapeCsvCell(log.reps),
        escapeCsvCell(log.rir === null ? '' : log.rir),
        escapeCsvCell(log.volume),
        escapeCsvCell(log.e1rm),
        escapeCsvCell(log.notes),
      ].join(',')
    );
  }
  return rows.join('\n');
}

export function downloadLogsCsv(logs: WorkoutLog[], filenamePrefix = 'workout_logs'): void {
  const csv = buildCsvString(logs);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}_${getTodayDateString()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
