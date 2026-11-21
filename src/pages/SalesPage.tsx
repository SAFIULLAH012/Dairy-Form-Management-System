import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { Truck, Plus, Printer, Calendar, Search, X, RotateCcw, CheckCircle2 } from 'lucide-react';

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
      // Create or find a lightweight customer record for referencing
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

      // 100% Instant Cash Payment upon creation — automatically recorded directly to cash revenue ledger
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
        initialPaidAmount: calculatedTotal, // 100% Instant Cash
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

  return (
    <div className="h-full flex flex-col overflow-hidden gap-2.5 animate-in fade-in duration-150">
      {/* Top action toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-stone-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <span className="font-extrabold text-stone-900 text-sm block">Milk Sales & Instant Cash Invoices</span>
            <span className="text-[10px] text-stone-500">100% Direct Cash Settlement · Immediate Cash Revenue Ledger</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-stone-400" />
            <input
              type="text"
              placeholder="Search invoice or customer..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:border-emerald-600 focus:bg-white"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="absolute right-2 top-2 cursor-pointer">
                <X className="w-3 h-3 text-stone-400" />
              </button>
            )}
          </div>

          <button
            onClick={() => setShowInvoiceModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Instant Cash Sale</span>
          </button>
        </div>
      </div>

      {/* Deliveries Table Container */}
      <div className="flex-1 min-h-0 bg-white rounded-xl border border-stone-200 shadow-xs overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto">
          <table className="w-full text-left text-xs text-stone-700">
            <thead className="sticky top-0 z-10 bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200">
              <tr>
                <th className="p-3">Invoice #</th>
                <th className="p-3">Date & Time</th>
                <th className="p-3">Customer Name</th>
                <th className="p-3">Quantity (L)</th>
                <th className="p-3">Quality (Fat / SNF)</th>
                <th className="p-3">Rate / L</th>
                <th className="p-3">Total Amount</th>
                <th className="p-3">Payment Status</th>
                <th className="p-3 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-stone-400">
                    No milk sale invoices recorded yet.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map(inv => (
                  <tr key={inv.id} className="hover:bg-stone-50/70">
                    <td className="p-3 font-mono font-bold text-stone-900">{inv.invoiceNumber}</td>
                    <td className="p-3 font-medium text-stone-600">
                      {inv.date}{' '}
                      <span className="text-[10px] text-stone-400 block">{inv.time}</span>
                    </td>
                    <td className="p-3 font-bold text-stone-800">
                      {inv.customerName}
                      {inv.receiverName && (
                        <span className="text-[10px] text-stone-400 block">
                          Rec: {inv.receiverName}
                        </span>
                      )}
                    </td>
                    <td className="p-3 font-extrabold text-stone-900 text-sm">
                      {inv.litres ? Number(inv.litres).toFixed(1) : '0'} L
                    </td>
                    <td className="p-3 font-mono text-[11px] text-stone-600">
                      {inv.fatPercent ? `${inv.fatPercent}%` : '-'} /{' '}
                      {inv.snfPercent ? `${inv.snfPercent}%` : '-'}
                    </td>
                    <td className="p-3 font-mono text-stone-600">Rs. {inv.ratePerL}</td>
                    <td className="p-3 font-bold text-stone-900 text-sm">
                      Rs. {Number(inv.totalAmount || 0).toLocaleString()}
                    </td>
                    <td className="p-3">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                        <span>Instant Cash Paid</span>
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => setSelectedInvoiceToPrint(inv)}
                        className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg cursor-pointer transition-colors"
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
        isOpen={showInvoiceModal}
        onClose={() => setShowInvoiceModal(false)}
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              onClick={handleResetForm}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowInvoiceModal(false)}
                className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveInvoice}
                className="px-4 py-2 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg cursor-pointer shadow-xs"
              >
                Save & Cash Settle (Rs. {totalCalc.toLocaleString()})
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            {/* Direct Plain Text Input for Customer Name */}
            <div>
              <label className="block text-stone-700 font-bold mb-1">
                Customer / Buyer Name *
              </label>
              <input
                type="text"
                placeholder="Type customer or buyer name directly..."
                value={invoiceForm.customerName}
                onChange={e => setInvoiceForm({ ...invoiceForm, customerName: e.target.value })}
                className="w-full px-3 py-2 text-xs font-semibold bg-white border border-stone-300 rounded-lg focus:border-emerald-600 focus:outline-none"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-stone-600 font-semibold mb-1">Received by (Person)</label>
              <input
                type="text"
                placeholder="e.g. Self, Driver, Shopkeeper"
                value={invoiceForm.receiverName}
                onChange={e => setInvoiceForm({ ...invoiceForm, receiverName: e.target.value })}
                className="w-full px-3 py-2 border border-stone-200 rounded-lg text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Sale Date *</label>
              <input
                type="date"
                value={invoiceForm.date}
                onChange={e => setInvoiceForm({ ...invoiceForm, date: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Exact Time *</label>
              <input
                type="time"
                value={invoiceForm.time}
                onChange={e => setInvoiceForm({ ...invoiceForm, time: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-700 font-bold mb-1">Milk Quantity (Litres) *</label>
              <input
                type="number"
                step="0.1"
                min="0"
                placeholder="e.g. 150"
                value={invoiceForm.litres}
                onChange={e => setInvoiceForm({ ...invoiceForm, litres: e.target.value })}
                className="w-full px-3 py-2 text-base font-bold border border-stone-300 rounded-lg focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-stone-700 font-bold mb-1">Rate per Litre (Rs.) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={invoiceForm.ratePerL}
                onChange={e => setInvoiceForm({ ...invoiceForm, ratePerL: e.target.value })}
                className="w-full px-3 py-2 text-base font-bold border border-stone-300 rounded-lg focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Tested Fat %</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 4.10"
                value={invoiceForm.fatPercent}
                onChange={e => setInvoiceForm({ ...invoiceForm, fatPercent: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Tested SNF %</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 8.55"
                value={invoiceForm.snfPercent}
                onChange={e => setInvoiceForm({ ...invoiceForm, snfPercent: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          {/* Automatic Instant Cash Settlement Banner */}
          <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-300 flex items-center justify-between text-xs">
            <div>
              <span className="text-emerald-800 font-semibold block">Total Cash Amount Received</span>
              <span className="text-xl font-black text-emerald-950">
                Rs. {totalCalc.toLocaleString()}
              </span>
            </div>
            <div className="text-right">
              <span className="px-2.5 py-1 bg-emerald-700 text-white rounded-md text-[10px] font-bold uppercase tracking-wider block">
                100% Instant Cash Paid
              </span>
              <span className="text-[10px] text-emerald-800 font-medium mt-0.5 block">Auto-credited to Cash Ledger</span>
            </div>
          </div>

          <div>
            <label className="block text-stone-600 font-semibold mb-1">Notes (Optional)</label>
            <textarea
              rows={2}
              placeholder="e.g. Paid in full via cash at gate"
              value={invoiceForm.notes}
              onChange={e => setInvoiceForm({ ...invoiceForm, notes: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
            />
          </div>
        </div>
      </Modal>

      {/* Printable Delivery Cash Receipt */}
      <Modal
        title={`Cash Receipt — ${selectedInvoiceToPrint?.invoiceNumber || ''}`}
        isOpen={Boolean(selectedInvoiceToPrint)}
        onClose={() => setSelectedInvoiceToPrint(null)}
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] text-stone-500">
              Tax status: Agricultural / Raw Milk Exempt · Generated by BA Dairy ERP
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedInvoiceToPrint(null)}
                className="px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg shadow-xs transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Cash Receipt</span>
              </button>
            </div>
          </div>
        }
      >
        {selectedInvoiceToPrint && (
          <div className="printable-sheet p-6 bg-white border border-stone-200 rounded-2xl space-y-5 text-stone-800 text-xs" id="delivery-receipt">
            {/* Header Brand */}
            <div className="border-b-2 border-emerald-800 pb-4 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-800 to-emerald-950 text-white font-black text-xl flex items-center justify-center shadow-md">
                  BA
                </div>
                <div>
                  <h2 className="text-xl font-black tracking-tight text-emerald-950 uppercase">{farmName}</h2>
                  <p className="text-[11px] text-stone-500">Pure Organic Dairy Farm · Fresh Milk Supply Division</p>
                  <p className="text-[10px] text-stone-400">NTN / Registration: 849204-BA · Cash Sales Register</p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-900 border border-emerald-300 font-extrabold rounded-md text-[11px] tracking-wider uppercase">
                  Official Cash Receipt
                </span>
                <div className="text-sm font-mono font-black text-stone-900 mt-1">
                  #{selectedInvoiceToPrint.invoiceNumber}
                </div>
                <div className="text-[11px] text-stone-500">
                  Date: {selectedInvoiceToPrint.date} · {selectedInvoiceToPrint.time || 'Morning'}
                </div>
              </div>
            </div>

            {/* Consignee & Dispatch Information */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Customer / Buyer</span>
                <div className="text-sm font-black text-stone-900 mt-0.5">{selectedInvoiceToPrint.customerName}</div>
                <div className="text-xs text-stone-600 mt-1">
                  Receiver: <b className="text-stone-800">{selectedInvoiceToPrint.receiverName || 'Direct Cash'}</b>
                </div>
              </div>

              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Settlement Status</span>
                <div className="text-xs font-bold text-emerald-800 mt-0.5">
                  Payment: <span className="uppercase font-black text-emerald-900">100% Instant Cash Paid</span>
                </div>
                <div className="text-[11px] text-stone-500 mt-1">Remaining Balance: Rs. 0 (Fully Cleared)</div>
              </div>
            </div>

            {/* Itemized Quality & Pricing Table */}
            <div className="border border-stone-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-100 text-stone-700 font-bold border-b border-stone-200">
                  <tr>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3 text-right">Volume</th>
                    <th className="py-2.5 px-3 text-center">Quality (Fat / SNF)</th>
                    <th className="py-2.5 px-3 text-right">Unit Rate</th>
                    <th className="py-2.5 px-3 text-right">Amount (PKR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  <tr>
                    <td className="py-3 px-3">
                      <div className="font-bold text-stone-900">Fresh Raw Whole Cow Milk</div>
                      <div className="text-[10px] text-stone-400">Pure herd collection, filtered & chilled at 4°C</div>
                    </td>
                    <td className="py-3 px-3 text-right font-extrabold text-stone-900">
                      {selectedInvoiceToPrint.litres} Litres
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold text-[11px] border border-emerald-200">
                        {selectedInvoiceToPrint.fatPercent || '4.1'}% Fat · {selectedInvoiceToPrint.snfPercent || '8.5'}% SNF
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-stone-800">
                      Rs. {selectedInvoiceToPrint.ratePerL}
                    </td>
                    <td className="py-3 px-3 text-right font-black text-stone-900 text-sm">
                      Rs. {Number(selectedInvoiceToPrint.totalAmount || 0).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Total and Paid Summary */}
            <div className="grid grid-cols-2 gap-4 items-end pt-2">
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-[11px] text-stone-600 space-y-1">
                <div className="font-bold text-stone-800">Payment Declaration:</div>
                <p>Received full payment in cash upon milk dispatch. Thank you for your business!</p>
              </div>

              <div className="space-y-1.5 text-xs text-right bg-stone-50 p-3 rounded-xl border border-stone-200">
                <div className="flex justify-between text-stone-600">
                  <span>Gross Delivery Value:</span>
                  <span className="font-bold text-stone-900">Rs. {Number(selectedInvoiceToPrint.totalAmount || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-emerald-800">
                  <span>Cash Paid at Dispatch:</span>
                  <span className="font-bold">Rs. {Number(selectedInvoiceToPrint.totalAmount || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between border-t border-stone-300 pt-1.5 text-sm font-black text-emerald-900">
                  <span>Balance Due:</span>
                  <span>Rs. 0 (Cleared)</span>
                </div>
              </div>
            </div>

            {/* Signatures */}
            <div className="pt-6 grid grid-cols-2 gap-8 text-center text-xs">
              <div className="signature-box pt-3 border-t border-stone-300">
                <div className="font-bold text-stone-900">Dairy Cashier / Milker</div>
                <div className="text-[10px] text-stone-400">Signature & Farm Quality Seal</div>
              </div>
              <div className="signature-box pt-3 border-t border-stone-300">
                <div className="font-bold text-stone-900">Buyer / Customer</div>
                <div className="text-[10px] text-stone-400">Cash Paid & Goods Received</div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
