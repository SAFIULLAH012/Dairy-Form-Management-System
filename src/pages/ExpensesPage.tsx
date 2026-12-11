import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { Receipt, Plus, Calendar, TrendingDown, PieChart, Banknote, Tag, Pencil, Trash2 } from 'lucide-react';

interface ExpensesPageProps {
  autoOpenNonce?: number;
}

export const ExpensesPage: React.FC<ExpensesPageProps> = ({ autoOpenNonce }) => {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [toDate, setToDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<any | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ title: string; message: string; onConfirm: () => Promise<void> } | null>(null);

  const categories = [
    'Feed',
    'Medicine',
    'Supplies',
    'Labour',
    'Electricity',
    'Transport',
    'Repairs',
    'Animal Purchase',
    'Maintenance',
    'Other',
  ];

  const categoryColors: Record<string, string> = {
    Feed: 'bg-[#DDF5E9] text-[#124B38] border-[#16A36A]/20',
    Medicine: 'bg-[#FDF2F2] text-[#DC5362] border-[#DC5362]/20',
    Supplies: 'bg-[#EEF6FF] text-[#1D4ED8] border-[#93C5FD]',
    Labour: 'bg-[#F0F5FF] text-[#4686D9] border-[#4686D9]/20',
    Electricity: 'bg-[#FFF8EC] text-[#E9A23B] border-[#E9A23B]/20',
    Transport: 'bg-[#F5F0FF] text-[#8B5CF6] border-[#8B5CF6]/20',
    Repairs: 'bg-[#FFF3E0] text-[#F57C00] border-[#F57C00]/20',
    'Animal Purchase': 'bg-[#F1FAF5] text-[#1A7254] border-[#1A7254]/20',
    Maintenance: 'bg-[#F5F7F6] text-[#77827B] border-[#E7ECE8]',
    Other: 'bg-[#F5F7F6] text-[#77827B] border-[#E7ECE8]',
  };

  const [formData, setFormData] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: 'Electricity' as any,
    amount: '',
    vendor: '',
    paymentMethod: 'Cash' as any,
    reference: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const list = await api.getExpenses(fromDate, toDate, categoryFilter || undefined);
      setExpenses(list);
    } catch (err) {
      console.error('Error loading expenses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [fromDate, toDate, categoryFilter]);

  useEffect(() => {
    if (autoOpenNonce) {
      setShowAddModal(true);
    }
  }, [autoOpenNonce]);

  const handleOpenEditExpense = (e: any) => {
    setEditingExpense(e);
    setFormData({
      date: e.date || new Date().toISOString().slice(0, 10),
      category: e.category || 'Other',
      amount: e.amount != null ? String(e.amount) : '',
      vendor: e.vendor || '',
      paymentMethod: e.paymentMethod || 'Cash',
      reference: e.reference || '',
      notes: e.notes || '',
    });
    setShowAddModal(true);
  };

  const handleSaveExpense = async () => {
    const amt = parseFloat(formData.amount);
    if (isNaN(amt) || amt <= 0) {
      alert('Valid expense amount is required.');
      return;
    }

    const payload = {
      ...formData,
      amount: amt,
    };
    const wasEditing = editingExpense;
    setEditingExpense(null);
    setShowAddModal(false);
    try {
      if (wasEditing) {
        await api.updateExpense(wasEditing.id, payload);
      } else {
        await api.recordExpense(payload);
      }
      await loadData();
      window.dispatchEvent(new CustomEvent('farm-sync-updated'));
    } catch (err: any) {
      alert(err.message || 'Error saving expense');
    }
  };

  const totalExpenseSum = expenses.reduce((s, e) => s + e.amount, 0);

  // Category breakdown for KPIs
  const topCategory = categories
    .map(cat => ({
      cat,
      total: expenses.filter(e => e.category === cat).reduce((s, e) => s + e.amount, 0),
    }))
    .sort((a, b) => b.total - a.total)[0];

  const monthlyAvg = expenses.length > 0 ? totalExpenseSum / expenses.length : 0;

  return (
    <div className="lg:h-full flex flex-col space-y-3.5 animate-in fade-in duration-150 lg:overflow-hidden">
      {/* Top action toolbar */}
      <div className="bg-white rounded-[18px] p-3.5 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#77827B] uppercase tracking-wider">
            <Calendar className="w-3.5 h-3.5 text-[#124B38]" />
            <span>Period:</span>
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

          <div className="hidden md:flex items-center gap-1.5">
            <span className="text-xs font-extrabold text-[#77827B] uppercase tracking-wider">Category:</span>
            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="text-xs px-3 py-1.5 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] font-semibold focus:border-[#124B38] focus:bg-white outline-none transition-all"
            >
              <option value="">All Categories</option>
              {categories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <button
          onClick={() => {
            setFormData({
              date: new Date().toISOString().slice(0, 10),
              category: 'Electricity',
              amount: '',
              vendor: '',
              paymentMethod: 'Cash',
              reference: '',
              notes: '',
            });
            setShowAddModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#DDF5E9]" />
          <span>Record Farm Expense</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 shrink-0">
        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Period Outlay</span>
            <span className="text-xl font-black text-[#DC5362] tracking-tight">₨ {totalExpenseSum.toLocaleString('en-PK', { maximumFractionDigits: 0 })}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FDF2F2] flex items-center justify-center text-[#DC5362] shrink-0">
            <TrendingDown className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Avg Per Transaction</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">₨ {monthlyAvg.toLocaleString('en-PK', { maximumFractionDigits: 0 })}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FFF8EC] flex items-center justify-center text-[#E9A23B] shrink-0">
            <Banknote className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Top Expense Category</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{topCategory?.cat || '—'}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F0F5FF] flex items-center justify-center text-[#4686D9] shrink-0">
            <PieChart className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Category quick-filter pills */}
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <button
          onClick={() => setCategoryFilter('')}
          className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
            !categoryFilter
              ? 'bg-[#124B38] text-white border-[#124B38]'
              : 'bg-white text-[#77827B] border-[#E7ECE8] hover:text-[#202923] hover:bg-[#F5F7F6]'
          }`}
        >
          All <span className="ml-1 text-[10px]">({expenses.length})</span>
        </button>
        {categories.map(cat => {
          const count = expenses.filter(e => e.category === cat).length;
          if (count === 0) return null;
          return (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat === categoryFilter ? '' : cat)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#124B38] text-white border-[#124B38]'
                  : 'bg-white text-[#77827B] border-[#E7ECE8] hover:text-[#202923] hover:bg-[#F5F7F6]'
              }`}
            >
              {cat} <span className="ml-1 text-[10px]">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Expenses Table */}
      <div className="lg:flex-1 lg:min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left text-xs text-[#202923]">
            <thead className="bg-[#F5F7F6] text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] border-b border-[#E7ECE8] sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Amount</th>
                <th className="px-4 py-2.5">Vendor / Payee</th>
                <th className="px-4 py-2.5">Payment Method</th>
                <th className="px-4 py-2.5">Reference #</th>
                <th className="px-4 py-2.5">Notes</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[#77827B]">Loading expense records...</td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[#77827B]">
                    No expense records found for this period. Click "Record Farm Expense" to log your first entry.
                  </td>
                </tr>
              ) : (
                expenses.map(e => (
                  <tr key={e.id} className="hover:bg-[#FDF2F2]/30 transition-colors">
                    <td className="px-4 py-2.5 font-bold text-[#202923]">{e.date}</td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${categoryColors[e.category] || 'bg-[#F5F7F6] text-[#77827B] border-[#E7ECE8]'}`}>
                        {e.category}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-black text-[#DC5362] text-sm">
                      ₨ {e.amount.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#202923]">{e.vendor || '—'}</td>
                    <td className="px-4 py-2.5">
                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#F5F7F6] border border-[#E7ECE8] text-[#77827B]">
                        {e.paymentMethod}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#77827B] text-xs">{e.reference || '—'}</td>
                    <td className="px-4 py-2.5 text-[#77827B] truncate max-w-xs">{e.notes || '—'}</td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenEditExpense(e)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold text-[#124B38] bg-[#DDF5E9] hover:bg-[#124B38] hover:text-white rounded-lg cursor-pointer transition-colors"
                          title="Edit Expense"
                        >
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                        <button
                          onClick={() =>
                            setConfirmDelete({
                              title: 'Delete Expense Record',
                              message: 'Are you sure you want to delete this expense? Period totals will be updated.',
                              onConfirm: async () => {
                                await api.deleteExpense(e.id);
                                await loadData();
                                window.dispatchEvent(new CustomEvent('farm-sync-updated'));
                              },
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-600 hover:text-white rounded-lg cursor-pointer transition-colors"
                          title="Delete Expense"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {/* Footer summary */}
        {expenses.length > 0 && (
          <div className="shrink-0 px-4 py-2.5 bg-[#F5F7F6] border-t border-[#E7ECE8] flex items-center justify-between">
            <span className="text-xs font-bold text-[#77827B]">{expenses.length} expense records in selected period</span>
            <span className="text-xs font-black text-[#DC5362]">Period Total: ₨ {totalExpenseSum.toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        title={editingExpense ? 'Update Farm Expense' : 'Record Farm Expense'}
        subtitle={editingExpense ? `${editingExpense.category} • ${editingExpense.date}` : 'Log cash outflow for feed, medicine, labour, utilities or any operational cost'}
        isOpen={showAddModal}
        onClose={() => {
          setEditingExpense(null);
          setShowAddModal(false);
        }}
        maxWidth="md"
        footer={
          <>
            <button
              onClick={() => {
                setEditingExpense(null);
                setShowAddModal(false);
              }}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveExpense}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              {editingExpense ? 'Update Expense' : 'Save Expense'}
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Date *</label>
              <input
                type="date"
                value={formData.date}
                onChange={e => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Category *</label>
              <select
                value={formData.category}
                onChange={e => setFormData({ ...formData, category: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              >
                {categories.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Expense Amount (₨) *</label>
            <input
              type="number"
              step="0.01"
              placeholder="e.g. 15,000"
              value={formData.amount}
              onChange={e => setFormData({ ...formData, amount: e.target.value })}
              className="w-full px-3.5 py-3 text-base font-black text-[#DC5362] bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#DC5362] focus:ring-1 focus:ring-[#DC5362]/30 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Vendor / Payee</label>
              <input
                type="text"
                placeholder="e.g. WAPDA, Shell Diesel, Workshop"
                value={formData.vendor}
                onChange={e => setFormData({ ...formData, vendor: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Payment Method</label>
              <select
                value={formData.paymentMethod}
                onChange={e => setFormData({ ...formData, paymentMethod: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              >
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Bill / Receipt #</label>
            <input
              type="text"
              placeholder="e.g. BILL-9921"
              value={formData.reference}
              onChange={e => setFormData({ ...formData, reference: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Notes</label>
            <textarea
              rows={2}
              placeholder="Additional details about this expense..."
              value={formData.notes}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none resize-none"
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title={confirmDelete?.title || 'Delete Expense'}
        message={confirmDelete?.message || 'Are you sure?'}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (confirmDelete) {
            await confirmDelete.onConfirm();
            setConfirmDelete(null);
          }
        }}
      />
    </div>
  );
};
