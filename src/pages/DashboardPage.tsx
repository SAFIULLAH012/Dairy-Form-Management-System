import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { NavItem } from '../components/Sidebar.tsx';
import { Modal } from '../components/Modal.tsx';
import { DirectReportPrinter } from '../domain/services/DirectReportPrinter.ts';
import {
  Milk,
  Wheat,
  TrendingUp,
  Activity,
  Calendar,
  Package,
  Receipt,
  Printer,
  FileText,
  BarChart3,
  FileSpreadsheet,
  AlertCircle,
  ArrowUpRight,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';

interface DashboardPageProps {
  onNavigate: (tab: NavItem) => void;
  onOpenQuickAdd: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const [dateRange, setDateRange] = useState<'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom'>('30d');
  const [customDashboardFrom, setCustomDashboardFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [customDashboardTo, setCustomDashboardTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [showCustomDashboardDates, setShowCustomDashboardDates] = useState(false);

  const [loading, setLoading] = useState(true);
  const [herdStats, setHerdStats] = useState<any>(null);
  const [financialStats, setFinancialStats] = useState<any>(null);
  const [openHealthCases, setOpenHealthCases] = useState<number>(0);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);

  // Daily Milk Collection Curve interactive hover state
  const [hoveredPoint, setHoveredPoint] = useState<{
    date: string;
    litres: number;
    x: number;
    y: number;
    index: number;
  } | null>(null);

  // Chart time filter
  const [chartFilter, setChartFilter] = useState<'1W'|'1M'|'3M'|'1Y'|'ALL'>('1M');

  // Expense Quick Modal
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    category: 'FEED',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    paidTo: '',
    notes: '',
  });

  // Reports Category Selector Modal with Custom Date Range
  const [showReportsModal, setShowReportsModal] = useState(false);
  const [reportFromDate, setReportFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [reportToDate, setReportToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reportPreset, setReportPreset] = useState<'30d' | 'this_month' | 'last_month' | '90d' | 'custom'>('30d');
  const [printingReport, setPrintingReport] = useState<string | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);

  function getDateBounds() {
    const end = todayStr;
    const d = new Date();
    if (dateRange === 'custom') {
      return { from: customDashboardFrom || end, to: customDashboardTo || end };
    }
    if (dateRange === 'today') return { from: todayStr, to: todayStr };
    if (dateRange === 'yesterday') {
      d.setDate(d.getDate() - 1);
      const y = d.toISOString().slice(0, 10);
      return { from: y, to: y };
    }
    if (dateRange === '7d') {
      d.setDate(d.getDate() - 7);
      return { from: d.toISOString().slice(0, 10), to: end };
    }
    if (dateRange === '30d') {
      d.setDate(d.getDate() - 30);
      return { from: d.toISOString().slice(0, 10), to: end };
    }
    d.setDate(d.getDate() - 90);
    return { from: d.toISOString().slice(0, 10), to: end };
  }

  const loadData = async () => {
    try {
      setLoading(true);
      const bounds = getDateBounds();

      const [hStats, fStats, healthCases, inv] = await Promise.all([
        api.getHerdStatistics(),
        api.getFinancialReport(bounds.from, bounds.to),
        api.getHealthCases(undefined, 'Open'),
        api.getInventoryItems(),
      ]);

      setHerdStats(hStats);
      setFinancialStats(fStats);
      setOpenHealthCases(healthCases.length);
      setInventoryItems(inv || []);
    } catch (err) {
      console.error('Error loading dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [dateRange, customDashboardFrom, customDashboardTo]);

  const handleApplyReportPreset = (preset: '30d' | 'this_month' | 'last_month' | '90d' | 'custom') => {
    setReportPreset(preset);
    const now = new Date();
    const today = now.toISOString().slice(0, 10);

    if (preset === '30d') {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      setReportFromDate(d.toISOString().slice(0, 10));
      setReportToDate(today);
    } else if (preset === 'this_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      setReportFromDate(firstDay);
      setReportToDate(today);
    } else if (preset === 'last_month') {
      const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 10);
      const lastDayLastMonth = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().slice(0, 10);
      setReportFromDate(firstDayLastMonth);
      setReportToDate(lastDayLastMonth);
    } else if (preset === '90d') {
      const d = new Date();
      d.setDate(d.getDate() - 90);
      setReportFromDate(d.toISOString().slice(0, 10));
      setReportToDate(today);
    }
  };

  const handleSaveExpense = async () => {
    const amt = parseFloat(expenseForm.amount);
    if (!amt || amt <= 0) {
      alert('Please enter a valid expense amount.');
      return;
    }
    try {
      await api.recordExpense({
        category: expenseForm.category,
        amount: amt,
        date: expenseForm.date,
        paidTo: expenseForm.paidTo,
        notes: expenseForm.notes,
      });
      setShowExpenseModal(false);
      setExpenseForm({
        category: 'FEED',
        amount: '',
        date: new Date().toISOString().slice(0, 10),
        paidTo: '',
        notes: '',
      });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error recording expense');
    }
  };

  const handleDirectPrint = async (type: 'financial' | 'herd' | 'audit' | 'allcows') => {
    setPrintingReport(type);
    try {
      if (type === 'financial') await DirectReportPrinter.printFinancialReport(reportFromDate, reportToDate);
      else if (type === 'herd') await DirectReportPrinter.printHerdReport(reportFromDate, reportToDate);
      else if (type === 'audit') await DirectReportPrinter.printFarmAuditReport(reportFromDate, reportToDate);
      else if (type === 'allcows') await DirectReportPrinter.printAllCowsReport(reportFromDate, reportToDate);
      setShowReportsModal(false);
    } catch (err: any) {
      alert('Direct print failed: ' + (err.message || err));
    } finally {
      setPrintingReport(null);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden gap-2.5 animate-in fade-in duration-150">
      {/* ── Top Bar: Date Filter + Quick Action Buttons ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3.5 py-2 rounded-[14px] border border-[#E7ECE8] shadow-2xs shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-[#77827B] font-bold">
            <Calendar className="w-3.5 h-3.5 text-[#124B38]" />
            <span className="text-[11px]">Period:</span>
          </div>
          <div className="flex items-center gap-0.5 bg-[#F5F7F6] p-0.5 rounded-xl border border-[#E7ECE8] text-xs">
            {[
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: '90d', label: '90 Days' },
              { id: 'custom', label: 'Custom' },
            ].map(r => (
              <button
                key={r.id}
                onClick={() => {
                  setDateRange(r.id as any);
                  if (r.id === 'custom') setShowCustomDashboardDates(true);
                  else setShowCustomDashboardDates(false);
                }}
                className={`px-2 py-0.5 rounded-lg font-bold text-[10.5px] transition-all cursor-pointer ${
                  dateRange === r.id
                    ? 'bg-white text-[#124B38] shadow-xs'
                    : 'text-[#77827B] hover:text-[#202923]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {showCustomDashboardDates && (
            <div className="flex items-center gap-1 bg-[#F1FAF5] px-2 py-0.5 rounded-lg border border-[#DDF5E9] text-xs">
              <span className="text-[9.5px] font-bold text-[#124B38]">From:</span>
              <input
                type="date"
                value={customDashboardFrom}
                onChange={e => setCustomDashboardFrom(e.target.value)}
                className="text-[10px] font-bold bg-white border border-[#E7ECE8] rounded px-1 py-0.2 text-[#202923]"
              />
              <span className="text-[9.5px] font-bold text-[#124B38]">To:</span>
              <input
                type="date"
                value={customDashboardTo}
                onChange={e => setCustomDashboardTo(e.target.value)}
                className="text-[10px] font-bold bg-white border border-[#E7ECE8] rounded px-1 py-0.2 text-[#202923]"
              />
            </div>
          )}
        </div>

        {/* Quick Action Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowExpenseModal(true)}
            className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold text-[#202923] bg-[#F5F7F6] hover:bg-[#E7ECE8] border border-[#E7ECE8] rounded-xl transition-all cursor-pointer shadow-2xs"
          >
            <Receipt className="w-3.5 h-3.5 text-[#E9A23B]" />
            <span>Expense / Cash Out</span>
          </button>
          <button
            onClick={() => setShowReportsModal(true)}
            className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Reports</span>
          </button>
        </div>
      </div>

      {/* ── KPI Cards (Reference A Style - Compact Zero Scrolling) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        {/* Milk Production */}
        <div className="bg-white p-2.5 lg:p-3 rounded-[16px] border border-[#E7ECE8] shadow-xs hover:border-[#124B38]/30 transition-all">
          <div className="flex items-center justify-between text-[10.5px] text-[#77827B] mb-0.5">
            <span className="font-bold uppercase tracking-wider text-[9.5px]">Milk Production</span>
            <div className="w-6 h-6 rounded-lg bg-[#F1FAF5] text-[#124B38] flex items-center justify-center">
              <Milk className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl lg:text-2xl font-black text-[#202923] tracking-tight">
            {financialStats?.kpis?.totalMilkLitres ?? 0}{' '}
            <span className="text-[11px] font-bold text-[#77827B]">Litres</span>
          </div>
          <div className="text-[10px] text-[#77827B] mt-0.5 flex items-center justify-between">
            <span>Delivered:</span>
            <span className="font-bold text-[#202923]">{financialStats?.kpis?.totalMilkDeliveredLitres ?? 0} L</span>
          </div>
        </div>

        {/* Milk Sales Cash */}
        <div className="bg-white p-2.5 lg:p-3 rounded-[16px] border border-[#E7ECE8] shadow-xs hover:border-[#124B38]/30 transition-all">
          <div className="flex items-center justify-between text-[10.5px] text-[#77827B] mb-0.5">
            <span className="font-bold uppercase tracking-wider text-[9.5px]">Milk Sales (Cash)</span>
            <div className="w-6 h-6 rounded-lg bg-[#F1FAF5] text-[#16A36A] flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl lg:text-2xl font-black text-[#202923] tracking-tight">
            ₨ {Number(financialStats?.kpis?.totalMilkSales || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-[#77827B] mt-0.5 flex items-center justify-between">
            <span>Instant Cash In:</span>
            <span className="font-bold text-[#16A36A]">100% Cleared</span>
          </div>
        </div>

        {/* Feed & Expenses */}
        <div className="bg-white p-2.5 lg:p-3 rounded-[16px] border border-[#E7ECE8] shadow-xs hover:border-[#124B38]/30 transition-all">
          <div className="flex items-center justify-between text-[10.5px] text-[#77827B] mb-0.5">
            <span className="font-bold uppercase tracking-wider text-[9.5px]">Feed &amp; Outlays</span>
            <div className="w-6 h-6 rounded-lg bg-[#FFF8ED] text-[#E9A23B] flex items-center justify-center">
              <Wheat className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl lg:text-2xl font-black text-[#202923] tracking-tight">
            ₨ {Number(financialStats?.kpis?.totalCosts || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-[#77827B] mt-0.5 flex items-center justify-between">
            <span>Ration Cost:</span>
            <span className="font-bold text-[#202923]">₨ {Number(financialStats?.kpis?.totalFeedCost || 0).toLocaleString()}</span>
          </div>
        </div>

        {/* Net Cash Margin */}
        <div className="bg-white p-2.5 lg:p-3 rounded-[16px] border border-[#E7ECE8] shadow-xs hover:border-[#124B38]/30 transition-all">
          <div className="flex items-center justify-between text-[10.5px] text-[#77827B] mb-0.5">
            <span className="font-bold uppercase tracking-wider text-[9.5px]">Net Cash Margin</span>
            <div className="w-6 h-6 rounded-lg bg-[#EBF3FC] text-[#4686D9] flex items-center justify-center">
              <Activity className="w-3.5 h-3.5" />
            </div>
          </div>
          <div
            className={`text-xl lg:text-2xl font-black tracking-tight ${
              (financialStats?.kpis?.netProfitOrLoss ?? 0) >= 0 ? 'text-[#16A36A]' : 'text-[#DC5362]'
            }`}
          >
            ₨ {Number(financialStats?.kpis?.netProfitOrLoss || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-[#77827B] mt-0.5 flex items-center justify-between">
            <span>Margin:</span>
            <span className="font-bold text-[#202923]">
              {financialStats?.kpis?.totalMilkSales > 0
                ? `${Math.round(((financialStats?.kpis?.netProfitOrLoss || 0) / financialStats.kpis.totalMilkSales) * 100)}%`
                : '–'}
            </span>
          </div>
        </div>
      </div>

      {/* ── Middle Section: Herd Lifecycle + Live Stock Inventory Widget ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 flex-1 min-h-0 overflow-hidden">
        {/* ── Chart + Herd Census Card (2 cols) — Premium Neon Green ── */}
        <div className="bg-[#07160F] p-3 lg:p-3.5 rounded-[16px] border border-[#00F59B]/15 shadow-xl lg:col-span-2 flex flex-col min-h-0 overflow-hidden">
          {/* ── 1. Daily Milk Collection Curve — Premium Neon Green ── */}
          <div className="flex flex-col flex-1 min-h-0">

            {/* Header Row */}
            <div className="flex items-center justify-between pb-2 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-[#00F59B]/10 border border-[#00F59B]/20 flex items-center justify-center">
                  <Activity className="w-3.5 h-3.5 text-[#00F59B]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-[11px] text-white flex items-center gap-1">
                    <span>Daily Milk Collection Curve</span>
                  </h3>
                  <p className="text-[9px] text-[#00F59B]/50">
                    Live yield trajectory · hover any point for details
                  </p>
                </div>
              </div>

              {/* Right: time filters + badges */}
              <div className="flex items-center gap-2">
                {/* Time Filter Pills */}
                <div className="flex items-center gap-0.5 bg-[#00F59B]/5 border border-[#00F59B]/10 rounded-lg p-0.5">
                  {(['1W','1M','3M','1Y','ALL'] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => { setChartFilter(f); setHoveredPoint(null); }}
                      className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold transition-all cursor-pointer ${
                        chartFilter === f
                          ? 'bg-[#00F59B] text-[#07160F]'
                          : 'text-[#00F59B]/50 hover:text-[#00F59B]'
                      }`}
                    >{f}</button>
                  ))}
                </div>
                {/* Stats badges */}
                {financialStats?.dailyTrend?.length > 0 && (() => {
                  const td = financialStats.dailyTrend;
                  const avg = (td.reduce((s: number, t: any) => s + (t.litres || 0), 0) / Math.max(1, td.length)).toFixed(1);
                  return (
                    <span className="px-2 py-0.5 rounded-md bg-[#00F59B]/10 text-[#00F59B] font-bold text-[9px] border border-[#00F59B]/20">
                      Avg {avg} L/d
                    </span>
                  );
                })()}
              </div>
            </div>

            {/* Interactive SVG Chart */}
            <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
              {financialStats?.dailyTrend?.length > 0 ? (
                (() => {
                  // --- filter trend by chartFilter ---
                  const allTrend: any[] = financialStats.dailyTrend;
                  const now = new Date();
                  const cutoffDays: Record<string, number> = { '1W': 7, '1M': 30, '3M': 90, '1Y': 365 };
                  const trend = chartFilter === 'ALL' ? allTrend : allTrend.filter((t: any) => {
                    if (!cutoffDays[chartFilter]) return true;
                    const d = new Date(t.date);
                    return (now.getTime() - d.getTime()) / 86400000 <= cutoffDays[chartFilter];
                  });
                  const useTrend = trend.length > 0 ? trend : allTrend;

                  const maxVal = Math.max(1, ...useTrend.map((t: any) => t.litres || 0));
                  const W = 680; const H = 110;
                  const baselineY = 92; const topY = 12;
                  const hRange = baselineY - topY;

                  const points = useTrend.map((t: any, i: number) => {
                    const x = 24 + (i / Math.max(1, useTrend.length - 1)) * (W - 48);
                    const y = baselineY - ((t.litres || 0) / maxVal) * hRange;
                    return { ...t, x, y, index: i };
                  });

                  // Smooth bezier path
                  const buildPath = (pts: any[]) => {
                    if (pts.length < 2) return `M ${pts[0].x} ${pts[0].y}`;
                    let d = `M ${pts[0].x} ${pts[0].y}`;
                    for (let i = 1; i < pts.length; i++) {
                      const prev = pts[i - 1];
                      const curr = pts[i];
                      const cp1x = prev.x + (curr.x - prev.x) * 0.4;
                      const cp1y = prev.y;
                      const cp2x = curr.x - (curr.x - prev.x) * 0.4;
                      const cp2y = curr.y;
                      d += ` C ${cp1x} ${cp1y} ${cp2x} ${cp2y} ${curr.x} ${curr.y}`;
                    }
                    return d;
                  };

                  const linePath = buildPath(points);

                  // Area path: same bezier but closed to baseline
                  const areaPath = linePath
                    + ` L ${points[points.length - 1].x} ${baselineY}`
                    + ` L ${points[0].x} ${baselineY} Z`;

                  // Arrowhead at last point in direction of last segment
                  const last = points[points.length - 1];
                  const prev2 = points[Math.max(0, points.length - 2)];
                  const angle = Math.atan2(last.y - prev2.y, last.x - prev2.x);
                  const arrowLen = 11;
                  const arrowWing = 5;
                  // tip is slightly past the last point along the direction
                  const tipX = last.x + Math.cos(angle) * 4;
                  const tipY = last.y + Math.sin(angle) * 4;
                  const leftX = tipX - Math.cos(angle) * arrowLen + Math.sin(angle) * arrowWing;
                  const leftY = tipY - Math.sin(angle) * arrowLen - Math.cos(angle) * arrowWing;
                  const rightX = tipX - Math.cos(angle) * arrowLen - Math.sin(angle) * arrowWing;
                  const rightY = tipY - Math.sin(angle) * arrowLen + Math.cos(angle) * arrowWing;

                  // % change vs prev point (for tooltip)
                  const pctChange = (p: any) => {
                    if (p.index === 0) return null;
                    const prevL = points[p.index - 1].litres || 0;
                    if (prevL === 0) return null;
                    return (((p.litres || 0) - prevL) / prevL * 100).toFixed(1);
                  };

                  return (
                    <div className="w-full h-full relative flex items-center">
                      <svg
                        viewBox={`0 0 ${W} ${H}`}
                        className="w-full h-full overflow-visible select-none"
                        preserveAspectRatio="none"
                        onMouseMove={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const mouseX = ((e.clientX - rect.left) / rect.width) * W;
                          let closest = points[0];
                          let minDist = Math.abs(mouseX - points[0].x);
                          for (let i = 1; i < points.length; i++) {
                            const dist = Math.abs(mouseX - points[i].x);
                            if (dist < minDist) { minDist = dist; closest = points[i]; }
                          }
                          setHoveredPoint(closest);
                        }}
                        onMouseLeave={() => setHoveredPoint(null)}
                      >
                        <defs>
                          {/* Neon green area gradient */}
                          <linearGradient id="neonAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#00F59B" stopOpacity="0.22" />
                            <stop offset="75%" stopColor="#00F59B" stopOpacity="0.04" />
                            <stop offset="100%" stopColor="#00F59B" stopOpacity="0" />
                          </linearGradient>
                          {/* Bar gradient */}
                          <linearGradient id="neonBarGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#00F59B" stopOpacity="0.5" />
                            <stop offset="100%" stopColor="#00F59B" stopOpacity="0.04" />
                          </linearGradient>
                          {/* Neon glow filter */}
                          <filter id="neonGlow" x="-20%" y="-20%" width="140%" height="140%">
                            <feGaussianBlur stdDeviation="2.5" result="coloredBlur"/>
                            <feMerge>
                              <feMergeNode in="coloredBlur"/>
                              <feMergeNode in="SourceGraphic"/>
                            </feMerge>
                          </filter>
                          {/* Strong glow for arrowhead */}
                          <filter id="arrowGlow" x="-40%" y="-40%" width="180%" height="180%">
                            <feGaussianBlur stdDeviation="3.5" result="coloredBlur"/>
                            <feMerge>
                              <feMergeNode in="coloredBlur"/>
                              <feMergeNode in="SourceGraphic"/>
                            </feMerge>
                          </filter>
                        </defs>

                        {/* Subtle horizontal grid lines */}
                        {[0.25, 0.5, 0.75].map(f => {
                          const gy = topY + (1 - f) * hRange;
                          return (
                            <line key={f} x1="12" y1={gy} x2={W - 12} y2={gy}
                              stroke="#00F59B" strokeWidth="0.4" strokeOpacity="0.12"
                              strokeDasharray="4 6" />
                          );
                        })}
                        {/* Baseline */}
                        <line x1="12" y1={baselineY} x2={W - 12} y2={baselineY}
                          stroke="#00F59B" strokeWidth="0.6" strokeOpacity="0.18" />

                        {/* Area fill */}
                        <path d={areaPath} fill="url(#neonAreaGrad)" />

                        {/* Vertical bars */}
                        {points.map((p: any) => {
                          const isH = hoveredPoint?.index === p.index;
                          const bw = Math.max(3, Math.min(10, (W - 48) / points.length * 0.45));
                          return (
                            <rect key={`bar-${p.date}`}
                              x={p.x - bw / 2} y={p.y}
                              width={bw} height={baselineY - p.y}
                              rx={2}
                              fill={isH ? 'url(#neonBarGrad)' : 'url(#neonBarGrad)'}
                              opacity={isH ? 0.85 : 0.35}
                              className="transition-all duration-150"
                            />
                          );
                        })}

                        {/* Main neon smooth line */}
                        <path
                          d={linePath}
                          fill="none"
                          stroke="#00F59B"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          filter="url(#neonGlow)"
                          className="transition-all duration-500"
                        />

                        {/* Dots on curve — amber/gold, different from line */}
                        {points.map((p: any) => {
                          const isH = hoveredPoint?.index === p.index;
                          const isLast = p.index === points.length - 1;
                          if (isLast) return null; // last point drawn separately as glow marker
                          return (
                            <circle key={`dot-${p.date}`}
                              cx={p.x} cy={p.y}
                              r={isH ? 4.5 : 2}
                              fill={isH ? '#FFB800' : '#F59E0B'}
                              stroke={isH ? '#fff' : '#07160F'}
                              strokeWidth={isH ? 1.5 : 1}
                              filter={isH ? 'url(#neonGlow)' : undefined}
                              className="transition-all duration-100"
                            />
                          );
                        })}

                        {/* Glowing endpoint marker at last point */}
                        {points.length > 0 && (() => {
                          const ep = points[points.length - 1];
                          return (
                            <g filter="url(#neonGlow)">
                              <circle cx={ep.x} cy={ep.y} r="8" fill="#00F59B" fillOpacity="0.12" stroke="#00F59B" strokeWidth="1" strokeOpacity="0.4" />
                              <circle cx={ep.x} cy={ep.y} r="4.5" fill="#00F59B" fillOpacity="0.3" stroke="#00F59B" strokeWidth="1.5" />
                              <circle cx={ep.x} cy={ep.y} r="2.5" fill="#00F59B" />
                            </g>
                          );
                        })()}

                        {/* Arrowhead — continuation of line */}
                        <polygon
                          points={`${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`}
                          fill="#00F59B"
                          filter="url(#arrowGlow)"
                        />

                        {/* Hover vertical guide */}
                        {hoveredPoint && (
                          <line
                            x1={hoveredPoint.x} y1={topY - 4}
                            x2={hoveredPoint.x} y2={baselineY}
                            stroke="#00F59B" strokeWidth="1"
                            strokeDasharray="3 3" strokeOpacity="0.4"
                          />
                        )}

                        {/* Hover dot highlight ring */}
                        {hoveredPoint && hoveredPoint.index !== points.length - 1 && (
                          <circle
                            cx={hoveredPoint.x} cy={hoveredPoint.y}
                            r="7" fill="none"
                            stroke="#FFB800" strokeWidth="1.5" strokeOpacity="0.5"
                            filter="url(#neonGlow)"
                          />
                        )}
                      </svg>

                      {/* Floating Tooltip */}
                      {hoveredPoint && (() => {
                        const pct = pctChange(hoveredPoint);
                        const isUp = pct !== null && Number(pct) >= 0;
                        return (
                          <div
                            className="absolute pointer-events-none z-30 transition-all duration-100 ease-out"
                            style={{
                              left: `${(hoveredPoint.x / W) * 100}%`,
                              top: `${(hoveredPoint.y / H) * 100}%`,
                              transform: 'translate(-50%, -130%)',
                            }}
                          >
                            <div className="bg-[#07160F]/95 backdrop-blur border border-[#00F59B]/30 text-white px-3 py-2 rounded-xl shadow-2xl whitespace-nowrap"
                              style={{ boxShadow: '0 0 20px rgba(0,245,155,0.15)' }}>
                              <div className="flex items-center gap-1.5 text-[9px] font-bold text-[#00F59B]/80 mb-1">
                                <Calendar className="w-2.5 h-2.5" />
                                <span>{hoveredPoint.date}</span>
                              </div>
                              <div className="text-[13px] font-black text-white tracking-tight">
                                {Number(hoveredPoint.litres || 0).toLocaleString()}
                                <span className="text-[9px] font-bold text-[#00F59B]/70 ml-1">Litres</span>
                              </div>
                              {pct !== null && (
                                <div className={`text-[9px] font-bold mt-0.5 ${isUp ? 'text-[#00F59B]' : 'text-[#FF6B6B]'}`}>
                                  {isUp ? '▲' : '▼'} {Math.abs(Number(pct))}% vs prev day
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()
              ) : (
                <div className="p-3 text-center text-xs text-[#00F59B]/40">
                  No daily milk data recorded in this period.
                </div>
              )}
            </div>
          </div>

          {/* ── 2. Herd Census & Livestock Dynamics ── */}
          <div className="border-t border-[#00F59B]/12 pt-2 shrink-0">
            <div className="flex items-center justify-between pb-1">
              <div>
                <h4 className="font-extrabold text-[10.5px] text-white flex items-center gap-1">
                  <span>Herd Census &amp; Livestock Dynamics</span>
                </h4>
                <p className="text-[9px] text-[#00F59B]/50">
                  Active Herd: <strong className="text-[#00F59B]/80">{herdStats?.femalesCount ?? 0} Adult Females</strong> · Stage Breakdown
                </p>
              </div>
              <button
                onClick={() => onNavigate('cowprofiles')}
                className="text-[10.5px] font-bold text-[#00F59B] hover:text-white flex items-center gap-0.5 cursor-pointer transition-colors"
              >
                <span>View Roster</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            {/* Herd Census Pills Grid (Compact) */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center text-xs">
              <div className="p-1.5 bg-white/5 rounded-xl border border-white/10">
                <div className="text-[8px] text-white/50 font-bold uppercase tracking-wider">Females</div>
                <div className="text-sm lg:text-base font-black text-white mt-0.5">{herdStats?.femalesCount ?? 0}</div>
              </div>
              <div className="p-1.5 bg-[#00F59B]/8 rounded-xl border border-[#00F59B]/20">
                <div className="text-[8px] text-[#00F59B] font-bold uppercase tracking-wider">Milking</div>
                <div className="text-sm lg:text-base font-black text-[#00F59B] mt-0.5">{herdStats?.milkingCount ?? 0}</div>
              </div>
              <div className="p-1.5 bg-[#E9A23B]/8 rounded-xl border border-[#E9A23B]/20">
                <div className="text-[8px] text-[#E9A23B] font-bold uppercase tracking-wider">Pregnant</div>
                <div className="text-sm lg:text-base font-black text-[#E9A23B] mt-0.5">{herdStats?.pregnantCount ?? 0}</div>
              </div>
              <div className="p-1.5 bg-white/5 rounded-xl border border-white/10">
                <div className="text-[8px] text-white/50 font-bold uppercase tracking-wider">Dry Cows</div>
                <div className="text-sm lg:text-base font-black text-white mt-0.5">{herdStats?.dryCount ?? 0}</div>
              </div>
              <div className="p-1.5 bg-[#7C3AED]/8 rounded-xl border border-[#7C3AED]/20">
                <div className="text-[8px] text-[#A78BFA] font-bold uppercase tracking-wider">Young Stock</div>
                <div className="text-sm lg:text-base font-black text-[#A78BFA] mt-0.5">
                  {(herdStats?.heifersCount ?? 0) + (herdStats?.calvesCount ?? 0)}
                </div>
              </div>
              <div className="p-1.5 bg-[#DC5362]/8 rounded-xl border border-[#DC5362]/20">
                <div className="text-[8px] text-[#F87171] font-bold uppercase tracking-wider">Sick Cases</div>
                <div className="text-sm lg:text-base font-black text-[#F87171] mt-0.5">{openHealthCases}</div>
              </div>
            </div>

            {/* Biological Herd Stage Distribution Bar */}
            {herdStats?.femalesCount > 0 && (
              <div className="mt-1.5 pt-1 border-t border-[#00F59B]/8 flex items-center gap-2">
                <span className="text-[8.5px] font-bold text-white/40 uppercase shrink-0">Split:</span>
                <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden flex">
                  <div
                    style={{ width: `${Math.round(((herdStats?.milkingCount || 0) / herdStats.femalesCount) * 100)}%` }}
                    className="bg-[#00F59B] h-full"
                    title={`Milking: ${herdStats?.milkingCount || 0}`}
                  />
                  <div
                    style={{ width: `${Math.round(((herdStats?.pregnantCount || 0) / herdStats.femalesCount) * 100)}%` }}
                    className="bg-[#E9A23B] h-full"
                    title={`Pregnant: ${herdStats?.pregnantCount || 0}`}
                  />
                  <div
                    style={{ width: `${Math.round(((herdStats?.dryCount || 0) / herdStats.femalesCount) * 100)}%` }}
                    className="bg-white/30 h-full"
                    title={`Dry: ${herdStats?.dryCount || 0}`}
                  />
                </div>
                <div className="flex items-center gap-2 text-[8.5px] font-bold shrink-0">
                  <span className="text-[#00F59B]">● {Math.round(((herdStats?.milkingCount || 0) / herdStats.femalesCount) * 100)}% Milking</span>
                  <span className="text-[#E9A23B]">● {Math.round(((herdStats?.pregnantCount || 0) / herdStats.femalesCount) * 100)}% Pregnant</span>
                  <span className="text-white/40">● {Math.round(((herdStats?.dryCount || 0) / herdStats.femalesCount) * 100)}% Dry</span>
                </div>
              </div>
            )}
          </div>
        </div>


        {/* ── Live Stock (Current Inventory) Widget (1 col, Reference A Style) ── */}
        <div className="bg-white p-4 rounded-[18px] border border-[#E7ECE8] shadow-xs flex flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E7ECE8] pb-2 shrink-0">
            <div>
              <h3 className="font-extrabold text-xs text-[#202923] flex items-center gap-1.5">
                <Package className="w-4 h-4 text-[#124B38]" />
                <span>Live Stock Inventory</span>
              </h3>
              <p className="text-[10px] text-[#77827B]">Current on-hand feed &amp; supplies</p>
            </div>
            <button
              onClick={() => onNavigate('inventory')}
              className="text-[11px] font-bold text-[#124B38] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Manage</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1 py-1.5 text-xs">
            {inventoryItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#77827B]">
                No inventory stock recorded yet.
              </div>
            ) : (
              inventoryItems.map(item => (
                <div
                  key={item.id}
                  onClick={() => onNavigate('inventory')}
                  className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                    item.isLowStock
                      ? 'bg-[#FDF2F2] border-[#F9D2D2] hover:bg-[#FBE8E8]'
                      : 'bg-[#F5F7F6] border-[#E7ECE8] hover:bg-white hover:border-[#124B38]/30 shadow-2xs'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <span className="font-extrabold text-[#202923] truncate block text-xs">
                      {item.name}
                    </span>
                    <span className="text-[10px] text-[#77827B] font-semibold">
                      {item.category}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-black text-[#202923] text-xs">
                      {item.currentStock}{' '}
                      <span className="text-[10.5px] font-bold text-[#124B38]">
                        {item.unit === 'MAUND' ? 'Mann' : item.unit}
                      </span>
                    </div>
                    {item.isLowStock ? (
                      <span className="text-[9px] font-extrabold px-1.5 py-0.2 bg-[#F9D2D2] text-[#DC5362] rounded-full inline-block mt-0.5">
                        LOW STOCK
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold text-[#16A36A]">IN STOCK</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════
          EXPENSES & CASH OUT QUICK MODAL (Reference B Style)
      ══════════════════════════════════════════════════════════ */}
      <Modal
        title="Record Farm Expense & Cash Out"
        subtitle="Log instant farm outlay and automatically record to expense ledger"
        isOpen={showExpenseModal}
        onClose={() => setShowExpenseModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowExpenseModal(false)}
              className="btn-secondary-base"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveExpense}
              className="btn-primary-base"
            >
              Record Cash Out
            </button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#202923] font-bold mb-1">Expense Category *</label>
              <select
                value={expenseForm.category}
                onChange={e => setExpenseForm({ ...expenseForm, category: e.target.value })}
                className="form-input-base font-bold bg-white"
              >
                <option value="FEED">Feed / Wanda / Silage</option>
                <option value="MEDICINE">Medicine &amp; Vet</option>
                <option value="LABOR">Labor &amp; Staff Wages</option>
                <option value="MAINTENANCE">Equipment Maintenance</option>
                <option value="UTILITIES">Electricity &amp; Water</option>
                <option value="FUEL">Fuel / Diesel</option>
                <option value="OTHER">Other Operational Cost</option>
              </select>
            </div>
            <div>
              <label className="block text-[#202923] font-bold mb-1">Amount (Rs.) *</label>
              <input
                type="number"
                step="1"
                min="0"
                placeholder="e.g. 15000"
                value={expenseForm.amount}
                onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                className="form-input-base font-bold text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#77827B] font-semibold mb-1">Date *</label>
              <input
                type="date"
                value={expenseForm.date}
                onChange={e => setExpenseForm({ ...expenseForm, date: e.target.value })}
                className="form-input-base"
              />
            </div>
            <div>
              <label className="block text-[#77827B] font-semibold mb-1">Paid To / Recipient</label>
              <input
                type="text"
                placeholder="e.g. Wanda Supplier, Electrician"
                value={expenseForm.paidTo}
                onChange={e => setExpenseForm({ ...expenseForm, paidTo: e.target.value })}
                className="form-input-base"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#77827B] font-semibold mb-1">Notes / Description</label>
            <textarea
              rows={2}
              placeholder="Expense justification or invoice reference..."
              value={expenseForm.notes}
              onChange={e => setExpenseForm({ ...expenseForm, notes: e.target.value })}
              className="form-input-base"
            />
          </div>
        </div>
      </Modal>

      {/* ══════════════════════════════════════════════════════════
          ONE-CLICK DIRECT PRINT REPORTS SELECTOR MODAL
      ══════════════════════════════════════════════════════════ */}
      <Modal
        title="Direct Print Farm Reports"
        subtitle="Certified executive statements with instant native print (zero screen latency)"
        isOpen={showReportsModal}
        onClose={() => setShowReportsModal(false)}
        maxWidth="lg"
      >
        <div className="space-y-3.5">
          {/* Custom Date Range Picker Container */}
          <div className="bg-[#F5F7F6] p-3 rounded-[16px] border border-[#E7ECE8]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-black uppercase text-[#124B38] tracking-wider flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Report Evaluation Period</span>
              </span>
              <span className="text-[10px] text-[#77827B]">
                Scope: <strong className="text-[#202923]">{reportFromDate}</strong> to <strong className="text-[#202923]">{reportToDate}</strong>
              </span>
            </div>

            {/* Quick Preset Buttons */}
            <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
              {[
                { id: '30d', label: 'Last 30 Days' },
                { id: 'this_month', label: 'This Month' },
                { id: 'last_month', label: 'Last Month' },
                { id: '90d', label: 'Last 90 Days' },
                { id: 'custom', label: 'Custom Range' },
              ].map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleApplyReportPreset(p.id as any)}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition-all ${
                    reportPreset === p.id
                      ? 'bg-[#124B38] text-white shadow-2xs'
                      : 'bg-white text-[#77827B] border border-[#E7ECE8] hover:text-[#202923] hover:border-[#124B38]/30'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Date Pickers */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-[#77827B] uppercase mb-1">
                  From Date (Beginning)
                </label>
                <input
                  type="date"
                  value={reportFromDate}
                  onChange={e => {
                    setReportFromDate(e.target.value);
                    setReportPreset('custom');
                  }}
                  className="w-full bg-white border border-[#E7ECE8] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#202923] focus:border-[#124B38] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#77827B] uppercase mb-1">
                  To Date (Ending)
                </label>
                <input
                  type="date"
                  value={reportToDate}
                  onChange={e => {
                    setReportToDate(e.target.value);
                    setReportPreset('custom');
                  }}
                  className="w-full bg-white border border-[#E7ECE8] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#202923] focus:border-[#124B38] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
            <button
              onClick={() => handleDirectPrint('financial')}
              disabled={Boolean(printingReport)}
              className="p-3.5 bg-white hover:bg-[#F1FAF5] hover:border-[#124B38]/40 border border-[#E7ECE8] rounded-[16px] text-left transition-all duration-150 flex items-start gap-3 cursor-pointer group disabled:opacity-50 shadow-2xs"
            >
              <div className="p-2.5 bg-[#F1FAF5] text-[#124B38] rounded-xl group-hover:bg-[#DDF5E9] transition-colors shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-xs text-[#202923] group-hover:text-[#124B38] transition-colors">
                  Financial Report
                </div>
                <div className="text-[11px] text-[#77827B] mt-0.5 leading-snug">
                  Executive P&amp;L, Milk Produced vs Sold, Feed and Unit Economics
                </div>
              </div>
            </button>

            <button
              onClick={() => handleDirectPrint('herd')}
              disabled={Boolean(printingReport)}
              className="p-3.5 bg-white hover:bg-[#F1FAF5] hover:border-[#124B38]/40 border border-[#E7ECE8] rounded-[16px] text-left transition-all duration-150 flex items-start gap-3 cursor-pointer group disabled:opacity-50 shadow-2xs"
            >
              <div className="p-2.5 bg-[#EBF3FC] text-[#4686D9] rounded-xl group-hover:bg-[#D6E7FC] transition-colors shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-xs text-[#202923] group-hover:text-[#124B38] transition-colors">
                  Herd Report
                </div>
                <div className="text-[11px] text-[#77827B] mt-0.5 leading-snug">
                  Live census, milking/pregnant/dry breakdown, stages &amp; roster
                </div>
              </div>
            </button>

            <button
              onClick={() => handleDirectPrint('audit')}
              disabled={Boolean(printingReport)}
              className="p-3.5 bg-white hover:bg-[#F1FAF5] hover:border-[#124B38]/40 border border-[#E7ECE8] rounded-[16px] text-left transition-all duration-150 flex items-start gap-3 cursor-pointer group disabled:opacity-50 shadow-2xs"
            >
              <div className="p-2.5 bg-[#F5F0FA] text-[#7C3AED] rounded-xl group-hover:bg-[#EBDFF8] transition-colors shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-xs text-[#202923] group-hover:text-[#124B38] transition-colors">
                  Farm Audit Report
                </div>
                <div className="text-[11px] text-[#77827B] mt-0.5 leading-snug">
                  Strict 1-page A4 certified audit: Herd, Milk, Cashflow &amp; Calvings
                </div>
              </div>
            </button>

            <button
              onClick={() => handleDirectPrint('allcows')}
              disabled={Boolean(printingReport)}
              className="p-3.5 bg-white hover:bg-[#F1FAF5] hover:border-[#124B38]/40 border border-[#E7ECE8] rounded-[16px] text-left transition-all duration-150 flex items-start gap-3 cursor-pointer group disabled:opacity-50 shadow-2xs"
            >
              <div className="p-2.5 bg-[#FFF8ED] text-[#E9A23B] rounded-xl group-hover:bg-[#FDECCE] transition-colors shrink-0">
                <Printer className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-xs text-[#202923] group-hover:text-[#124B38] transition-colors">
                  All Cows Report
                </div>
                <div className="text-[11px] text-[#77827B] mt-0.5 leading-snug">
                  Landscape A4 high-density master table of all cows &amp; expected calvings
                </div>
              </div>
            </button>
          </div>

          {printingReport && (
            <div className="p-3 bg-[#F1FAF5] border border-[#DDF5E9] text-[#124B38] text-xs font-bold rounded-xl text-center animate-pulse">
              Generating {printingReport} and opening native print dialog...
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
