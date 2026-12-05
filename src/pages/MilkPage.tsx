import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { IndividualMilkModal } from '../components/IndividualMilkModal.tsx';
import { DirectReportPrinter } from '../domain/services/DirectReportPrinter.ts';
import { calculateSnfFromLrAndFat, calculateMilkPrice } from '../domain/calculations.ts';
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
  Printer,
  Pencil,
} from 'lucide-react';

interface MilkPageProps {
  autoOpenNonce?: number;
}

export const MilkPage: React.FC<MilkPageProps> = ({ autoOpenNonce }) => {
  const [totalEntries, setTotalEntries] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [settings, setSettings] = useState<any | null>(null);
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
  const [editingDaily, setEditingDaily] = useState<any | null>(null);
  const [editDailyForm, setEditDailyForm] = useState({
    morningLitres: '',
    eveningLitres: '',
    otherLitres: '',
    fatPercent: '',
    lr: '',
    notes: '',
  });
  const [editingCowRow, setEditingCowRow] = useState<any | null>(null);
  const [editCowForm, setEditCowForm] = useState({
    morningLitres: '',
    eveningLitres: '',
    otherLitres: '',
  });

  // Total Form
  const [totalForm, setTotalForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    shift: '',
    totalLitres: '',
    fatPercent: '',
    lr: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [totals, shiftList, appSettings] = await Promise.all([
        api.getMilkTotals(fromDate, toDate),
        api.getMilkShifts(),
        api.getSettings().catch(() => null),
      ]);
      setTotalEntries(totals);
      setShifts(shiftList);
      setSettings(appSettings);
      const active = (shiftList || []).filter((s: any) => s.active !== false);
      if (active.length > 0 && (!totalForm.shift || !active.some((s: any) => s.name === totalForm.shift))) {
        setTotalForm(prev => ({ ...prev, shift: active[0].name }));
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

  const totalFormLitres = parseFloat(totalForm.totalLitres) || 0;
  const totalFormFat = parseFloat(totalForm.fatPercent) || 0;
  const totalFormLr = parseFloat(totalForm.lr) || 0;
  const totalFormSnf =
    totalForm.fatPercent !== '' || totalForm.lr !== ''
      ? calculateSnfFromLrAndFat(totalFormLr, totalFormFat, settings)
      : 0;
  const totalFormPrice = calculateMilkPrice(
    { fat: totalFormFat, lr: totalFormLr, snf: totalFormSnf, liters: totalFormLitres },
    settings
  );

  const handleSaveTotal = async () => {
    if (!totalForm.totalLitres || parseFloat(totalForm.totalLitres) <= 0) {
      alert('Total litres is required.');
      return;
    }

    const payload = {
      date: totalForm.date,
      shift: totalForm.shift,
      totalLitres: parseFloat(totalForm.totalLitres),
      fatPercent: totalForm.fatPercent ? parseFloat(totalForm.fatPercent) : undefined,
      lr: totalForm.lr ? parseFloat(totalForm.lr) : undefined,
      snfPercent: totalForm.fatPercent !== '' || totalForm.lr !== '' ? totalFormSnf : undefined,
      calculatedRate: totalFormPrice.ratePerLiter,
      calculatedAmount: totalFormPrice.totalAmount,
      notes: totalForm.notes,
    };

    // Close modal immediately for instant UI feel; save & refresh in background
    setShowTotalModal(false);
    setTotalForm({
      date: new Date().toISOString().slice(0, 10),
      shift: activeShifts[0]?.name || '',
      totalLitres: '',
      fatPercent: '',
      lr: '',
      notes: '',
    });

    try {
      await api.saveMilkTotal(payload);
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

  const lrEntries = totalEntries.filter(e => e.avgLr && e.totalLitres);
  const weightedLrSum     = lrEntries.reduce((s, e) => s + e.avgLr * e.totalLitres, 0);
  const weightedLrVol     = lrEntries.reduce((s, e) => s + e.totalLitres, 0);
  const avgLr = weightedLrVol > 0 ? (weightedLrSum / weightedLrVol).toFixed(1) : null;

  // ── Active Shifts (dynamic columns by user-configured shift names) ─────────
  const activeShifts: { id: string; name: string }[] =
    shifts.filter(s => s.active !== false);

  const getShiftLitres = (row: any, shiftName: string): number => {
    const bd = row?.shiftBreakdown;
    if (bd && typeof bd === 'object') {
      if (bd[shiftName] != null) return Number(bd[shiftName]) || 0;
      const lower = shiftName.trim().toLowerCase();
      const matchedKey = Object.keys(bd).find(k => k.trim().toLowerCase() === lower);
      if (matchedKey) return Number(bd[matchedKey]) || 0;
    }
    const lower = shiftName.trim().toLowerCase();
    if (lower === 'morning') return Number(row?.morningLitres) || 0;
    if (lower === 'evening') return Number(row?.eveningLitres) || 0;
    const extraShifts = activeShifts.filter(
      s => !['morning', 'evening'].includes(s.name.trim().toLowerCase())
    );
    if (extraShifts.length === 1 && extraShifts[0].name === shiftName) {
      return Number(row?.otherLitres) || 0;
    }
    return 0;
  };

  const shiftCount = activeShifts.length;
  const cellPad = shiftCount >= 4 ? 'px-1.5 py-2' : shiftCount === 3 ? 'px-2.5 py-2' : 'px-4 py-2.5';
  const tableTextCls = shiftCount >= 4 ? 'text-[10px]' : shiftCount === 3 ? 'text-[11px]' : 'text-xs';
  const headTextCls = shiftCount >= 4 ? 'text-[8.5px]' : shiftCount === 3 ? 'text-[9.5px]' : 'text-[10px]';

  return (
    <div className="min-h-full lg:h-full flex flex-col space-y-3.5 animate-in fade-in duration-150 overflow-y-auto overflow-x-hidden lg:overflow-hidden">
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
            onClick={() => DirectReportPrinter.printFarmMilkReport(fromDate, toDate)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#124B38] bg-[#DDF5E9] hover:bg-[#c5ebd8] border border-[#16A36A]/30 rounded-xl transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#124B38]" />
            <span>Print Report</span>
          </button>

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
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 shrink-0">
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
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Weighted LR</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{avgLr ? avgLr : '—'}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F1FAF5] flex items-center justify-center text-[#124B38] shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between col-span-2 sm:col-span-1">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Auto SNF %</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{avgSnf ? `${avgSnf}%` : '—'}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F0F5FF] flex items-center justify-center text-[#4686D9] shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
        </div>
      </div>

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

        <div className="flex-1 overflow-y-auto overflow-x-auto">
          <table className={`w-full min-w-[680px] text-left ${tableTextCls} text-[#202923]`}>
            <thead className={`bg-[#F5F7F6] ${headTextCls} font-extrabold uppercase tracking-wider text-[#77827B] border-b border-[#E7ECE8] sticky top-0 z-10 shadow-2xs`}>
              <tr>
                <th className={cellPad}>Date</th>
                <th className={cellPad}>Total (L)</th>
                {activeShifts.map(sh => {
                  const lower = sh.name.trim().toLowerCase();
                  return (
                    <th key={sh.id || sh.name} className={cellPad}>
                      <span className="flex items-center gap-1 whitespace-nowrap">
                        {lower === 'morning' && <Sun className="w-3 h-3 text-[#E9A23B]" />}
                        {lower === 'evening' && <Moon className="w-3 h-3 text-[#4686D9]" />}
                        {sh.name}
                      </span>
                    </th>
                  );
                })}
                <th className={cellPad}>Fat %</th>
                <th className={cellPad}>LR</th>
                <th className={cellPad}>SNF %</th>
                <th className={cellPad}>Value</th>
                <th className={cellPad}>
                  <span className="flex items-center gap-1"><Users className="w-3 h-3" /> Cows</span>
                </th>
                <th className={cellPad}>Mode</th>
                <th className={`${cellPad} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8]">
              {loading ? (
                <tr>
                  <td colSpan={9 + activeShifts.length} className="p-8 text-center text-[#77827B]">Loading…</td>
                </tr>
              ) : totalEntries.length === 0 ? (
                <tr>
                  <td colSpan={9 + activeShifts.length} className="p-8 text-center text-[#77827B]">
                    No milk records found for selected period. Click "Enter Quick Total" or "Individual Cow Milking Grid" to record milk.
                  </td>
                </tr>
              ) : (
                totalEntries.map(entry => (
                  <tr key={entry.date} className="hover:bg-[#F1FAF5]/40 transition-colors">
                    <td className={`${cellPad} font-bold text-[#202923] whitespace-nowrap`}>{entry.date}</td>
                    <td className={`${cellPad} font-black text-[#124B38] ${shiftCount >= 4 ? 'text-xs' : 'text-sm'} whitespace-nowrap`}>
                      {Number(entry.totalLitres || 0).toFixed(1)}{' '}
                      <span className="text-[10px] font-semibold text-[#77827B]">L</span>
                    </td>
                    {activeShifts.map((sh, idx) => {
                      const val = getShiftLitres(entry, sh.name);
                      const lower = sh.name.trim().toLowerCase();
                      const colColor =
                        lower === 'morning' ? 'text-[#E9A23B]' :
                        lower === 'evening' ? 'text-[#4686D9]' :
                        idx % 2 === 0 ? 'text-[#0D9488]' : 'text-[#7C3AED]';
                      return (
                        <td key={sh.id || sh.name} className={`${cellPad} ${colColor} font-semibold whitespace-nowrap`}>
                          {val > 0 ? `${val.toFixed(1)} L` : '—'}
                        </td>
                      );
                    })}
                    <td className={`${cellPad} font-semibold text-[#202923] whitespace-nowrap`}>
                      {entry.avgFatPercent != null ? `${Number(entry.avgFatPercent).toFixed(2)}%` : '—'}
                    </td>
                    <td className={`${cellPad} font-semibold text-[#202923] whitespace-nowrap`}>
                      {entry.avgLr != null ? Number(entry.avgLr).toFixed(1) : '—'}
                    </td>
                    <td className={`${cellPad} font-semibold text-[#124B38] whitespace-nowrap`}>
                      {entry.avgSnfPercent != null ? `${Number(entry.avgSnfPercent).toFixed(2)}%` : '—'}
                    </td>
                    <td className={`${cellPad} font-bold text-[#124B38] whitespace-nowrap`}>
                      {entry.calculatedAmount != null
                        ? `${settings?.currency || 'PKR'} ${Number(entry.calculatedAmount).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
                        : '—'}
                    </td>
                    <td className={`${cellPad} text-[#77827B] font-semibold`}>
                      {entry.milkingCows > 0 ? entry.milkingCows : '—'}
                    </td>
                    <td className={cellPad}>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${
                          entry.mode === 'individual'
                            ? 'bg-[#F0F5FF] text-[#4686D9] border-[#4686D9]/20'
                            : 'bg-[#F5F7F6] text-[#77827B] border-[#E7ECE8]'
                        }`}
                      >
                        {entry.mode === 'individual' ? 'Cow Grid' : 'Quick Batch'}
                      </span>
                    </td>
                    <td className={`${cellPad} text-right whitespace-nowrap`}>
                      <button
                        onClick={() => {
                          setEditingDaily(entry);
                          setEditDailyForm({
                            morningLitres: String(entry.morningLitres ?? 0),
                            eveningLitres: String(entry.eveningLitres ?? 0),
                            otherLitres: String(entry.otherLitres ?? 0),
                            fatPercent: entry.avgFatPercent != null ? String(entry.avgFatPercent) : '',
                            lr: entry.avgLr != null ? String(entry.avgLr) : '',
                            notes: entry.notes || '',
                          });
                        }}
                        className="p-1.5 text-[#77827B] hover:text-[#124B38] hover:bg-[#DDF5E9]/50 rounded-lg transition-colors cursor-pointer mr-1"
                        title="Edit / Correct Daily Milk"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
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
        subtitle="Entries for each shift accumulate into one clean daily record automatically"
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
            💡 <strong className="text-[#202923]">Auto-accumulate:</strong> Entering multiple shifts on the same date sums them into one daily total automatically.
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
                {activeShifts.length > 0
                  ? activeShifts.map(s => <option key={s.id} value={s.name}>{s.name}</option>)
                  : <option value="">No active shifts (add in Settings)</option>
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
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
              <label className="block text-xs font-bold text-[#202923] mb-1.5">LR (Lactometer)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                placeholder="e.g. 28.0"
                value={totalForm.lr}
                onChange={e => setTotalForm({ ...totalForm, lr: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#124B38] mb-1.5">Auto SNF % (Read-Only)</label>
              <input
                type="text"
                readOnly
                value={totalForm.fatPercent !== '' || totalForm.lr !== '' ? `${totalFormSnf.toFixed(2)}%` : 'Auto'}
                className="w-full px-3.5 py-2.5 bg-[#F1FAF5] border border-[#DDF5E9] rounded-[14px] text-xs font-black text-[#124B38] outline-none cursor-not-allowed"
              />
            </div>
          </div>

          {totalFormLitres > 0 && (
            <div className="p-3 rounded-[14px] bg-[#F1FAF5] border border-[#DDF5E9] flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-bold text-[#124B38]">
                Calculated Rate: <span className="font-black">{settings?.currency || 'PKR'} {totalFormPrice.ratePerLiter.toFixed(2)} / L</span>
              </div>
              <div className="text-xs font-black text-[#124B38]">
                Total Value: {settings?.currency || 'PKR'} {totalFormPrice.totalAmount.toLocaleString('en-PK', { maximumFractionDigits: 2 })}
              </div>
            </div>
          )}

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
            <div className="grid gap-3 p-3.5 bg-[#F5F7F6] rounded-[16px] border border-[#E7ECE8] text-center" style={{ gridTemplateColumns: `repeat(${Math.min(activeShifts.length + 1, 5)}, minmax(0, 1fr))` }}>
              <div>
                <span className="text-[10px] text-[#77827B] font-bold uppercase tracking-wider block">Total</span>
                <div className="text-xl font-black text-[#124B38]">
                  {Number(showDetailsModal.totalLitres || 0).toFixed(1)}{' '}
                  <span className="text-xs text-[#77827B]">L</span>
                </div>
              </div>
              {activeShifts.map(sh => {
                const lower = sh.name.trim().toLowerCase();
                const colColor = lower === 'morning' ? 'text-[#E9A23B]' : lower === 'evening' ? 'text-[#4686D9]' : 'text-[#0D9488]';
                const val = getShiftLitres(showDetailsModal, sh.name);
                return (
                  <div key={sh.id || sh.name}>
                    <span className={`text-[10px] ${colColor} font-bold uppercase tracking-wider block flex items-center justify-center gap-1`}>
                      {lower === 'morning' && <Sun className="w-3 h-3" />}
                      {lower === 'evening' && <Moon className="w-3 h-3" />}
                      {sh.name}
                    </span>
                    <div className={`text-lg font-black ${colColor}`}>
                      {val.toFixed(1)} L
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Individual cow breakdown */}
            {detailRows.length > 0 ? (
              <div className="space-y-2">
                <h4 className="font-extrabold text-[#202923] text-xs">
                  Individual Cow Breakdown ({detailRows.length} cows)
                </h4>
                <div className="max-h-60 overflow-y-auto border border-[#E7ECE8] rounded-[16px] overflow-hidden">
                  <table className={`w-full text-left ${shiftCount >= 4 ? 'text-[10px]' : 'text-[11px]'}`}>
                    <thead className="bg-[#F5F7F6] text-[#77827B] font-bold uppercase tracking-wider sticky top-0 border-b border-[#E7ECE8]">
                      <tr>
                        <th className="px-3 py-2">Cow ID</th>
                        <th className="px-3 py-2">Total (L)</th>
                        {activeShifts.map(sh => (
                          <th key={sh.id || sh.name} className="px-3 py-2">{sh.name}</th>
                        ))}
                        <th className="px-3 py-2 text-right">Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7ECE8]">
                      {detailRows.map(r => (
                        <tr key={r.animalId || r.id} className="hover:bg-[#F1FAF5]/40">
                          <td className="px-3 py-2 font-bold text-[#202923]">{r.animalId}</td>
                          <td className="px-3 py-2 font-black text-[#124B38]">
                            {Number(r.totalLitres || r.litres || 0).toFixed(1)} L
                          </td>
                          {activeShifts.map(sh => {
                            const val = getShiftLitres(r, sh.name);
                            const lower = sh.name.trim().toLowerCase();
                            const colColor = lower === 'morning' ? 'text-[#E9A23B]' : lower === 'evening' ? 'text-[#4686D9]' : 'text-[#0D9488]';
                            return (
                              <td key={sh.id || sh.name} className={`px-3 py-2 ${colColor} font-semibold`}>
                                {val > 0 ? `${val.toFixed(1)} L` : '—'}
                              </td>
                            );
                          })}
                          <td className="px-3 py-2 text-right">
                            <button
                              onClick={() => {
                                setEditingCowRow(r);
                                setEditCowForm({
                                  morningLitres: String(r.morningLitres ?? 0),
                                  eveningLitres: String(r.eveningLitres ?? 0),
                                  otherLitres: String(r.otherLitres ?? 0),
                                });
                              }}
                              className="p-1 text-[#77827B] hover:text-[#124B38] rounded cursor-pointer"
                              title="Edit Cow Milk"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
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

      {/* Edit / Correct Daily Milk Modal */}
      <Modal
        title={`Edit Daily Milk (${editingDaily?.date || ''})`}
        subtitle="Correct morning, evening, other litres, Fat %, or LR if entered by mistake"
        isOpen={Boolean(editingDaily)}
        onClose={() => setEditingDaily(null)}
        maxWidth="md"
        footer={
          <>
            <button
              onClick={() => setEditingDaily(null)}
              className="px-4 py-2 text-xs font-bold text-[#77827B] hover:bg-[#E7ECE8] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={async () => {
                if (!editingDaily) return;
                try {
                  const m = parseFloat(editDailyForm.morningLitres) || 0;
                  const ev = parseFloat(editDailyForm.eveningLitres) || 0;
                  const ot = parseFloat(editDailyForm.otherLitres) || 0;
                  const tot = m + ev + ot;
                  const fat = editDailyForm.fatPercent !== '' ? parseFloat(editDailyForm.fatPercent) : undefined;
                  const lr = editDailyForm.lr !== '' ? parseFloat(editDailyForm.lr) : undefined;
                  const snf =
                    fat != null || lr != null
                      ? calculateSnfFromLrAndFat(lr || 0, fat || 0, settings)
                      : editingDaily.avgSnfPercent;
                  const price = calculateMilkPrice(
                    { fat: fat || 0, lr: lr || 0, snf: snf || 0, liters: tot },
                    settings
                  );
                  await api.updateDailyMilk(editingDaily.date, {
                    morningLitres: m,
                    eveningLitres: ev,
                    otherLitres: ot,
                    avgFatPercent: fat,
                    avgLr: lr,
                    avgSnfPercent: snf,
                    calculatedRate: price.ratePerLiter,
                    calculatedAmount: price.totalAmount,
                    notes: editDailyForm.notes,
                  });
                  setEditingDaily(null);
                  await loadData();
                } catch (err: any) {
                  alert(err.message || 'Failed to update daily milk');
                }
              }}
              className="px-5 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl cursor-pointer"
            >
              Save Correction
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-[#202923] mb-1">Morning (L)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={editDailyForm.morningLitres}
                onChange={e => setEditDailyForm({ ...editDailyForm, morningLitres: e.target.value })}
                className="w-full px-3 py-2 border border-[#E7ECE8] rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-[#202923] mb-1">Evening (L)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={editDailyForm.eveningLitres}
                onChange={e => setEditDailyForm({ ...editDailyForm, eveningLitres: e.target.value })}
                className="w-full px-3 py-2 border border-[#E7ECE8] rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-[#202923] mb-1">Other (L)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={editDailyForm.otherLitres}
                onChange={e => setEditDailyForm({ ...editDailyForm, otherLitres: e.target.value })}
                className="w-full px-3 py-2 border border-[#E7ECE8] rounded-xl"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-[#202923] mb-1">Fat %</label>
              <input
                type="number"
                step="0.01"
                value={editDailyForm.fatPercent}
                onChange={e => setEditDailyForm({ ...editDailyForm, fatPercent: e.target.value })}
                className="w-full px-3 py-2 border border-[#E7ECE8] rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-[#202923] mb-1">LR</label>
              <input
                type="number"
                step="0.1"
                value={editDailyForm.lr}
                onChange={e => setEditDailyForm({ ...editDailyForm, lr: e.target.value })}
                className="w-full px-3 py-2 border border-[#E7ECE8] rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-[#124B38] mb-1">Auto SNF %</label>
              <input
                type="text"
                readOnly
                value={
                  editDailyForm.fatPercent !== '' || editDailyForm.lr !== ''
                    ? `${calculateSnfFromLrAndFat(parseFloat(editDailyForm.lr) || 0, parseFloat(editDailyForm.fatPercent) || 0, settings).toFixed(2)}%`
                    : 'Auto'
                }
                className="w-full px-3 py-2 bg-[#F1FAF5] border border-[#DDF5E9] rounded-xl font-bold text-[#124B38]"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-[#202923] mb-1">Notes</label>
            <input
              type="text"
              value={editDailyForm.notes}
              onChange={e => setEditDailyForm({ ...editDailyForm, notes: e.target.value })}
              className="w-full px-3 py-2 border border-[#E7ECE8] rounded-xl"
            />
          </div>
        </div>
      </Modal>

      {/* Edit Individual Cow Daily Milk Modal */}
      <Modal
        title={`Edit Cow Milk: ${editingCowRow?.animalId || ''} (${showDetailsModal?.date || ''})`}
        isOpen={Boolean(editingCowRow)}
        onClose={() => setEditingCowRow(null)}
        maxWidth="sm"
        footer={
          <>
            <button
              onClick={() => setEditingCowRow(null)}
              className="px-4 py-2 text-xs font-bold text-[#77827B] hover:bg-[#E7ECE8] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={async () => {
                if (!editingCowRow || !showDetailsModal) return;
                try {
                  await api.updateIndividualDailyMilk(showDetailsModal.date, editingCowRow.animalId, {
                    morningLitres: parseFloat(editCowForm.morningLitres) || 0,
                    eveningLitres: parseFloat(editCowForm.eveningLitres) || 0,
                    otherLitres: parseFloat(editCowForm.otherLitres) || 0,
                  });
                  setEditingCowRow(null);
                  const rows = await api.getMilkIndividual(showDetailsModal.date, '');
                  setDetailRows(rows);
                } catch (err: any) {
                  alert(err.message || 'Failed to update cow milk');
                }
              }}
              className="px-5 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl cursor-pointer"
            >
              Save Cow Milk
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-bold text-[#202923] mb-1">Morning (L)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={editCowForm.morningLitres}
              onChange={e => setEditCowForm({ ...editCowForm, morningLitres: e.target.value })}
              className="w-full px-3 py-2 border border-[#E7ECE8] rounded-xl"
            />
          </div>
          <div>
            <label className="block font-bold text-[#202923] mb-1">Evening (L)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={editCowForm.eveningLitres}
              onChange={e => setEditCowForm({ ...editCowForm, eveningLitres: e.target.value })}
              className="w-full px-3 py-2 border border-[#E7ECE8] rounded-xl"
            />
          </div>
          <div>
            <label className="block font-bold text-[#202923] mb-1">Other (L)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={editCowForm.otherLitres}
              onChange={e => setEditCowForm({ ...editCowForm, otherLitres: e.target.value })}
              className="w-full px-3 py-2 border border-[#E7ECE8] rounded-xl"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
