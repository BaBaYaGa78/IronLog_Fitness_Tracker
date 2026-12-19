import { ExerciseDef } from '../types';

export const SEEDED_EXERCISES: ExerciseDef[] = [
  // Chest
  { exercise: 'Bench Press', muscle_group: 'Chest', rep_range_low: 6, rep_range_high: 10, is_compound: true },
  { exercise: 'Incline DB Press', muscle_group: 'Chest', rep_range_low: 8, rep_range_high: 12, is_compound: true },
  { exercise: 'Dips', muscle_group: 'Chest', rep_range_low: 6, rep_range_high: 10, is_compound: true },

  // Front Delts
  { exercise: 'Barbell OHP', muscle_group: 'Front Delts', rep_range_low: 6, rep_range_high: 10, is_compound: true },
  { exercise: 'DB OHP', muscle_group: 'Front Delts', rep_range_low: 8, rep_range_high: 12, is_compound: true },

  // Side Delts
  { exercise: 'DB Lateral Raise', muscle_group: 'Side Delts', rep_range_low: 10, rep_range_high: 15, is_compound: false },
  { exercise: 'Machine Lateral Raise', muscle_group: 'Side Delts', rep_range_low: 10, rep_range_high: 15, is_compound: false },
  { exercise: 'Cable Lateral Raise', muscle_group: 'Side Delts', rep_range_low: 10, rep_range_high: 15, is_compound: false },

  // Rear Delts
  { exercise: 'Rear Delt Fly', muscle_group: 'Rear Delts', rep_range_low: 10, rep_range_high: 15, is_compound: false },
  { exercise: 'Chest-Supported Rear Delt Fly', muscle_group: 'Rear Delts', rep_range_low: 10, rep_range_high: 15, is_compound: false },
  { exercise: 'Rear Delt Machine', muscle_group: 'Rear Delts', rep_range_low: 10, rep_range_high: 15, is_compound: false },

  // Back
  { exercise: 'Barbell Row', muscle_group: 'Back', rep_range_low: 6, rep_range_high: 10, is_compound: true },
  { exercise: 'Lat Pulldown', muscle_group: 'Back', rep_range_low: 8, rep_range_high: 12, is_compound: true },
  { exercise: 'High Row Machine', muscle_group: 'Back', rep_range_low: 8, rep_range_high: 12, is_compound: true },
  { exercise: 'Chest-Supported DB Row', muscle_group: 'Back', rep_range_low: 8, rep_range_high: 12, is_compound: true },
  { exercise: 'Low Row', muscle_group: 'Back', rep_range_low: 8, rep_range_high: 12, is_compound: true },

  // Triceps
  { exercise: 'Close-Grip Bench Press', muscle_group: 'Triceps', rep_range_low: 8, rep_range_high: 12, is_compound: true },
  { exercise: 'Tricep Pushdown', muscle_group: 'Triceps', rep_range_low: 8, rep_range_high: 12, is_compound: false },
  { exercise: 'Skull Crusher', muscle_group: 'Triceps', rep_range_low: 8, rep_range_high: 12, is_compound: false },

  // Biceps
  { exercise: 'Barbell Curl', muscle_group: 'Biceps', rep_range_low: 8, rep_range_high: 12, is_compound: false },
  { exercise: 'EZ Bar Curl', muscle_group: 'Biceps', rep_range_low: 8, rep_range_high: 12, is_compound: false },
  { exercise: 'DB Curl', muscle_group: 'Biceps', rep_range_low: 8, rep_range_high: 12, is_compound: false },
  { exercise: 'Hammer Curl', muscle_group: 'Biceps', rep_range_low: 8, rep_range_high: 12, is_compound: false },
  { exercise: 'Preacher Curl', muscle_group: 'Biceps', rep_range_low: 8, rep_range_high: 12, is_compound: false },
  { exercise: 'Cable Curl', muscle_group: 'Biceps', rep_range_low: 10, rep_range_high: 15, is_compound: false },

  // Quads
  { exercise: 'Squat', muscle_group: 'Quads', rep_range_low: 5, rep_range_high: 8, is_compound: true },
  { exercise: 'Front Squat', muscle_group: 'Quads', rep_range_low: 6, rep_range_high: 10, is_compound: true },

  // Glutes/Hamstrings
  { exercise: 'Romanian Deadlift', muscle_group: 'Glutes/Hamstrings', rep_range_low: 6, rep_range_high: 10, is_compound: true },
  { exercise: 'Hamstring Curl', muscle_group: 'Glutes/Hamstrings', rep_range_low: 10, rep_range_high: 15, is_compound: false },

  // Abs
  { exercise: 'Ab Crunch Machine', muscle_group: 'Abs', rep_range_low: 10, rep_range_high: 15, is_compound: false },
];
