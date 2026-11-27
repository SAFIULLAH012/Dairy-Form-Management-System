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
  Sparkles,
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

  const handleDirectPrint = async (type: 'financial' | 'herd' | 'audit' | 'allcows' | 'inventory' | 'breeding') => {
    setPrintingReport(type);
    try {
      if (type === 'financial') await DirectReportPrinter.printFinancialReport(reportFromDate, reportToDate);
      else if (type === 'herd') await DirectReportPrinter.printHerdReport(reportFromDate, reportToDate);
      else if (type === 'audit') await DirectReportPrinter.printFarmAuditReport(reportFromDate, reportToDate);
      else if (type === 'allcows') await DirectReportPrinter.printAllCowsReport(reportFromDate, reportToDate);
      else if (type === 'inventory') await DirectReportPrinter.printInventoryReport(reportFromDate, reportToDate);
      else if (type === 'breeding') await DirectReportPrinter.printBreedingReport(reportFromDate, reportToDate);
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
        {/* Herd Census & Analytics (2 cols) */}
        <div className="bg-white p-3 lg:p-3.5 rounded-[16px] border border-[#E7ECE8] shadow-xs lg:col-span-2 flex flex-col min-h-0 overflow-hidden">
          {/* ── 1. Daily Milk Collection Curve (Elevated to Upper Position) ── */}
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex items-center justify-between border-b border-[#E7ECE8] pb-1.5 shrink-0">
              <div className="flex items-center gap-1.5">
                <div className="w-6 h-6 rounded-lg bg-[#F1FAF5] text-[#124B38] flex items-center justify-center">
                  <Activity className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-[11px] text-[#202923] flex items-center gap-1">
                    <span>Daily Milk Collection Curve</span>
                  </h3>
                  <p className="text-[9px] text-[#77827B]">
                    Dynamic milk yield trajectory with interactive day inspection
                  </p>
                </div>
              </div>

              {/* Chart Meta Badges */}
              <div className="flex items-center gap-1.5 text-[10px]">
                {financialStats?.dailyTrend?.length > 0 && (
                  <>
                    <span className="px-2 py-0.5 rounded-md bg-[#F5F7F6] text-[#202923] font-bold border border-[#E7ECE8]">
                      Avg: <strong className="text-[#124B38]">{(financialStats.dailyTrend.reduce((s: number, t: any) => s + (t.litres || 0), 0) / Math.max(1, financialStats.dailyTrend.length)).toFixed(1)} L/d</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F1FAF5] text-[#124B38] font-bold border border-[#DDF5E9]">
                      {financialStats.dailyTrend.length} Days
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Interactive SVG Curve Container (flex-1 min-h-0 fits dynamically without scrolling) */}
            <div className="relative pt-1 pb-1 flex-1 min-h-0 flex items-center justify-center overflow-hidden">
              {financialStats?.dailyTrend?.length > 0 ? (
                (() => {
                  const trend = financialStats.dailyTrend;
                  const maxVal = Math.max(1, ...trend.map((t: any) => t.litres || 0));
                  const W = 680;
                  const H = 95;
                  const baselineY = 78;
                  const topY = 16;
                  const hRange = baselineY - topY;

                  const points = trend.map((t: any, i: number) => {
                    const x = 20 + (i / Math.max(1, trend.length - 1)) * (W - 40);
                    const y = baselineY - ((t.litres || 0) / maxVal) * hRange;
                    return { ...t, x, y, index: i };
                  });

                  const polylinePoints = points.map((p: any) => `${p.x},${p.y}`).join(' ');
                  const areaPoints = `${points[0].x},${baselineY} ` + polylinePoints + ` ${points[points.length - 1].x},${baselineY}`;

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
                            if (dist < minDist) {
                              minDist = dist;
                              closest = points[i];
                            }
                          }
                          setHoveredPoint(closest);
                        }}
                        onMouseLeave={() => setHoveredPoint(null)}
                      >
                        <defs>
                          <linearGradient id="milkCurveGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#124B38" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="#124B38" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>

                        {/* Baseline Grid Line */}
                        <line x1="12" y1={baselineY} x2={W - 12} y2={baselineY} stroke="#E7ECE8" strokeWidth="1" />

                        {/* Area Fill */}
                        <polygon points={areaPoints} fill="url(#milkCurveGrad)" />

                        {/* Histogram Guides & Column Bars under dots */}
                        {points.map((p: any) => {
                          const isH = hoveredPoint?.index === p.index;
                          return (
                            <g key={p.date}>
                              {/* Histogram vertical stem line */}
                              <line
                                x1={p.x}
                                y1={baselineY}
                                x2={p.x}
                                y2={p.y}
                                stroke={isH ? '#124B38' : '#E2E8F0'}
                                strokeWidth={isH ? '2' : '1'}
                                strokeDasharray={isH ? 'none' : '2 2'}
                              />
                              {/* Histogram bar */}
                              <rect
                                x={p.x - 2}
                                y={p.y}
                                width={4}
                                height={baselineY - p.y}
                                rx={1.5}
                                fill={isH ? 'rgba(18, 75, 56, 0.35)' : 'rgba(18, 75, 56, 0.06)'}
                              />
                            </g>
                          );
                        })}

                        {/* Main Continuous Curve */}
                        <polyline
                          fill="none"
                          stroke="#124B38"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={polylinePoints}
                        />

                        {/* Dots on Curve (Yellow / Amber Dots) */}
                        {points.map((p: any) => {
                          const isH = hoveredPoint?.index === p.index;
                          return (
                            <circle
                              key={p.date}
                              cx={p.x}
                              cy={p.y}
                              r={isH ? 4.5 : 2.5}
                              fill={isH ? '#F59E0B' : '#EAB308'}
                              stroke="#FFFFFF"
                              strokeWidth={isH ? 2 : 1}
                              className="transition-all duration-100"
                            />
                          );
                        })}

                        {/* Moving Arrow Marker over Active Dot */}
                        {hoveredPoint && (
                          <g className="transition-all duration-100 ease-out pointer-events-none">
                            {/* Downward pointing triangle/arrow above the dot */}
                            <polygon
                              points={`${hoveredPoint.x},${hoveredPoint.y - 5} ${hoveredPoint.x - 4},${hoveredPoint.y - 11} ${hoveredPoint.x + 4},${hoveredPoint.y - 11}`}
                              fill="#EAB308"
                            />
                            {/* Target highlight ring */}
                            <circle
                              cx={hoveredPoint.x}
                              cy={hoveredPoint.y}
                              r="6"
                              fill="none"
                              stroke="#EAB308"
                              strokeWidth="1.5"
                              opacity="0.8"
                            />
                          </g>
                        )}
                      </svg>

                      {/* Floating Tooltip Pill Above The Moving Arrow */}
                      {hoveredPoint && (
                        <div
                          className="absolute pointer-events-none transition-all duration-100 ease-out z-30"
                          style={{
                            left: `${(hoveredPoint.x / W) * 100}%`,
                            top: `${(hoveredPoint.y / H) * 100}%`,
                            transform: 'translate(-50%, -130%)',
                          }}
                        >
                          <div className="bg-[#0C382B] text-white px-2.5 py-1 rounded-xl shadow-xl border border-[#1A7254] text-center whitespace-nowrap">
                            <div className="text-[9px] font-bold text-[#A7F3D0] tracking-wide flex items-center justify-center gap-1">
                              <Calendar className="w-2.5 h-2.5" />
                              <span>{hoveredPoint.date}</span>
                            </div>
                            <div className="text-[11px] font-black tracking-tight text-white mt-0.5">
                              {Number(hoveredPoint.litres || 0).toLocaleString()} <span className="text-[9px] font-bold text-[#DDF5E9]">Litres</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : (
                <div className="p-3 text-center text-xs text-[#77827B]">
                  No daily milk data recorded in this period.
                </div>
              )}
            </div>
          </div>

          {/* ── 2. Herd Census & Livestock Dynamics (Tight, Balanced, Zero Overflow) ── */}
          <div className="border-t border-[#E7ECE8] pt-2 shrink-0">
            <div className="flex items-center justify-between pb-1">
              <div>
                <h4 className="font-extrabold text-[10.5px] text-[#202923] flex items-center gap-1">
                  <span>Herd Census &amp; Livestock Dynamics</span>
                </h4>
                <p className="text-[9px] text-[#77827B]">
                  Active Herd: <strong>{herdStats?.femalesCount ?? 0} Adult Females</strong> • Stage Breakdown
                </p>
              </div>
              <button
                onClick={() => onNavigate('cowprofiles')}
                className="text-[10.5px] font-bold text-[#124B38] hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <span>View Roster</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            {/* Herd Census Pills Grid (Compact) */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center text-xs">
              <div className="p-1.5 bg-[#F5F7F6] rounded-xl border border-[#E7ECE8]">
                <div className="text-[8px] text-[#77827B] font-bold uppercase tracking-wider">Females</div>
                <div className="text-sm lg:text-base font-black text-[#202923] mt-0.5">
                  {herdStats?.femalesCount ?? 0}
                </div>
              </div>
              <div className="p-1.5 bg-[#F1FAF5] rounded-xl border border-[#DDF5E9]">
                <div className="text-[8px] text-[#124B38] font-bold uppercase tracking-wider">Milking</div>
                <div className="text-sm lg:text-base font-black text-[#124B38] mt-0.5">
                  {herdStats?.milkingCount ?? 0}
                </div>
              </div>
              <div className="p-1.5 bg-[#FFF8ED] rounded-xl border border-[#FBE3B5]">
                <div className="text-[8px] text-[#E9A23B] font-bold uppercase tracking-wider">Pregnant</div>
                <div className="text-sm lg:text-base font-black text-[#E9A23B] mt-0.5">
                  {herdStats?.pregnantCount ?? 0}
                </div>
              </div>
              <div className="p-1.5 bg-[#F5F7F6] rounded-xl border border-[#E7ECE8]">
                <div className="text-[8px] text-[#77827B] font-bold uppercase tracking-wider">Dry Cows</div>
                <div className="text-sm lg:text-base font-black text-[#202923] mt-0.5">
                  {herdStats?.dryCount ?? 0}
                </div>
              </div>
              <div className="p-1.5 bg-[#F5F0FA] rounded-xl border border-[#E7D6F5]">
                <div className="text-[8px] text-[#7C3AED] font-bold uppercase tracking-wider">Young Stock</div>
                <div className="text-sm lg:text-base font-black text-[#7C3AED] mt-0.5">
                  {(herdStats?.heifersCount ?? 0) + (herdStats?.calvesCount ?? 0)}
                </div>
              </div>
              <div className="p-1.5 bg-[#FDF2F2] rounded-xl border border-[#F9D2D2]">
                <div className="text-[8px] text-[#DC5362] font-bold uppercase tracking-wider">Sick Cases</div>
                <div className="text-sm lg:text-base font-black text-[#DC5362] mt-0.5">{openHealthCases}</div>
              </div>
            </div>

            {/* Biological Herd Stage Distribution Bar */}
            {herdStats?.femalesCount > 0 && (
              <div className="mt-1.5 pt-1 border-t border-[#E7ECE8]/60 flex items-center gap-2">
                <span className="text-[8.5px] font-bold text-[#77827B] uppercase shrink-0">Split:</span>
                <div className="flex-1 h-1.5 rounded-full bg-[#E7ECE8] overflow-hidden flex">
                  <div
                    style={{ width: `${Math.round(((herdStats?.milkingCount || 0) / herdStats.femalesCount) * 100)}%` }}
                    className="bg-[#124B38] h-full"
                    title={`Milking: ${herdStats?.milkingCount || 0}`}
                  />
                  <div
                    style={{ width: `${Math.round(((herdStats?.pregnantCount || 0) / herdStats.femalesCount) * 100)}%` }}
                    className="bg-[#E9A23B] h-full"
                    title={`Pregnant: ${herdStats?.pregnantCount || 0}`}
                  />
                  <div
                    style={{ width: `${Math.round(((herdStats?.dryCount || 0) / herdStats.femalesCount) * 100)}%` }}
                    className="bg-[#77827B] h-full"
                    title={`Dry: ${herdStats?.dryCount || 0}`}
                  />
                </div>
                <div className="flex items-center gap-2 text-[8.5px] font-bold shrink-0">
                  <span className="text-[#124B38]">● {Math.round(((herdStats?.milkingCount || 0) / herdStats.femalesCount) * 100)}% Milking</span>
                  <span className="text-[#E9A23B]">● {Math.round(((herdStats?.pregnantCount || 0) / herdStats.femalesCount) * 100)}% Pregnant</span>
                  <span className="text-[#77827B]">● {Math.round(((herdStats?.dryCount || 0) / herdStats.femalesCount) * 100)}% Dry</span>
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

            <button
              onClick={() => handleDirectPrint('inventory')}
              disabled={Boolean(printingReport)}
              className="p-3.5 bg-white hover:bg-[#F1FAF5] hover:border-[#124B38]/40 border border-[#E7ECE8] rounded-[16px] text-left transition-all duration-150 flex items-start gap-3 cursor-pointer group disabled:opacity-50 shadow-2xs"
            >
              <div className="p-2.5 bg-[#F0F5FF] text-[#4686D9] rounded-xl group-hover:bg-[#D6E7FC] transition-colors shrink-0">
                <Package className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-xs text-[#202923] group-hover:text-[#124B38] transition-colors">
                  Stock &amp; Feed Inventory Report
                </div>
                <div className="text-[11px] text-[#77827B] mt-0.5 leading-snug">
                  Detailed on-hand stock, valuation, WAC rates &amp; reorder levels
                </div>
              </div>
            </button>

            <button
              onClick={() => handleDirectPrint('breeding')}
              disabled={Boolean(printingReport)}
              className="p-3.5 bg-white hover:bg-[#F1FAF5] hover:border-[#124B38]/40 border border-[#E7ECE8] rounded-[16px] text-left transition-all duration-150 flex items-start gap-3 cursor-pointer group disabled:opacity-50 shadow-2xs"
            >
              <div className="p-2.5 bg-[#FAF5FF] text-[#9333EA] rounded-xl group-hover:bg-[#F3E8FF] transition-colors shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-xs text-[#202923] group-hover:text-[#124B38] transition-colors">
                  Breeding &amp; Pregnancy Audit
                </div>
                <div className="text-[11px] text-[#77827B] mt-0.5 leading-snug">
                  Confirmed pregnant, pending A.I., expected calving dates &amp; next heat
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
