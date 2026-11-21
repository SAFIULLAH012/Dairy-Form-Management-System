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
  Plus,
} from 'lucide-react';

interface DashboardPageProps {
  onNavigate: (tab: NavItem) => void;
  onOpenQuickAdd: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const [dateRange, setDateRange] = useState<'today' | 'yesterday' | '7d' | '30d' | '90d'>('30d');
  const [loading, setLoading] = useState(true);
  const [herdStats, setHerdStats] = useState<any>(null);
  const [financialStats, setFinancialStats] = useState<any>(null);
  const [openHealthCases, setOpenHealthCases] = useState<number>(0);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);

  // Expense Quick Modal
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    category: 'FEED',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    paidTo: '',
    notes: '',
  });

  // Reports Category Selector Modal
  const [showReportsModal, setShowReportsModal] = useState(false);
  const [printingReport, setPrintingReport] = useState<string | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);

  function getDateBounds() {
    const end = todayStr;
    const d = new Date();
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
  }, [dateRange]);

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
      if (type === 'financial') await DirectReportPrinter.printFinancialReport();
      else if (type === 'herd') await DirectReportPrinter.printHerdReport();
      else if (type === 'audit') await DirectReportPrinter.printFarmAuditReport();
      else if (type === 'allcows') await DirectReportPrinter.printAllCowsReport();
      setShowReportsModal(false);
    } catch (err: any) {
      alert('Direct print failed: ' + (err.message || err));
    } finally {
      setPrintingReport(null);
    }
  };

  return (
    <div className="h-full flex flex-col justify-between overflow-hidden gap-2.5 animate-in fade-in duration-150">
      {/* ── Top Bar: Date Filter + Quick Action Buttons ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-stone-200 shadow-xs shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-stone-600 font-bold">
            <Calendar className="w-4 h-4 text-emerald-700" />
            <span>Period:</span>
          </div>
          <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-lg border border-stone-200 text-xs">
            {[
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: '90d', label: '90 Days' },
            ].map(r => (
              <button
                key={r.id}
                onClick={() => setDateRange(r.id as any)}
                className={`px-2 py-0.5 rounded-md font-semibold text-[11px] transition-colors cursor-pointer ${
                  dateRange === r.id
                    ? 'bg-white text-stone-900 shadow-xs font-bold'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowExpenseModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-stone-800 bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5 text-amber-700" />
            <span>Expenses &amp; Cash Out</span>
          </button>
          <button
            onClick={() => setShowReportsModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Reports</span>
          </button>
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <div className="bg-white p-3 rounded-xl border border-stone-200 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-stone-500 mb-0.5">
            <span className="font-semibold">Milk Production</span>
            <Milk className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-black text-stone-900">
            {financialStats?.kpis?.totalMilkLitres ?? 0}{' '}
            <span className="text-xs font-semibold text-stone-500">L</span>
          </div>
          <div className="text-[10px] text-stone-500 truncate">
            Delivered: {financialStats?.kpis?.totalMilkDeliveredLitres ?? 0} L
          </div>
        </div>

        <div className="bg-white p-3 rounded-xl border border-stone-200 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-stone-500 mb-0.5">
            <span className="font-semibold">Milk Sales (Cash)</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-black text-stone-900">
            Rs. {Number(financialStats?.kpis?.totalMilkSales || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-stone-500 truncate">
            Cash collected: Rs. {Number(financialStats?.kpis?.totalCashReceived || 0).toLocaleString()}
          </div>
        </div>

        <div className="bg-white p-3 rounded-xl border border-stone-200 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-stone-500 mb-0.5">
            <span className="font-semibold">Feed &amp; Expenses</span>
            <Wheat className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-black text-stone-900">
            Rs. {Number(financialStats?.kpis?.totalCosts || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-stone-500 truncate">
            Feed: Rs. {Number(financialStats?.kpis?.totalFeedCost || 0).toLocaleString()}
          </div>
        </div>

        <div className="bg-white p-3 rounded-xl border border-stone-200 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-stone-500 mb-0.5">
            <span className="font-semibold">Net Cash Margin</span>
            <Activity className="w-4 h-4 text-blue-600" />
          </div>
          <div
            className={`text-xl font-black ${
              (financialStats?.kpis?.netProfitOrLoss ?? 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            Rs. {Number(financialStats?.kpis?.netProfitOrLoss || 0).toLocaleString()}
          </div>
          <div className="text-[10px] text-stone-500 truncate">Gross Revenue − Outlays</div>
        </div>
      </div>

      {/* ── Middle Section: Herd Lifecycle + Live Stock Inventory Widget ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 flex-1 min-h-0 overflow-hidden">
        {/* Herd Summary (2 cols) */}
        <div className="bg-white p-3 rounded-xl border border-stone-200 shadow-xs lg:col-span-2 flex flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between border-b border-stone-100 pb-1.5 shrink-0">
            <h3 className="font-bold text-xs text-stone-900 flex items-center gap-1.5">
              <span>🐄 Herd Census &amp; Livestock Dynamics</span>
            </h3>
            <button
              onClick={() => onNavigate('cowprofiles')}
              className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
            >
              All Cows View
            </button>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs pt-1.5 shrink-0">
            <div className="p-2 bg-stone-50 rounded-lg border border-stone-100">
              <div className="text-[9px] text-stone-500 font-semibold uppercase">Females</div>
              <div className="text-base font-black text-stone-900 mt-0.5">
                {herdStats?.femalesCount ?? 0}
              </div>
            </div>
            <div className="p-2 bg-emerald-50 rounded-lg border border-emerald-100">
              <div className="text-[9px] text-emerald-800 font-semibold uppercase">Milking</div>
              <div className="text-base font-black text-emerald-900 mt-0.5">
                {herdStats?.milkingCount ?? 0}
              </div>
            </div>
            <div className="p-2 bg-amber-50 rounded-lg border border-amber-100">
              <div className="text-[9px] text-amber-800 font-semibold uppercase">Pregnant</div>
              <div className="text-base font-black text-amber-900 mt-0.5">
                {herdStats?.pregnantCount ?? 0}
              </div>
            </div>
            <div className="p-2 bg-blue-50 rounded-lg border border-blue-100">
              <div className="text-[9px] text-blue-800 font-semibold uppercase">Dry</div>
              <div className="text-base font-black text-blue-900 mt-0.5">
                {herdStats?.dryCount ?? 0}
              </div>
            </div>
            <div className="p-2 bg-purple-50 rounded-lg border border-purple-100">
              <div className="text-[9px] text-purple-800 font-semibold uppercase">Young Stock</div>
              <div className="text-base font-black text-purple-900 mt-0.5">
                {(herdStats?.heifersCount ?? 0) + (herdStats?.calvesCount ?? 0)}
              </div>
            </div>
            <div className="p-2 bg-rose-50 rounded-lg border border-rose-100">
              <div className="text-[9px] text-rose-800 font-semibold uppercase">Sick Cases</div>
              <div className="text-base font-black text-rose-900 mt-0.5">{openHealthCases}</div>
            </div>
          </div>

          {/* Compact Milk Trend SVG */}
          <div className="pt-2 flex-1 min-h-0 flex flex-col justify-end">
            <div className="text-[10px] font-bold text-stone-500 uppercase tracking-wide mb-1 flex items-center justify-between">
              <span>Daily Milk Curve</span>
              <span className="font-mono">{financialStats?.dailyTrend?.length || 0} Days</span>
            </div>
            <div className="bg-stone-50 p-2 rounded-lg border border-stone-100 h-24 flex items-center justify-center">
              {financialStats?.dailyTrend?.length > 0 ? (
                <svg viewBox="0 0 650 90" className="w-full h-full overflow-visible">
                  <line x1="10" y1="80" x2="640" y2="80" stroke="#e5e7eb" strokeWidth="1" />
                  {(() => {
                    const trend = financialStats.dailyTrend;
                    const maxVal = Math.max(1, ...trend.map((t: any) => t.litres));
                    const points = trend.map((t: any, i: number) => {
                      const x = 15 + (i / Math.max(1, trend.length - 1)) * 620;
                      const y = 80 - (t.litres / maxVal) * 65;
                      return `${x},${y}`;
                    });
                    return (
                      <>
                        <polyline
                          fill="none"
                          stroke="#16734b"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={points.join(' ')}
                        />
                        {trend.map((t: any, i: number) => {
                          const x = 15 + (i / Math.max(1, trend.length - 1)) * 620;
                          const y = 80 - (t.litres / maxVal) * 65;
                          return (
                            <circle key={t.date} cx={x} cy={y} r="2.5" fill="#16734b">
                              <title>{`${t.date}: ${t.litres} L`}</title>
                            </circle>
                          );
                        })}
                      </>
                    );
                  })()}
                </svg>
              ) : (
                <span className="text-[11px] text-stone-400">No milk trends logged in this window</span>
              )}
            </div>
          </div>
        </div>

        {/* ── Live Stock (Current Inventory) Widget (1 col) ── */}
        <div className="bg-white p-3 rounded-xl border border-stone-200 shadow-xs flex flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between border-b border-stone-100 pb-1.5 shrink-0">
            <h3 className="font-bold text-xs text-stone-900 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-emerald-700" />
              <span>Live Stock (Current Inventory)</span>
            </h3>
            <button
              onClick={() => onNavigate('inventory')}
              className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5 py-1 text-xs">
            {inventoryItems.length === 0 ? (
              <div className="p-4 text-center text-xs text-stone-400">
                No inventory stock recorded yet.
              </div>
            ) : (
              inventoryItems.map(item => (
                <div
                  key={item.id}
                  onClick={() => onNavigate('inventory')}
                  className={`p-2 rounded-lg border flex items-center justify-between cursor-pointer transition-colors ${
                    item.isLowStock
                      ? 'bg-rose-50/70 border-rose-200 hover:bg-rose-100/70'
                      : 'bg-stone-50 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <span className="font-bold text-stone-900 truncate block text-xs">
                      {item.name}
                    </span>
                    <span className="text-[10px] text-stone-500 font-medium">
                      Category: {item.category}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-extrabold text-stone-900 text-xs">
                      {item.currentStock}{' '}
                      <span className="text-[11px] font-bold text-emerald-800">
                        {item.unit === 'MAUND' ? 'Mann' : item.unit}
                      </span>
                    </div>
                    {item.isLowStock ? (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 bg-rose-200 text-rose-800 rounded-full">
                        LOW
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold text-emerald-700">IN STOCK</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════
          EXPENSES & CASH OUT QUICK MODAL
      ══════════════════════════════════════════════════════════ */}
      <Modal
        title="Record Farm Expense & Cash Out"
        isOpen={showExpenseModal}
        onClose={() => setShowExpenseModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowExpenseModal(false)}
              className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveExpense}
              className="px-4 py-2 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg cursor-pointer"
            >
              Record Cash Out
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Expense Category *</label>
              <select
                value={expenseForm.category}
                onChange={e => setExpenseForm({ ...expenseForm, category: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-300 rounded-lg bg-white font-bold"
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
              <label className="block text-stone-700 font-bold mb-1">Amount (Rs.) *</label>
              <input
                type="number"
                step="1"
                min="0"
                placeholder="e.g. 15000"
                value={expenseForm.amount}
                onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-300 rounded-lg font-bold text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Date *</label>
              <input
                type="date"
                value={expenseForm.date}
                onChange={e => setExpenseForm({ ...expenseForm, date: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Paid To / Recipient</label>
              <input
                type="text"
                placeholder="e.g. Wanda Supplier, Electrician"
                value={expenseForm.paidTo}
                onChange={e => setExpenseForm({ ...expenseForm, paidTo: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-stone-600 font-semibold mb-1">Notes / Description</label>
            <textarea
              rows={2}
              placeholder="Expense justification or invoice reference..."
              value={expenseForm.notes}
              onChange={e => setExpenseForm({ ...expenseForm, notes: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-300 rounded-lg"
            />
          </div>
        </div>
      </Modal>

      {/* ══════════════════════════════════════════════════════════
          ONE-CLICK DIRECT PRINT REPORTS SELECTOR MODAL
      ══════════════════════════════════════════════════════════ */}
      <Modal
        title="🖨️ Direct Print Farm Reports"
        isOpen={showReportsModal}
        onClose={() => setShowReportsModal(false)}
        maxWidth="md"
      >
        <div className="space-y-3">
          <p className="text-xs text-stone-500">
            Click any report to immediately fetch the latest data and trigger the browser's native print / PDF dialog with zero on-screen preview.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              onClick={() => handleDirectPrint('financial')}
              disabled={Boolean(printingReport)}
              className="p-3 bg-stone-50 hover:bg-emerald-50 hover:border-emerald-300 border border-stone-200 rounded-xl text-left transition-colors flex items-start gap-3 cursor-pointer group disabled:opacity-50"
            >
              <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg group-hover:bg-emerald-200">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-xs text-stone-900 group-hover:text-emerald-900">
                  Financial Report
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5">
                  Executive P&amp;L, Milk Produced vs Sold, Feed and Unit Economics
                </div>
              </div>
            </button>

            <button
              onClick={() => handleDirectPrint('herd')}
              disabled={Boolean(printingReport)}
              className="p-3 bg-stone-50 hover:bg-emerald-50 hover:border-emerald-300 border border-stone-200 rounded-xl text-left transition-colors flex items-start gap-3 cursor-pointer group disabled:opacity-50"
            >
              <div className="p-2 bg-blue-100 text-blue-800 rounded-lg group-hover:bg-blue-200">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-xs text-stone-900 group-hover:text-emerald-900">
                  Herd Report
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5">
                  Live census, milking/pregnant/dry breakdown, stages &amp; roster
                </div>
              </div>
            </button>

            <button
              onClick={() => handleDirectPrint('audit')}
              disabled={Boolean(printingReport)}
              className="p-3 bg-stone-50 hover:bg-emerald-50 hover:border-emerald-300 border border-stone-200 rounded-xl text-left transition-colors flex items-start gap-3 cursor-pointer group disabled:opacity-50"
            >
              <div className="p-2 bg-purple-100 text-purple-800 rounded-lg group-hover:bg-purple-200">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-xs text-stone-900 group-hover:text-emerald-900">
                  Farm Audit Report
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5">
                  Strict 1-page A4 certified audit: Herd, Milk, Cashflow &amp; Calvings
                </div>
              </div>
            </button>

            <button
              onClick={() => handleDirectPrint('allcows')}
              disabled={Boolean(printingReport)}
              className="p-3 bg-stone-50 hover:bg-emerald-50 hover:border-emerald-300 border border-stone-200 rounded-xl text-left transition-colors flex items-start gap-3 cursor-pointer group disabled:opacity-50"
            >
              <div className="p-2 bg-amber-100 text-amber-800 rounded-lg group-hover:bg-amber-200">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-xs text-stone-900 group-hover:text-emerald-900">
                  All Cows Report
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5">
                  Landscape A4 high-density master table of all cows &amp; expected calvings
                </div>
              </div>
            </button>
          </div>

          {printingReport && (
            <div className="p-2 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-lg text-center animate-pulse">
              Generating {printingReport} and opening native print dialog...
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
