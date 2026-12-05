import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { printCurrentPage } from '../domain/services/DirectReportPrinter.ts';
import { BarChart3, Calendar, Printer, Download, TrendingUp, AlertCircle } from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [toDate, setToDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [report, setReport] = useState<any | null>(null);
  const [herdStats, setHerdStats] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = async () => {
    try {
      setLoading(true);
      const [rep, hStats] = await Promise.all([
        api.getFinancialReport(fromDate, toDate),
        api.getHerdStatistics(),
      ]);
      setReport(rep);
      setHerdStats(hStats);
    } catch (err) {
      console.error('Error generating report:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [fromDate, toDate]);

  const handleExportCSV = () => {
    if (!report) return;
    const lines = [
      ['Metric', 'Value'],
      ['Reporting From', fromDate],
      ['Reporting To', toDate],
      ['Total Milk Produced (L)', report.kpis.totalMilkLitres],
      ['Total Milk Delivered/Sold (L)', report.kpis.totalMilkDeliveredLitres],
      ['Milk Discrepancy (Retained/Loss) (L)', report.reconciliation.discrepancy],
      ['Total Milk Sales Revenue (Rs.)', report.kpis.totalMilkSales],
      ['Total Cash Collected (Rs.)', report.kpis.totalCashReceived],
      ['Total Feed Costs (Rs.)', report.kpis.totalFeedCost],
      ['Total Other Expenses (Rs.)', report.kpis.totalExpenses],
      ['Total Operational Costs (Rs.)', report.kpis.totalCosts],
      ['Net Margin (Profit / Loss) (Rs.)', report.kpis.netProfitOrLoss],
      ['Cost Per Litre (Rs./L)', report.kpis.totalMilkLitres > 0 ? (report.kpis.totalCosts / report.kpis.totalMilkLitres).toFixed(2) : '0'],
      ['Revenue Per Litre (Rs./L)', report.kpis.totalMilkLitres > 0 ? (report.kpis.totalMilkSales / report.kpis.totalMilkLitres).toFixed(2) : '0'],
      ['Margin Per Litre (Rs./L)', report.kpis.totalMilkLitres > 0 ? ((report.kpis.totalMilkSales - report.kpis.totalCosts) / report.kpis.totalMilkLitres).toFixed(2) : '0'],
    ];

    const escapeCsv = (val: any) => {
      const s = String(val ?? '');
      if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const csvContent = '\uFEFF' + lines.map(row => row.map(escapeCsv).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `dairy_report_${fromDate}_to_${toDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Top action toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-stone-600 font-medium">
            <Calendar className="w-4 h-4 text-emerald-700" />
            <span>Date Range:</span>
          </div>
          <input
            type="date"
            value={fromDate}
            onChange={e => setFromDate(e.target.value)}
            className="text-xs px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-700 font-medium"
          />
          <span className="text-stone-400 text-xs">to</span>
          <input
            type="date"
            value={toDate}
            onChange={e => setToDate(e.target.value)}
            className="text-xs px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-700 font-medium"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => printCurrentPage('Farm Financial Report')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {report && (
        <div className="printable-sheet space-y-4">
          {/* Executive Print Header (Displays on Print) */}
          <div className="hidden print:block border-b-2 border-emerald-800 pb-4 mb-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-800 to-emerald-950 text-white font-black text-xl flex items-center justify-center">
                  BA
                </div>
                <div>
                  <h1 className="text-xl font-black text-emerald-950 tracking-tight uppercase">BA Dairy Farm</h1>
                  <p className="text-xs text-stone-600 font-medium">Boardroom Financial & Operational Performance Report</p>
                  <p className="text-[10px] text-stone-400">Audited Milk Volume, Production Yield, Sales Ledger & Feed Margin</p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-900 font-black text-[11px] rounded uppercase border border-emerald-300">
                  Certified Management Report
                </span>
                <div className="text-xs font-bold text-stone-800 mt-1">Period: {fromDate} → {toDate}</div>
                <div className="text-[10px] text-stone-400">Generated: {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
              </div>
            </div>
          </div>

          {/* Key Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs">
              <span className="text-xs text-stone-500 font-medium">Total Milk Produced</span>
              <div className="text-2xl font-black text-stone-900 mt-1">
                {report.kpis.totalMilkLitres} <span className="text-xs font-semibold">L</span>
              </div>
              <div className="text-[11px] text-stone-500 mt-1">
                Sold: {report.kpis.totalMilkDeliveredLitres} L ({report.reconciliation.percentageSold}%)
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs">
              <span className="text-xs text-stone-500 font-medium">Total Revenue</span>
              <div className="text-2xl font-black text-stone-900 mt-1">
                Rs. {report.kpis.totalIncome?.toLocaleString()}
              </div>
              <div className="text-[11px] text-emerald-700 font-semibold mt-1 flex flex-col gap-0.5">
                <span>Milk Sales: Rs. {report.kpis.totalMilkSales?.toLocaleString()}</span>
                <span>Animal Sales: Rs. {report.kpis.totalAnimalSalesRevenue?.toLocaleString()}</span>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs">
              <span className="text-xs text-stone-500 font-medium">Total Costs (Feed + Ops)</span>
              <div className="text-2xl font-black text-stone-900 mt-1">
                Rs. {report.kpis.totalCosts?.toLocaleString()}
              </div>
              <div className="text-[11px] text-stone-500 mt-1">
                Feed: Rs. {report.kpis.totalFeedCost?.toLocaleString()}
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs">
              <span className="text-xs text-stone-500 font-medium">Operating Margin</span>
              <div
                className={`text-2xl font-black mt-1 ${
                  report.kpis.netProfitOrLoss >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                Rs. {report.kpis.netProfitOrLoss?.toLocaleString()}
              </div>
              <div className="text-[11px] text-stone-500 mt-1">Revenue minus operating expenses</div>
            </div>
          </div>

          {/* Section 27: Milk to Sales Reconciliation */}
          <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-stone-100 pb-2">
              <h3 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-emerald-700" />
                <span>Milk Production vs Sales Reconciliation</span>
              </h3>
              <span className="text-xs font-semibold text-stone-500">
                Audit Rule: Never hide missing/retained milk
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-stone-50 rounded-lg border border-stone-200">
                <span className="text-stone-500 block">Total Produced on Farm</span>
                <b className="text-base text-stone-900">{report.kpis.totalMilkLitres} Litres</b>
              </div>
              <div className="p-3 bg-stone-50 rounded-lg border border-stone-200">
                <span className="text-stone-500 block">Delivered & Sold</span>
                <b className="text-base text-stone-900">
                  {report.kpis.totalMilkDeliveredLitres} Litres
                </b>
              </div>
              <div
                className={`p-3 rounded-lg border ${
                  report.reconciliation.discrepancy >= 0
                    ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <span className="block font-semibold">
                  {report.reconciliation.discrepancy >= 0
                    ? 'Discrepancy (Calf Milk / Farm Retained)'
                    : 'Discrepancy (Excess Sold Over Logged Production!)'}
                </span>
                <b className="text-base">
                  {report.reconciliation.discrepancy > 0 ? '+' : ''}
                  {report.reconciliation.discrepancy} Litres
                </b>
              </div>
            </div>
          </div>

          {/* Unit Economics (Cost & Margin per Litre) */}
          {report.kpis.totalMilkLitres > 0 && (() => {
            const milkL = report.kpis.totalMilkLitres;
            const costPerL = Number((report.kpis.totalCosts / milkL).toFixed(2));
            const feedCostPerL = Number((report.kpis.totalFeedCost / milkL).toFixed(2));
            const revPerL = Number((report.kpis.totalMilkSales / milkL).toFixed(2));
            const marginPerL = Number((revPerL - costPerL).toFixed(2));
            return (
              <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                  <h3 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-700" />
                    <span>Milk Production Unit Economics (Per Litre Cost & Margin)</span>
                  </h3>
                  <span className="text-xs text-stone-500 font-medium">Based on {milkL} Litres logged</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
                  <div className="p-3 bg-stone-50 rounded-lg border border-stone-100">
                    <span className="text-[10px] text-stone-500 uppercase font-bold">Feed Cost / L</span>
                    <div className="text-lg font-black text-amber-700 mt-0.5">Rs. {feedCostPerL}</div>
                  </div>
                  <div className="p-3 bg-stone-50 rounded-lg border border-stone-100">
                    <span className="text-[10px] text-stone-500 uppercase font-bold">Total Cost / L</span>
                    <div className="text-lg font-black text-stone-900 mt-0.5">Rs. {costPerL}</div>
                  </div>
                  <div className="p-3 bg-stone-50 rounded-lg border border-stone-100">
                    <span className="text-[10px] text-stone-500 uppercase font-bold">Average Sale / L</span>
                    <div className="text-lg font-black text-blue-700 mt-0.5">Rs. {revPerL}</div>
                  </div>
                  <div className={`p-3 rounded-lg border ${marginPerL >= 0 ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                    <span className="text-[10px] uppercase font-bold">Net Margin / L</span>
                    <div className="text-lg font-black mt-0.5">Rs. {marginPerL}</div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Expenses Breakdown */}
          <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs space-y-3">
            <h3 className="font-bold text-sm text-stone-900">Expenses Breakdown by Category</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {Object.entries(report.expensesByCategory || {}).map(([cat, amount]: any) => (
                <div key={cat} className="p-2.5 bg-stone-50 rounded-lg border border-stone-100">
                  <span className="text-[10px] text-stone-500 font-semibold uppercase">{cat}</span>
                  <div className="font-extrabold text-stone-900 mt-0.5">
                    Rs. {Number(amount).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sold Animals Section */}
          {report.soldAnimals && report.soldAnimals.length > 0 && (
            <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs space-y-3">
              <h3 className="font-bold text-sm text-stone-900">Animals Sold in Period</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-stone-700">
                  <thead className="bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200">
                    <tr>
                      <th className="p-2">Tag Number</th>
                      <th className="p-2">Breed</th>
                      <th className="p-2">Sale Date</th>
                      <th className="p-2">Buyer</th>
                      <th className="p-2 text-right">Sale Price (Rs.)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {report.soldAnimals.map((a: any) => (
                      <tr key={a.id} className="hover:bg-stone-50/70 transition-colors">
                        <td className="p-2 font-bold">{a.id}</td>
                        <td className="p-2">{a.breed}</td>
                        <td className="p-2">{a.saleDate}</td>
                        <td className="p-2">{a.buyer || '-'}</td>
                        <td className="p-2 text-right font-bold text-emerald-700">
                          {a.salePrice?.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Executive & Financial Certification Signatures */}
          <div className="pt-8 grid grid-cols-2 gap-8 text-center text-xs">
            <div className="signature-box pt-3 border-t border-stone-300">
              <div className="font-bold text-stone-900">Chief Accountant / Operations Lead</div>
              <div className="text-[10px] text-stone-400">Ledger Reconciled & Financials Verified</div>
            </div>
            <div className="signature-box pt-3 border-t border-stone-300">
              <div className="font-bold text-stone-900">Managing Director / Dairy Owner</div>
              <div className="text-[10px] text-stone-400">Executive Approval & Operational Review</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
