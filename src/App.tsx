import { useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BarChart3,
  Cloud,
  CloudOff,
  Download,
  Dumbbell,
  History,
  ListChecks,
  Target,
} from 'lucide-react';
import {
  ActiveTab,
  BumpPreset,
  ExerciseDef,
  RepStyle,
  SheetMeta,
  SuggestedSet,
  WorkoutLog,
} from './types';
import {
  buildLastWeekSetsForExercise,
  calcE1rm,
  calcVolume,
  downloadLogsCsv,
  getIsoWeek,
  getTodayDateString,
  makeId,
  renumberSetsForDateExercise,
} from './lib/math';
import {
  loadLocalExercises,
  loadLocalLogs,
  loadSheetMeta,
  saveLocalExercises,
  saveLocalLogs,
  saveSheetMeta,
} from './lib/storage';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/auth';
import {
  AuthExpiredError,
  SPREADSHEET_NAME,
  createWorkoutSpreadsheet,
  findAppSpreadsheet,
  openSpreadsheetPicker,
  readWorkoutSpreadsheet,
  writeWorkoutSpreadsheet,
} from './lib/sheets';
import { LogWorkoutView } from './components/LogWorkoutView';
import { CompareView } from './components/CompareView';
import { TargetsView } from './components/TargetsView';
import { HistoryView } from './components/HistoryView';
import { ExercisesModal } from './components/ExercisesModal';
import { SyncModal } from './components/SyncModal';
import { ConfirmModal } from './components/ConfirmModal';

