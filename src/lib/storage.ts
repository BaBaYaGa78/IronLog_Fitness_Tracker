import { ExerciseDef, SheetMeta, WorkoutLog } from '../types';
import { SEEDED_EXERCISES } from './seeds';

const KEYS = {
  logs: 'ironlog_logs_v1',
  exercises: 'ironlog_exercises_v1',
  sheetMeta: 'ironlog_sheet_meta_v1',
};

export const DEFAULT_SHEET_META: SheetMeta = {
  spreadsheetId: null,
  spreadsheetTitle: null,
  lastSyncedAt: null,
  dirtyCount: 0,
};

export function loadLocalLogs(): WorkoutLog[] {
  try {
    const raw = localStorage.getItem(KEYS.logs);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalLogs(logs: WorkoutLog[]): void {
  try {
    localStorage.setItem(KEYS.logs, JSON.stringify(logs));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadLocalExercises(): ExerciseDef[] {
  try {
    const raw = localStorage.getItem(KEYS.exercises);
    if (!raw) return SEEDED_EXERCISES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return SEEDED_EXERCISES;
    }
    return parsed;
  } catch {
    return SEEDED_EXERCISES;
  }
}

export function saveLocalExercises(exercises: ExerciseDef[]): void {
  try {
    localStorage.setItem(KEYS.exercises, JSON.stringify(exercises));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSheetMeta(): SheetMeta {
  try {
    const raw = localStorage.getItem(KEYS.sheetMeta);
    if (!raw) return DEFAULT_SHEET_META;
    const parsed = JSON.parse(raw);
    return {
      spreadsheetId: typeof parsed.spreadsheetId === 'string' ? parsed.spreadsheetId : null,
      spreadsheetTitle: typeof parsed.spreadsheetTitle === 'string' ? parsed.spreadsheetTitle : null,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      dirtyCount: typeof parsed.dirtyCount === 'number' ? parsed.dirtyCount : 0,
    };
  } catch {
    return DEFAULT_SHEET_META;
  }
}

export function saveSheetMeta(meta: SheetMeta): void {
  try {
    localStorage.setItem(KEYS.sheetMeta, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
