import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { ExerciseDef, MUSCLE_GROUPS, MuscleGroup } from '../types';

interface ExercisesModalProps {
  open: boolean;
  exercises: ExerciseDef[];
  onClose: () => void;
  onAdd: (exercise: ExerciseDef) => void;
  onUpdate: (originalName: string, updated: ExerciseDef) => void;
  onDelete: (exercise: ExerciseDef) => void;
}

export function ExercisesModal({
  open,
  exercises,
  onClose,
  onAdd,
  onUpdate,
  onDelete,
}: ExercisesModalProps) {
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'All'>('All');
  const [editingOriginal, setEditingOriginal] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup>('Chest');
  const [low, setLow] = useState('8');
  const [high, setHigh] = useState('12');
  const [isCompound, setIsCompound] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return exercises
      .filter((e) => muscleFilter === 'All' || e.muscle_group === muscleFilter)
      .sort((a, b) => a.muscle_group.localeCompare(b.muscle_group) || a.exercise.localeCompare(b.exercise));
  }, [exercises, muscleFilter]);

  if (!open) return null;

  const resetForm = () => {
    setEditingOriginal(null);
    setIsCreating(false);
    setName('');
    setMuscle('Chest');
    setLow('8');
    setHigh('12');
    setIsCompound(true);
    setError(null);
  };

  const openCreate = () => {
    resetForm();
    if (muscleFilter !== 'All') setMuscle(muscleFilter);
    setIsCreating(true);
  };

  const openEdit = (ex: ExerciseDef) => {
    setIsCreating(false);
    setEditingOriginal(ex.exercise);
    setName(ex.exercise);
    setMuscle(ex.muscle_group);
    setLow(String(ex.rep_range_low));
    setHigh(String(ex.rep_range_high));
    setIsCompound(ex.is_compound);
    setError(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter an exercise name.');
      return;
    }
    const conflict = exercises.some(
      (ex) =>
        ex.exercise.toLowerCase() === trimmed.toLowerCase() &&
        ex.exercise.toLowerCase() !== (editingOriginal ?? '').toLowerCase()
    );
    if (conflict) {
      setError('Another exercise already uses this name.');
      return;
    }
    const repLow = Math.max(1, parseInt(low, 10) || 8);
    const repHigh = Math.max(repLow, parseInt(high, 10) || repLow);
    const def: ExerciseDef = {
      exercise: trimmed,
      muscle_group: muscle,
      rep_range_low: repLow,
      rep_range_high: repHigh,
      is_compound: isCompound,
    };

    if (editingOriginal) {
      onUpdate(editingOriginal, def);
    } else {
      onAdd(def);
    }
    resetForm();
  };

  const formOpen = isCreating || editingOriginal !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage exercises"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#121216] border border-[#2A2A33] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#24242B]">
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Exercises Library ({exercises.length})
            </h2>
            <p className="text-xs text-[#71717A]">
              Synced with the flat <span className="font-mono">exercises</span> sheet tab
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!formOpen && (
              <button
                type="button"
                onClick={openCreate}
                className="min-h-[38px] px-3.5 rounded-lg bg-amber-500 text-[#09090B] text-xs font-semibold hover:bg-amber-400 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add New
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close exercises manager"
              className="flex h-10 w-10 -mr-2 items-center justify-center rounded-lg text-[#71717A] hover:bg-[#1B1B22] hover:text-[#F4F4F5] transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {formOpen ? (
          <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">
              {editingOriginal ? `Edit "${editingOriginal}"` : 'New Exercise'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Exercise Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                  placeholder="e.g., Hack Squat"
                  autoFocus
                  className="w-full min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] px-3.5 text-sm text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Muscle Group
                </label>
                <select
                  value={muscle}
                  onChange={(e) => setMuscle(e.target.value as MuscleGroup)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] px-3.5 text-sm text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
                >
                  {MUSCLE_GROUPS.map((mg) => (
                    <option key={mg} value={mg}>
                      {mg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Rep Range Low
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={low}
                  onChange={(e) => setLow(e.target.value)}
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
                  value={high}
                  onChange={(e) => setHigh(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0C0C0F] border border-[#2A2A33] px-3.5 text-sm font-mono tabular-nums text-[#F4F4F5] focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0C0C0F] border border-[#24242B]">
              <button
                type="button"
                onClick={() => setIsCompound(true)}
                className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
                  isCompound ? 'bg-[#1B1B22] text-amber-400' : 'text-[#A1A1AA]'
                }`}
              >
                Compound (+5 lb bump)
              </button>
              <button
                type="button"
                onClick={() => setIsCompound(false)}
                className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
                  !isCompound ? 'bg-[#1B1B22] text-amber-400' : 'text-[#A1A1AA]'
                }`}
              >
                Isolation (+2.5 lb bump)
              </button>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[44px] px-4 rounded-xl border border-[#2A2A33] bg-[#1B1B22] text-sm font-medium text-[#E4E4E7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-amber-500 text-[#09090B] text-sm font-semibold hover:bg-amber-400"
              >
                {editingOriginal ? 'Save Changes' : 'Create Exercise'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="px-4 py-2.5 border-b border-[#24242B] flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setMuscleFilter('All')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                  muscleFilter === 'All'
                    ? 'bg-amber-500 text-[#09090B]'
                    : 'bg-[#1B1B22] text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                All ({exercises.length})
              </button>
              {MUSCLE_GROUPS.map((mg) => {
                const count = exercises.filter((e) => e.muscle_group === mg).length;
                return (
                  <button
                    key={mg}
                    type="button"
                    onClick={() => setMuscleFilter(mg)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                      muscleFilter === mg
                        ? 'bg-amber-500 text-[#09090B]'
                        : 'bg-[#1B1B22] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {mg} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#1A1A21]">
              {filtered.map((ex) => (
                <div
                  key={ex.exercise}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#17171D] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F4F4F5] truncate">
                      {ex.exercise}
                    </div>
                    <div className="mt-0.5 text-xs text-[#A1A1AA] flex items-center gap-2">
                      <span>{ex.muscle_group}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ex.is_compound ? 'Compound' : 'Isolation'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {ex.rep_range_low}–{ex.rep_range_high} reps
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(ex)}
                      aria-label={`Edit ${ex.exercise}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-[#24242D] hover:text-[#F4F4F5] transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(ex)}
                      aria-label={`Delete ${ex.exercise}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-[#71717A] hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
