import React, { useState, useEffect } from 'react';
import { api } from '../api/api.ts';
import { Modal } from './Modal.tsx';
import { AnimalSearchInput } from './AnimalSearchInput.tsx';
import { QuickAddMilkModal } from './QuickAddMilkModal.tsx';
import { calculateSnfFromLrAndFat, calculateMilkPrice } from '../domain/calculations.ts';
import { X, CheckCircle, AlertTriangle, ArrowLeft, Droplets, Sparkles, AlertCircle, Zap } from 'lucide-react';

interface CowDraftEntry {
  litres: number | '';
  fatPercent: number | '';
  snfPercent: number | '';
  reason: 'Normal' | 'Sick' | 'Dry' | 'Pregnant / dry period' | 'No milk today' | 'Not present' | 'Other';
  notes: string;
}

interface IndividualMilkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialDate?: string;
  initialShift?: string;
}

export const IndividualMilkModal: React.FC<IndividualMilkModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialDate,
  initialShift,
}) => {
  const [date, setDate] = useState(initialDate || new Date().toISOString().slice(0, 10));
  const [shift, setShift] = useState(initialShift || '');
  const [shiftsList, setShiftsList] = useState<any[]>([]);
  const [cows, setCows] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<Record<string, CowDraftEntry>>({});
  const [selectedCowId, setSelectedCowId] = useState<string | null>(null);
  const [cowFormData, setCowFormData] = useState<CowDraftEntry>({
    litres: '',
    fatPercent: '',
    snfPercent: '',
    reason: 'Normal',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [settings, setSettings] = useState<any | null>(null);
  const [quickSearchCowId, setQuickSearchCowId] = useState<string>('');
  const [shiftFatPercent, setShiftFatPercent] = useState<string>('');
  const [shiftLr, setShiftLr] = useState<string>('');
  const [showQuickAdd, setShowQuickAdd] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadInitialData();
    }
  }, [isOpen, date, shift]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const [shifts, femaleCows, existingEntries, appSettings] = await Promise.all([
        api.getMilkShifts(),
        api.getAnimals({ sex: 'Female', status: 'Active' }),
        api.getMilkIndividual(date, shift).catch(() => []),
        api.getSettings().catch(() => null),
      ]);
      setSettings(appSettings);

      setShiftsList(shifts);
      const activeShifts = (shifts || []).filter((s: any) => s.active !== false);
      if (activeShifts.length > 0 && (!shift || !activeShifts.some((s: any) => s.name === shift))) {
        setShift(activeShifts[0].name);
      }
      const milkingCows = femaleCows.filter(c => c.stage === 'Adult' && c.milkStatus === 'Milking');
      setCows(milkingCows);

      // Populate drafts with existing records
      const initialDrafts: Record<string, CowDraftEntry> = {};
      for (const entry of existingEntries) {
        initialDrafts[entry.animalId] = {
          litres: entry.litres ?? '',
          fatPercent: entry.fatPercent ?? '',
          snfPercent: entry.snfPercent ?? '',
          reason: entry.reason || 'Normal',
          notes: entry.notes || '',
        };
      }
      setDrafts(initialDrafts);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getCowState = (cowId: string) => {
    const entry = drafts[cowId];
    if (!entry) return 'pending';
    if (entry.reason === 'Sick') return 'sick';
    if (entry.litres !== '' || (entry.reason && entry.reason !== 'Normal')) return 'done';
    return 'pending';
  };

  // Real-time calculations
  const calculateMetrics = () => {
    let totalLitres = 0;
    let fatSum = 0;
    let snfSum = 0;
    let qualityLitres = 0;
    let completedCount = 0;
    let sickCount = 0;

    for (const cow of cows) {
      const e = drafts[cow.id];
      if (!e) continue;

      if (e.reason === 'Sick') sickCount++;

      const l = Number(e.litres || 0);
      if (l > 0 || (e.reason && e.reason !== 'Normal')) {
        completedCount++;
      }

      if (l > 0) {
        totalLitres += l;
        if (e.fatPercent !== '' && !isNaN(Number(e.fatPercent))) {
          fatSum += l * Number(e.fatPercent);
          qualityLitres += l;
        }
        if (e.snfPercent !== '' && !isNaN(Number(e.snfPercent))) {
          snfSum += l * Number(e.snfPercent);
        }
      }
    }

    const weightedFat = qualityLitres > 0 ? (fatSum / qualityLitres).toFixed(2) : null;
    const weightedSnf = qualityLitres > 0 ? (snfSum / qualityLitres).toFixed(2) : null;
    const remainingCount = Math.max(0, cows.length - completedCount);

    return {
      totalLitres: totalLitres.toFixed(1),
      weightedFat,
      weightedSnf,
      totalCows: cows.length,
      completedCount,
      remainingCount,
      sickCount,
    };
  };

  const metrics = calculateMetrics();

  const remainingCows = cows.filter(c => {
    const st = getCowState(c.id);
    return st === 'pending';
  });

  const handleOpenCowEntry = (cowId: string) => {
    setSelectedCowId(cowId);
    const existing = drafts[cowId];
    if (existing) {
      setCowFormData({ ...existing });
    } else {
      setCowFormData({
        litres: '',
        fatPercent: '',
        snfPercent: '',
        reason: 'Normal',
        notes: '',
      });
    }
  };

  const handleSaveCowEntry = () => {
    if (!selectedCowId) return;

    if (cowFormData.litres === '' && cowFormData.reason === 'Normal') {
      alert('Please enter milk litres or select a valid reason (e.g. Dry, Sick, etc.).');
      return;
    }

    if (cowFormData.reason === 'Sick' && !cowFormData.notes.trim()) {
      alert('Please describe the sickness or symptoms in notes.');
      return;
    }

    setDrafts(prev => ({
      ...prev,
      [selectedCowId]: {
        ...cowFormData,
        litres: cowFormData.litres === '' ? 0 : Number(cowFormData.litres),
      },
    }));

    setSelectedCowId(null);
  };

  const handleFinishShift = async () => {
    const enteredCows = cows.filter(c => Boolean(drafts[c.id]));
    if (enteredCows.length === 0) {
      alert('Please enter milk for at least one cow before saving.');
      return;
    }

    const entries = enteredCows.map(c => {
      const d = drafts[c.id];
      return {
        animalId: c.id,
        litres: Number(d.litres || 0),
        reason: d.reason,
        notes: d.notes,
      };
    });
    const fatVal = shiftFatPercent !== '' ? Number(shiftFatPercent) : undefined;
    const lrVal = shiftLr !== '' ? Number(shiftLr) : undefined;
    const hasQuality = shiftFatPercent !== '' || shiftLr !== '';
    const snfVal = hasQuality ? calculateSnfFromLrAndFat(lrVal || 0, fatVal || 0, settings) : undefined;

    // Close immediately for instant UI response; save & refresh in background
    onClose();

    try {
      await api.saveMilkIndividual(
        date,
        shift,
        entries,
        fatVal,
        snfVal,
        lrVal
      );
      onSuccess();
    } catch (err: any) {
      alert(err.message || 'Error saving shift');
    }
  };

  if (!isOpen) return null;

  const highCows = cows.filter(c => c.group === 'High');
  const lowCows = cows.filter(c => c.group === 'Low');
  const otherCows = cows.filter(c => c.group !== 'High' && c.group !== 'Low');

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#F5F7F6] overflow-hidden animate-in fade-in duration-150">
      {/* Top Header */}
      <div
        style={{ paddingTop: 'max(env(safe-area-inset-top, 20px), 20px)' }}
        className="flex items-center justify-between gap-2 px-3 sm:px-5 pb-2.5 bg-gradient-to-r from-[#0C382B] to-[#124B38] text-white shrink-0 border-b border-[#1A7254] shadow-md"
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#DDF5E9] hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
            Individual Cow Grid
          </h2>
        </div>

        {/* Date, Shift and Quick Add controls */}
        <div className="flex items-center gap-1.5 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setShowQuickAdd(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#E9A23B] hover:bg-[#d8922d] text-white rounded-xl text-[11px] font-extrabold shadow-xs cursor-pointer transition-colors"
            title="Quick Add all cows for Morning, Afternoon & Evening"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Quick Add</span>
          </button>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="bg-[#0C382B]/80 text-white px-2 py-1 rounded-xl border border-[#1A7254] text-[11px] font-semibold focus:outline-none"
          />
          <select
            value={shift}
            onChange={e => setShift(e.target.value)}
            className="bg-[#0C382B]/80 text-white px-2 py-1 rounded-xl border border-[#1A7254] text-[11px] font-semibold focus:outline-none"
          >
            {shiftsList.map(s => (
              <option key={s.id} value={s.name} className="bg-[#0C382B] text-white">
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Compact Search + Color Legend */}
      <div className="bg-white border-b border-[#E7ECE8] px-3 sm:px-5 py-2 flex items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex-1 max-w-xs">
          <AnimalSearchInput
            animals={cows}
            value={quickSearchCowId}
            placeholder="Search cow by tag or name..."
            onChange={(id) => {
              if (id) {
                handleOpenCowEntry(id);
                setQuickSearchCowId('');
              } else {
                setQuickSearchCowId('');
              }
            }}
          />
        </div>

        <div className="flex items-center gap-2 text-[10px] font-bold shrink-0">
          <span className="inline-flex items-center gap-1 text-amber-800">
            <span className="w-2 h-2 rounded-full bg-amber-400"></span>Pending ({metrics.remainingCount})
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-800">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>Done ({Math.max(0, metrics.completedCount - metrics.sickCount)})
          </span>
          <span className="inline-flex items-center gap-1 text-rose-700">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span>Sick ({metrics.sickCount})
          </span>
        </div>
      </div>

      {/* Main Grid View */}
      <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 space-y-3">
        {/* High Group */}
        <div className="bg-white p-3 sm:p-4 rounded-[18px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-xs text-[#202923] uppercase tracking-wider">
                High Group
              </h3>
              <span className="px-2 py-0.5 bg-[#DDF5E9] text-[#124B38] rounded-full text-[10px] font-black border border-[#16A36A]/20">
                {highCows.length}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(50px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(52px,52px))] gap-1.5 sm:gap-2 justify-start">
            {highCows.map(cow => {
              const state = getCowState(cow.id);
              const colorClasses =
                state === 'sick'
                  ? 'bg-rose-50 text-rose-800 border-rose-400 hover:border-rose-600'
                  : state === 'done'
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-500 hover:border-emerald-700'
                  : 'bg-amber-50 text-amber-900 border-amber-400 hover:border-amber-600';

              return (
                <button
                  key={cow.id}
                  onClick={() => handleOpenCowEntry(cow.id)}
                  className={`w-[50px] h-[50px] rounded-[12px] border font-black text-xs cursor-pointer flex flex-col items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-2xs ${colorClasses}`}
                  title={`${cow.id}: ${drafts[cow.id]?.litres !== undefined && drafts[cow.id]?.litres !== '' ? `${drafts[cow.id]?.litres} L` : 'Pending'}`}
                >
                  <span>{cow.id}</span>
                  {drafts[cow.id]?.litres !== undefined && drafts[cow.id]?.litres !== '' && (
                    <span className="text-[9px] font-bold opacity-80">{drafts[cow.id].litres}L</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Low Group */}
        <div className="bg-white p-3 sm:p-4 rounded-[18px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-xs text-[#202923] uppercase tracking-wider">
                Low Group
              </h3>
              <span className="px-2 py-0.5 bg-[#F5F7F6] text-[#77827B] rounded-full text-[10px] font-black border border-[#E7ECE8]">
                {lowCows.length}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(50px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(52px,52px))] gap-1.5 sm:gap-2 justify-start">
            {lowCows.map(cow => {
              const state = getCowState(cow.id);
              const colorClasses =
                state === 'sick'
                  ? 'bg-rose-50 text-rose-800 border-rose-400 hover:border-rose-600'
                  : state === 'done'
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-500 hover:border-emerald-700'
                  : 'bg-amber-50 text-amber-900 border-amber-400 hover:border-amber-600';

              return (
                <button
                  key={cow.id}
                  onClick={() => handleOpenCowEntry(cow.id)}
                  className={`w-[50px] h-[50px] rounded-[12px] border font-black text-xs cursor-pointer flex flex-col items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-2xs ${colorClasses}`}
                  title={`${cow.id}: ${drafts[cow.id]?.litres !== undefined && drafts[cow.id]?.litres !== '' ? `${drafts[cow.id]?.litres} L` : 'Pending'}`}
                >
                  <span>{cow.id}</span>
                  {drafts[cow.id]?.litres !== undefined && drafts[cow.id]?.litres !== '' && (
                    <span className="text-[9px] font-bold opacity-80">{drafts[cow.id].litres}L</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Other Custom Groups */}
        {otherCows.length > 0 && (
          <div className="bg-white p-5 rounded-[22px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-xs text-[#202923] uppercase tracking-wider">
                  Other Groups
                </h3>
                <span className="px-2.5 py-0.5 bg-[#F0F5FF] text-[#4686D9] rounded-full text-[10px] font-black border border-[#4686D9]/20">
                  {otherCows.length} Cows
                </span>
              </div>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(50px,50px))] gap-2 justify-start">
              {otherCows.map(cow => {
                const state = getCowState(cow.id);
                const colorClasses =
                  state === 'sick'
                    ? 'bg-rose-50 text-rose-800 border-rose-400 hover:border-rose-600'
                    : state === 'done'
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-500 hover:border-emerald-700'
                    : 'bg-amber-50 text-amber-900 border-amber-400 hover:border-amber-600';

                return (
                  <button
                    key={cow.id}
                    onClick={() => handleOpenCowEntry(cow.id)}
                    className={`w-[50px] h-[50px] rounded-[12px] border font-black text-xs cursor-pointer flex flex-col items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-2xs ${colorClasses}`}
                    title={`${cow.id}: ${drafts[cow.id]?.litres !== undefined && drafts[cow.id]?.litres !== '' ? `${drafts[cow.id]?.litres} L` : 'Pending'}`}
                  >
                    <span>{cow.id}</span>
                    {drafts[cow.id]?.litres !== undefined && drafts[cow.id]?.litres !== '' && (
                      <span className="text-[9px] font-bold opacity-80">{drafts[cow.id].litres}L</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="px-3 sm:px-5 py-2.5 bg-white border-t border-[#E7ECE8] flex flex-wrap items-center justify-between gap-2 shrink-0 shadow-lg">

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Collective Shift Fat % + LR + Auto SNF % */}
          <div className="flex flex-wrap items-center gap-2 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl px-3 py-1.5">
            <label className="text-[11px] font-bold text-[#77827B]">Fat %:</label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="4.2"
              value={shiftFatPercent}
              onChange={e => setShiftFatPercent(e.target.value)}
              className="w-16 px-2 py-1 text-xs font-bold text-[#202923] bg-white border border-[#E7ECE8] rounded-lg focus:border-[#124B38] outline-none"
            />
            <label className="text-[11px] font-bold text-[#77827B]">LR:</label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="28"
              value={shiftLr}
              onChange={e => setShiftLr(e.target.value)}
              className="w-16 px-2 py-1 text-xs font-bold text-[#202923] bg-white border border-[#E7ECE8] rounded-lg focus:border-[#124B38] outline-none"
            />
            <span className="text-[11px] font-bold text-[#124B38] bg-[#F1FAF5] border border-[#DDF5E9] px-2 py-1 rounded-lg">
              SNF:{' '}
              {shiftFatPercent !== '' || shiftLr !== ''
                ? `${calculateSnfFromLrAndFat(Number(shiftLr) || 0, Number(shiftFatPercent) || 0, settings).toFixed(2)}%`
                : 'Auto'}
            </span>
          </div>

          <button
            onClick={onClose}
            className="px-5 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleFinishShift}
            disabled={loading}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs cursor-pointer disabled:opacity-50 transition-colors"
          >
            <CheckCircle className="w-4 h-4 text-[#DDF5E9]" />
            <span>Save & Complete Shift</span>
          </button>
        </div>
      </div>

      {/* Modal for Individual Cow Entry */}
      <Modal
        title={`Milk Entry: Cow ${selectedCowId || ''}`}
        subtitle="Record individual yield, quality samples or health issues"
        isOpen={Boolean(selectedCowId)}
        onClose={() => setSelectedCowId(null)}
        maxWidth="md"
        footer={
          <>
            <button
              onClick={() => setSelectedCowId(null)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveCowEntry}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Save Cow
            </button>
          </>
        }
      >
        <div
          className="space-y-4 text-xs"
          onKeyDown={e => {
            if (e.key === 'Enter' && (e.target as HTMLElement)?.tagName === 'INPUT') {
              e.preventDefault();
              handleSaveCowEntry();
            }
          }}
        >
          <div className="p-3 bg-[#F5F7F6] rounded-[16px] border border-[#E7ECE8] flex items-center justify-between">
            <span className="font-extrabold text-[#202923] text-sm">Animal: {selectedCowId}</span>
            <span className="text-xs font-bold text-[#77827B]">
              {shift} Shift · {date}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Milk Yield (Litres)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="e.g. 12.5"
              value={cowFormData.litres}
              onChange={e =>
                setCowFormData({
                  ...cowFormData,
                  litres: e.target.value === '' ? '' : parseFloat(e.target.value),
                })
              }
              className="w-full px-3.5 py-3 text-base font-black text-[#124B38] bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">
              If zero / no milk — Reason
            </label>
            <select
              value={cowFormData.reason}
              onChange={e => setCowFormData({ ...cowFormData, reason: e.target.value as any })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            >
              <option value="Normal">Normal Milk Entry</option>
              <option value="Sick">Sick (Turns Red + Creates Clinical Health Case)</option>
              <option value="Dry">Dry Cow</option>
              <option value="Pregnant / dry period">Pregnant / Dry Period</option>
              <option value="No milk today">No Milk Today</option>
              <option value="Not present">Not Present</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {cowFormData.reason === 'Sick' && (
            <div className="p-3 bg-[#FDF2F2] border border-[#DC5362]/30 rounded-[14px] text-[#DC5362] text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#DC5362]" />
              <span>
                Marking this cow <b>Sick</b> will turn the cow tile RED, register an active
                Veterinary Health Case, and schedule a follow-up reminder for tomorrow.
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">
              {cowFormData.reason === 'Sick' ? 'Symptoms / Sickness Details *' : 'Notes (Optional)'}
            </label>
            <textarea
              rows={2}
              placeholder={
                cowFormData.reason === 'Sick'
                  ? 'Describe problem e.g. Mastitis in left rear quarter, high fever, off-feed...'
                  : 'Any notes...'
              }
              value={cowFormData.notes}
              onChange={e => setCowFormData({ ...cowFormData, notes: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none resize-none"
            />
          </div>
        </div>
      </Modal>
      {/* Quick Add Bulk Milk Modal */}
      <QuickAddMilkModal
        isOpen={showQuickAdd}
        initialDate={date}
        onClose={() => setShowQuickAdd(false)}
        onSuccess={() => {
          loadInitialData();
          onSuccess();
        }}
      />
    </div>
  );
};
