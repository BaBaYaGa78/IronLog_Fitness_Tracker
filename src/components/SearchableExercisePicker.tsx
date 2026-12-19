import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { ExerciseDef, MUSCLE_GROUPS, MuscleGroup } from '../types';

interface SearchableExercisePickerProps {
  open: boolean;
  exercises: ExerciseDef[];
  onClose: () => void;
  onSelect: (exercise: ExerciseDef) => void;
  onCreateExercise: (exercise: ExerciseDef) => void;
}

export function SearchableExercisePicker({
  open,
  exercises,
  onClose,
  onSelect,
  onCreateExercise,
}: SearchableExercisePickerProps) {
  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'All'>('All');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Inline create state
  const [newName, setNewName] = useState('');
  const [newMuscle, setNewMuscle] = useState<MuscleGroup>('Chest');
  const [newLow, setNewLow] = useState('8');
  const [newHigh, setNewHigh] = useState('12');
  const [newCompound, setNewCompound] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [viewport, setViewport] = useState<{ height: number; offsetTop: number } | null>(null);

  useEffect(() => {
    if (!open || typeof window === 'undefined') {
      setViewport(null);
      return;
    }
    const vv = window.visualViewport;
    if (!vv) return;

    const update = () => {
      setViewport({
        height: Math.round(vv.height),
        offsetTop: Math.max(0, Math.round(vv.offsetTop)),
      });
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises
      .filter((e) => {
        if (muscleFilter !== 'All' && e.muscle_group !== muscleFilter) return false;
        if (q && !e.exercise.toLowerCase().includes(q) && !e.muscle_group.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.muscle_group.localeCompare(b.muscle_group) || a.exercise.localeCompare(b.exercise));
  }, [exercises, query, muscleFilter]);

  if (!open) return null;

  const resetAndClose = () => {
    setQuery('');
    setMuscleFilter('All');
    setShowCreateForm(false);
    setFormError(null);
    onClose();
  };

  const openCreateWithQuery = () => {
    setNewName(query.trim());
    if (muscleFilter !== 'All') setNewMuscle(muscleFilter);
    setFormError(null);
    setShowCreateForm(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setFormError('Enter an exercise name.');
      return;
    }
    const exists = exercises.some((ex) => ex.exercise.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      setFormError('An exercise with that name already exists.');
      return;
    }
    const low = Math.max(1, parseInt(newLow, 10) || 8);
    const high = Math.max(low, parseInt(newHigh, 10) || low);
    const created: ExerciseDef = {
      exercise: trimmed,
      muscle_group: newMuscle,
      rep_range_low: low,
      rep_range_high: high,
      is_compound: newCompound,
    };
    onCreateExercise(created);
    onSelect(created);
    setNewName('');
    setNewLow('8');
    setNewHigh('12');
    setNewCompound(true);
    setShowCreateForm(false);
    resetAndClose();
  };

  return (
    <div
      className="fixed inset-x-0 top-0 z-50 h-dvh flex items-start sm:items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 overflow-hidden"
      style={
        viewport
          ? { top: `${viewport.offsetTop}px`, height: `${viewport.height}px` }
          : undefined
      }
      role="dialog"
      aria-modal="true"
      aria-label="Select exercise"
      onClick={resetAndClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[calc(100dvh-16px)] sm:max-h-[85vh] flex flex-col rounded-2xl bg-[#121216] border border-[#2A2A33] shadow-2xl overflow-hidden"
        style={
          viewport
            ? { maxHeight: `${Math.max(240, viewport.height - 16)}px` }
            : undefined
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#24242B]">
          <h3 className="text-base font-semibold text-[#F4F4F5]">
            {showCreateForm ? 'Create New Exercise' : 'Select Exercise'}
          </h3>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close picker"
            className="flex h-10 w-10 -mr-2 items-center justify-center rounded-lg text-[#71717A] hover:bg-[#1B1B22] hover:text-[#F4F4F5] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {showCreateForm ? (
          <form onSubmit={handleCreateSubmit} className="flex-1 min-h-0 p-5 space-y-4 overflow-y-auto overscroll-contain">
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Exercise Name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g., Bulgarian Split Squat"
                autoFocus
                className="w-full min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] px-3.5 text-sm text-[#F4F4F5] placeholder-[#52525B] focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Muscle Group
              </label>
              <select
                value={newMuscle}
                onChange={(e) => setNewMuscle(e.target.value as MuscleGroup)}
                className="w-full min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] px-3.5 text-sm text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
              >
                {MUSCLE_GROUPS.map((mg) => (
                  <option key={mg} value={mg}>
                    {mg}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Rep Range Low
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={newLow}
                  onChange={(e) => setNewLow(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] px-3.5 text-sm font-mono tabular-nums text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Rep Range High
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={newHigh}
                  onChange={(e) => setNewHigh(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] px-3.5 text-sm font-mono tabular-nums text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Movement Type (controls progression bump)
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0C0C0F] border border-[#24242B]">
                <button
                  type="button"
                  onClick={() => setNewCompound(true)}
                  className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
                    newCompound
                      ? 'bg-[#1B1B22] text-amber-400'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  Compound (+5 lb)
                </button>
                <button
                  type="button"
                  onClick={() => setNewCompound(false)}
                  className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
                    !newCompound
                      ? 'bg-[#1B1B22] text-amber-400'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  Isolation (+2.5 lb)
                </button>
              </div>
            </div>

            {formError && (
              <p className="text-xs text-rose-400">{formError}</p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#2A2A33] bg-[#1B1B22] text-sm font-medium text-[#E4E4E7] hover:bg-[#24242D] transition-colors"
              >
                Back
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-amber-500 text-[#09090B] text-sm font-semibold hover:bg-amber-400 transition-colors"
              >
                Save &amp; Add to Log
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="shrink-0 px-4 pt-3.5 pb-2.5 space-y-2.5 border-b border-[#24242B]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search exercises or muscle groups…"
                  autoFocus
                  className="w-full min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] pl-10 pr-4 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setMuscleFilter('All')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    muscleFilter === 'All'
                      ? 'bg-amber-500 text-[#09090B]'
                      : 'bg-[#1B1B22] text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  All
                </button>
                {MUSCLE_GROUPS.map((mg) => (
                  <button
                    key={mg}
                    type="button"
                    onClick={() => setMuscleFilter(mg)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      muscleFilter === mg
                        ? 'bg-amber-500 text-[#09090B]'
                        : 'bg-[#1B1B22] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {mg}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-[#1D1D24]">
              {filtered.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <p className="text-sm text-[#A1A1AA]">
                    No exercise matches &ldquo;{query}&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={openCreateWithQuery}
                    className="mt-4 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-amber-500 text-[#09090B] text-sm font-semibold hover:bg-amber-400 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    Create &ldquo;{query.trim() || 'New Exercise'}&rdquo;
                  </button>
                </div>
              ) : (
                filtered.map((ex) => (
                  <button
                    key={ex.exercise}
                    type="button"
                    onClick={() => {
                      onSelect(ex);
                      resetAndClose();
                    }}
                    className="w-full min-h-[56px] px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#1B1B22] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F4F4F5] truncate">
                        {ex.exercise}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-[#A1A1AA]">
                        <span>{ex.muscle_group}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ex.is_compound ? 'Compound' : 'Isolation'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {ex.rep_range_low}–{ex.rep_range_high} reps
                        </span>
                      </div>
                    </div>
                    <Plus className="h-4 w-4 shrink-0 text-[#71717A]" />
                  </button>
                ))
              )}
            </div>

            <div className="shrink-0 p-3.5 border-t border-[#24242B] bg-[#0E0E12]">
              <button
                type="button"
                onClick={openCreateWithQuery}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[#2A2A33] bg-[#1B1B22] text-sm font-medium text-[#F4F4F5] hover:border-amber-500/60 hover:text-amber-300 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Create New Exercise Inline
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
