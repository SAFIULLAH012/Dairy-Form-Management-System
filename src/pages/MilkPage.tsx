import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { IndividualMilkModal } from '../components/IndividualMilkModal.tsx';
import {
  Milk,
  Plus,
  Lock,
  Unlock,
  Eye,
  Calendar,
  Layers,
  Sparkles,
  TrendingUp,
  Droplet,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
} from 'lucide-react';

interface MilkPageProps {
  autoOpenNonce?: number;
}

export const MilkPage: React.FC<MilkPageProps> = ({ autoOpenNonce }) => {
  const [totalEntries, setTotalEntries] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState(
    new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
  );
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));

  // Modals
  const [showTotalModal, setShowTotalModal] = useState(false);
  const [showIndividualModal, setShowIndividualModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState<any | null>(null);
  const [detailRows, setDetailRows] = useState<any[]>([]);
  const [showUnlockModal, setShowUnlockModal] = useState<any | null>(null);
  const [unlockReason, setUnlockReason] = useState('');

  // Total Form
  const [totalForm, setTotalForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    shift: 'Morning',
    totalLitres: '',
    fatPercent: '',
    snfPercent: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [totals, shiftList] = await Promise.all([
        api.getMilkTotals(fromDate, toDate),
        api.getMilkShifts(),
      ]);
      setTotalEntries(totals);
      setShifts(shiftList);
      if (shiftList.length > 0 && !totalForm.shift) {
        setTotalForm(prev => ({ ...prev, shift: shiftList[0].name }));
      }
    } catch (err) {
      console.error('Error loading milk entries:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [fromDate, toDate]);

  useEffect(() => {
    if (autoOpenNonce) {
      setShowTotalModal(true);
    }
  }, [autoOpenNonce]);

  const handleSaveTotal = async () => {
    if (!totalForm.totalLitres || parseFloat(totalForm.totalLitres) <= 0) {
      alert('Total litres is required.');
      return;
    }

    try {
      await api.saveMilkTotal({
        date: totalForm.date,
        shift: totalForm.shift,
        totalLitres: parseFloat(totalForm.totalLitres),
        fatPercent: totalForm.fatPercent ? parseFloat(totalForm.fatPercent) : undefined,
        snfPercent: totalForm.snfPercent ? parseFloat(totalForm.snfPercent) : undefined,
        notes: totalForm.notes,
      });

      setShowTotalModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error saving milk total');
    }
  };

  const handleOpenDetails = async (entry: any) => {
    setShowDetailsModal(entry);
    try {
      const rows = await api.getMilkIndividual(entry.date, entry.shift);
      setDetailRows(rows);
    } catch (err) {
      console.error(err);
      setDetailRows([]);
    }
  };

  const handleUnlockShift = async () => {
    if (!showUnlockModal || !unlockReason.trim()) {
      alert('A valid reason is required to unlock this completed shift.');
      return;
    }

    try {
      await api.unlockMilkShift(showUnlockModal.date, showUnlockModal.shift, unlockReason);
      setShowUnlockModal(null);
      setUnlockReason('');
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error unlocking shift');
    }
  };

  // Summary KPIs for current range
  const totalVolume = totalEntries.reduce((sum, e) => sum + (e.totalLitres || 0), 0);
  const avgShiftYield = totalEntries.length > 0 ? totalVolume / totalEntries.length : 0;
  const fatEntries = totalEntries.filter(e => e.fatPercent && e.totalLitres);
  const weightedFatSum = fatEntries.reduce((sum, e) => sum + e.fatPercent * e.totalLitres, 0);
  const weightedFatVolume = fatEntries.reduce((sum, e) => sum + e.totalLitres, 0);
  const avgFat = weightedFatVolume > 0 ? (weightedFatSum / weightedFatVolume).toFixed(2) : null;

  const snfEntries = totalEntries.filter(e => e.snfPercent && e.totalLitres);
  const weightedSnfSum = snfEntries.reduce((sum, e) => sum + e.snfPercent * e.totalLitres, 0);
  const weightedSnfVolume = snfEntries.reduce((sum, e) => sum + e.totalLitres, 0);
  const avgSnf = weightedSnfVolume > 0 ? (weightedSnfSum / weightedSnfVolume).toFixed(2) : null;

  return (
    <div className="h-full flex flex-col space-y-3.5 animate-in fade-in duration-150 overflow-hidden">
      {/* Top action toolbar */}
      <div className="bg-white rounded-[18px] p-3.5 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-[#77827B] font-bold uppercase tracking-wider">
            <Calendar className="w-3.5 h-3.5 text-[#124B38]" />
            <span>Range:</span>
          </div>
          <input
            type="date"
            value={fromDate}
            onChange={e => setFromDate(e.target.value)}
            className="text-xs px-3 py-1.5 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] font-semibold focus:border-[#124B38] focus:bg-white outline-none transition-all"
          />
          <span className="text-[#77827B] text-xs font-semibold">to</span>
          <input
            type="date"
            value={toDate}
            onChange={e => setToDate(e.target.value)}
            className="text-xs px-3 py-1.5 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] font-semibold focus:border-[#124B38] focus:bg-white outline-none transition-all"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowTotalModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#202923] bg-[#F5F7F6] hover:bg-[#E7ECE8] border border-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#124B38]" />
            <span>Enter Quick Total</span>
          </button>

          <button
            onClick={() => setShowIndividualModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Layers className="w-4 h-4 text-[#DDF5E9]" />
            <span>Individual Cow Milking Grid</span>
          </button>
        </div>
      </div>

      {/* Top Analytics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Period Milk Yield</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{totalVolume.toLocaleString('en-PK', { maximumFractionDigits: 1 })} <span className="text-xs font-bold text-[#77827B]">L</span></span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#DDF5E9] flex items-center justify-center text-[#124B38] shrink-0">
            <Milk className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Shift Average</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{avgShiftYield.toFixed(1)} <span className="text-xs font-bold text-[#77827B]">L / shift</span></span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F1FAF5] flex items-center justify-center text-[#1A7254] shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Weighted Fat</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{avgFat ? `${avgFat}%` : '—'}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FFF8EC] flex items-center justify-center text-[#E9A23B] shrink-0">
            <Droplet className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Weighted SNF</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{avgSnf ? `${avgSnf}%` : '—'}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F0F5FF] flex items-center justify-center text-[#4686D9] shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Shift-Wise Trajectory Curves */}
      {(() => {
        const uniqueShifts = Array.from(new Set(totalEntries.map(e => e.shift || 'General')));
        if (uniqueShifts.length === 0) return null;

        const shiftColors: Record<string, { stroke: string; fill: string; dot: string }> = {
          Morning: { stroke: '#15803d', fill: 'rgba(21, 128, 61, 0.1)', dot: '#eab308' },
          Evening: { stroke: '#0284c7', fill: 'rgba(2, 132, 199, 0.1)', dot: '#f59e0b' },
          Afternoon: { stroke: '#d97706', fill: 'rgba(217, 119, 6, 0.1)', dot: '#eab308' },
        };

        return (
          <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] shrink-0 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#202923] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#124B38]" />
                Shift-Wise Production Trajectories
              </span>
              <div className="flex items-center gap-2">
                {uniqueShifts.map(sh => (
                  <span key={sh} className="text-[10px] font-bold flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F5F7F6] border border-[#E7ECE8]">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: shiftColors[sh]?.stroke || '#124B38' }} />
                    {sh}
                  </span>
                ))}
              </div>
            </div>

            <div className={`grid grid-cols-1 ${uniqueShifts.length > 1 ? 'md:grid-cols-' + Math.min(uniqueShifts.length, 3) : ''} gap-2`}>
              {uniqueShifts.map(sh => {
                const shiftLogs = totalEntries
                  .filter(e => (e.shift || 'General') === sh)
                  .sort((a, b) => a.date.localeCompare(b.date));

                if (shiftLogs.length === 0) return null;
                const maxL = Math.max(1, ...shiftLogs.map(e => Number(e.totalLitres) || 0));
                const totShiftL = shiftLogs.reduce((s, e) => s + (Number(e.totalLitres) || 0), 0);
                const avgShiftL = (totShiftL / shiftLogs.length).toFixed(1);

                const W = 320;
                const H = 60;
                const baselineY = 48;
                const topY = 10;
                const hRange = baselineY - topY;

                const pts = shiftLogs.map((e, idx) => {
                  const x = 12 + (idx / Math.max(1, shiftLogs.length - 1)) * (W - 24);
                  const y = baselineY - ((Number(e.totalLitres) || 0) / maxL) * hRange;
                  return { ...e, x, y };
                });
                const polyline = pts.map(p => `${p.x},${p.y}`).join(' ');

                const col = shiftColors[sh] || { stroke: '#124B38', fill: 'rgba(18,75,56,0.1)', dot: '#eab308' };

                return (
                  <div key={sh} className="bg-[#F5F7F6] rounded-xl p-2.5 border border-[#E7ECE8] space-y-1">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="font-extrabold text-[#202923]">{sh} Shift</span>
                      <span className="text-[#77827B]">Avg: <strong className="text-[#202923]">{avgShiftL} L</strong> ({shiftLogs.length}d)</span>
                    </div>
                    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-12 overflow-visible select-none" preserveAspectRatio="none">
                      <line x1="8" y1={baselineY} x2={W - 8} y2={baselineY} stroke="#E7ECE8" strokeWidth="1" />
                      <polyline fill="none" stroke={col.stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={polyline} />
                      {pts.map((p, idx) => (
                        <circle key={idx} cx={p.x} cy={p.y} r="2.5" fill={col.dot} stroke="#ffffff" strokeWidth="1">
                          <title>{`${p.date}: ${p.totalLitres} L`}</title>
                        </circle>
                      ))}
                    </svg>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Production Records Table */}
      <div className="flex-1 min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col overflow-hidden">
        <div className="px-4 py-2.5 bg-[#F5F7F6]/80 border-b border-[#E7ECE8] flex items-center justify-between text-xs font-bold text-[#202923] shrink-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#124B38]" />
            <span className="tracking-tight">Shift Production History</span>
          </div>
          <span className="text-[11px] font-semibold text-[#77827B] bg-white border border-[#E7ECE8] px-2.5 py-0.5 rounded-full">{totalEntries.length} Recorded Shifts</span>
        </div>
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left text-xs text-[#202923]">
            <thead className="bg-[#F5F7F6] text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] border-b border-[#E7ECE8] sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Shift</th>
                <th className="px-4 py-2.5">Yield (L)</th>
                <th className="px-4 py-2.5">Entry Mode</th>
                <th className="px-4 py-2.5">Fat %</th>
                <th className="px-4 py-2.5">SNF %</th>
                <th className="px-4 py-2.5">Audit Status</th>
                <th className="px-4 py-2.5">Notes</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8]">
              {totalEntries.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-[#77827B]">
                    No milk records found for selected period. Click "Enter Quick Total" or "Individual Cow Milking Grid" to record milk.
                  </td>
                </tr>
              ) : (
                totalEntries.map(entry => (
                  <tr key={entry.id} className="hover:bg-[#F1FAF5]/40 transition-colors">
                    <td className="px-4 py-2.5 font-bold text-[#202923]">{entry.date}</td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold bg-[#F5F7F6] border border-[#E7ECE8] text-[#202923]">
                        {entry.shift}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-black text-[#124B38] text-sm">
                      {entry.totalLitres.toFixed(1)} <span className="text-[10px] font-semibold text-[#77827B]">L</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          entry.mode === 'individual'
                            ? 'bg-[#F0F5FF] text-[#4686D9] border-[#4686D9]/20'
                            : 'bg-[#F5F7F6] text-[#77827B] border-[#E7ECE8]'
                        }`}
                      >
                        {entry.mode === 'individual' ? 'Cow Grid' : 'Quick Batch'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#202923]">
                      {entry.fatPercent ? `${entry.fatPercent}%` : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#202923]">
                      {entry.snfPercent ? `${entry.snfPercent}%` : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      {entry.locked ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#77827B] bg-[#F5F7F6] border border-[#E7ECE8] px-2.5 py-0.5 rounded-full">
                          <Lock className="w-3 h-3 text-[#77827B]" /> Locked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#E9A23B] bg-[#FFF8EC] border border-[#E9A23B]/30 px-2.5 py-0.5 rounded-full">
                          <Unlock className="w-3 h-3 text-[#E9A23B]" /> Editable
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-[#77827B] truncate max-w-xs text-xs">{entry.notes || '—'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenDetails(entry)}
                          className="p-1.5 text-[#77827B] hover:text-[#124B38] hover:bg-[#DDF5E9]/50 rounded-lg transition-colors cursor-pointer"
                          title="View Shift Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {entry.locked ? (
                          <button
                            onClick={() => {
                              setShowUnlockModal(entry);
                              setUnlockReason('');
                            }}
                            className="p-1.5 text-[#E9A23B] hover:bg-[#FFF8EC] rounded-lg transition-colors cursor-pointer"
                            title="Unlock Shift for Authorized Correction"
                          >
                            <Unlock className="w-4 h-4" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Total Milk Modal */}
      <Modal
        title="Enter Shift Milk Total"
        subtitle="Quickly log total morning or evening shift production and quality metrics"
        isOpen={showTotalModal}
        onClose={() => setShowTotalModal(false)}
        maxWidth="md"
        footer={
          <>
            <button
              onClick={() => setShowTotalModal(false)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveTotal}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Save Milk Total
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Date *</label>
              <input
                type="date"
                value={totalForm.date}
                onChange={e => setTotalForm({ ...totalForm, date: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Shift *</label>
              <select
                value={totalForm.shift}
                onChange={e => setTotalForm({ ...totalForm, shift: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              >
                {shifts.map(s => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Total Milk (Litres) *</label>
            <input
              type="number"
              step="0.1"
              min="0"
              placeholder="e.g. 450.5"
              value={totalForm.totalLitres}
              onChange={e => setTotalForm({ ...totalForm, totalLitres: e.target.value })}
              className="w-full px-3.5 py-3 text-base font-black text-[#124B38] bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none placeholder-[#77827B]/50"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Fat % (Optional)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 4.20"
                value={totalForm.fatPercent}
                onChange={e => setTotalForm({ ...totalForm, fatPercent: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">SNF % (Optional)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 8.50"
                value={totalForm.snfPercent}
                onChange={e => setTotalForm({ ...totalForm, snfPercent: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Notes</label>
            <textarea
              rows={2}
              placeholder="Notes on milking temperature, batch, or weather..."
              value={totalForm.notes}
              onChange={e => setTotalForm({ ...totalForm, notes: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none resize-none"
            />
          </div>
        </div>
      </Modal>

      {/* Details Modal */}
      <Modal
        title={`Milk Shift Breakdown: ${showDetailsModal?.date || ''} — ${showDetailsModal?.shift || ''}`}
        subtitle="Individual animal audit entries and overall quality metrics"
        isOpen={Boolean(showDetailsModal)}
        onClose={() => setShowDetailsModal(null)}
        maxWidth="lg"
      >
        {showDetailsModal && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-3 p-3.5 bg-[#F5F7F6] rounded-[16px] border border-[#E7ECE8] text-center">
              <div>
                <span className="text-[10px] text-[#77827B] font-bold uppercase tracking-wider block">Total Yield</span>
                <div className="text-xl font-black text-[#124B38]">
                  {showDetailsModal.totalLitres} <span className="text-xs text-[#77827B]">L</span>
                </div>
              </div>
              <div>
                <span className="text-[10px] text-[#77827B] font-bold uppercase tracking-wider block">Fat Content</span>
                <div className="text-xl font-black text-[#202923]">
                  {showDetailsModal.fatPercent ? `${showDetailsModal.fatPercent}%` : '—'}
                </div>
              </div>
              <div>
                <span className="text-[10px] text-[#77827B] font-bold uppercase tracking-wider block">SNF Content</span>
                <div className="text-xl font-black text-[#202923]">
                  {showDetailsModal.snfPercent ? `${showDetailsModal.snfPercent}%` : '—'}
                </div>
              </div>
            </div>

            {detailRows.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-[#202923] text-xs">
                    Individual Cow Breakdown ({detailRows.length} cows)
                  </h4>
                </div>
                <div className="max-h-60 overflow-y-auto border border-[#E7ECE8] rounded-[16px] overflow-hidden">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[#F5F7F6] text-[#77827B] font-bold uppercase tracking-wider sticky top-0 border-b border-[#E7ECE8]">
                      <tr>
                        <th className="px-3.5 py-2">Cow ID</th>
                        <th className="px-3.5 py-2">Yield</th>
                        <th className="px-3.5 py-2">Fat %</th>
                        <th className="px-3.5 py-2">SNF %</th>
                        <th className="px-3.5 py-2">Reason/Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7ECE8]">
                      {detailRows.map(r => (
                        <tr key={r.id} className="hover:bg-[#F1FAF5]/40">
                          <td className="px-3.5 py-2 font-bold text-[#202923]">{r.animalId}</td>
                          <td className="px-3.5 py-2 font-black text-[#124B38]">{r.litres} L</td>
                          <td className="px-3.5 py-2 font-semibold text-[#202923]">{r.fatPercent ? `${r.fatPercent}%` : '—'}</td>
                          <td className="px-3.5 py-2 font-semibold text-[#202923]">{r.snfPercent ? `${r.snfPercent}%` : '—'}</td>
                          <td className="px-3.5 py-2 text-[#77827B]">
                            {r.reason === 'Sick' ? (
                              <span className="text-[#DC5362] font-bold bg-[#FDF2F2] border border-[#DC5362]/20 px-2 py-0.5 rounded-full text-[10px]">Sick: {r.notes}</span>
                            ) : (
                              r.reason || r.notes || '—'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-[#77827B] bg-[#F5F7F6] rounded-[16px] border border-[#E7ECE8]">
                No individual cow allocation stored for this shift (Shift entered via Quick Total Mode).
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Unlock Shift Modal */}
      <Modal
        title={`Unlock Shift: ${showUnlockModal?.date || ''} — ${showUnlockModal?.shift || ''}`}
        subtitle="Provide audit reason to reopen completed shift records"
        isOpen={Boolean(showUnlockModal)}
        onClose={() => setShowUnlockModal(null)}
        footer={
          <>
            <button
              onClick={() => setShowUnlockModal(null)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleUnlockShift}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#E9A23B] hover:bg-[#d4902f] rounded-xl shadow-xs cursor-pointer"
            >
              Authorize & Unlock
            </button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs">
          <p className="text-[#77827B] leading-relaxed">
            Locked shifts represent verified records. To edit or adjust individual animal yields in this shift, please provide an official audit reason for compliance logs.
          </p>
          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Reason for Correction *</label>
            <textarea
              rows={3}
              placeholder="e.g. Milk meter recalibration, data entry typo corrected by supervisor..."
              value={unlockReason}
              onChange={e => setUnlockReason(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            />
          </div>
        </div>
      </Modal>

      {/* Fullscreen Dedicated Individual Cow Milking Modal */}
      <IndividualMilkModal
        isOpen={showIndividualModal}
        onClose={() => setShowIndividualModal(false)}
        onSuccess={loadData}
      />
    </div>
  );
};
