import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { IndividualMilkModal } from '../components/IndividualMilkModal.tsx';
import {
  Milk,
  Plus,
  Eye,
  Calendar,
  Layers,
  Sparkles,
  TrendingUp,
  Droplet,
  FileSpreadsheet,
  Users,
  Sun,
  Moon,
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
      setTotalForm({
        date: new Date().toISOString().slice(0, 10),
        shift: 'Morning',
        totalLitres: '',
        fatPercent: '',
        snfPercent: '',
        notes: '',
      });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error saving milk total');
    }
  };

  const handleOpenDetails = async (entry: any) => {
    setShowDetailsModal(entry);
    try {
      const rows = await api.getMilkIndividual(entry.date, '');
      setDetailRows(rows);
    } catch (err) {
      console.error(err);
      setDetailRows([]);
    }
  };

  // ── KPIs (daily-grain: one row per date) ───────────────────────────────────
  const totalVolume = totalEntries.reduce((sum, e) => sum + (e.totalLitres || 0), 0);
  const daysCount   = totalEntries.length;
  const avgDailyYield = daysCount > 0 ? totalVolume / daysCount : 0;

  // Weighted fat & SNF from daily totals (avgFatPercent is already weighted)
  const fatEntries = totalEntries.filter(e => e.avgFatPercent && e.totalLitres);
  const weightedFatSum    = fatEntries.reduce((s, e) => s + e.avgFatPercent * e.totalLitres, 0);
  const weightedFatVol    = fatEntries.reduce((s, e) => s + e.totalLitres, 0);
  const avgFat = weightedFatVol > 0 ? (weightedFatSum / weightedFatVol).toFixed(2) : null;

  const snfEntries = totalEntries.filter(e => e.avgSnfPercent && e.totalLitres);
  const weightedSnfSum    = snfEntries.reduce((s, e) => s + e.avgSnfPercent * e.totalLitres, 0);
  const weightedSnfVol    = snfEntries.reduce((s, e) => s + e.totalLitres, 0);
  const avgSnf = weightedSnfVol > 0 ? (weightedSnfSum / weightedSnfVol).toFixed(2) : null;

  // ── Daily trajectory chart (one point per date) ────────────────────────────
  const chartData = [...totalEntries].sort((a, b) => a.date.localeCompare(b.date));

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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Period Milk Yield</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">
              {totalVolume.toLocaleString('en-PK', { maximumFractionDigits: 1 })}{' '}
              <span className="text-xs font-bold text-[#77827B]">L</span>
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#DDF5E9] flex items-center justify-center text-[#124B38] shrink-0">
            <Milk className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Daily Average</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">
              {avgDailyYield.toFixed(1)}{' '}
              <span className="text-xs font-bold text-[#77827B]">L / day</span>
            </span>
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

      {/* Daily Production Trajectory Chart */}
      {chartData.length > 0 && (() => {
        const maxL = Math.max(1, ...chartData.map(e => Number(e.totalLitres) || 0));
        const W = 760, H = 70, baseY = 58, topY = 10, hRange = baseY - topY;

        const pts = chartData.map((e, idx) => ({
          ...e,
          x: 12 + (idx / Math.max(1, chartData.length - 1)) * (W - 24),
          y: baseY - ((Number(e.totalLitres) || 0) / maxL) * hRange,
        }));

        // Morning & Evening sub-lines
        const morningPts = chartData.map((e, idx) => ({
          x: 12 + (idx / Math.max(1, chartData.length - 1)) * (W - 24),
          y: baseY - ((Number(e.morningLitres) || 0) / maxL) * hRange,
        }));
        const eveningPts = chartData.map((e, idx) => ({
          x: 12 + (idx / Math.max(1, chartData.length - 1)) * (W - 24),
          y: baseY - ((Number(e.eveningLitres) || 0) / maxL) * hRange,
        }));

        return (
          <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] shrink-0 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#202923] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#124B38]" />
                Daily Milk Production Trajectory
              </span>
              <div className="flex items-center gap-2 text-[10px] font-bold">
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DDF5E9] border border-[#124B38]/20 text-[#124B38]">
                  <span className="w-2 h-2 rounded-full bg-[#124B38]" /> Total
                </span>
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF8EC] border border-[#E9A23B]/20 text-[#E9A23B]">
                  <span className="w-2 h-2 rounded-full bg-[#E9A23B]" /> Morning
                </span>
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F0F5FF] border border-[#4686D9]/20 text-[#4686D9]">
                  <span className="w-2 h-2 rounded-full bg-[#4686D9]" /> Evening
                </span>
              </div>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-16 overflow-visible select-none" preserveAspectRatio="none">
              <line x1="8" y1={baseY} x2={W - 8} y2={baseY} stroke="#E7ECE8" strokeWidth="1" />
              {/* Morning dashed line */}
              <polyline fill="none" stroke="#E9A23B" strokeWidth="1.2" strokeDasharray="4,3"
                strokeLinecap="round" strokeLinejoin="round"
                points={morningPts.map(p => `${p.x},${p.y}`).join(' ')} />
              {/* Evening dashed line */}
              <polyline fill="none" stroke="#4686D9" strokeWidth="1.2" strokeDasharray="4,3"
                strokeLinecap="round" strokeLinejoin="round"
                points={eveningPts.map(p => `${p.x},${p.y}`).join(' ')} />
              {/* Total solid line */}
              <polyline fill="none" stroke="#124B38" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round"
                points={pts.map(p => `${p.x},${p.y}`).join(' ')} />
              {pts.map((p, idx) => (
                <circle key={idx} cx={p.x} cy={p.y} r="3" fill="#124B38" stroke="#fff" strokeWidth="1.5">
                  <title>{`${p.date}: ${p.totalLitres} L (↑${p.morningLitres||0} ↓${p.eveningLitres||0})`}</title>
                </circle>
              ))}
            </svg>
            <div className="flex justify-between text-[9px] text-[#77827B] font-semibold mt-0.5 px-2">
              {chartData.length <= 7
                ? chartData.map(e => <span key={e.date}>{e.date.slice(5)}</span>)
                : [chartData[0], chartData[Math.floor(chartData.length/2)], chartData[chartData.length-1]].map(e =>
                    <span key={e.date}>{e.date.slice(5)}</span>
                  )
              }
            </div>
          </div>
        );
      })()}

      {/* Daily Production Records Table */}
      <div className="flex-1 min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col overflow-hidden">
        <div className="px-4 py-2.5 bg-[#F5F7F6]/80 border-b border-[#E7ECE8] flex items-center justify-between text-xs font-bold text-[#202923] shrink-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#124B38]" />
            <span className="tracking-tight">Daily Production History</span>
          </div>
          <span className="text-[11px] font-semibold text-[#77827B] bg-white border border-[#E7ECE8] px-2.5 py-0.5 rounded-full">
            {totalEntries.length} Days Recorded
          </span>
        </div>

        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left text-xs text-[#202923]">
            <thead className="bg-[#F5F7F6] text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] border-b border-[#E7ECE8] sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Total (L)</th>
                <th className="px-4 py-2.5">
                  <span className="flex items-center gap-1"><Sun className="w-3 h-3 text-[#E9A23B]" /> Morning</span>
                </th>
                <th className="px-4 py-2.5">
                  <span className="flex items-center gap-1"><Moon className="w-3 h-3 text-[#4686D9]" /> Evening</span>
                </th>
                <th className="px-4 py-2.5">Avg Fat %</th>
                <th className="px-4 py-2.5">Avg SNF %</th>
                <th className="px-4 py-2.5">
                  <span className="flex items-center gap-1"><Users className="w-3 h-3" /> Cows</span>
                </th>
                <th className="px-4 py-2.5">Mode</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-[#77827B]">Loading…</td>
                </tr>
              ) : totalEntries.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-[#77827B]">
                    No milk records found for selected period. Click "Enter Quick Total" or "Individual Cow Milking Grid" to record milk.
                  </td>
                </tr>
              ) : (
                totalEntries.map(entry => (
                  <tr key={entry.date} className="hover:bg-[#F1FAF5]/40 transition-colors">
                    <td className="px-4 py-2.5 font-bold text-[#202923]">{entry.date}</td>
                    <td className="px-4 py-2.5 font-black text-[#124B38] text-sm">
                      {Number(entry.totalLitres || 0).toFixed(1)}{' '}
                      <span className="text-[10px] font-semibold text-[#77827B]">L</span>
                    </td>
                    <td className="px-4 py-2.5 text-[#E9A23B] font-semibold">
                      {entry.morningLitres > 0 ? `${Number(entry.morningLitres).toFixed(1)} L` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-[#4686D9] font-semibold">
                      {entry.eveningLitres > 0 ? `${Number(entry.eveningLitres).toFixed(1)} L` : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#202923]">
                      {entry.avgFatPercent ? `${Number(entry.avgFatPercent).toFixed(2)}%` : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#202923]">
                      {entry.avgSnfPercent ? `${Number(entry.avgSnfPercent).toFixed(2)}%` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-[#77827B] font-semibold">
                      {entry.milkingCows > 0 ? entry.milkingCows : '—'}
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
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => handleOpenDetails(entry)}
                        className="p-1.5 text-[#77827B] hover:text-[#124B38] hover:bg-[#DDF5E9]/50 rounded-lg transition-colors cursor-pointer"
                        title="View Daily Breakdown"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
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
        subtitle="Logs accumulate into one daily record — entering Morning then Evening sums up automatically"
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
              Save &amp; Accumulate
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 bg-[#F5F7F6] border border-[#E7ECE8] rounded-[14px] text-[#77827B] leading-relaxed">
            💡 <strong className="text-[#202923]">Auto-accumulate:</strong> If you already entered Morning (80 L) and now enter Evening (70 L), the daily total becomes <strong className="text-[#124B38]">150 L</strong> automatically.
          </div>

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
                {shifts.length > 0
                  ? shifts.map(s => <option key={s.id} value={s.name}>{s.name}</option>)
                  : ['Morning', 'Evening', 'Other'].map(s => <option key={s} value={s}>{s}</option>)
                }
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

      {/* Daily Details Modal */}
      <Modal
        title={`Daily Milk Breakdown: ${showDetailsModal?.date || ''}`}
        subtitle="All shifts combined into one daily total — individual cow contributions below"
        isOpen={Boolean(showDetailsModal)}
        onClose={() => setShowDetailsModal(null)}
        maxWidth="lg"
      >
        {showDetailsModal && (
          <div className="space-y-4 text-xs">
            {/* Daily summary stats */}
            <div className="grid grid-cols-4 gap-3 p-3.5 bg-[#F5F7F6] rounded-[16px] border border-[#E7ECE8] text-center">
              <div>
                <span className="text-[10px] text-[#77827B] font-bold uppercase tracking-wider block">Total</span>
                <div className="text-xl font-black text-[#124B38]">
                  {Number(showDetailsModal.totalLitres || 0).toFixed(1)}{' '}
                  <span className="text-xs text-[#77827B]">L</span>
                </div>
              </div>
              <div>
                <span className="text-[10px] text-[#E9A23B] font-bold uppercase tracking-wider block flex items-center justify-center gap-1">
                  <Sun className="w-3 h-3" /> Morning
                </span>
                <div className="text-lg font-black text-[#E9A23B]">
                  {Number(showDetailsModal.morningLitres || 0).toFixed(1)} L
                </div>
              </div>
              <div>
                <span className="text-[10px] text-[#4686D9] font-bold uppercase tracking-wider block flex items-center justify-center gap-1">
                  <Moon className="w-3 h-3" /> Evening
                </span>
                <div className="text-lg font-black text-[#4686D9]">
                  {Number(showDetailsModal.eveningLitres || 0).toFixed(1)} L
                </div>
              </div>
              <div>
                <span className="text-[10px] text-[#77827B] font-bold uppercase tracking-wider block">Fat / SNF</span>
                <div className="text-sm font-black text-[#202923]">
                  {showDetailsModal.avgFatPercent ? `${Number(showDetailsModal.avgFatPercent).toFixed(2)}%` : '—'}
                  {' / '}
                  {showDetailsModal.avgSnfPercent ? `${Number(showDetailsModal.avgSnfPercent).toFixed(2)}%` : '—'}
                </div>
              </div>
            </div>

            {/* Individual cow breakdown */}
            {detailRows.length > 0 ? (
              <div className="space-y-2">
                <h4 className="font-extrabold text-[#202923] text-xs">
                  Individual Cow Breakdown ({detailRows.length} cows)
                </h4>
                <div className="max-h-60 overflow-y-auto border border-[#E7ECE8] rounded-[16px] overflow-hidden">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[#F5F7F6] text-[#77827B] font-bold uppercase tracking-wider sticky top-0 border-b border-[#E7ECE8]">
                      <tr>
                        <th className="px-3.5 py-2">Cow ID</th>
                        <th className="px-3.5 py-2">Total (L)</th>
                        <th className="px-3.5 py-2">Morning</th>
                        <th className="px-3.5 py-2">Evening</th>
                        <th className="px-3.5 py-2">Fat %</th>
                        <th className="px-3.5 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7ECE8]">
                      {detailRows.map(r => (
                        <tr key={r.animalId || r.id} className="hover:bg-[#F1FAF5]/40">
                          <td className="px-3.5 py-2 font-bold text-[#202923]">{r.animalId}</td>
                          <td className="px-3.5 py-2 font-black text-[#124B38]">
                            {Number(r.totalLitres || r.litres || 0).toFixed(1)} L
                          </td>
                          <td className="px-3.5 py-2 text-[#E9A23B]">
                            {r.morningLitres > 0 ? `${Number(r.morningLitres).toFixed(1)} L` : '—'}
                          </td>
                          <td className="px-3.5 py-2 text-[#4686D9]">
                            {r.eveningLitres > 0 ? `${Number(r.eveningLitres).toFixed(1)} L` : '—'}
                          </td>
                          <td className="px-3.5 py-2 font-semibold text-[#202923]">
                            {(r.avgFatPercent || r.fatPercent) ? `${(r.avgFatPercent || r.fatPercent).toFixed(2)}%` : '—'}
                          </td>
                          <td className="px-3.5 py-2 text-[#77827B]">
                            {r.reason === 'Sick' ? (
                              <span className="text-[#DC5362] font-bold bg-[#FDF2F2] border border-[#DC5362]/20 px-2 py-0.5 rounded-full text-[10px]">
                                Sick: {r.notes}
                              </span>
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
                No individual cow data stored for this day (entered via Quick Total Mode).
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Individual Cow Milking Modal */}
      <IndividualMilkModal
        isOpen={showIndividualModal}
        onClose={() => setShowIndividualModal(false)}
        onSuccess={loadData}
      />
    </div>
  );
};
