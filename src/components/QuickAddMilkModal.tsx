import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from './Modal.tsx';
import { calculateSnfFromLrAndFat } from '../domain/calculations.ts';
import { CheckCircle, Calendar, Zap } from 'lucide-react';

interface QuickAddMilkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialDate?: string;
}

interface BulkCowRow {
  morning: string;
  afternoon: string;
  evening: string;
}

export const QuickAddMilkModal: React.FC<QuickAddMilkModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialDate,
}) => {
  const [date, setDate] = useState(initialDate || new Date().toISOString().slice(0, 10));
  const [cows, setCows] = useState<any[]>([]);
  const [rows, setRows] = useState<Record<string, BulkCowRow>>({});
  const [batchFat, setBatchFat] = useState('');
  const [batchLr, setBatchLr] = useState('');
  const [settings, setSettings] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialDate) setDate(initialDate);
  }, [initialDate]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [femaleCows, existingDaily, appSettings, dailyTotals] = await Promise.all([
          api.getAnimals({ sex: 'Female', status: 'Active' }),
          api.getMilkIndividual(date, '').catch(() => []),
          api.getSettings().catch(() => null),
          api.getMilkTotals(date, date).catch(() => []),
        ]);
        if (cancelled) return;
        setSettings(appSettings);
        const milkingCows = (femaleCows || []).filter(
          (c: any) => c.stage === 'Adult' && c.milkStatus === 'Milking'
        );
        setCows(milkingCows);

        const initialRows: Record<string, BulkCowRow> = {};
        for (const cow of milkingCows) {
          const existing = (existingDaily || []).find((r: any) => r.animalId === cow.id);
          const bd = existing?.shiftBreakdown || {};
          const m = bd.Morning ?? existing?.morningLitres;
          const a = bd.Afternoon ?? existing?.otherLitres;
          const e = bd.Evening ?? existing?.eveningLitres;
          initialRows[cow.id] = {
            morning: m && Number(m) > 0 ? String(m) : '',
            afternoon: a && Number(a) > 0 ? String(a) : '',
            evening: e && Number(e) > 0 ? String(e) : '',
          };
        }
        setRows(initialRows);

        const dayTotal = Array.isArray(dailyTotals) && dailyTotals.length > 0 ? dailyTotals[0] : null;
        if (dayTotal) {
          setBatchFat(dayTotal.avgFatPercent != null ? String(dayTotal.avgFatPercent) : '');
          setBatchLr(dayTotal.avgLr != null ? String(dayTotal.avgLr) : '');
        } else {
          setBatchFat('');
          setBatchLr('');
        }
      } catch (err) {
        console.error('Failed to load Quick Add milk data:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [isOpen, date]);

  const updateCell = (cowId: string, field: keyof BulkCowRow, val: string) => {
    setRows(prev => ({
      ...prev,
      [cowId]: {
        ...(prev[cowId] || { morning: '', afternoon: '', evening: '' }),
        [field]: val,
      },
    }));
  };

  let totalMorning = 0;
  let totalAfternoon = 0;
  let totalEvening = 0;
  for (const cow of cows) {
    const r = rows[cow.id];
    if (!r) continue;
    totalMorning += parseFloat(r.morning) || 0;
    totalAfternoon += parseFloat(r.afternoon) || 0;
    totalEvening += parseFloat(r.evening) || 0;
  }
  const grandTotal = totalMorning + totalAfternoon + totalEvening;

  const hasQuality = batchFat !== '' || batchLr !== '';
  const fatVal = batchFat !== '' ? parseFloat(batchFat) : undefined;
  const lrVal = batchLr !== '' ? parseFloat(batchLr) : undefined;
  const snfVal = hasQuality ? calculateSnfFromLrAndFat(lrVal || 0, fatVal || 0, settings) : undefined;

  const handleSaveAll = async () => {
    const shiftDefs: Array<{ key: keyof BulkCowRow; name: string }> = [
      { key: 'morning', name: 'Morning' },
      { key: 'afternoon', name: 'Afternoon' },
      { key: 'evening', name: 'Evening' },
    ];

    const shiftsToSave = shiftDefs
      .map(s => {
        const entries = cows
          .filter(c => rows[c.id] && rows[c.id][s.key] !== '')
          .map(c => ({
            animalId: c.id,
            litres: Math.max(0, parseFloat(rows[c.id][s.key]) || 0),
            reason: 'Normal' as const,
            notes: 'Quick Add bulk entry',
          }));
        return { name: s.name, entries };
      })
      .filter(s => s.entries.length > 0);

    if (shiftsToSave.length === 0) {
      alert('Please enter milk for at least one cow before saving.');
      return;
    }

    onClose();

    try {
      for (const s of shiftsToSave) {
        await api.saveMilkIndividual(
          date,
          s.name,
          s.entries,
          fatVal,
          snfVal,
          lrVal
        );
      }
      onSuccess();
    } catch (err: any) {
      alert(err.message || 'Error saving quick add milk records');
    }
  };

  return (
    <Modal
      title="Quick Add — Full Day Individual Milk"
      subtitle="Enter Morning, Afternoon & Evening milk for all milking cows in one screen"
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 bg-white border border-[#E7ECE8] rounded-xl px-3 py-1.5">
            <label className="text-[11px] font-bold text-[#77827B]">Batch LR:</label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="28"
              value={batchLr}
              onChange={e => setBatchLr(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveAll();
                }
              }}
              className="w-16 px-2 py-1 text-xs font-bold text-[#202923] bg-[#F5F7F6] border border-[#E7ECE8] rounded-lg focus:border-[#124B38] focus:bg-white outline-none"
            />
            <label className="text-[11px] font-bold text-[#77827B]">Batch Fat %:</label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="4.2"
              value={batchFat}
              onChange={e => setBatchFat(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveAll();
                }
              }}
              className="w-16 px-2 py-1 text-xs font-bold text-[#202923] bg-[#F5F7F6] border border-[#E7ECE8] rounded-lg focus:border-[#124B38] focus:bg-white outline-none"
            />
            <span className="text-[11px] font-bold text-[#124B38] bg-[#F1FAF5] border border-[#DDF5E9] px-2 py-1 rounded-lg">
              SNF: {snfVal != null ? `${snfVal.toFixed(2)}%` : 'Auto'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-[#77827B] hover:bg-[#E7ECE8] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              <CheckCircle className="w-4 h-4 text-[#DDF5E9]" />
              <span>Save All ({grandTotal.toFixed(1)} L)</span>
            </button>
          </div>
        </div>
      }
    >
      <div
        className="space-y-3"
        onKeyDown={e => {
          if (e.key === 'Enter' && (e.target as HTMLElement)?.tagName === 'INPUT') {
            e.preventDefault();
            handleSaveAll();
          }
        }}
      >
        {/* Top Date Selector & Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F5F7F6] p-3 rounded-xl border border-[#E7ECE8]">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#124B38]" />
            <label className="text-xs font-extrabold text-[#202923]">Date:</label>
            <input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="px-3 py-1.5 bg-white border border-[#E7ECE8] rounded-xl text-xs font-bold text-[#202923] focus:border-[#124B38] outline-none"
            />
          </div>
          <div className="flex items-center gap-2 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E7ECE8] text-[#202923]">
              <Zap className="w-3.5 h-3.5 text-[#E9A23B]" />
              {cows.length} Milking Cows
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#DDF5E9] text-[#124B38]">
              M: {totalMorning.toFixed(1)}L · A: {totalAfternoon.toFixed(1)}L · E: {totalEvening.toFixed(1)}L
            </span>
          </div>
        </div>

        {/* Scrollable Cow Milk Entry Table */}
        <div className="max-h-[48vh] overflow-y-auto border border-[#E7ECE8] rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7F6] text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] border-b border-[#E7ECE8] sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2.5">Tag No</th>
                <th className="px-3 py-2.5">Morning (L)</th>
                <th className="px-3 py-2.5">Afternoon (L)</th>
                <th className="px-3 py-2.5">Evening (L)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8] bg-white">
              {loading ? (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-[#77827B]">Loading milking cows...</td>
                </tr>
              ) : cows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-[#77827B]">No active milking cows found.</td>
                </tr>
              ) : (
                cows.map(cow => {
                  const r = rows[cow.id] || { morning: '', afternoon: '', evening: '' };
                  const label = cow.cowNumber || cow.tag1 || cow.id;
                  return (
                    <tr key={cow.id} className="hover:bg-[#F1FAF5]/40">
                      <td className="px-3 py-2 font-extrabold text-[#202923] whitespace-nowrap">
                        <div>{label}</div>
                        {cow.name && (
                          <div className="text-[10px] font-medium text-[#77827B]">{cow.name}</div>
                        )}
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          placeholder="0.0"
                          value={r.morning}
                          onChange={e => updateCell(cow.id, 'morning', e.target.value)}
                          className="w-full min-w-[70px] px-2.5 py-1.5 bg-[#F5F7F6] focus:bg-white border border-[#E7ECE8] focus:border-[#124B38] rounded-lg text-xs font-bold text-[#202923] outline-none"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          placeholder="0.0"
                          value={r.afternoon}
                          onChange={e => updateCell(cow.id, 'afternoon', e.target.value)}
                          className="w-full min-w-[70px] px-2.5 py-1.5 bg-[#F5F7F6] focus:bg-white border border-[#E7ECE8] focus:border-[#124B38] rounded-lg text-xs font-bold text-[#202923] outline-none"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          placeholder="0.0"
                          value={r.evening}
                          onChange={e => updateCell(cow.id, 'evening', e.target.value)}
                          className="w-full min-w-[70px] px-2.5 py-1.5 bg-[#F5F7F6] focus:bg-white border border-[#E7ECE8] focus:border-[#124B38] rounded-lg text-xs font-bold text-[#202923] outline-none"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
};
