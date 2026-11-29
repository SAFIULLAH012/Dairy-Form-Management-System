import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { UserCheck, Plus, DollarSign, History, Calendar, Users, Wallet, TrendingDown, Award, Printer, Receipt, CheckCircle2, Trash2 } from 'lucide-react';
import { DirectReportPrinter } from '../domain/services/DirectReportPrinter.ts';

interface WorkersPageProps {
  autoOpenNonce?: number;
}

export const WorkersPage: React.FC<WorkersPageProps> = ({ autoOpenNonce }) => {
  const [workers, setWorkers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddWorkerModal, setShowAddWorkerModal] = useState(false);
  const [selectedLedgerWorker, setSelectedLedgerWorker] = useState<any | null>(null);
  const [ledgerData, setLedgerData] = useState<any | null>(null);

  // Dedicated Salary Payment State (User selects date, custom advance cut)
  const [salaryModalWorker, setSalaryModalWorker] = useState<any | null>(null);
  const [salaryPayForm, setSalaryPayForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    period: `${new Date().toLocaleString('en-US', { month: 'long' })} ${new Date().getFullYear()}`,
    advanceToDeduct: '0',
    bonus: '0',
    notes: '',
  });

  // Dedicated Advance State (When worker takes advance during month)
  const [advanceModalWorker, setAdvanceModalWorker] = useState<any | null>(null);
  const [advanceForm, setAdvanceForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    amount: '',
    notes: '',
  });

  // Worker Registration Form
  const [workerForm, setWorkerForm] = useState({
    name: '',
    phone: '',
    role: 'Milker / Farm Hand',
    joiningDate: new Date().toISOString().slice(0, 10),
    monthlySalary: '35000',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const list = await api.getWorkers();
      // Load ledger summaries in parallel for instant at-a-glance advance display
      const withLedgers = await Promise.all(
        list.map(async (w: any) => {
          try {
            const led = await api.getWorkerLedger(w.id);
            return {
              ...w,
              outstandingAdvance: led?.summary?.outstandingAdvance || 0,
              totalAdvance: led?.summary?.totalAdvance || 0,
              totalSalaryPaid: led?.summary?.totalSalaryPaid || 0,
            };
          } catch {
            return { ...w, outstandingAdvance: 0, totalAdvance: 0, totalSalaryPaid: 0 };
          }
        })
      );
      setWorkers(withLedgers);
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

  // Open Salary Payment Modal
  const handleOpenSalaryModal = (w: any) => {
    setSalaryModalWorker(w);
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    // Default to 2nd of the month or today
    const default2nd = `${yyyy}-${mm}-02`;

    setSalaryPayForm({
      date: default2nd,
      period: `${today.toLocaleString('en-US', { month: 'long' })} ${yyyy}`,
      advanceToDeduct: String(w.outstandingAdvance || 0), // Default to full advance, user can freely edit
      bonus: '0',
      notes: `Salary disbursement for ${today.toLocaleString('en-US', { month: 'long' })} ${yyyy}`,
    });
  };

  // Process Salary Payment with Custom Advance Cut
  const handleConfirmSalaryPayment = async (printSlip: boolean = false) => {
    if (!salaryModalWorker) return;
    const baseSalary = Number(salaryModalWorker.monthlySalary) || 0;
    const advanceBefore = Number(salaryModalWorker.outstandingAdvance) || 0;
    const advanceDeducted = Math.min(advanceBefore, Math.max(0, parseFloat(salaryPayForm.advanceToDeduct || '0') || 0));
    const bonus = Math.max(0, parseFloat(salaryPayForm.bonus || '0') || 0);
    const netPaid = Math.max(0, baseSalary - advanceDeducted + bonus);
    const remainingAdvance = Math.max(0, advanceBefore - advanceDeducted);

    try {
      // 1. If advance is deducted, record Deduction transaction to clear that advance from ledger
      if (advanceDeducted > 0) {
        await api.recordWorkerTx(salaryModalWorker.id, {
          date: salaryPayForm.date,
          type: 'Deduction',
          amount: advanceDeducted,
          notes: `Advance deduction for ${salaryPayForm.period} salary`,
        });
      }

      // 2. If bonus is given, record Bonus transaction
      if (bonus > 0) {
        await api.recordWorkerTx(salaryModalWorker.id, {
          date: salaryPayForm.date,
          type: 'Bonus',
          amount: bonus,
          notes: `Performance bonus for ${salaryPayForm.period}`,
        });
      }

      // 3. Record Salary Payment transaction
      await api.recordWorkerTx(salaryModalWorker.id, {
        date: salaryPayForm.date,
        type: 'Salary Payment',
        amount: netPaid,
        notes: `${salaryPayForm.period} Net Salary Paid (Base ₨ ${baseSalary.toLocaleString()} - Advance ₨ ${advanceDeducted.toLocaleString()}${bonus > 0 ? ` + Bonus ₨ ${bonus.toLocaleString()}` : ''})`,
      });

      if (printSlip) {
        await DirectReportPrinter.printWorkerSalarySlip(salaryModalWorker, {
          salaryDate: salaryPayForm.date,
          period: salaryPayForm.period,
          baseSalary,
          advanceBefore,
          advanceDeducted,
          bonus,
          netPaid,
          remainingAdvance,
          notes: salaryPayForm.notes,
        });
      }

      setSalaryModalWorker(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error processing salary payment');
    }
  };

  // Open Advance Modal
  const handleOpenAdvanceModal = (w: any) => {
    setAdvanceModalWorker(w);
    setAdvanceForm({
      date: new Date().toISOString().slice(0, 10),
      amount: '',
      notes: '',
    });
  };

  // Record Cash Advance
  const handleSaveAdvance = async () => {
    if (!advanceModalWorker || !advanceForm.amount || parseFloat(advanceForm.amount) <= 0) {
      alert('Please enter a valid advance amount.');
      return;
    }
    const amt = parseFloat(advanceForm.amount);
    try {
      await api.recordWorkerTx(advanceModalWorker.id, {
        date: advanceForm.date,
        type: 'Advance',
        amount: amt,
        notes: advanceForm.notes || 'Worker Cash Advance',
      });
      setAdvanceModalWorker(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error recording advance');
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

  const handleDeleteWorker = async (w: any) => {
    const adv = Number(w.outstandingAdvance) || 0;
    const msg =
      adv > 0
        ? `Worker "${w.name}" has ₨ ${adv.toLocaleString()} outstanding advance.\n\nDeleting will CLEAR ALL ADVANCE and payroll records for this worker permanently. Continue?`
        : `Delete worker "${w.name}" and clear all advance & payroll records permanently?`;
    if (!window.confirm(msg)) return;
    try {
      await api.deleteWorker(w.id);
      if (selectedLedgerWorker?.id === w.id) {
        setSelectedLedgerWorker(null);
        setLedgerData(null);
      }
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Error deleting worker');
    }
  };

  // Aggregate KPIs
  const totalMonthlyPayroll = workers.reduce((s, w) => s + (w.monthlySalary || 0), 0);
  const totalOutstandingAdvance = workers.reduce((s, w) => s + (w.outstandingAdvance || 0), 0);
  const activeWorkers = workers.filter(w => w.status === 'Active').length;

  return (
    <div className="min-h-full lg:h-full flex flex-col space-y-3.5 animate-in fade-in duration-150 overflow-y-auto overflow-x-hidden lg:overflow-hidden">
      {/* Top action toolbar */}
      <div className="bg-white rounded-[18px] p-3.5 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 text-sm font-black text-[#202923] tracking-tight">
          <div className="w-8 h-8 rounded-xl bg-[#DDF5E9] flex items-center justify-center text-[#124B38]">
            <UserCheck className="w-4 h-4" />
          </div>
          <div>
            <span>Farm Workforce, Advance &amp; Monthly Salary System</span>
            <div className="text-[10.5px] font-medium text-[#77827B]">
              Monthly salary payments on 2nd of the month with custom advance deduction control
            </div>
          </div>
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Monthly Base Payroll</span>
            <span className="text-xl font-black text-[#124B38] tracking-tight">₨ {totalMonthlyPayroll.toLocaleString('en-PK')}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#DDF5E9] flex items-center justify-center text-[#124B38] shrink-0">
            <Wallet className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Outstanding Advance</span>
            <span className="text-xl font-black text-[#DC5362] tracking-tight">₨ {totalOutstandingAdvance.toLocaleString('en-PK')}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FDF2F2] flex items-center justify-center text-[#DC5362] shrink-0">
            <DollarSign className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Active Staff</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{activeWorkers} <span className="text-xs font-bold text-[#77827B]">workers</span></span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F5F7F6] flex items-center justify-center text-[#202923] shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-[#DDF5E9] rounded-[18px] p-3 border border-[#124B38]/10 flex flex-col justify-center">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#124B38] block">Disbursement Rule</span>
          <span className="text-xs font-bold text-[#124B38] mt-0.5">
            2nd of each month (User can choose custom date &amp; custom advance cut)
          </span>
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
                <th className="px-4 py-2.5">Advance Balance</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[#77827B]">Loading worker records...</td>
                </tr>
              ) : workers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[#77827B]">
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
                      {w.outstandingAdvance > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-black bg-[#FEF3C7] text-[#92400e] border border-[#FDE68A]">
                          ₨ {w.outstandingAdvance.toLocaleString()} Advance
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100">
                          ✓ No Advance
                        </span>
                      )}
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
                          onClick={() => handleOpenSalaryModal(w)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-lg cursor-pointer transition-colors shadow-2xs"
                          title="Disburse Monthly Salary with Custom Advance Deduction"
                        >
                          <Wallet className="w-3.5 h-3.5 text-[#DDF5E9]" />
                          <span>Pay Salary</span>
                        </button>
                        <button
                          onClick={() => handleOpenAdvanceModal(w)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#E9A23B] bg-[#FFF8EC] hover:bg-[#E9A23B]/10 border border-[#E9A23B]/30 rounded-lg cursor-pointer transition-colors"
                          title="Give Cash Advance"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          <span>Advance</span>
                        </button>
                        <button
                          onClick={() => handleOpenLedger(w)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#4686D9] bg-[#F0F5FF] hover:bg-[#4686D9]/10 border border-[#4686D9]/20 rounded-lg cursor-pointer transition-colors"
                          title="View Ledger &amp; Print Slips"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>Ledger</span>
                        </button>
                        <button
                          onClick={() => handleDeleteWorker(w)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#DC5362] bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer transition-colors"
                          title="Delete Worker &amp; Clear All Advance"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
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

      {/* ─── SMART MONTHLY SALARY DISBURSEMENT MODAL ───────────────────────── */}
      <Modal
        title={`Pay Monthly Salary — ${salaryModalWorker?.name || ''}`}
        subtitle={`Base Salary: ₨ ${(salaryModalWorker?.monthlySalary || 0).toLocaleString()} | Current Advance: ₨ ${(salaryModalWorker?.outstandingAdvance || 0).toLocaleString()}`}
        isOpen={Boolean(salaryModalWorker)}
        onClose={() => setSalaryModalWorker(null)}
        maxWidth="md"
        footer={
          <div className="flex items-center justify-between w-full">
            <button
              onClick={() => setSalaryModalWorker(null)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleConfirmSalaryPayment(false)}
                className="px-4 py-2.5 text-xs font-bold text-[#124B38] bg-[#DDF5E9] hover:bg-[#124B38] hover:text-white rounded-xl transition-colors cursor-pointer"
              >
                Confirm Payment
              </button>
              <button
                onClick={() => handleConfirmSalaryPayment(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#DDF5E9]" />
                <span>Confirm &amp; Print Salary Slip</span>
              </button>
            </div>
          </div>
        }
      >
        {salaryModalWorker && (() => {
          const base = Number(salaryModalWorker.monthlySalary) || 0;
          const advBefore = Number(salaryModalWorker.outstandingAdvance) || 0;
          const advCut = Math.min(advBefore, Math.max(0, parseFloat(salaryPayForm.advanceToDeduct || '0') || 0));
          const bns = Math.max(0, parseFloat(salaryPayForm.bonus || '0') || 0);
          const netPayable = Math.max(0, base - advCut + bns);
          const remAdv = Math.max(0, advBefore - advCut);

          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#202923] mb-1.5">Salary Payment Date *</label>
                  <input
                    type="date"
                    value={salaryPayForm.date}
                    onChange={e => setSalaryPayForm({ ...salaryPayForm, date: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
                  />
                  <span className="text-[10px] text-[#77827B] mt-0.5 block">Aap maheeny ki 2 tareekh ya koi bhi custom date select kar saktay hain.</span>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#202923] mb-1.5">Salary Month / Period *</label>
                  <input
                    type="text"
                    value={salaryPayForm.period}
                    onChange={e => setSalaryPayForm({ ...salaryPayForm, period: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
                  />
                </div>
              </div>

              {/* Advance to Deduct (Apni Marzi Se Kaatein) */}
              <div className="p-3.5 bg-[#FFF8EC] rounded-[16px] border border-[#E9A23B]/30 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-[#92400e]">
                    Advance to Deduct this Month (Apni Marzi Se Enter Karein) *
                  </label>
                  <span className="text-[11px] font-black text-[#92400e]">
                    Total Advance Ly Chuka: ₨ {advBefore.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={advBefore}
                    placeholder="Enter amount to deduct"
                    value={salaryPayForm.advanceToDeduct}
                    onChange={e => setSalaryPayForm({ ...salaryPayForm, advanceToDeduct: e.target.value })}
                    className="flex-1 px-3.5 py-2.5 bg-white border border-[#E9A23B]/50 rounded-[14px] text-sm font-black text-[#92400e] outline-none focus:border-[#E9A23B]"
                  />
                  {advBefore > 0 && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setSalaryPayForm({ ...salaryPayForm, advanceToDeduct: String(advBefore) })}
                        className="px-2.5 py-2 bg-white text-[#92400e] hover:bg-[#FEF3C7] border border-[#E9A23B]/40 rounded-xl font-bold text-[10.5px] cursor-pointer"
                      >
                        Full (₨ {advBefore.toLocaleString()})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSalaryPayForm({ ...salaryPayForm, advanceToDeduct: String(Math.round(advBefore / 2)) })}
                        className="px-2.5 py-2 bg-white text-[#92400e] hover:bg-[#FEF3C7] border border-[#E9A23B]/40 rounded-xl font-bold text-[10.5px] cursor-pointer"
                      >
                        Half (₨ {Math.round(advBefore / 2).toLocaleString()})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSalaryPayForm({ ...salaryPayForm, advanceToDeduct: '0' })}
                        className="px-2.5 py-2 bg-white text-[#57534e] hover:bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl font-bold text-[10.5px] cursor-pointer"
                      >
                        No Cut (₨ 0)
                      </button>
                    </div>
                  )}
                </div>
                <div className="text-[10px] text-[#92400e]">
                  Aap jitna advance yahan enter karein gay sirf utna hi iss mahinay ki salary se katey ga. Baki aglay mahinay ke liye bacha rahay ga.
                </div>
              </div>

              {/* Bonus / Allowance */}
              <div>
                <label className="block text-xs font-bold text-[#202923] mb-1.5">Bonus / Extra Allowance (Optional)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={salaryPayForm.bonus}
                  onChange={e => setSalaryPayForm({ ...salaryPayForm, bonus: e.target.value })}
                  className="w-full px-3.5 py-2 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-bold text-[#16A36A] outline-none focus:border-[#124B38]"
                />
              </div>

              {/* Live Settlement Breakdown Card */}
              <div className="bg-[#F5F7F6] p-3.5 rounded-[16px] border border-[#E7ECE8] space-y-2">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#77827B] block">Salary Calculation Summary</span>
                <div className="space-y-1.5 pt-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#57534e]">Base Monthly Salary:</span>
                    <span className="font-bold text-[#202923]">₨ {base.toLocaleString()}</span>
                  </div>
                  {bns > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Performance Bonus:</span>
                      <span className="font-bold">+ ₨ {bns.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-rose-700 font-semibold">
                    <span>Advance Deducted from Salary:</span>
                    <span>- ₨ {advCut.toLocaleString()}</span>
                  </div>
                  <div className="border-t border-[#E7ECE8] pt-2 flex justify-between items-center">
                    <span className="font-black text-sm text-[#124B38]">NET CASH SALARY TO PAY:</span>
                    <span className="font-black text-lg text-[#124B38]">₨ {netPayable.toLocaleString()}</span>
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-[#E7ECE8] flex justify-between items-center text-[11px]">
                  <span className="text-[#77827B]">Remaining Advance for Next Month:</span>
                  <span className={`font-black ${remAdv > 0 ? 'text-[#b45309]' : 'text-emerald-700'}`}>
                    ₨ {remAdv.toLocaleString()} {remAdv === 0 ? '(All Cleared)' : ''}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#202923] mb-1.5">Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Paid in cash on 2nd of the month"
                  value={salaryPayForm.notes}
                  onChange={e => setSalaryPayForm({ ...salaryPayForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] outline-none focus:border-[#124B38]"
                />
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* ─── GIVE CASH ADVANCE MODAL ────────────────────────────────────────── */}
      <Modal
        title={`Give Cash Advance — ${advanceModalWorker?.name || ''}`}
        subtitle={`Current Advance Balance: ₨ ${(advanceModalWorker?.outstandingAdvance || 0).toLocaleString()}`}
        isOpen={Boolean(advanceModalWorker)}
        onClose={() => setAdvanceModalWorker(null)}
        maxWidth="sm"
        footer={
          <>
            <button
              onClick={() => setAdvanceModalWorker(null)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveAdvance}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#E9A23B] hover:bg-[#d97706] rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Record Advance
            </button>
          </>
        }
      >
        {advanceModalWorker && (
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-[#FFF8EC] rounded-[14px] border border-[#E9A23B]/30 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-[#77827B] font-bold block uppercase">Previous Advance Balance</span>
                <span className="text-base font-black text-[#92400e]">
                  ₨ {(advanceModalWorker.outstandingAdvance || 0).toLocaleString()}
                </span>
              </div>
              <DollarSign className="w-6 h-6 text-[#E9A23B]" />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Advance Date *</label>
              <input
                type="date"
                value={advanceForm.date}
                onChange={e => setAdvanceForm({ ...advanceForm, date: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] outline-none focus:border-[#124B38]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Advance Amount (₨) *</label>
              <input
                type="number"
                placeholder="e.g. 5,000"
                value={advanceForm.amount}
                onChange={e => setAdvanceForm({ ...advanceForm, amount: e.target.value })}
                className="w-full px-3.5 py-3 text-base font-black text-[#202923] bg-white border border-[#E7ECE8] rounded-[14px] outline-none focus:border-[#E9A23B]"
              />
            </div>

            {advanceForm.amount && parseFloat(advanceForm.amount) > 0 && (
              <div className="bg-[#F5F7F6] p-2.5 rounded-[12px] border border-[#E7ECE8] flex justify-between items-center text-xs">
                <span className="text-[#57534e]">New Total Advance Balance:</span>
                <span className="font-black text-[#b45309]">
                  ₨ {((advanceModalWorker.outstandingAdvance || 0) + parseFloat(advanceForm.amount)).toLocaleString()}
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Reason / Notes</label>
              <textarea
                rows={2}
                placeholder="e.g. Household expense, medicine advance, etc."
                value={advanceForm.notes}
                onChange={e => setAdvanceForm({ ...advanceForm, notes: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] outline-none focus:border-[#124B38] resize-none"
              />
            </div>
          </div>
        )}
      </Modal>

      {/* ─── ADD WORKER MODAL ──────────────────────────────────────────────── */}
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

      {/* ─── WORKER LEDGER & PRINT SLIP MODAL ──────────────────────────────── */}
      <Modal
        title={`Payroll Ledger — ${selectedLedgerWorker?.name || ''}`}
        subtitle="Complete salary, advance and deduction history"
        isOpen={Boolean(selectedLedgerWorker)}
        onClose={() => setSelectedLedgerWorker(null)}
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-between w-full">
            <span className="text-xs text-[#77827B]">
              Outstanding Advance: <strong className="text-[#b45309]">₨ {(ledgerData?.summary?.outstandingAdvance || 0).toLocaleString()}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => DirectReportPrinter.printWorkerLedger(selectedLedgerWorker?.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#124B38] bg-[#DDF5E9] hover:bg-[#124B38] hover:text-white rounded-xl transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Complete Ledger</span>
              </button>
              <button
                onClick={() => setSelectedLedgerWorker(null)}
                className="px-4 py-2 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          {ledgerData?.summary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-[#FFF8EC] rounded-[16px] border border-[#E9A23B]/20 text-center">
                <span className="text-[10px] text-[#77827B] font-extrabold uppercase tracking-wider block">Total Advance Taken</span>
                <div className="text-base font-black text-[#E9A23B] mt-0.5">
                  ₨ {ledgerData.summary.totalAdvance?.toLocaleString()}
                </div>
              </div>
              <div className="p-3 bg-[#F5F7F6] rounded-[16px] border border-[#E7ECE8] text-center">
                <span className="text-[10px] text-[#77827B] font-extrabold uppercase tracking-wider block">Advance Recovered</span>
                <div className="text-base font-black text-[#202923] mt-0.5">
                  ₨ {ledgerData.summary.totalDeductions?.toLocaleString()}
                </div>
              </div>
              <div className="p-3 bg-[#FDF2F2] rounded-[16px] border border-[#DC5362]/20 text-center">
                <span className="text-[10px] text-[#77827B] font-extrabold uppercase tracking-wider block">Remaining Advance</span>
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
                {ledgerData?.transactions?.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-[#77827B]">No transactions recorded yet for this worker.</td>
                  </tr>
                ) : (
                  ledgerData?.transactions?.map((t: any) => (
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
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>
    </div>
  );
};
