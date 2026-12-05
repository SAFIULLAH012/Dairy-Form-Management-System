/**
 * AuditReportPage.tsx
 * Custom Date Farm Audit — 1-page A4 executive report
 */
import React, { useState } from 'react';
import { printCurrentPage } from '../domain/services/DirectReportPrinter.ts';
import { api } from '../api/api.ts';
import { addDays } from '../domain/calculations.ts';
import {
  FileText,
  Printer,
  CalendarDays,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';

function fmt(n: number, dec = 0) {
  return n?.toLocaleString('en-PK', { minimumFractionDigits: dec, maximumFractionDigits: dec }) ?? '0';
}
function fmtRs(n: number) {
  return 'Rs. ' + fmt(n, 0);
}

const PRESETS = [
  { label: '1 Month', days: 30 },
  { label: '3 Months', days: 90 },
  { label: '6 Months', days: 180 },
  { label: '1 Year', days: 365 },
];

export const AuditReportPage: React.FC = () => {
  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState(today);
  const [report, setReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState(false);

  const applyPreset = (days: number) => {
    const end = new Date().toISOString().slice(0, 10);
    const start = addDays(end, -days);
    setStartDate(start);
    setEndDate(end);
  };

  const generate = async () => {
    if (!startDate || !endDate || startDate > endDate) {
      alert('Please select a valid date range.');
      return;
    }
    setLoading(true);
    setGenerated(false);
    try {
      const [
        allAnimals,
        milkTotals,
        deliveries,
        healthCases,
        vaccinations,
        breedingRecords,
        expenses,
        workers,
        settings,
        financialReport,
        feedTransactions,
      ] = await Promise.all([
        api.getAnimals(),
        api.getMilkTotals(startDate, endDate),
        api.getDeliveries(startDate, endDate),
        api.getHealthCases(),
        api.getVaccinations(),
        api.getBreedingRecords(),
        api.getExpenses(startDate, endDate),
        api.getWorkers(),
        api.getSettings(),
        api.getFinancialReport(startDate, endDate),
        api.getFeedTransactions(startDate, endDate),
      ]);

      const inRange = (d: string) => d >= startDate && d <= endDate;

      // ── HERD ──────────────────────────────────────────────────
      const femaleActive = allAnimals.filter((a: any) => a.sex === 'Female' && a.status === 'Active');
      const maleActive = allAnimals.filter((a: any) => a.sex === 'Male' && a.status === 'Active');
      const birthsInRange = allAnimals.filter((a: any) => a.dob && inRange(a.dob));
      const salesInRange = allAnimals.filter((a: any) => a.status === 'Sold' && a.saleDate && inRange(a.saleDate));
      const deathsInRange = allAnimals.filter((a: any) => a.status === 'Deceased' && a.deathDate && inRange(a.deathDate));
      const totalHerd = femaleActive.length + maleActive.length;

      // ── MILK ──────────────────────────────────────────────────
      const totalMilkLtr = milkTotals.reduce((s: number, m: any) => s + (m.totalLitres || m.litres || 0), 0);
      const milkDays = milkTotals.length || 1;
      const dailyAvgMilk = totalMilkLtr / milkDays;

      // Top producer from individual entries or history fallback
      const milkByAnimal: Record<string, number> = {};
      milkTotals.forEach((m: any) => {
        if (m.animalId) {
          milkByAnimal[m.animalId] = (milkByAnimal[m.animalId] || 0) + (m.litres || 0);
        }
      });
      const topProducerEntry = Object.entries(milkByAnimal).sort((a, b) => b[1] - a[1])[0];
      const topProducer = topProducerEntry ? `${topProducerEntry[0]} (${fmt(topProducerEntry[1], 1)} L)` : '—';

      // Milk sold
      const milkSoldLtr = deliveries.reduce((s: number, d: any) => s + (d.quantityLitres || d.quantity || 0), 0);
      const milkConsumed = Math.max(0, totalMilkLtr - milkSoldLtr);

      // ── FINANCIAL ─────────────────────────────────────────────
      const milkRevenue = deliveries.reduce((s: number, d: any) => s + (d.totalAmount || d.amount || 0), 0);
      const cattleSaleRevenue = salesInRange.reduce((s: number, a: any) => s + (a.salePrice || 0), 0);
      const totalRevenue = milkRevenue + cattleSaleRevenue;

      const feedExpenses = feedTransactions.reduce((s: number, f: any) => s + (f.totalCost || f.cost || 0), 0);
      const medicineExpenses = expenses
        .filter((e: any) => /medicine|vet|health|injection/i.test(e.category || ''))
        .reduce((s: number, e: any) => s + (e.amount || 0), 0);
      const laborExpenses = (() => {
        // Worker salaries pro-rated (basic estimate)
        const workerSalaryTotal = workers.reduce((s: number, w: any) => s + (w.monthlySalary || 0), 0);
        const rangeDays = Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1;
        return (workerSalaryTotal / 30) * rangeDays;
      })();
      const otherExpenses = expenses
        .filter((e: any) => !/medicine|vet|health|injection/i.test(e.category || ''))
        .reduce((s: number, e: any) => s + (e.amount || 0), 0);
      const totalExpenses = feedExpenses + medicineExpenses + laborExpenses + otherExpenses;
      const netProfit = totalRevenue - totalExpenses;

      // ── HEALTH & BREEDING ─────────────────────────────────────
      const treatmentsInRange = healthCases.filter((h: any) => h.date && inRange(h.date));
      const vacsInRange = vaccinations.filter((v: any) => v.date && inRange(v.date));
      const inseminationsInRange = breedingRecords.filter(
        (b: any) =>
          (b.event === 'Insemination' || b.event === 'A.I.' || b.method === 'A.I.') &&
          b.date && inRange(b.date)
      );
      const confirmedPregnant = inseminationsInRange.filter(
        (b: any) => b.status === 'Confirmed Pregnant' || b.status === 'Pregnant'
      );
      const calvingsInRange = breedingRecords.filter(
        (b: any) => b.event === 'Calving' && b.date && inRange(b.date)
      );

      setReport({
        farmName: settings?.farmName || 'BA Dairy Farm',
        startDate,
        endDate,
        generatedAt: new Date().toLocaleString('en-PK'),
        herd: {
          totalHerd,
          female: femaleActive.length,
          male: maleActive.length,
          births: birthsInRange.length,
          sales: salesInRange.length,
          deaths: deathsInRange.length,
        },
        milk: {
          totalLitres: totalMilkLtr,
          dailyAvg: dailyAvgMilk,
          topProducer,
          milkSold: milkSoldLtr,
          milkConsumed,
        },
        finance: {
          milkRevenue,
          cattleSaleRevenue,
          totalRevenue,
          feedExpenses,
          medicineExpenses,
          laborExpenses,
          otherExpenses,
          totalExpenses,
          netProfit,
        },
        health: {
          treatments: treatmentsInRange.length,
          vaccinations: vacsInRange.length,
          inseminations: inseminationsInRange.length,
          confirmed: confirmedPregnant.length,
          calvings: calvingsInRange.length,
        },
      });
      setGenerated(true);
    } catch (err: any) {
      alert('Error generating report: ' + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Controls */}
      <div className="bg-white rounded-xl border border-stone-200 shadow-xs p-4 space-y-3 no-print">
        <div className="flex items-center gap-2 text-sm font-bold text-stone-800">
          <FileText className="w-4 h-4 text-emerald-700" />
          Custom Date Farm Audit Report
        </div>

        {/* Preset buttons */}
        <div className="flex flex-wrap gap-2">
          {PRESETS.map(p => (
            <button
              key={p.label}
              onClick={() => applyPreset(p.days)}
              className="px-3 py-1.5 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-emerald-100 hover:text-emerald-800 rounded-lg cursor-pointer transition-colors border border-stone-200"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Date pickers */}
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs text-stone-500 font-semibold mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="px-3 py-1.5 text-xs border border-stone-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs text-stone-500 font-semibold mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="px-3 py-1.5 text-xs border border-stone-300 rounded-lg"
            />
          </div>
          <button
            onClick={generate}
            disabled={loading}
            className="px-5 py-1.5 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg cursor-pointer disabled:opacity-60 shadow-xs"
          >
            {loading ? 'Generating…' : '🔍 Generate Audit'}
          </button>
          {generated && report && (
            <button
              onClick={() => printCurrentPage('Farm Audit Report')}
              className="inline-flex items-center gap-1.5 px-5 py-1.5 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save as PDF
            </button>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════
          PRINTABLE AUDIT REPORT
      ═══════════════════════════════════════════ */}
      {generated && report && (
        <div id="audit-print-root" className="audit-printable bg-white rounded-xl border border-stone-200 shadow-xs overflow-hidden">
          {/* ── Report Header ── */}
          <div className="bg-gradient-to-r from-[#103b2a] to-[#1a5c40] text-white px-6 py-4 flex items-start justify-between">
            <div>
              <div className="text-xl font-black tracking-wide">{report.farmName}</div>
              <div className="text-emerald-200 text-xs mt-0.5">Farm Audit Report</div>
            </div>
            <div className="text-right">
              <div className="flex items-center gap-1.5 text-emerald-200 text-xs">
                <CalendarDays className="w-3.5 h-3.5" />
                <span>{report.startDate} → {report.endDate}</span>
              </div>
              <div className="text-[10px] text-emerald-300/70 mt-1">Generated: {report.generatedAt}</div>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {/* ── Row 1: Herd Overview + Health ── */}
            <div className="grid grid-cols-2 gap-4">

              {/* Herd Overview */}
              <div className="border border-stone-200 rounded-xl overflow-hidden">
                <div className="bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-900 uppercase tracking-wide border-b border-emerald-200">
                  🐄 Herd Overview
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-stone-100">
                  {[
                    { label: 'Total Herd', value: report.herd.totalHerd, color: 'text-stone-900' },
                    { label: 'Female', value: report.herd.female, color: 'text-pink-700' },
                    { label: 'Male', value: report.herd.male, color: 'text-blue-700' },
                  ].map(s => (
                    <div key={s.label} className="p-3 text-center">
                      <div className={`text-2xl font-black ${s.color}`}>{s.value}</div>
                      <div className="text-[10px] text-stone-500 mt-0.5">{s.label}</div>
                    </div>
                  ))}
                </div>
                <div className="border-t border-stone-100 grid grid-cols-3 divide-x divide-stone-100">
                  {[
                    { label: '📅 Births', value: report.herd.births, color: 'text-emerald-700' },
                    { label: '💰 Sold', value: report.herd.sales, color: 'text-blue-600' },
                    { label: '💔 Deaths', value: report.herd.deaths, color: 'text-rose-600' },
                  ].map(s => (
                    <div key={s.label} className="p-2.5 text-center">
                      <div className={`text-lg font-black ${s.color}`}>{s.value}</div>
                      <div className="text-[10px] text-stone-500 mt-0.5">{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Health & Breeding */}
              <div className="border border-stone-200 rounded-xl overflow-hidden">
                <div className="bg-purple-50 px-3 py-2 text-xs font-black text-purple-900 uppercase tracking-wide border-b border-purple-200">
                  🏥 Health &amp; Breeding
                </div>
                <div className="grid grid-cols-2 gap-0 divide-x divide-stone-100">
                  <div className="p-3 text-center">
                    <div className="text-2xl font-black text-rose-700">{report.health.treatments}</div>
                    <div className="text-[10px] text-stone-500 mt-0.5">🩺 Treatments</div>
                  </div>
                  <div className="p-3 text-center">
                    <div className="text-2xl font-black text-teal-700">{report.health.vaccinations}</div>
                    <div className="text-[10px] text-stone-500 mt-0.5">💉 Vaccinations</div>
                  </div>
                </div>
                <div className="border-t border-stone-100 grid grid-cols-3 divide-x divide-stone-100">
                  {[
                    { label: 'Inseminations', value: report.health.inseminations, color: 'text-amber-700' },
                    { label: 'Confirmed ✅', value: report.health.confirmed, color: 'text-emerald-700' },
                    { label: '🐣 Calvings', value: report.health.calvings, color: 'text-blue-700' },
                  ].map(s => (
                    <div key={s.label} className="p-2.5 text-center">
                      <div className={`text-lg font-black ${s.color}`}>{s.value}</div>
                      <div className="text-[10px] text-stone-500 mt-0.5">{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ── Row 2: Milk Production ── */}
            <div className="border border-stone-200 rounded-xl overflow-hidden">
              <div className="bg-sky-50 px-3 py-2 text-xs font-black text-sky-900 uppercase tracking-wide border-b border-sky-200">
                🥛 Milk Production
              </div>
              <div className="grid grid-cols-5 divide-x divide-stone-100">
                {[
                  { label: 'Total Produced', value: `${fmt(report.milk.totalLitres, 1)} L`, sub: 'Litres', color: 'text-sky-800' },
                  { label: 'Daily Average', value: `${fmt(report.milk.dailyAvg, 1)} L`, sub: 'Per Day', color: 'text-sky-700' },
                  { label: 'Milk Sold', value: `${fmt(report.milk.milkSold, 1)} L`, sub: 'Dispatched', color: 'text-emerald-700' },
                  { label: 'Farm Consumed', value: `${fmt(report.milk.milkConsumed, 1)} L`, sub: 'On-farm use', color: 'text-amber-700' },
                  { label: 'Top Producer', value: '', sub: report.milk.topProducer, color: 'text-purple-700' },
                ].map(s => (
                  <div key={s.label} className="p-3 text-center">
                    {s.value && <div className={`text-xl font-black ${s.color}`}>{s.value}</div>}
                    {!s.value && <div className={`text-sm font-black ${s.color} break-all`}>{s.sub}</div>}
                    <div className="text-[10px] text-stone-500 mt-0.5">{s.value ? s.sub : s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Row 3: Financial Summary ── */}
            <div className="border border-stone-200 rounded-xl overflow-hidden">
              <div className="bg-amber-50 px-3 py-2 text-xs font-black text-amber-900 uppercase tracking-wide border-b border-amber-200">
                💰 Financial Summary
              </div>
              <div className="grid grid-cols-3 divide-x divide-stone-100">

                {/* Revenue */}
                <div className="p-3 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-emerald-700 tracking-wide">Revenue</div>
                  <div className="space-y-1">
                    {[
                      { label: 'Milk Sales', val: report.finance.milkRevenue },
                      { label: 'Cattle Sales', val: report.finance.cattleSaleRevenue },
                    ].map(r => (
                      <div key={r.label} className="flex justify-between text-xs">
                        <span className="text-stone-500">{r.label}</span>
                        <span className="font-semibold text-stone-800">{fmtRs(r.val)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between text-xs font-black pt-1 border-t border-stone-200 text-emerald-800">
                      <span>Total Revenue</span>
                      <span>{fmtRs(report.finance.totalRevenue)}</span>
                    </div>
                  </div>
                </div>

                {/* Expenses */}
                <div className="p-3 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-rose-700 tracking-wide">Expenses</div>
                  <div className="space-y-1">
                    {[
                      { label: 'Feed', val: report.finance.feedExpenses },
                      { label: 'Medicine / Vet', val: report.finance.medicineExpenses },
                      { label: 'Labor (est.)', val: report.finance.laborExpenses },
                      { label: 'Other', val: report.finance.otherExpenses },
                    ].map(e => (
                      <div key={e.label} className="flex justify-between text-xs">
                        <span className="text-stone-500">{e.label}</span>
                        <span className="font-semibold text-stone-800">{fmtRs(e.val)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between text-xs font-black pt-1 border-t border-stone-200 text-rose-800">
                      <span>Total Expenses</span>
                      <span>{fmtRs(report.finance.totalExpenses)}</span>
                    </div>
                  </div>
                </div>

                {/* Net P/L */}
                <div className="p-3 flex flex-col items-center justify-center gap-2">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-stone-500">Net Profit / Loss</div>
                  <div className={`text-3xl font-black ${report.finance.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {fmtRs(Math.abs(report.finance.netProfit))}
                  </div>
                  <div className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${
                    report.finance.netProfit >= 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}>
                    {report.finance.netProfit >= 0
                      ? <TrendingUp className="w-3.5 h-3.5" />
                      : <TrendingDown className="w-3.5 h-3.5" />}
                    {report.finance.netProfit >= 0 ? 'PROFIT' : 'LOSS'}
                  </div>
                  <div className="text-[10px] text-stone-400 text-center">
                    Revenue {fmtRs(report.finance.totalRevenue)} − Expenses {fmtRs(report.finance.totalExpenses)}
                  </div>
                </div>
              </div>
            </div>

            {/* ── Footer ── */}
            <div className="flex items-center justify-between pt-1 border-t border-stone-200 text-[10px] text-stone-400">
              <span>{report.farmName} — Confidential Farm Audit</span>
              <span>Period: {report.startDate} to {report.endDate}</span>
              <span>Generated: {report.generatedAt}</span>
            </div>
          </div>
        </div>
      )}

      {!generated && !loading && (
        <div className="bg-white rounded-xl border border-stone-200 shadow-xs p-16 text-center no-print">
          <FileText className="w-10 h-10 text-stone-300 mx-auto mb-3" />
          <div className="text-stone-500 font-semibold">Select a date range and click Generate Audit</div>
          <div className="text-xs text-stone-400 mt-1">The report will appear here and can be printed as a 1-page A4 PDF</div>
        </div>
      )}
    </div>
  );
};
