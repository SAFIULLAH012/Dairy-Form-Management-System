import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { UserCheck, Plus, DollarSign, History, Calendar, Users, Wallet, TrendingDown, Award } from 'lucide-react';

interface WorkersPageProps {
  autoOpenNonce?: number;
}

export const WorkersPage: React.FC<WorkersPageProps> = ({ autoOpenNonce }) => {
  const [workers, setWorkers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddWorkerModal, setShowAddWorkerModal] = useState(false);
  const [showTxModal, setShowTxModal] = useState<any | null>(null);
  const [selectedLedgerWorker, setSelectedLedgerWorker] = useState<any | null>(null);
  const [ledgerData, setLedgerData] = useState<any | null>(null);

  // Worker Form
  const [workerForm, setWorkerForm] = useState({
    name: '',
    phone: '',
    role: 'Milker / Farm Hand',
    joiningDate: new Date().toISOString().slice(0, 10),
    monthlySalary: '35000',
    notes: '',
  });

  // Transaction Form
  const [txForm, setTxForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    type: 'Advance' as 'Advance' | 'Salary Payment' | 'Deduction' | 'Bonus',
    amount: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const list = await api.getWorkers();
      setWorkers(list);
    } catch (err) {
      console.error('Error loading workers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (autoOpenNonce) {
      setShowAddWorkerModal(true);
    }
  }, [autoOpenNonce]);

  const handleSaveWorker = async () => {
    if (!workerForm.name.trim()) {
      alert('Worker name is required.');
      return;
    }
    const salary = parseFloat(workerForm.monthlySalary || '0');
    if (isNaN(salary) || salary < 0) {
      alert('Please enter a valid monthly salary (0 or greater).');
      return;
    }

    try {
      await api.createWorker({
        ...workerForm,
        name: workerForm.name.trim(),
        monthlySalary: salary,
        status: 'Active',
      });

      setShowAddWorkerModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error creating worker');
    }
  };

  const handleSaveTx = async () => {
    if (!showTxModal || !txForm.amount || parseFloat(txForm.amount) <= 0) {
      alert('Amount must be greater than zero.');
      return;
    }

    try {
      await api.recordWorkerTx(showTxModal.id, {
        date: txForm.date,
        type: txForm.type,
        amount: parseFloat(txForm.amount),
        notes: txForm.notes,
      });

      setShowTxModal(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error saving worker transaction');
    }
  };

  const handleOpenLedger = async (worker: any) => {
    setSelectedLedgerWorker(worker);
    try {
      const data = await api.getWorkerLedger(worker.id);
      setLedgerData(data);
    } catch (err) {
      console.error(err);
      setLedgerData(null);
    }
  };

  // Aggregate KPIs
  const totalMonthlyPayroll = workers.reduce((s, w) => s + (w.monthlySalary || 0), 0);
  const activeWorkers = workers.filter(w => w.status === 'Active').length;

  return (
    <div className="h-full flex flex-col space-y-3.5 animate-in fade-in duration-150 overflow-hidden">
      {/* Top action toolbar */}
      <div className="bg-white rounded-[18px] p-3.5 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 text-sm font-black text-[#202923] tracking-tight">
          <div className="w-8 h-8 rounded-xl bg-[#DDF5E9] flex items-center justify-center text-[#124B38]">
            <UserCheck className="w-4 h-4" />
          </div>
          <span>Farm Workforce & Salary Ledger</span>
        </div>

        <button
          onClick={() => {
            setWorkerForm({
              name: '',
              phone: '',
              role: 'Milker / Farm Hand',
              joiningDate: new Date().toISOString().slice(0, 10),
              monthlySalary: '35000',
              notes: '',
            });
            setShowAddWorkerModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#DDF5E9]" />
          <span>Register New Worker</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 shrink-0">
        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Monthly Payroll</span>
            <span className="text-xl font-black text-[#DC5362] tracking-tight">₨ {totalMonthlyPayroll.toLocaleString('en-PK', { maximumFractionDigits: 0 })}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FDF2F2] flex items-center justify-center text-[#DC5362] shrink-0">
            <Wallet className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Active Staff</span>
            <span className="text-xl font-black text-[#124B38] tracking-tight">{activeWorkers} <span className="text-xs font-bold text-[#77827B]">workers</span></span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#DDF5E9] flex items-center justify-center text-[#124B38] shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] col-span-2 md:col-span-1">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] mb-1">Advance Policy</p>
          <p className="text-xs text-[#202923] font-medium leading-relaxed">
            Each advance entry is dated individually. Outstanding balance = sum of advances minus deductions & salary payments.
          </p>
        </div>
      </div>

      {/* Workers Table */}
      <div className="flex-1 min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left text-xs text-[#202923]">
            <thead className="bg-[#F5F7F6] text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] border-b border-[#E7ECE8] sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="px-4 py-2.5">Worker</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Phone</th>
                <th className="px-4 py-2.5">Joining Date</th>
                <th className="px-4 py-2.5">Monthly Salary</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#77827B]">Loading worker records...</td>
                </tr>
              ) : workers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#77827B]">
                    No workers registered yet. Click "Register New Worker" to add your first team member.
                  </td>
                </tr>
              ) : (
                workers.map(w => (
                  <tr key={w.id} className="hover:bg-[#F1FAF5]/40 transition-colors">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-xl bg-[#DDF5E9] flex items-center justify-center text-[#124B38] font-black text-xs shrink-0">
                          {w.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-extrabold text-[#202923]">{w.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#202923] text-xs">{w.role}</td>
                    <td className="px-4 py-2.5 text-[#77827B] font-mono text-xs">{w.phone || '—'}</td>
                    <td className="px-4 py-2.5 text-[#77827B] font-semibold">{w.joiningDate}</td>
                    <td className="px-4 py-2.5 font-black text-[#124B38]">
                      ₨ {w.monthlySalary?.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        w.status === 'Active'
                          ? 'bg-[#DDF5E9] text-[#124B38] border-[#16A36A]/20'
                          : 'bg-[#F5F7F6] text-[#77827B] border-[#E7ECE8]'
                      }`}>
                        {w.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => {
                            setShowTxModal(w);
                            setTxForm({
                              date: new Date().toISOString().slice(0, 10),
                              type: 'Advance',
                              amount: '',
                              notes: '',
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#E9A23B] bg-[#FFF8EC] hover:bg-[#E9A23B]/10 border border-[#E9A23B]/30 rounded-lg cursor-pointer transition-colors"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          Advance / Pay
                        </button>
                        <button
                          onClick={() => handleOpenLedger(w)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#4686D9] bg-[#F0F5FF] hover:bg-[#4686D9]/10 border border-[#4686D9]/20 rounded-lg cursor-pointer transition-colors"
                        >
                          <History className="w-3.5 h-3.5" />
                          Ledger
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Worker Modal */}
      <Modal
        title="Register Farm Worker"
        subtitle="Add a new team member to the workforce and payroll system"
        isOpen={showAddWorkerModal}
        onClose={() => setShowAddWorkerModal(false)}
        maxWidth="md"
        footer={
          <>
            <button
              onClick={() => setShowAddWorkerModal(false)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveWorker}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Register Worker
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Full Name *</label>
            <input
              type="text"
              placeholder="e.g. Muhammad Ali"
              value={workerForm.name}
              onChange={e => setWorkerForm({ ...workerForm, name: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Phone Number</label>
              <input
                type="text"
                placeholder="e.g. +92 301 1234567"
                value={workerForm.phone}
                onChange={e => setWorkerForm({ ...workerForm, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Role / Job Title</label>
              <input
                type="text"
                value={workerForm.role}
                onChange={e => setWorkerForm({ ...workerForm, role: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Joining Date</label>
              <input
                type="date"
                value={workerForm.joiningDate}
                onChange={e => setWorkerForm({ ...workerForm, joiningDate: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Monthly Salary (₨)</label>
              <input
                type="number"
                value={workerForm.monthlySalary}
                onChange={e => setWorkerForm({ ...workerForm, monthlySalary: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-sm font-black text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Notes</label>
            <textarea
              rows={2}
              placeholder="Any additional notes about this worker..."
              value={workerForm.notes}
              onChange={e => setWorkerForm({ ...workerForm, notes: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none resize-none"
            />
          </div>
        </div>
      </Modal>

      {/* Record Worker Transaction Modal */}
      <Modal
        title={`Worker Payment — ${showTxModal?.name || ''}`}
        subtitle="Record salary advance, full payment, deduction or bonus"
        isOpen={Boolean(showTxModal)}
        onClose={() => setShowTxModal(null)}
        maxWidth="sm"
        footer={
          <>
            <button
              onClick={() => setShowTxModal(null)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveTx}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Save Transaction
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Transaction Type *</label>
              <select
                value={txForm.type}
                onChange={e => setTxForm({ ...txForm, type: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              >
                <option value="Advance">Salary Advance</option>
                <option value="Salary Payment">Regular Salary Payment</option>
                <option value="Deduction">Deduction (Advance Recovery / Fine)</option>
                <option value="Bonus">Bonus / Performance Reward</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Date *</label>
              <input
                type="date"
                value={txForm.date}
                onChange={e => setTxForm({ ...txForm, date: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Amount (₨) *</label>
            <input
              type="number"
              placeholder="e.g. 5,000"
              value={txForm.amount}
              onChange={e => setTxForm({ ...txForm, amount: e.target.value })}
              className="w-full px-3.5 py-3 text-base font-black text-[#202923] bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Notes</label>
            <textarea
              rows={2}
              placeholder="Reason for advance, salary period covered..."
              value={txForm.notes}
              onChange={e => setTxForm({ ...txForm, notes: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none resize-none"
            />
          </div>
        </div>
      </Modal>

      {/* Worker Ledger Modal */}
      <Modal
        title={`Payroll Ledger — ${selectedLedgerWorker?.name || ''}`}
        subtitle="Complete salary, advance and deduction history"
        isOpen={Boolean(selectedLedgerWorker)}
        onClose={() => setSelectedLedgerWorker(null)}
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs">
          {ledgerData?.summary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-[#FFF8EC] rounded-[16px] border border-[#E9A23B]/20 text-center">
                <span className="text-[10px] text-[#77827B] font-extrabold uppercase tracking-wider block">Total Advance</span>
                <div className="text-base font-black text-[#E9A23B] mt-0.5">
                  ₨ {ledgerData.summary.totalAdvance?.toLocaleString()}
                </div>
              </div>
              <div className="p-3 bg-[#F5F7F6] rounded-[16px] border border-[#E7ECE8] text-center">
                <span className="text-[10px] text-[#77827B] font-extrabold uppercase tracking-wider block">Deductions</span>
                <div className="text-base font-black text-[#202923] mt-0.5">
                  ₨ {ledgerData.summary.totalDeductions?.toLocaleString()}
                </div>
              </div>
              <div className="p-3 bg-[#FDF2F2] rounded-[16px] border border-[#DC5362]/20 text-center">
                <span className="text-[10px] text-[#77827B] font-extrabold uppercase tracking-wider block">Outstanding</span>
                <div className="text-base font-black text-[#DC5362] mt-0.5">
                  ₨ {ledgerData.summary.outstandingAdvance?.toLocaleString()}
                </div>
              </div>
              <div className="p-3 bg-[#DDF5E9] rounded-[16px] border border-[#16A36A]/20 text-center">
                <span className="text-[10px] text-[#77827B] font-extrabold uppercase tracking-wider block">Salary Paid</span>
                <div className="text-base font-black text-[#124B38] mt-0.5">
                  ₨ {ledgerData.summary.totalSalaryPaid?.toLocaleString()}
                </div>
              </div>
            </div>
          )}

          <div className="max-h-64 overflow-y-auto border border-[#E7ECE8] rounded-[16px] overflow-hidden">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-[#F5F7F6] text-[#77827B] font-extrabold uppercase tracking-wider sticky top-0 border-b border-[#E7ECE8]">
                <tr>
                  <th className="px-3.5 py-2">Date</th>
                  <th className="px-3.5 py-2">Type</th>
                  <th className="px-3.5 py-2">Amount</th>
                  <th className="px-3.5 py-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECE8]">
                {ledgerData?.transactions?.map((t: any) => (
                  <tr key={t.id} className="hover:bg-[#F1FAF5]/40">
                    <td className="px-3.5 py-2 font-bold text-[#202923]">{t.date}</td>
                    <td className="px-3.5 py-2">
                      <span
                        className={`font-black text-[10px] px-2 py-0.5 rounded-full border ${
                          t.type === 'Advance'
                            ? 'bg-[#FFF8EC] text-[#E9A23B] border-[#E9A23B]/20'
                            : t.type === 'Salary Payment'
                            ? 'bg-[#DDF5E9] text-[#124B38] border-[#16A36A]/20'
                            : t.type === 'Bonus'
                            ? 'bg-[#F0F5FF] text-[#4686D9] border-[#4686D9]/20'
                            : 'bg-[#F5F7F6] text-[#77827B] border-[#E7ECE8]'
                        }`}
                      >
                        {t.type}
                      </span>
                    </td>
                    <td className="px-3.5 py-2 font-black text-[#202923] font-mono">₨ {t.amount.toLocaleString()}</td>
                    <td className="px-3.5 py-2 text-[#77827B]">{t.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>
    </div>
  );
};
