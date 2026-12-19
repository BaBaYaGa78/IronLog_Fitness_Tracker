export const MUSCLE_GROUPS = [
  'Biceps',
  'Triceps',
  'Rear Delts',
  'Chest',
  'Front Delts',
  'Side Delts',
  'Abs',
  'Quads',
  'Glutes/Hamstrings',
  'Back',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const SET_TYPES = ['working', 'warmup', 'backoff', 'drop'] as const;

export type SetType = (typeof SET_TYPES)[number];

export const LOG_HEADERS = [
  'timestamp',
  'date',
  'iso_week',
  'exercise',
  'muscle_group',
  'set_number',
  'set_type',
  'weight_lbs',
  'reps',
  'rir',
  'volume',
  'e1rm',
  'notes',
] as const;

export const EXERCISE_HEADERS = [
  'exercise',
  'muscle_group',
  'rep_range_low',
  'rep_range_high',
  'is_compound',
] as const;

export interface WorkoutLog {
  id: string;
  timestamp: string;
  date: string; // YYYY-MM-DD
  iso_week: string; // YYYY-Www
  exercise: string;
  muscle_group: MuscleGroup;
  set_number: number;
  set_type: SetType;
  weight_lbs: number;
  reps: number;
  rir: number | null; // 0-5 optional
  volume: number;
  e1rm: number;
  notes: string;
}

export interface ExerciseDef {
  exercise: string;
  muscle_group: MuscleGroup;
  rep_range_low: number;
  rep_range_high: number;
  is_compound: boolean;
}

export interface SheetMeta {
  spreadsheetId: string | null;
  spreadsheetTitle: string | null;
  lastSyncedAt: string | null;
  dirtyCount: number;
}

export type ActiveTab = 'log' | 'compare' | 'targets' | 'history';

export type ProgressionAction = 'increase_weight' | 'increase_reps' | 'hold_build' | 'deload';

export type DeloadMode = 'weight' | 'sets';

export type BumpPreset = 'standard' | 'small' | 'micro';

export type RepStyle = 'first_set' | 'extra_set' | 'all_sets';

export interface ExerciseComparisonRow {
  exercise: string;
  muscle_group: MuscleGroup;
  is_compound: boolean;
  currentVolume: number;
  prevVolume: number;
  volumeDeltaPct: number | null;
  currentBestE1rm: number;
  prevBestE1rm: number;
  e1rmDeltaLbs: number | null;
  currentWorkingSets: number;
  prevWorkingSets: number;
  bestSetLabel: string;
}

export interface MuscleGroupVolumeRow {
  muscle_group: MuscleGroup;
  currentSets: number;
  prevSets: number;
  setsDelta: number;
  currentVolume: number;
  prevVolume: number;
  volumeDelta: number;
  volumeDeltaPct: number | null;
  currentBestE1rmSum: number;
  prevBestE1rmSum: number;
  e1rmSumDelta: number | null;
  isLagging: boolean; // < 6 working sets this week
}

export interface WeeklyComparison {
  selectedWeek: string;
  prevWeek: string;
  currentTotalVolume: number;
  prevTotalVolume: number;
  volumeDeltaPct: number | null;
  currentWorkingSets: number;
  prevWorkingSets: number;
  activeMuscleGroups: number;
  laggingMuscleGroups: MuscleGroup[];
  exerciseRows: ExerciseComparisonRow[];
  muscleGroupRows: MuscleGroupVolumeRow[];
}

export interface MultiWeekPoint {
  iso_week: string;
  label: string;
  volume: number;
  workingSets: number;
  bestE1rm: number;
}

export interface SuggestedSet {
  set_number: number;
  set_type: SetType;
  weight_lbs: number;
  reps: number;
  rir: number | null;
  notes: string;
}

export interface ProgressionSuggestion {
  exercise: string;
  muscle_group: MuscleGroup;
  is_compound: boolean;
  rep_range_low: number;
  rep_range_high: number;
  lastDate: string;
  lastWeek: string;
  lastTopWeight: number;
  lastTopReps: number;
  lastTopRir: number | null;
  lastWorkingSets: number;
  lastBestE1rm: number;
  action: ProgressionAction;
  headline: string;
  reason: string;
  targetWeight: number;
  targetReps: number;
  targetSetsCount: number;
  lastLabel: string;
  targetLabel: string;
  // Alternative deload mode (-1 working set at last weight)
  deloadAltWeight: number;
  deloadAltSetsCount: number;
  recentE1rms: Array<{ iso_week: string; bestE1rm: number }>;
  suggestedSets: SuggestedSet[];
  muscleGroupSetsThisWeek: number;
  isMuscleLagging: boolean;
}