interface ConfirmState {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  destructive?: boolean;
  action: () => Promise<void> | void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; shortLabel: string; icon: typeof Dumbbell }> = [
  { id: 'log', label: 'Log Workout', shortLabel: 'Log', icon: Dumbbell },
  { id: 'compare', label: 'Weekly Compare', shortLabel: 'Compare', icon: BarChart3 },
  { id: 'targets', label: 'Next Targets', shortLabel: 'Targets', icon: Target },
  { id: 'history', label: 'History & CSV', shortLabel: 'History', icon: History },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('log');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateString());
  const [compareWeek, setCompareWeek] = useState<string>(() => getIsoWeek(getTodayDateString()));

  // Local-first state (boots immediately from localStorage with seeded 30 exercises)
  const [logs, setLogs] = useState<WorkoutLog[]>(() => loadLocalLogs());
  const [exercises, setExercises] = useState<ExerciseDef[]>(() => loadLocalExercises());
  const [sheetMeta, setSheetMeta] = useState<SheetMeta>(() => loadSheetMeta());
  const [bumpPreset, setBumpPreset] = useState<BumpPreset>(() => {
    try {
      const saved = localStorage.getItem('ironlog_bump_preset_v1');
      if (saved === 'standard' || saved === 'small' || saved === 'micro') return saved;
    } catch {
      // Ignore storage error
    }
    return 'standard';
  });

  useEffect(() => {
    try {
      localStorage.setItem('ironlog_bump_preset_v1', bumpPreset);
    } catch {
      // Ignore storage error
    }
  }, [bumpPreset]);

  const [repStyle, setRepStyle] = useState<RepStyle>(() => {
    try {
      const saved = localStorage.getItem('ironlog_rep_style_v1');
      if (saved === 'first_set' || saved === 'extra_set' || saved === 'all_sets') return saved;
    } catch {
      // Ignore storage error
    }
    return 'first_set';
  });

  useEffect(() => {
    try {
      localStorage.setItem('ironlog_rep_style_v1', repStyle);
    } catch {
      // Ignore storage error
    }
  }, [repStyle]);

  // Modals
  const [exercisesOpen, setExercisesOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Google Auth state (in-memory access token ONLY)
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Non-blocking toast
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Sync local changes to localStorage
  useEffect(() => {
    saveLocalLogs(logs);
  }, [logs]);

  useEffect(() => {
    saveLocalExercises(exercises);
  }, [exercises]);

  useEffect(() => {
    saveSheetMeta(sheetMeta);
  }, [sheetMeta]);

  // Initialize Firebase Auth listener (token strictly in memory)
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
      },
      () => {
        setAccessToken(null);
      }
    );
    return unsubscribe;
  }, []);

  const markDirty = useCallback((delta = 1) => {
    setSheetMeta((prev) => ({ ...prev, dirtyCount: prev.dirtyCount + delta }));
  }, []);

  // Exercise CRUD
  const handleCreateExercise = useCallback(
    (exercise: ExerciseDef) => {
      setExercises((prev) => {
        if (prev.some((e) => e.exercise.toLowerCase() === exercise.exercise.toLowerCase())) {
          return prev;
        }
        return [...prev, exercise];
      });
      markDirty(1);
      notify(`Saved "${exercise.exercise}" to exercises.`);
    },
    [markDirty, notify]
  );

  const handleUpdateExercise = useCallback(
    (originalName: string, updated: ExerciseDef) => {
      setExercises((prev) =>
        prev.map((e) =>
          e.exercise.toLowerCase() === originalName.toLowerCase() ? updated : e
        )
      );
      // Keep historical log rows aligned with updated exercise name & muscle group
      if (originalName !== updated.exercise) {
        setLogs((prev) =>
          prev.map((l) =>
            l.exercise.toLowerCase() === originalName.toLowerCase()
              ? { ...l, exercise: updated.exercise, muscle_group: updated.muscle_group }
              : l
          )
        );
      } else {
        setLogs((prev) =>
          prev.map((l) =>
            l.exercise.toLowerCase() === originalName.toLowerCase()
              ? { ...l, muscle_group: updated.muscle_group }
              : l
          )
        );
      }
      markDirty(1);
      notify(`Updated "${updated.exercise}".`);
    },
    [markDirty, notify]
  );

  const handleRequestDeleteExercise = useCallback(
    (exercise: ExerciseDef) => {
      const linkedCount = logs.filter(
        (l) => l.exercise.toLowerCase() === exercise.exercise.toLowerCase()
      ).length;
      setConfirmState({
        title: `Delete "${exercise.exercise}"?`,
        description:
          linkedCount > 0
            ? `This removes "${exercise.exercise}" from your exercise catalog. Your ${linkedCount} historical logged set(s) will remain safely in your logs table.`
            : `This removes "${exercise.exercise}" from your exercise catalog.`,
        confirmLabel: 'Delete Exercise',
        destructive: true,
        action: () => {
          setExercises((prev) =>
            prev.filter((e) => e.exercise.toLowerCase() !== exercise.exercise.toLowerCase())
          );
          markDirty(1);
          notify(`Removed "${exercise.exercise}" from exercises.`);
        },
      });
    },
    [logs, markDirty, notify]
  );

  // Set logging CRUD
  const handleAddSet = useCallback(
    (
      date: string,
      exercise: ExerciseDef,
      preset?: Partial<Pick<WorkoutLog, 'weight_lbs' | 'reps' | 'set_type' | 'rir' | 'notes'>>
    ) => {
      const weight = Math.max(0, preset?.weight_lbs ?? 0);
      const reps = Math.max(0, Math.round(preset?.reps ?? exercise.rep_range_low));
      setLogs((prev) => {
        const existingCount = prev.filter(
          (l) => l.date === date && l.exercise === exercise.exercise
        ).length;
        const nextSet: WorkoutLog = {
          id: makeId(),
          timestamp: new Date().toISOString(),
          date,
          iso_week: getIsoWeek(date),
          exercise: exercise.exercise,
          muscle_group: exercise.muscle_group,
          set_number: existingCount + 1,
          set_type: preset?.set_type ?? 'working',
          weight_lbs: weight,
          reps,
          rir: preset?.rir ?? null,
          volume: calcVolume(weight, reps),
          e1rm: calcE1rm(weight, reps),
          notes: preset?.notes ?? '',
        };
        return [...prev, nextSet];
      });
      markDirty(1);
    },
    [markDirty]
  );

  const handleUpdateSet = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<WorkoutLog, 'date' | 'set_type' | 'weight_lbs' | 'reps' | 'rir' | 'notes'>
      >
    ) => {
      setLogs((prev) => {
        let affectedOldDate: string | null = null;
        let affectedNewDate: string | null = null;
        let affectedExercise: string | null = null;

        let next = prev.map((l) => {
          if (l.id !== id) return l;
          const date = patch.date ?? l.date;
          const weight =
            patch.weight_lbs !== undefined ? Math.max(0, patch.weight_lbs) : l.weight_lbs;
          const reps =
            patch.reps !== undefined ? Math.max(0, Math.round(patch.reps)) : l.reps;
          if (date !== l.date) {
            affectedOldDate = l.date;
            affectedNewDate = date;
            affectedExercise = l.exercise;
          }
          return {
            ...l,
            ...patch,
            date,
            iso_week: getIsoWeek(date),
            weight_lbs: weight,
            reps,
            volume: calcVolume(weight, reps),
            e1rm: calcE1rm(weight, reps),
          };
        });

        if (affectedOldDate && affectedNewDate && affectedExercise) {
          next = renumberSetsForDateExercise(next, affectedOldDate, affectedExercise);
          next = renumberSetsForDateExercise(next, affectedNewDate, affectedExercise);
        }
        return next;
      });
      markDirty(1);
    },
    [markDirty]
  );

  const handleDeleteSet = useCallback(
    (id: string) => {
      setLogs((prev) => {
        const target = prev.find((l) => l.id === id);
        if (!target) return prev;
        const remaining = prev.filter((l) => l.id !== id);
        return renumberSetsForDateExercise(remaining, target.date, target.exercise);
      });
      markDirty(1);
    },
    [markDirty]
  );

  const handleRequestDeleteRow = useCallback(
    (log: WorkoutLog) => {
      setConfirmState({
        title: 'Delete logged set?',
        description: `Remove ${log.exercise} set #${log.set_number} (${log.weight_lbs} lb × ${log.reps}) from ${log.date}?`,
        confirmLabel: 'Delete Set',
        destructive: true,
        action: () => {
          handleDeleteSet(log.id);
          notify('Deleted logged set.');
        },
      });
    },
    [handleDeleteSet, notify]
  );

  const handleDuplicateLastSet = useCallback(
    (date: string, exerciseName: string) => {
      setLogs((prev) => {
        const todays = prev
          .filter((l) => l.date === date && l.exercise === exerciseName)
          .sort((a, b) => a.set_number - b.set_number);
        const last = todays[todays.length - 1];
        if (!last) return prev;
        const duplicate: WorkoutLog = {
          ...last,
          id: makeId(),
          timestamp: new Date().toISOString(),
          set_number: last.set_number + 1,
        };
        return [...prev, duplicate];
      });
      markDirty(1);
    },
    [markDirty]
  );

  const handleLoadLastWeekSets = useCallback(
    (date: string, exercise: ExerciseDef): number => {
      const prior = buildLastWeekSetsForExercise(logs, exercise.exercise, date);
      if (prior.length === 0) return 0;

      setLogs((prev) => {
        const existingCount = prev.filter(
          (l) => l.date === date && l.exercise === exercise.exercise
        ).length;
        const now = Date.now();
        const appended: WorkoutLog[] = prior.map((s, idx) => ({
          id: makeId(),
          timestamp: new Date(now + idx).toISOString(),
          date,
          iso_week: getIsoWeek(date),
          exercise: exercise.exercise,
          muscle_group: exercise.muscle_group,
          set_number: existingCount + idx + 1,
          set_type: s.set_type,
          weight_lbs: s.weight_lbs,
          reps: s.reps,
          rir: s.rir,
          volume: calcVolume(s.weight_lbs, s.reps),
          e1rm: calcE1rm(s.weight_lbs, s.reps),
          notes: s.notes,
        }));
        return [...prev, ...appended];
      });
      markDirty(prior.length);
      return prior.length;
    },
    [logs, markDirty]
  );

  const handleApplySuggestion = useCallback(
    (exercise: ExerciseDef, suggestedSets: SuggestedSet[]) => {
      const targetDate = getTodayDateString();
      setSelectedDate(targetDate);
      setLogs((prev) => {
        const existingCount = prev.filter(
          (l) => l.date === targetDate && l.exercise === exercise.exercise
        ).length;
        const now = Date.now();
        const added: WorkoutLog[] = suggestedSets.map((s, idx) => ({
          id: makeId(),
          timestamp: new Date(now + idx).toISOString(),
          date: targetDate,
          iso_week: getIsoWeek(targetDate),
          exercise: exercise.exercise,
          muscle_group: exercise.muscle_group,
          set_number: existingCount + idx + 1,
          set_type: s.set_type,
          weight_lbs: s.weight_lbs,
          reps: s.reps,
          rir: s.rir,
          volume: calcVolume(s.weight_lbs, s.reps),
          e1rm: calcE1rm(s.weight_lbs, s.reps),
          notes: s.notes,
        }));
        return [...prev, ...added];
      });
      markDirty(suggestedSets.length);
      setActiveTab('log');
      notify(`Applied ${suggestedSets.length} target set(s) for ${exercise.exercise}.`);
    },
    [markDirty, notify]
  );

  const handleApplySession = useCallback(
    (items: Array<{ exercise: ExerciseDef; sets: SuggestedSet[] }>, label: string) => {
      if (items.length === 0) return;
      const targetDate = activeTab === 'log' ? selectedDate : getTodayDateString();
      setSelectedDate(targetDate);
      let totalSets = 0;

      setLogs((prev) => {
        const next = [...prev];
        const baseNow = Date.now();
        let offset = 0;

        for (const item of items) {
          const existingCount = next.filter(
            (l) => l.date === targetDate && l.exercise === item.exercise.exercise
          ).length;
          item.sets.forEach((s, idx) => {
            next.push({
              id: makeId(),
              timestamp: new Date(baseNow + offset).toISOString(),
              date: targetDate,
              iso_week: getIsoWeek(targetDate),
              exercise: item.exercise.exercise,
              muscle_group: item.exercise.muscle_group,
              set_number: existingCount + idx + 1,
              set_type: s.set_type,
              weight_lbs: s.weight_lbs,
              reps: s.reps,
              rir: s.rir,
              volume: calcVolume(s.weight_lbs, s.reps),
              e1rm: calcE1rm(s.weight_lbs, s.reps),
              notes: s.notes,
            });
            offset += 1;
            totalSets += 1;
          });
        }
        return next;
      });

      markDirty(items.reduce((sum, item) => sum + item.sets.length, 0));
      setActiveTab('log');
      notify(`Loaded ${items.length} exercises (${totalSets || items.reduce((sum, i) => sum + i.sets.length, 0)} sets) from ${label}.`);
    },
    [activeTab, selectedDate, markDirty, notify]
  );

  // Google Auth & Sheets handlers
  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setAccessToken(null);
    setAuthNotice('Your Google session expired. Sign in again to continue syncing.');
  }, []);

  const handleSignIn = async (forceConsent = false) => {
    setIsSigningIn(true);
    setAuthNotice(null);
    setSyncError(null);
    try {
      const res = await googleSignIn(forceConsent);
      setUser(res.user);
      setAccessToken(res.accessToken);

      if (!res.hasDriveScope) {
        setSyncError(
          'Google Drive permission was not granted during sign-in. Click "Reconnect & Grant Drive Access" and check the Google Drive box on the consent screen.'
        );
        return;
      }

      notify(`Signed in as ${res.user.email ?? 'Google User'}.`);

      // Automatically check if app-created Workout_Tracker_DB already exists under drive.file
      if (!sheetMeta.spreadsheetId) {
        setIsSyncing(true);
        try {
          const found = await findAppSpreadsheet(res.accessToken);
          if (found) {
            setSheetMeta((prev) => ({
              ...prev,
              spreadsheetId: found.id,
              spreadsheetTitle: found.name,
            }));
            notify(`Found existing "${found.name}". Choose Push or Pull to sync.`);
          }
        } catch (err) {
          if (err instanceof AuthExpiredError) handleAuthExpired();
          else setSyncError(err instanceof Error ? err.message : null);
        } finally {
          setIsSyncing(false);
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed')) {
        setAuthNotice('Sign-in was cancelled or blocked. Allow pop-ups and try again.');
      } else {
        setAuthNotice('Sign-in popup was closed before completing.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setAuthNotice(null);
    setSyncError(null);
    notify('Signed out. Your local workout log stays saved on this device.');
  };

  const handleFindOrCreateSheet = async () => {
    if (!accessToken) return;
    setIsSyncing(true);
    setSyncError(null);
    try {
      // Always reuse existing Workout_Tracker_DB if found — never create duplicates.
      const existing = await findAppSpreadsheet(accessToken);
      if (existing) {
        setSheetMeta((prev) => ({
          ...prev,
          spreadsheetId: existing.id,
          spreadsheetTitle: existing.name,
        }));
        notify(`Connected to your existing "${existing.name}".`);
        return;
      }
      const created = await createWorkoutSpreadsheet(accessToken, logs, exercises);
      setSheetMeta({
        spreadsheetId: created.id,
        spreadsheetTitle: created.name,
        lastSyncedAt: new Date().toISOString(),
        dirtyCount: 0,
      });
      notify(`Created "${created.name}" with flat logs and exercises tabs.`);
    } catch (err) {
      if (err instanceof AuthExpiredError) handleAuthExpired();
      else setSyncError(err instanceof Error ? err.message : 'Could not create spreadsheet.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePickSheet = async () => {
    if (!accessToken) return;
    setSyncError(null);
    setIsSyncing(true);
    // Hide our modal backdrop while Google Picker renders so it cannot block clicks or sit underneath.
    setSyncOpen(false);
    try {
      const picked = await openSpreadsheetPicker(accessToken);
      if (picked) {
        setSheetMeta((prev) => ({
          ...prev,
          spreadsheetId: picked.id,
          spreadsheetTitle: picked.name,
        }));
        notify(`Selected "${picked.name}". Use Pull or Push to sync.`);
      }
    } catch (err) {
      if (err instanceof AuthExpiredError) handleAuthExpired();
      else setSyncError(err instanceof Error ? err.message : 'Google Picker failed.');
    } finally {
      setIsSyncing(false);
      setSyncOpen(true);
    }
  };

  const handleRequestPush = () => {
    if (!accessToken || !sheetMeta.spreadsheetId) return;
    setConfirmState({
      title: `Push local data to "${sheetMeta.spreadsheetTitle || SPREADSHEET_NAME}"?`,
      description:
        'This will overwrite both flat tabs inside your connected Google Sheet with the current data on this device.',
      details: [
        `logs tab: ${logs.length} row(s)`,
        `exercises tab: ${exercises.length} row(s)`,
        `pending local changes: ${sheetMeta.dirtyCount}`,
      ],
      confirmLabel: 'Overwrite & Sync Sheet',
      destructive: true,
      action: async () => {
        setIsSyncing(true);
        setSyncError(null);
        try {
          await writeWorkoutSpreadsheet(
            accessToken,
            sheetMeta.spreadsheetId!,
            logs,
            exercises
          );
          setSheetMeta((prev) => ({
            ...prev,
            lastSyncedAt: new Date().toISOString(),
            dirtyCount: 0,
          }));
          notify(`Synced ${logs.length} log rows & ${exercises.length} exercises to Google Sheets.`);
        } catch (err) {
          if (err instanceof AuthExpiredError) handleAuthExpired();
          else setSyncError(err instanceof Error ? err.message : 'Sync failed.');
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleRequestPull = () => {
    if (!accessToken || !sheetMeta.spreadsheetId) return;
    setConfirmState({
      title: `Pull data from "${sheetMeta.spreadsheetTitle || SPREADSHEET_NAME}"?`,
      description:
        'This will replace your local browser workout logs and exercises with the current contents of your connected Google Sheet.',
      details: [
        `Local logs currently stored: ${logs.length} row(s)`,
        `Unsynced local edits: ${sheetMeta.dirtyCount}`,
      ],
      confirmLabel: 'Replace Local Data',
      destructive: true,
      action: async () => {
        setIsSyncing(true);
        setSyncError(null);
        try {
          const pulled = await readWorkoutSpreadsheet(accessToken, sheetMeta.spreadsheetId!);
          setLogs(pulled.logs);
          if (pulled.exercises.length > 0) {
            setExercises(pulled.exercises);
          }
          setSheetMeta({
            spreadsheetId: pulled.info.id,
            spreadsheetTitle: pulled.info.name,
            lastSyncedAt: new Date().toISOString(),
            dirtyCount: 0,
          });
          notify(
            `Pulled ${pulled.logs.length} log rows from "${pulled.info.name}".`
          );
        } catch (err) {
          if (err instanceof AuthExpiredError) handleAuthExpired();
          else setSyncError(err instanceof Error ? err.message : 'Failed reading spreadsheet.');
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
    } finally {
      setConfirmBusy(false);
      setConfirmState(null);
    }
  };

  const currentIsoWeek = getIsoWeek(getTodayDateString());
  const isConnected = Boolean(accessToken && sheetMeta.spreadsheetId);

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[232px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-[#1F1F26] bg-[#0C0C0F] px-4 py-6 justify-between">
        <div>
          <div className="px-2 pb-7">
            <span className="font-display text-xl font-bold tracking-tight text-[#F4F4F5] whitespace-nowrap">
              IronLog
            </span>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1B1B22] text-amber-400'
                      : 'text-[#A1A1AA] hover:bg-[#141419] hover:text-[#F4F4F5]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1.5 pt-4 border-t border-[#1F1F26]">
          <button
            type="button"
            onClick={() => setExercisesOpen(true)}
            className="w-full min-h-[42px] px-3 rounded-xl flex items-center justify-between text-xs font-medium text-[#A1A1AA] hover:bg-[#141419] hover:text-[#F4F4F5] transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <ListChecks className="h-4 w-4" />
              Exercises
            </span>
            <span className="font-mono tabular-nums text-[#71717A]">{exercises.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              downloadLogsCsv(logs, 'workout_tracker_logs');
              notify(`Exported ${logs.length} row(s) as CSV.`);
            }}
            disabled={logs.length === 0}
            className="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-[#A1A1AA] hover:bg-[#141419] hover:text-[#F4F4F5] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => setSyncOpen(true)}
            className={`w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between text-xs font-medium border transition-colors ${
              isConnected
                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15'
                : 'border-[#2A2A33] bg-[#141419] text-[#E4E4E7] hover:border-amber-500/50'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              {isConnected ? (
                <Cloud className="h-4 w-4 shrink-0" />
              ) : (
                <CloudOff className="h-4 w-4 shrink-0 text-[#A1A1AA]" />
              )}
              <span className="truncate">
                {isConnected ? 'Sheets Connected' : 'Connect Sheets'}
              </span>
            </span>
            {sheetMeta.dirtyCount > 0 && (
              <span className="font-mono tabular-nums text-amber-400 shrink-0">
                {sheetMeta.dirtyCount}
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Bar (<= 56px) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-[#0C0C0F]/95 backdrop-blur-md border-b border-[#1F1F26] flex items-center justify-between gap-4">
        <span className="font-display text-lg font-bold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0">
          IronLog
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setExercisesOpen(true)}
            className="min-h-[38px] px-3 rounded-lg border border-[#24242B] bg-[#141419] text-xs font-medium text-[#D4D4D8] whitespace-nowrap shrink-0"
          >
            Exercises
          </button>
          <button
            type="button"
            onClick={() => setSyncOpen(true)}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border ${
              isConnected
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-[#2A2A33] bg-[#1B1B22] text-amber-400'
            }`}
          >
            {isConnected ? (
              <Cloud className="h-3.5 w-3.5" />
            ) : (
              <CloudOff className="h-3.5 w-3.5" />
            )}
            <span>
              Sync{sheetMeta.dirtyCount > 0 ? ` (${sheetMeta.dirtyCount})` : ''}
            </span>
          </button>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 min-w-0 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 pb-24 lg:pb-12">
        {activeTab === 'log' && (
          <LogWorkoutView
            selectedDate={selectedDate}
            onChangeDate={(d) => {
              setSelectedDate(d);
              setCompareWeek(getIsoWeek(d));
            }}
            logs={logs}
            exercises={exercises}
            bumpPreset={bumpPreset}
            repStyle={repStyle}
            onCreateExercise={handleCreateExercise}
            onAddSet={handleAddSet}
            onUpdateSet={handleUpdateSet}
            onDeleteSet={handleDeleteSet}
            onDuplicateLastSet={handleDuplicateLastSet}
            onLoadLastWeekSets={handleLoadLastWeekSets}
            onApplySession={handleApplySession}
            onJumpToCompare={() => setActiveTab('compare')}
            onJumpToTargets={() => setActiveTab('targets')}
            onNotify={notify}
          />
        )}

        {activeTab === 'compare' && (
          <CompareView
            logs={logs}
            exercises={exercises}
            selectedWeek={compareWeek}
            onChangeWeek={setCompareWeek}
            onJumpToLog={() => setActiveTab('log')}
          />
        )}

        {activeTab === 'targets' && (
          <TargetsView
            logs={logs}
            exercises={exercises}
            currentWeek={currentIsoWeek}
            bumpPreset={bumpPreset}
            onChangeBumpPreset={setBumpPreset}
            repStyle={repStyle}
            onChangeRepStyle={setRepStyle}
            onApplySuggestion={handleApplySuggestion}
            onApplySession={handleApplySession}
            onJumpToLog={() => setActiveTab('log')}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            logs={logs}
            exercises={exercises}
            onUpdateRow={handleUpdateSet}
            onRequestDeleteRow={handleRequestDeleteRow}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar (64px) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0C0C0F]/95 backdrop-blur-md border-t border-[#1F1F26] pb-safe"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          {NAV_ITEMS.map(({ id, shortLabel, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-amber-400' : 'text-[#71717A] hover:text-[#D4D4D8]'
                }`}
              >
                <Icon className="h-[20px] w-[20px]" />
                <span className="text-[11px] font-medium tracking-tight leading-none">
                  {shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Non-blocking Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:right-6 z-50 max-w-[90vw] sm:max-w-sm rounded-xl border border-[#32323C] bg-[#16161C] px-4 py-2.5 text-xs font-medium text-[#F4F4F5] shadow-2xl"
        >
          {toast}
        </div>
      )}

      {/* Modals */}
      <ExercisesModal
        open={exercisesOpen}
        exercises={exercises}
        onClose={() => setExercisesOpen(false)}
        onAdd={handleCreateExercise}
        onUpdate={handleUpdateExercise}
        onDelete={handleRequestDeleteExercise}
      />

      <SyncModal
        open={syncOpen}
        user={user}
        hasToken={Boolean(accessToken)}
        authNotice={authNotice}
        syncError={syncError}
        isSigningIn={isSigningIn}
        isSyncing={isSyncing}
        sheetMeta={sheetMeta}
        localLogsCount={logs.length}
        localExercisesCount={exercises.length}
        onClose={() => setSyncOpen(false)}
        onSignIn={() => handleSignIn(true)}
        onSignOut={handleSignOut}
        onFindOrCreate={handleFindOrCreateSheet}
        onPickSheet={handlePickSheet}
        onRequestPush={handleRequestPush}
        onRequestPull={handleRequestPull}
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        details={confirmState?.details}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        busy={confirmBusy}
        onConfirm={executeConfirm}
        onCancel={() => !confirmBusy && setConfirmState(null)}
      />
    </div>
  );
}
