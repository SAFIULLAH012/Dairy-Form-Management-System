import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { DirectReportPrinter } from '../domain/services/DirectReportPrinter.ts';
import {
  Truck,
  Plus,
  Printer,
  Search,
  X,
  RotateCcw,
  CheckCircle2,
  Clock,
  TrendingUp,
  Droplet,
  Banknote,
  FileCheck2,
  Calendar,
} from 'lucide-react';

interface SalesPageProps {
  autoOpenNonce?: number;
}

export const SalesPage: React.FC<SalesPageProps> = ({ autoOpenNonce }) => {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [farmName, setFarmName] = useState('BA Dairy Farm');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Completed'>('All');
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Modals
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showClearanceModal, setShowClearanceModal] = useState(false);

  // New Milk Sale Form
  const [invoiceForm, setInvoiceForm] = useState({
    customerName: '',
    receiverName: '',
    date: new Date().toISOString().slice(0, 10),
    time: new Date().toTimeString().slice(0, 5),
    litres: '',
    fatPercent: '',
    snfPercent: '',
    ratePerL: '',
    paymentStatus: 'Pending' as 'Pending' | 'Completed',
    notes: '',
  });

  // Clearance / 7-Day Settlement Modal State
  const [clearanceCustomer, setClearanceCustomer] = useState<string>('ALL');
  const [clearanceRange, setClearanceRange] = useState<'all' | '6' | '7' | '8' | 'custom'>('7');
  const [selectedPendingIds, setSelectedPendingIds] = useState<Record<string, boolean>>({});
  const [clearanceRates, setClearanceRates] = useState<Record<string, string>>({});
  const [bulkRate, setBulkRate] = useState<string>('');
  const [settlementDate, setSettlementDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [settling, setSettling] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const today = new Date().toISOString().slice(0, 10);
      const [invList, milkEntries, settings] = await Promise.all([
        api.getDeliveries(),
        api.getMilkTotals(today, today).catch(() => []),
        api.getSettings().catch(() => null),
      ]);
      setInvoices(invList || []);
      if (settings?.farmName) setFarmName(settings.farmName);

      const todaysMilk = (milkEntries || []).reduce(
        (sum: number, entry: any) => sum + (entry.totalLitres || entry.actualLitres || 0),
        0
      );
      const todaysFat = milkEntries?.[0]?.avgFatPercent;
      const todaysSnf = milkEntries?.[0]?.avgSnfPercent;

      setInvoiceForm(prev => ({
        ...prev,
        litres: prev.litres || (todaysMilk > 0 ? String(todaysMilk) : ''),
        fatPercent: prev.fatPercent || (todaysFat ? Number(todaysFat).toFixed(2) : ''),
        snfPercent: prev.snfPercent || (todaysSnf ? Number(todaysSnf).toFixed(2) : ''),
      }));
    } catch (err) {
      console.error('Error loading sales data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (autoOpenNonce) setShowInvoiceModal(true);
  }, [autoOpenNonce]);

  const handleResetForm = () => {
    setInvoiceForm({
      customerName: '',
      receiverName: '',
      date: new Date().toISOString().slice(0, 10),
      time: new Date().toTimeString().slice(0, 5),
      litres: '',
      fatPercent: '',
      snfPercent: '',
      ratePerL: '',
      paymentStatus: 'Pending',
      notes: '',
    });
  };

  const totalCalc =
    (parseFloat(invoiceForm.litres) || 0) * (parseFloat(invoiceForm.ratePerL) || 0);

  const handleSaveInvoice = async () => {
    const finalCustomerName = invoiceForm.customerName.trim() || 'Dairy Buyer';
    const litresNum = parseFloat(invoiceForm.litres);
    if (isNaN(litresNum) || litresNum <= 0) {
      alert('Please enter a valid milk quantity in litres.');
      return;
    }

    const rateNum = invoiceForm.ratePerL ? parseFloat(invoiceForm.ratePerL) : 0;
    if (invoiceForm.paymentStatus === 'Completed' && (isNaN(rateNum) || rateNum <= 0)) {
      alert('Please enter Rate Per Litre to mark Completed (Cash Paid). Or select Pending to set price later at clearance.');
      return;
    }

    const calculatedTotal = Number((litresNum * rateNum).toFixed(2));
    const isCompleted = invoiceForm.paymentStatus === 'Completed';

    try {
      let targetCustomerId = '';
      try {
        const customers = await api.getCustomers();
        const existing = customers.find(
          c => c.name.toLowerCase() === finalCustomerName.toLowerCase()
        );
        if (existing) {
          targetCustomerId = existing.id;
        } else {
          const created = await api.createCustomer({
            name: finalCustomerName,
            company: finalCustomerName,
            defaultRatePerL: rateNum,
            paymentTermsDays: isCompleted ? 0 : 7,
            status: 'Active',
          });
          targetCustomerId = created.id;
        }
      } catch {
        targetCustomerId = `CUST_${Date.now()}`;
      }

      await api.createDelivery({
        customerId: targetCustomerId,
        customerName: finalCustomerName,
        receiverName: invoiceForm.receiverName,
        date: invoiceForm.date,
        time: invoiceForm.time,
        litres: litresNum,
        fatPercent: invoiceForm.fatPercent ? parseFloat(invoiceForm.fatPercent) : undefined,
        snfPercent: invoiceForm.snfPercent ? parseFloat(invoiceForm.snfPercent) : undefined,
        ratePerL: rateNum,
        paymentTermsDays: isCompleted ? 0 : 7,
        initialPaidAmount: isCompleted ? calculatedTotal : 0,
        notes: invoiceForm.notes,
      });

      setShowInvoiceModal(false);
      handleResetForm();
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error creating milk sale record');
    }
  };

  // ── Pending Invoices & Clearance Helpers ────────────────────────────────────
  const isInvoiceCompleted = (inv: any) =>
    inv.status === 'Paid' && Number(inv.totalAmount) > 0;

  const getBatchInfo = (inv: any): { key: string; settledDate: string } | null => {
    const m = String(inv?.notes || '').match(/SETTLED_(\d+)_(\d{4}-\d{2}-\d{2})/);
    if (!m) return null;
    return { key: `SETTLED_${m[1]}_${m[2]}`, settledDate: m[2] };
  };

  const pendingInvoices = invoices
    .filter(inv => !isInvoiceCompleted(inv))
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

  const pendingCustomers = Array.from(new Set(pendingInvoices.map(i => i.customerName)));

  const openClearanceModal = (customerName: string = 'ALL', range: 'all' | '6' | '7' | '8' = 'all') => {
    setClearanceCustomer(customerName);
    setClearanceRange(range);
    setBulkRate('');
    setSettlementDate(new Date().toISOString().slice(0, 10));

    const scoped = pendingInvoices.filter(
      inv => customerName === 'ALL' || inv.customerName === customerName
    );
    const sliceCount = range === 'all' ? scoped.length : Number(range);
    const picked = scoped.slice(-sliceCount);
    const selMap: Record<string, boolean> = {};
    const rateMap: Record<string, string> = {};
    scoped.forEach(inv => {
      selMap[inv.id] = picked.some(p => p.id === inv.id);
      rateMap[inv.id] = inv.ratePerL > 0 ? String(inv.ratePerL) : '';
    });
    setSelectedPendingIds(selMap);
    setClearanceRates(rateMap);
    setShowClearanceModal(true);
  };

  const applyRangeToClearance = (range: 'all' | '6' | '7' | '8' | 'custom', cust: string) => {
    setClearanceRange(range);
    if (range === 'custom') return;
    const scoped = pendingInvoices.filter(inv => cust === 'ALL' || inv.customerName === cust);
    const sliceCount = range === 'all' ? scoped.length : Number(range);
    const picked = scoped.slice(-sliceCount);
    const selMap: Record<string, boolean> = {};
    scoped.forEach(inv => {
      selMap[inv.id] = picked.some(p => p.id === inv.id);
    });
    setSelectedPendingIds(selMap);
  };

  const scopedPending = pendingInvoices.filter(
    inv => clearanceCustomer === 'ALL' || inv.customerName === clearanceCustomer
  );
  const checkedPending = scopedPending.filter(inv => selectedPendingIds[inv.id]);

  const handleApplyBulkRate = () => {
    const r = parseFloat(bulkRate);
    if (isNaN(r) || r <= 0) {
      alert('Enter a valid positive rate per litre.');
      return;
    }
    const nextRates = { ...clearanceRates };
    checkedPending.forEach(inv => {
      nextRates[inv.id] = String(r);
    });
    setClearanceRates(nextRates);
  };

  const handleCompleteSettlement = async () => {
    if (checkedPending.length === 0) {
      alert('Please select at least one pending day to complete.');
      return;
    }
    const items: Array<{ invoiceId: string; ratePerL: number }> = [];
    for (const inv of checkedPending) {
      const r = parseFloat(clearanceRates[inv.id] || '0');
      if (isNaN(r) || r <= 0) {
        alert(`Please enter Rate / L for ${inv.date} (${inv.customerName}), or use "Apply Rate" above.`);
        return;
      }
      items.push({ invoiceId: inv.id, ratePerL: r });
    }

    try {
      setSettling(true);
      const settledList = await api.settlePendingDeliveries({
        date: settlementDate,
        method: 'Cash',
        items,
        notes: `Cleared ${items.length} pending day(s) on ${settlementDate}`,
      });

      const buyerLabel =
        clearanceCustomer !== 'ALL'
          ? clearanceCustomer
          : Array.from(new Set(checkedPending.map(i => i.customerName))).join(', ');

      DirectReportPrinter.printMilkSettlementReport({
        farmName,
        customerName: buyerLabel,
        settlementDate,
        invoices: settledList,
      });

      setShowClearanceModal(false);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to settle pending payments');
    } finally {
      setSettling(false);
    }
  };

  // Clearance live totals
  const clearTotalLitres = checkedPending.reduce((s, inv) => s + (Number(inv.litres) || 0), 0);
  const clearTotalCash = checkedPending.reduce((s, inv) => {
    const r = parseFloat(clearanceRates[inv.id] || '0') || 0;
    return s + Number(inv.litres || 0) * r;
  }, 0);
  const clearFatRows = checkedPending.filter(i => i.fatPercent > 0 && i.litres > 0);
  const clearAvgFat = clearFatRows.length > 0
    ? (clearFatRows.reduce((s, i) => s + i.fatPercent * i.litres, 0) /
      clearFatRows.reduce((s, i) => s + i.litres, 0)).toFixed(2)
    : '—';
  const clearSnfRows = checkedPending.filter(i => i.snfPercent > 0 && i.litres > 0);
  const clearAvgSnf = clearSnfRows.length > 0
    ? (clearSnfRows.reduce((s, i) => s + i.snfPercent * i.litres, 0) /
      clearSnfRows.reduce((s, i) => s + i.litres, 0)).toFixed(2)
    : '—';

  // Period & Table filtering
  const periodInvoices = invoices.filter(inv => {
    const d = String(inv.date || '');
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  });

  const filteredInvoices = periodInvoices.filter(inv => {
    const isPaid = isInvoiceCompleted(inv);
    if (statusFilter === 'Pending' && isPaid) return false;
    if (statusFilter === 'Completed' && !isPaid) return false;
    const q = searchTerm.toLowerCase();
    return (
      !q ||
      String(inv.invoiceNumber || '').toLowerCase().includes(q) ||
      String(inv.customerName || '').toLowerCase().includes(q) ||
      String(inv.date || '').includes(q)
    );
  });

  // KPIs
  const completedRevenue = periodInvoices
    .filter(inv => isInvoiceCompleted(inv))
    .reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0);
  const pendingAmount = pendingInvoices.reduce(
    (sum, inv) => sum + (Number(inv.remainingBalance ?? inv.totalAmount) || 0),
    0
  );
  const totalLitresSold = periodInvoices.reduce((sum, inv) => sum + (Number(inv.litres) || 0), 0);
  const pricedInvoices = periodInvoices.filter(inv => Number(inv.ratePerL) > 0);
  const avgRatePerL = pricedInvoices.length > 0
    ? pricedInvoices.reduce((sum, inv) => sum + Number(inv.ratePerL), 0) / pricedInvoices.length
    : 0;

  return (
    <div className="min-h-full lg:h-full flex flex-col space-y-3.5 animate-in fade-in duration-150 overflow-y-auto overflow-x-hidden lg:overflow-hidden">
      {/* Top action toolbar */}
      <div className="bg-white rounded-[18px] p-3.5 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#DDF5E9] text-[#124B38] flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <span className="font-extrabold text-[#202923] text-sm block leading-tight tracking-tight">
              Milk Sales &amp; Settlement Ledger
            </span>
            <span className="text-[10px] font-semibold text-[#77827B]">
              Daily Milk Dispatch · 7-Day Pending Clearance &amp; Settlement Reports
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#124B38] shrink-0" />
            <input
              type="date"
              value={fromDate}
              onChange={e => setFromDate(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] font-semibold focus:border-[#124B38] focus:bg-white outline-none transition-all"
            />
            <span className="text-[#77827B] text-xs font-semibold">to</span>
            <input
              type="date"
              value={toDate}
              onChange={e => setToDate(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] font-semibold focus:border-[#124B38] focus:bg-white outline-none transition-all"
            />
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#77827B]" />
            <input
              type="text"
              placeholder="Search buyer or date..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="pl-9 pr-7 py-2 text-xs bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] placeholder-[#77827B] focus:border-[#124B38] focus:bg-white outline-none transition-all w-44"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer">
                <X className="w-3 h-3 text-[#77827B]" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="text-xs px-3 py-2 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl font-bold text-[#202923] outline-none cursor-pointer"
          >
            <option value="All">All ({invoices.length})</option>
            <option value="Pending">Pending ({pendingInvoices.length})</option>
            <option value="Completed">Completed ({invoices.length - pendingInvoices.length})</option>
          </select>

          {pendingInvoices.length > 0 && (
            <button
              onClick={() => openClearanceModal('ALL', 'all')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#92400E] bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#F59E0B]/40 rounded-xl transition-colors cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4 text-[#B45309]" />
              <span>Clear Pending</span>
            </button>
          )}

          <button
            onClick={() => setShowInvoiceModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#DDF5E9]" />
            <span>New Milk Sale</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Cash Collected</span>
            <span className="text-xl font-black text-[#124B38] tracking-tight">₨ {completedRevenue.toLocaleString('en-PK', { maximumFractionDigits: 0 })}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#DDF5E9] flex items-center justify-center text-[#124B38] shrink-0">
            <Banknote className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">
              Pending ({pendingInvoices.length} days)
            </span>
            <span className="text-xl font-black text-[#B45309] tracking-tight">₨ {pendingAmount.toLocaleString('en-PK', { maximumFractionDigits: 0 })}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FEF3C7] flex items-center justify-center text-[#B45309] shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Total Milk Sold</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{totalLitresSold.toLocaleString('en-PK', { maximumFractionDigits: 0 })} <span className="text-xs font-bold text-[#77827B]">L</span></span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F1FAF5] flex items-center justify-center text-[#1A7254] shrink-0">
            <Droplet className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Average Rate / L</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{avgRatePerL > 0 ? `₨ ${avgRatePerL.toFixed(0)}` : '—'}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FFF8EC] flex items-center justify-center text-[#E9A23B] shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Sales Table */}
      <div className="flex-1 min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto">
          <table className="w-full text-left text-xs text-[#202923]">
            <thead className="sticky top-0 z-10 bg-[#F5F7F6] text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] border-b border-[#E7ECE8] shadow-2xs">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Customer / Buyer</th>
                <th className="px-4 py-2.5">Total Milk (L)</th>
                <th className="px-4 py-2.5">Fat %</th>
                <th className="px-4 py-2.5">SNF %</th>
                <th className="px-4 py-2.5">Rate / L</th>
                <th className="px-4 py-2.5">Amount</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8]">
              {loading ? (
                <tr><td colSpan={9} className="p-10 text-center text-[#77827B]">Loading…</td></tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-[#77827B]">
                    No milk sales recorded yet. Click "New Milk Sale" to record daily dispatch.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map(inv => {
                  const isCompleted = isInvoiceCompleted(inv);
                  return (
                    <tr key={inv.id} className="hover:bg-[#F1FAF5]/40 transition-colors">
                      <td className="px-4 py-2.5 font-bold text-[#202923] whitespace-nowrap">{inv.date}</td>
                      <td className="px-4 py-2.5">
                        <span className="font-bold text-[#202923] block">{inv.customerName}</span>
                        {inv.receiverName && (
                          <span className="text-[10px] text-[#77827B]">Recv: {inv.receiverName}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-black text-[#124B38] text-sm">
                        {Number(inv.litres || 0).toFixed(1)} <span className="text-[10px] text-[#77827B] font-semibold">L</span>
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#202923]">
                        {inv.fatPercent ? `${Number(inv.fatPercent).toFixed(2)}%` : '—'}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#202923]">
                        {inv.snfPercent ? `${Number(inv.snfPercent).toFixed(2)}%` : '—'}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#77827B]">
                        {Number(inv.ratePerL) > 0 ? `₨ ${inv.ratePerL}` : <span className="text-[10px] italic text-[#B45309]">At clearance</span>}
                      </td>
                      <td className="px-4 py-2.5 font-black text-[#124B38] text-sm">
                        {Number(inv.totalAmount) > 0 ? `₨ ${Number(inv.totalAmount).toLocaleString()}` : '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        {isCompleted ? (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#DDF5E9] border border-[#16A36A]/20 text-[#124B38]">
                              <CheckCircle2 className="w-3 h-3 text-[#16A36A]" />
                              Completed
                            </span>
                            {getBatchInfo(inv) && (
                              <span className="block text-[9.5px] text-[#77827B] mt-0.5">
                                Paid: {getBatchInfo(inv)!.settledDate}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#FEF3C7] border border-[#F59E0B]/30 text-[#92400E]">
                            <Clock className="w-3 h-3 text-[#D97706]" />
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {isCompleted ? (
                          <button
                            onClick={() => {
                              const batch = getBatchInfo(inv);
                              const batchInvoices = batch
                                ? invoices.filter(x => getBatchInfo(x)?.key === batch.key)
                                : [inv];
                              DirectReportPrinter.printMilkSettlementReport({
                                farmName,
                                customerName: inv.customerName,
                                settlementDate: batch ? batch.settledDate : inv.date,
                                invoices: batchInvoices,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#124B38] bg-[#DDF5E9]/70 hover:bg-[#DDF5E9] rounded-lg cursor-pointer transition-colors"
                            title={getBatchInfo(inv) ? 'Print Full Settlement Report' : 'Print Report'}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Report</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => openClearanceModal(inv.customerName, 'all')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#92400E] bg-[#FEF3C7] hover:bg-[#FDE68A] rounded-lg cursor-pointer transition-colors"
                            title="Clear Pending"
                          >
                            <span>Clear</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Milk Sale Modal */}
      <Modal
        title="Record Daily Milk Sale"
        subtitle="Select Pending for 7-day cycle (price can be set now or at clearance) or Completed for instant cash"
        isOpen={showInvoiceModal}
        onClose={() => setShowInvoiceModal(false)}
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              onClick={handleResetForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#DC5362] bg-[#FDF2F2] hover:bg-[#DC5362]/10 border border-[#DC5362]/30 rounded-xl cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setShowInvoiceModal(false)}
                className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveInvoice}
                className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs cursor-pointer transition-colors"
              >
                {invoiceForm.paymentStatus === 'Completed'
                  ? `Save Completed (₨ ${totalCalc.toLocaleString()})`
                  : 'Save as Pending'}
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Customer / Buyer Name *</label>
              <input
                type="text"
                placeholder="e.g. Nestle, Dairy Buyer, etc."
                value={invoiceForm.customerName}
                onChange={e => setInvoiceForm({ ...invoiceForm, customerName: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] outline-none"
                autoFocus
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Received By (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Driver / Person"
                value={invoiceForm.receiverName}
                onChange={e => setInvoiceForm({ ...invoiceForm, receiverName: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Sale Date *</label>
              <input
                type="date"
                value={invoiceForm.date}
                onChange={e => setInvoiceForm({ ...invoiceForm, date: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Payment Status *</label>
              <select
                value={invoiceForm.paymentStatus}
                onChange={e => setInvoiceForm({ ...invoiceForm, paymentStatus: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-bold text-[#202923] focus:border-[#124B38] outline-none"
              >
                <option value="Pending">Pending (7-Day / Credit Settlement)</option>
                <option value="Completed">Completed (Cash Paid Today)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Total Milk (Litres) *</label>
              <input
                type="number"
                step="0.1"
                min="0"
                placeholder="e.g. 150.0"
                value={invoiceForm.litres}
                onChange={e => setInvoiceForm({ ...invoiceForm, litres: e.target.value })}
                className="w-full px-3.5 py-3 text-base font-black text-[#124B38] bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">
                Rate Per Litre (₨) {invoiceForm.paymentStatus === 'Pending' ? '(Optional — can set at clearance)' : '*'}
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="e.g. 210"
                value={invoiceForm.ratePerL}
                onChange={e => setInvoiceForm({ ...invoiceForm, ratePerL: e.target.value })}
                className="w-full px-3.5 py-3 text-base font-black text-[#202923] bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Fat %</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 4.10"
                value={invoiceForm.fatPercent}
                onChange={e => setInvoiceForm({ ...invoiceForm, fatPercent: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">SNF %</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 8.55"
                value={invoiceForm.snfPercent}
                onChange={e => setInvoiceForm({ ...invoiceForm, snfPercent: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] outline-none"
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Clear Pending & Multi-Day Settlement Report Modal */}
      <Modal
        title="Clear Pending Payments & Generate Settlement Report"
        subtitle="Select 6, 7, or 8 pending days, set/verify Rate per Litre, and mark Completed with full printed report"
        isOpen={showClearanceModal}
        onClose={() => setShowClearanceModal(false)}
        maxWidth="xl"
        footer={
          <div className="flex items-center justify-between w-full">
            <div className="text-xs font-bold text-[#202923]">
              {checkedPending.length} day(s) selected · Total:{' '}
              <span className="text-[#124B38] font-black">₨ {clearTotalCash.toLocaleString('en-PK', { maximumFractionDigits: 0 })}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setShowClearanceModal(false)}
                className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleCompleteSettlement}
                disabled={settling || checkedPending.length === 0}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Printer className="w-4 h-4 text-[#DDF5E9]" />
                <span>{settling ? 'Settling…' : 'Complete Payment & Print Report'}</span>
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-3.5 text-xs">
          {/* Filter + Quick Day Range + Bulk Rate */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 p-3 bg-[#F5F7F6] rounded-[14px] border border-[#E7ECE8]">
            <div>
              <label className="block text-[10px] font-bold text-[#77827B] uppercase mb-1">Buyer</label>
              <select
                value={clearanceCustomer}
                onChange={e => {
                  setClearanceCustomer(e.target.value);
                  applyRangeToClearance(clearanceRange === 'custom' ? 'all' : clearanceRange, e.target.value);
                }}
                className="w-full px-2.5 py-2 bg-white border border-[#E7ECE8] rounded-xl text-xs font-bold outline-none"
              >
                <option value="ALL">All Pending Buyers</option>
                {pendingCustomers.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#77827B] uppercase mb-1">Select Days</label>
              <select
                value={clearanceRange}
                onChange={e => applyRangeToClearance(e.target.value as any, clearanceCustomer)}
                className="w-full px-2.5 py-2 bg-white border border-[#E7ECE8] rounded-xl text-xs font-bold outline-none"
              >
                <option value="7">Last 7 Pending Days</option>
                <option value="8">Last 8 Pending Days</option>
                <option value="6">Last 6 Pending Days</option>
                <option value="all">All Pending Days</option>
                <option value="custom">Custom Select</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#77827B] uppercase mb-1">Clearance Date</label>
              <input
                type="date"
                value={settlementDate}
                onChange={e => setSettlementDate(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-[#E7ECE8] rounded-xl text-xs font-bold outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#77827B] uppercase mb-1">Bulk Rate / L (₨)</label>
              <div className="flex gap-1">
                <input
                  type="number"
                  step="0.5"
                  placeholder="e.g. 220"
                  value={bulkRate}
                  onChange={e => setBulkRate(e.target.value)}
                  className="w-full px-2.5 py-2 bg-white border border-[#E7ECE8] rounded-xl text-xs font-bold outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyBulkRate}
                  className="px-2.5 py-2 bg-[#124B38] text-white text-[11px] font-bold rounded-xl cursor-pointer shrink-0"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>

          {/* Live Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 bg-[#F1FAF5] border border-[#DDF5E9] rounded-[14px] text-center">
            <div>
              <div className="text-[10px] text-[#77827B] font-bold uppercase">Total Milk</div>
              <div className="text-sm font-black text-[#124B38]">{clearTotalLitres.toFixed(1)} L</div>
            </div>
            <div>
              <div className="text-[10px] text-[#77827B] font-bold uppercase">Avg Fat %</div>
              <div className="text-sm font-black text-[#202923]">{clearAvgFat === '—' ? '—' : `${clearAvgFat}%`}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#77827B] font-bold uppercase">Avg SNF %</div>
              <div className="text-sm font-black text-[#202923]">{clearAvgSnf === '—' ? '—' : `${clearAvgSnf}%`}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#77827B] font-bold uppercase">Total Payable</div>
              <div className="text-sm font-black text-[#124B38]">₨ {clearTotalCash.toLocaleString('en-PK', { maximumFractionDigits: 0 })}</div>
            </div>
          </div>

          {/* Pending Days Table with editable Rate/L */}
          <div className="max-h-64 overflow-y-auto border border-[#E7ECE8] rounded-[14px]">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-[#F5F7F6] text-[#77827B] font-bold uppercase sticky top-0 border-b border-[#E7ECE8]">
                <tr>
                  <th className="px-3 py-2 w-8">✓</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Buyer</th>
                  <th className="px-3 py-2">Milk (L)</th>
                  <th className="px-3 py-2">Fat %</th>
                  <th className="px-3 py-2">SNF %</th>
                  <th className="px-3 py-2">Rate / L (₨)</th>
                  <th className="px-3 py-2 text-right">Daily Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECE8]">
                {scopedPending.map(inv => {
                  const isChecked = !!selectedPendingIds[inv.id];
                  const r = parseFloat(clearanceRates[inv.id] || '0') || 0;
                  const amt = Number(inv.litres || 0) * r;
                  return (
                    <tr key={inv.id} className={isChecked ? 'bg-[#F1FAF5]/60' : ''}>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={e => {
                            setClearanceRange('custom');
                            setSelectedPendingIds(prev => ({ ...prev, [inv.id]: e.target.checked }));
                          }}
                          className="cursor-pointer"
                        />
                      </td>
                      <td className="px-3 py-2 font-bold">{inv.date}</td>
                      <td className="px-3 py-2">{inv.customerName}</td>
                      <td className="px-3 py-2 font-black text-[#124B38]">{Number(inv.litres || 0).toFixed(1)} L</td>
                      <td className="px-3 py-2">{inv.fatPercent ? `${Number(inv.fatPercent).toFixed(2)}%` : '—'}</td>
                      <td className="px-3 py-2">{inv.snfPercent ? `${Number(inv.snfPercent).toFixed(2)}%` : '—'}</td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          placeholder="Rate"
                          value={clearanceRates[inv.id] ?? ''}
                          onChange={e => setClearanceRates(prev => ({ ...prev, [inv.id]: e.target.value }))}
                          className="w-20 px-2 py-1 bg-white border border-[#E7ECE8] rounded-lg font-bold text-[#202923] outline-none focus:border-[#124B38]"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-black text-[#124B38]">
                        {amt > 0 ? `₨ ${amt.toLocaleString('en-PK', { maximumFractionDigits: 0 })}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>
    </div>
  );
};
