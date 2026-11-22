import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { Truck, Plus, Printer, Calendar, Search, X, RotateCcw, CheckCircle2, TrendingUp, Droplet, Banknote, FileText } from 'lucide-react';

interface SalesPageProps {
  autoOpenNonce?: number;
}

export const SalesPage: React.FC<SalesPageProps> = ({ autoOpenNonce }) => {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [farmName, setFarmName] = useState('BA Farm');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [selectedInvoiceToPrint, setSelectedInvoiceToPrint] = useState<any | null>(null);

  // Instant Cash Sale Form
  const [invoiceForm, setInvoiceForm] = useState({
    customerName: '',
    receiverName: 'Ahmed',
    date: new Date().toISOString().slice(0, 10),
    time: new Date().toTimeString().slice(0, 5),
    litres: '',
    fatPercent: '4.10',
    snfPercent: '8.55',
    ratePerL: '210',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const today = new Date().toISOString().slice(0, 10);
      const [invList, milkEntries, settings] = await Promise.all([
        api.getDeliveries(),
        api.getMilkTotals(today, today).catch(() => []),
        api.getSettings().catch(() => null),
      ]);
      setInvoices(invList);
      if (settings?.farmName) {
        setFarmName(settings.farmName);
      }

      const todaysMilk = (milkEntries || []).reduce(
        (sum: number, entry: any) => sum + (entry.totalLitres || entry.actualLitres || 0),
        0
      );

      if (todaysMilk > 0 && !invoiceForm.litres) {
        setInvoiceForm(prev => ({ ...prev, litres: String(todaysMilk) }));
      }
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
    if (autoOpenNonce) {
      setShowInvoiceModal(true);
    }
  }, [autoOpenNonce]);

  const handleResetForm = () => {
    setInvoiceForm({
      customerName: '',
      receiverName: '',
      date: new Date().toISOString().slice(0, 10),
      time: new Date().toTimeString().slice(0, 5),
      litres: '',
      fatPercent: '4.10',
      snfPercent: '8.55',
      ratePerL: '210',
      notes: '',
    });
  };

  const totalCalc =
    (parseFloat(invoiceForm.litres) || 0) * (parseFloat(invoiceForm.ratePerL) || 0);

  const handleSaveInvoice = async () => {
    const finalCustomerName = invoiceForm.customerName.trim() || 'Walk-in Cash Customer';
    const litresNum = parseFloat(invoiceForm.litres);
    if (isNaN(litresNum) || litresNum <= 0) {
      alert('Please enter a valid milk quantity in litres.');
      return;
    }
    const rateNum = parseFloat(invoiceForm.ratePerL);
    if (isNaN(rateNum) || rateNum <= 0) {
      alert('Please enter a valid rate per litre.');
      return;
    }

    const calculatedTotal = Number((litresNum * rateNum).toFixed(2));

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
            paymentTermsDays: 0,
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
        paymentTermsDays: 0,
        initialPaidAmount: calculatedTotal,
        notes: invoiceForm.notes,
      });

      setShowInvoiceModal(false);
      handleResetForm();
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error creating delivery invoice');
    }
  };

  const filteredInvoices = invoices.filter(inv => {
    const q = searchTerm.toLowerCase();
    return (
      !q ||
      String(inv.invoiceNumber || '').toLowerCase().includes(q) ||
      String(inv.customerName || '').toLowerCase().includes(q) ||
      String(inv.receiverName || '').toLowerCase().includes(q)
    );
  });

  // Analytics KPIs
  const totalRevenue = invoices.reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0);
  const totalLitresSold = invoices.reduce((sum, inv) => sum + (Number(inv.litres) || 0), 0);
  const avgRatePerL = invoices.length > 0
    ? invoices.reduce((sum, inv) => sum + (Number(inv.ratePerL) || 0), 0) / invoices.length
    : 0;

  return (
    <div className="h-full flex flex-col space-y-3.5 animate-in fade-in duration-150 overflow-hidden">
      {/* Top action toolbar */}
      <div className="bg-white rounded-[18px] p-3.5 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#DDF5E9] text-[#124B38] flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <span className="font-extrabold text-[#202923] text-sm block leading-tight tracking-tight">Milk Sales & Cash Invoices</span>
            <span className="text-[10px] font-semibold text-[#77827B]">100% Instant Cash Settlement · Direct Revenue Ledger</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#77827B]" />
            <input
              type="text"
              placeholder="Search invoice or customer..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="pl-9 pr-8 py-2 text-xs bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] placeholder-[#77827B] focus:border-[#124B38] focus:bg-white outline-none transition-all w-52"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer">
                <X className="w-3 h-3 text-[#77827B]" />
              </button>
            )}
          </div>

          <button
            onClick={() => setShowInvoiceModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#DDF5E9]" />
            <span>New Cash Sale</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Total Cash Revenue</span>
            <span className="text-xl font-black text-[#124B38] tracking-tight">₨ {totalRevenue.toLocaleString('en-PK', { maximumFractionDigits: 0 })}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#DDF5E9] flex items-center justify-center text-[#124B38] shrink-0">
            <Banknote className="w-4 h-4" />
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
            <span className="text-xl font-black text-[#202923] tracking-tight">₨ {avgRatePerL.toFixed(0)}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FFF8EC] flex items-center justify-center text-[#E9A23B] shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Total Invoices</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{invoices.length} <span className="text-xs font-bold text-[#77827B]">receipts</span></span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F0F5FF] flex items-center justify-center text-[#4686D9] shrink-0">
            <FileText className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="flex-1 min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 overflow-hidden">
          <table className="w-full text-left text-xs text-[#202923]">
            <thead className="sticky top-0 z-10 bg-[#F5F7F6] text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] border-b border-[#E7ECE8] shadow-2xs">
              <tr>
                <th className="px-4 py-2.5">Invoice #</th>
                <th className="px-4 py-2.5">Date & Time</th>
                <th className="px-4 py-2.5">Customer / Buyer</th>
                <th className="px-4 py-2.5">Volume (L)</th>
                <th className="px-4 py-2.5">Quality</th>
                <th className="px-4 py-2.5">Rate / L</th>
                <th className="px-4 py-2.5">Total Cash</th>
                <th className="px-4 py-2.5">Settlement</th>
                <th className="px-4 py-2.5 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8]">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-[#77827B]">
                    No milk sale invoices recorded yet. Click "New Cash Sale" to record your first transaction.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map(inv => (
                  <tr key={inv.id} className="hover:bg-[#F1FAF5]/40 transition-colors">
                    <td className="px-4 py-2.5 font-mono font-black text-[#202923] text-xs">{inv.invoiceNumber}</td>
                    <td className="px-4 py-2.5">
                      <span className="font-bold text-[#202923] block">{inv.date}</span>
                      <span className="text-[10px] text-[#77827B]">{inv.time}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-bold text-[#202923] block">{inv.customerName}</span>
                      {inv.receiverName && (
                        <span className="text-[10px] text-[#77827B]">Recv: {inv.receiverName}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-black text-[#124B38] text-sm">
                      {inv.litres ? Number(inv.litres).toFixed(1) : '0'} <span className="text-[10px] text-[#77827B] font-semibold">L</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-[#202923] text-xs">
                        {inv.fatPercent ? `${inv.fatPercent}%` : '—'} / {inv.snfPercent ? `${inv.snfPercent}%` : '—'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#77827B]">₨ {inv.ratePerL}</td>
                    <td className="px-4 py-2.5 font-black text-[#124B38] text-sm">
                      ₨ {Number(inv.totalAmount || 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#DDF5E9] border border-[#16A36A]/20 text-[#124B38]">
                        <CheckCircle2 className="w-3 h-3 text-[#16A36A]" />
                        <span>Paid Cash</span>
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => setSelectedInvoiceToPrint(inv)}
                        className="p-1.5 text-[#77827B] hover:text-[#124B38] hover:bg-[#DDF5E9]/50 rounded-lg cursor-pointer transition-colors"
                        title="Print Official Cash Receipt"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Instant Cash Sale Modal */}
      <Modal
        title="Record Instant Cash Milk Sale"
        subtitle="All milk sales are 100% cash settled — amount auto-credited to revenue ledger"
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
              <span>Reset Form</span>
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
                Save & Cash Settle (₨ {totalCalc.toLocaleString()})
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
                placeholder="Type buyer name..."
                value={invoiceForm.customerName}
                onChange={e => setInvoiceForm({ ...invoiceForm, customerName: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
                autoFocus
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Received By (Person)</label>
              <input
                type="text"
                placeholder="e.g. Self, Driver, Shopkeeper"
                value={invoiceForm.receiverName}
                onChange={e => setInvoiceForm({ ...invoiceForm, receiverName: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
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
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Time of Sale</label>
              <input
                type="time"
                value={invoiceForm.time}
                onChange={e => setInvoiceForm({ ...invoiceForm, time: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Milk Quantity (Litres) *</label>
              <input
                type="number"
                step="0.1"
                min="0"
                placeholder="e.g. 150.0"
                value={invoiceForm.litres}
                onChange={e => setInvoiceForm({ ...invoiceForm, litres: e.target.value })}
                className="w-full px-3.5 py-3 text-base font-black text-[#124B38] bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Rate Per Litre (₨) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={invoiceForm.ratePerL}
                onChange={e => setInvoiceForm({ ...invoiceForm, ratePerL: e.target.value })}
                className="w-full px-3.5 py-3 text-base font-black text-[#202923] bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Lab Fat %</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 4.10"
                value={invoiceForm.fatPercent}
                onChange={e => setInvoiceForm({ ...invoiceForm, fatPercent: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Lab SNF %</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 8.55"
                value={invoiceForm.snfPercent}
                onChange={e => setInvoiceForm({ ...invoiceForm, snfPercent: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
          </div>

          {/* Automatic Cash Settlement Banner */}
          <div className="p-4 bg-[#F1FAF5] rounded-[18px] border border-[#DDF5E9] flex items-center justify-between">
            <div>
              <span className="text-[#124B38] font-bold text-[11px] uppercase tracking-wider block">Total Cash Received</span>
              <span className="text-2xl font-black text-[#124B38]">
                ₨ {totalCalc.toLocaleString()}
              </span>
            </div>
            <div className="text-right">
              <span className="px-3 py-1 bg-[#124B38] text-white rounded-xl text-[10px] font-black uppercase tracking-wider block">
                100% Instant Cash
              </span>
              <span className="text-[10px] text-[#1A7254] font-bold mt-1 block">Auto-credited to Revenue Ledger</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Notes (Optional)</label>
            <textarea
              rows={2}
              placeholder="e.g. Paid in full via cash at gate delivery..."
              value={invoiceForm.notes}
              onChange={e => setInvoiceForm({ ...invoiceForm, notes: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none resize-none"
            />
          </div>
        </div>
      </Modal>

      {/* Printable Cash Receipt Modal */}
      <Modal
        title={`Cash Receipt — ${selectedInvoiceToPrint?.invoiceNumber || ''}`}
        subtitle="Official tax-exempt agricultural milk sale receipt"
        isOpen={Boolean(selectedInvoiceToPrint)}
        onClose={() => setSelectedInvoiceToPrint(null)}
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] text-[#77827B] font-semibold">
              Agricultural / Raw Milk Exempt · Generated by {farmName} ERP
            </span>
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setSelectedInvoiceToPrint(null)}
                className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl cursor-pointer transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#DDF5E9]" />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        }
      >
        {selectedInvoiceToPrint && (
          <div className="printable-sheet p-6 bg-white border border-[#E7ECE8] rounded-[22px] space-y-5 text-[#202923] text-xs" id="delivery-receipt">
            {/* Header Brand */}
            <div className="border-b-2 border-[#124B38] pb-5 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-[14px] bg-gradient-to-br from-[#0C382B] to-[#1A7254] text-white font-black text-xl flex items-center justify-center shadow-md">
                  BA
                </div>
                <div>
                  <h2 className="text-xl font-black tracking-tight text-[#202923] uppercase">{farmName}</h2>
                  <p className="text-[11px] text-[#77827B]">Premium Organic Dairy · Fresh Milk Supply Division</p>
                  <p className="text-[10px] text-[#77827B]/70">Agricultural Raw Milk · Cash Sales Register</p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block px-3 py-1 bg-[#DDF5E9] text-[#124B38] border border-[#16A36A]/30 font-extrabold rounded-xl text-[11px] tracking-wider uppercase">
                  Official Cash Receipt
                </span>
                <div className="text-sm font-mono font-black text-[#202923] mt-1">
                  #{selectedInvoiceToPrint.invoiceNumber}
                </div>
                <div className="text-[11px] text-[#77827B]">
                  {selectedInvoiceToPrint.date} · {selectedInvoiceToPrint.time || 'Morning'}
                </div>
              </div>
            </div>

            {/* Customer and Settlement */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3.5 bg-[#F5F7F6] rounded-[16px] border border-[#E7ECE8]">
                <span className="text-[10px] text-[#77827B] font-extrabold uppercase tracking-wider">Customer / Buyer</span>
                <div className="text-sm font-black text-[#202923] mt-1">{selectedInvoiceToPrint.customerName}</div>
                <div className="text-xs text-[#77827B] mt-1">
                  Receiver: <b className="text-[#202923]">{selectedInvoiceToPrint.receiverName || 'Direct Cash'}</b>
                </div>
              </div>
              <div className="p-3.5 bg-[#F1FAF5] rounded-[16px] border border-[#DDF5E9]">
                <span className="text-[10px] text-[#77827B] font-extrabold uppercase tracking-wider">Settlement</span>
                <div className="text-sm font-black text-[#124B38] mt-1">100% Instant Cash Paid</div>
                <div className="text-[11px] text-[#1A7254] mt-1">Balance: ₨ 0 — Fully Cleared</div>
              </div>
            </div>

            {/* Itemized Table */}
            <div className="border border-[#E7ECE8] rounded-[16px] overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F7F6] text-[#77827B] font-extrabold border-b border-[#E7ECE8]">
                  <tr>
                    <th className="py-2.5 px-4">Description</th>
                    <th className="py-2.5 px-4 text-right">Volume</th>
                    <th className="py-2.5 px-4 text-center">Quality</th>
                    <th className="py-2.5 px-4 text-right">Rate</th>
                    <th className="py-2.5 px-4 text-right">Amount (₨)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#202923]">Fresh Raw Whole Cow Milk</div>
                      <div className="text-[10px] text-[#77827B]">Pure herd collection, filtered & chilled at 4°C</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-[#202923]">
                      {selectedInvoiceToPrint.litres} L
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-block px-2.5 py-0.5 rounded-lg bg-[#DDF5E9] text-[#124B38] font-bold text-[11px] border border-[#16A36A]/20">
                        {selectedInvoiceToPrint.fatPercent || '4.1'}% Fat · {selectedInvoiceToPrint.snfPercent || '8.5'}% SNF
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-[#202923]">
                      ₨ {selectedInvoiceToPrint.ratePerL}
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-[#124B38] text-sm">
                      ₨ {Number(selectedInvoiceToPrint.totalAmount || 0).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="grid grid-cols-2 gap-4 items-end pt-1">
              <div className="p-3.5 bg-[#F5F7F6] rounded-[16px] border border-[#E7ECE8] text-[11px] text-[#77827B] space-y-1">
                <div className="font-bold text-[#202923]">Payment Declaration:</div>
                <p>Received full payment in cash upon milk dispatch. Thank you for your business!</p>
              </div>
              <div className="space-y-1.5 text-xs text-right bg-[#F5F7F6] p-3.5 rounded-[16px] border border-[#E7ECE8]">
                <div className="flex justify-between text-[#77827B]">
                  <span>Gross Delivery Value:</span>
                  <span className="font-bold text-[#202923]">₨ {Number(selectedInvoiceToPrint.totalAmount || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-[#124B38]">
                  <span>Cash Received:</span>
                  <span className="font-bold">₨ {Number(selectedInvoiceToPrint.totalAmount || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between border-t border-[#E7ECE8] pt-1.5 text-sm font-black text-[#124B38]">
                  <span>Balance Due:</span>
                  <span>₨ 0 (Cleared)</span>
                </div>
              </div>
            </div>

            {/* Signatures */}
            <div className="pt-6 grid grid-cols-2 gap-8 text-center text-xs">
              <div className="pt-3 border-t border-[#E7ECE8]">
                <div className="font-bold text-[#202923]">Dairy Cashier / Milker</div>
                <div className="text-[10px] text-[#77827B]">Signature & Farm Quality Seal</div>
              </div>
              <div className="pt-3 border-t border-[#E7ECE8]">
                <div className="font-bold text-[#202923]">Buyer / Customer</div>
                <div className="text-[10px] text-[#77827B]">Cash Paid & Goods Received</div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
