import { useMemo, useState } from 'react';
import { Check, Download, Pencil, Search, Trash2, X } from 'lucide-react';
import {
  ExerciseDef,
  MUSCLE_GROUPS,
  MuscleGroup,
  SET_TYPES,
  SetType,
  WorkoutLog,
} from '../types';
import { downloadLogsCsv, formatNumber } from '../lib/math';

interface HistoryViewProps {
  logs: WorkoutLog[];
  exercises: ExerciseDef[];
  onUpdateRow: (
    id: string,
    patch: Partial<Pick<WorkoutLog, 'date' | 'set_type' | 'weight_lbs' | 'reps' | 'rir' | 'notes'>>
  ) => void;
  onRequestDeleteRow: (log: WorkoutLog) => void;
  onNotify: (msg: string) => void;
}

export function HistoryView({
  logs,
  exercises,
  onUpdateRow,
  onRequestDeleteRow,
  onNotify,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'All'>('All');
  const [exerciseFilter, setExerciseFilter] = useState<string>('All');
  const [setTypeFilter, setSetTypeFilter] = useState<SetType | 'All'>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editType, setEditType] = useState<SetType>('working');
  const [editWeight, setEditWeight] = useState('');
  const [editReps, setEditReps] = useState('');
  const [editRir, setEditRir] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const exerciseOptions = useMemo(() => {
    const names = new Set<string>();
    exercises.forEach((e) => names.add(e.exercise));
    logs.forEach((l) => names.add(l.exercise));
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [exercises, logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...logs]
      .filter((l) => {
        if (muscleFilter !== 'All' && l.muscle_group !== muscleFilter) return false;
        if (exerciseFilter !== 'All' && l.exercise !== exerciseFilter) return false;
        if (setTypeFilter !== 'All' && l.set_type !== setTypeFilter) return false;
        if (dateFrom && l.date < dateFrom) return false;
        if (dateTo && l.date > dateTo) return false;
        if (
          q &&
          !l.exercise.toLowerCase().includes(q) &&
          !l.muscle_group.toLowerCase().includes(q) &&
          !l.notes.toLowerCase().includes(q) &&
          !l.iso_week.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        if (a.exercise !== b.exercise) return a.exercise.localeCompare(b.exercise);
        return a.set_number - b.set_number;
      });
  }, [logs, search, muscleFilter, exerciseFilter, setTypeFilter, dateFrom, dateTo]);

  const hasFilters =
    Boolean(search.trim()) ||
    muscleFilter !== 'All' ||
    exerciseFilter !== 'All' ||
    setTypeFilter !== 'All' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const clearFilters = () => {
    setSearch('');
    setMuscleFilter('All');
    setExerciseFilter('All');
    setSetTypeFilter('All');
    setDateFrom('');
    setDateTo('');
  };

  const startEdit = (row: WorkoutLog) => {
    setEditingId(row.id);
    setEditDate(row.date);
    setEditType(row.set_type);
    setEditWeight(String(row.weight_lbs));
    setEditReps(String(row.reps));
    setEditRir(row.rir === null ? '' : String(row.rir));
    setEditNotes(row.notes);
  };

  const saveEdit = (id: string) => {
    onUpdateRow(id, {
      date: editDate || undefined,
      set_type: editType,
      weight_lbs: Math.max(0, Number(editWeight) || 0),
      reps: Math.max(0, Math.round(Number(editReps) || 0)),
      rir: editRir === '' ? null : Math.min(5, Math.max(0, Math.round(Number(editRir)))),
      notes: editNotes,
    });
    setEditingId(null);
    onNotify('Updated set row and recalculated volume & e1RM.');
  };

  const handleExportAll = () => {
    downloadLogsCsv(logs, 'workout_tracker_logs');
    onNotify(`Exported ${logs.length} flat row${logs.length === 1 ? '' : 's'} as CSV.`);
  };

  const handleExportFiltered = () => {
    downloadLogsCsv(filtered, 'workout_tracker_filtered');
    onNotify(`Exported ${filtered.length} filtered row${filtered.length === 1 ? '' : 's'} as CSV.`);
  };

  return (
    <div className="space-y-5">
      {/* Header + CSV Export */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#24242B]">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F4F4F5]">
            History &amp; AI-Ready Export
          </h1>
          <p className="mt-0.5 text-xs text-[#A1A1AA]">
            Flat 13-column log table · 1 row = 1 set · Ready to upload directly into any AI tool
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasFilters && filtered.length > 0 && filtered.length !== logs.length && (
            <button
              type="button"
              onClick={handleExportFiltered}
              className="min-h-[44px] px-4 rounded-xl border border-[#2A2A33] bg-[#1B1B22] text-xs font-medium text-[#E4E4E7] hover:border-[#3A3A46] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              Export Filtered ({filtered.length})
            </button>
          )}
          <button
            type="button"
            onClick={handleExportAll}
            disabled={logs.length === 0}
            className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-[#09090B] text-sm font-semibold hover:bg-amber-400 transition-colors inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <section className="rounded-2xl border border-[#24242B] bg-[#121216] p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search exercise, muscle, week, notes…"
              className="w-full min-h-[42px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] pl-9 pr-3 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-amber-500 focus:outline-none"
            />
          </div>

          <select
            value={muscleFilter}
            onChange={(e) => setMuscleFilter(e.target.value as MuscleGroup | 'All')}
            aria-label="Filter by muscle group"
            className="w-full min-h-[42px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] px-3 text-sm text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
          >
            <option value="All">All Muscle Groups</option>
            {MUSCLE_GROUPS.map((mg) => (
              <option key={mg} value={mg}>
                {mg}
              </option>
            ))}
          </select>

          <select
            value={exerciseFilter}
            onChange={(e) => setExerciseFilter(e.target.value)}
            aria-label="Filter by exercise"
            className="w-full min-h-[42px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] px-3 text-sm text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
          >
            <option value="All">All Exercises</option>
            {exerciseOptions.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>

          <select
            value={setTypeFilter}
            onChange={(e) => setSetTypeFilter(e.target.value as SetType | 'All')}
            aria-label="Filter by set type"
            className="w-full min-h-[42px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] px-3 text-sm capitalize text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
          >
            <option value="All">All Set Types</option>
            {SET_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs text-[#71717A] flex items-center gap-1.5">
              <span>From</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="min-h-[38px] rounded-lg bg-[#0C0C0F] border border-[#2A2A33] px-2.5 text-xs font-mono tabular-nums text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
              />
            </label>
            <label className="text-xs text-[#71717A] flex items-center gap-1.5">
              <span>To</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="min-h-[38px] rounded-lg bg-[#0C0C0F] border border-[#2A2A33] px-2.5 text-xs font-mono tabular-nums text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#A1A1AA]">
            <span className="font-mono tabular-nums">
              {filtered.length} / {logs.length} sets
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-amber-400 hover:text-amber-300 font-medium"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Data Table */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2A2A33] bg-[#0F0F13] px-6 py-12 text-center">
          <p className="text-sm text-[#A1A1AA]">
            {logs.length === 0
              ? 'No workout rows logged yet. Start logging sets to build your flat history table.'
              : 'No rows match the active filters.'}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#24242B] bg-[#121216] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E1E25] text-[11px] font-medium text-[#71717A]">
                  <th className="py-3 px-4">Date / Week</th>
                  <th className="py-3 px-3">Exercise</th>
                  <th className="py-3 px-3 text-center">Set</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3 text-right">Weight</th>
                  <th className="py-3 px-3 text-right">Reps</th>
                  <th className="py-3 px-3 text-right">RIR</th>
                  <th className="py-3 px-3 text-right">Volume</th>
                  <th className="py-3 px-3 text-right">e1RM</th>
                  <th className="py-3 px-3">Notes</th>
                  <th className="py-3 px-4 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A1A21] text-xs">
                {filtered.map((row) => {
                  const isEditing = editingId === row.id;
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-[#17171D] transition-colors align-middle"
                    >
                      <td className="py-2.5 px-4 whitespace-nowrap font-mono tabular-nums">
                        {isEditing ? (
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="min-h-[34px] rounded-lg bg-[#0C0C0F] border border-[#32323C] px-2 text-xs text-[#F4F4F5]"
                          />
                        ) : (
                          <>
                            <div className="text-[#E4E4E7]">{row.date}</div>
                            <div className="text-[11px] text-[#71717A]">{row.iso_week}</div>
                          </>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-[#F4F4F5]">{row.exercise}</div>
                        <div className="text-[11px] text-[#71717A]">{row.muscle_group}</div>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[#A1A1AA]">
                        {row.set_number}
                      </td>
                      <td className="py-2.5 px-3 capitalize">
                        {isEditing ? (
                          <select
                            value={editType}
                            onChange={(e) => setEditType(e.target.value as SetType)}
                            className="min-h-[34px] rounded-lg bg-[#0C0C0F] border border-[#32323C] px-2 text-xs text-[#F4F4F5]"
                          >
                            {SET_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={
                              row.set_type === 'warmup'
                                ? 'text-[#71717A]'
                                : row.set_type === 'drop'
                                ? 'text-amber-400'
                                : 'text-[#D4D4D8]'
                            }
                          >
                            {row.set_type}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#F4F4F5]">
                        {isEditing ? (
                          <input
                            type="number"
                            step="any"
                            min={0}
                            value={editWeight}
                            onChange={(e) => setEditWeight(e.target.value)}
                            className="w-20 min-h-[34px] rounded-lg bg-[#0C0C0F] border border-[#32323C] px-2 text-right text-xs text-[#F4F4F5]"
                          />
                        ) : (
                          formatNumber(row.weight_lbs)
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#F4F4F5]">
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            value={editReps}
                            onChange={(e) => setEditReps(e.target.value)}
                            className="w-14 min-h-[34px] rounded-lg bg-[#0C0C0F] border border-[#32323C] px-2 text-right text-xs text-[#F4F4F5]"
                          />
                        ) : (
                          row.reps
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#A1A1AA]">
                        {isEditing ? (
                          <select
                            value={editRir}
                            onChange={(e) => setEditRir(e.target.value)}
                            className="min-h-[34px] rounded-lg bg-[#0C0C0F] border border-[#32323C] px-1.5 text-xs text-[#F4F4F5]"
                          >
                            <option value="">—</option>
                            {[0, 1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={String(n)}>
                                {n}
                              </option>
                            ))}
                          </select>
                        ) : row.rir === null ? (
                          '—'
                        ) : (
                          row.rir
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#D4D4D8]">
                        {formatNumber(row.volume)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-400">
                        {formatNumber(row.e1rm)}
                      </td>
                      <td className="py-2.5 px-3 max-w-[180px] text-[#A1A1AA]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="Notes…"
                            className="w-full min-h-[34px] rounded-lg bg-[#0C0C0F] border border-[#32323C] px-2 text-xs text-[#F4F4F5]"
                          />
                        ) : (
                          <span className="block truncate">{row.notes || '—'}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => saveEdit(row.id)}
                              aria-label="Save row"
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 transition-colors"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancel edit"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-[#24242D] transition-colors"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(row)}
                              aria-label={`Edit ${row.exercise} set ${row.set_number}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-[#24242D] hover:text-[#F4F4F5] transition-colors"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteRow(row)}
                              aria-label={`Delete ${row.exercise} set ${row.set_number}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
