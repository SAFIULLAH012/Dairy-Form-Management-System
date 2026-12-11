import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { AnimalSearchInput } from '../components/AnimalSearchInput.tsx';
import {
  Stethoscope,
  Syringe,
  Plus,
  CheckCircle,
  AlertTriangle,
  Search,
  X,
  Pencil,
  Trash2,
} from 'lucide-react';

interface HealthPageProps {
  autoOpenNonce?: number;
}

export const HealthPage: React.FC<HealthPageProps> = ({ autoOpenNonce }) => {
  const [activeTab, setActiveTab] = useState<'clinical' | 'vaccinations'>('clinical');
  const [cases, setCases] = useState<any[]>([]);
  const [vaccinations, setVaccinations] = useState<any[]>([]);
  const [cows, setCows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [showCaseModal, setShowCaseModal] = useState(false);
  const [editingCase, setEditingCase] = useState<any | null>(null);
  const [showVacModal, setShowVacModal] = useState(false);
  const [editingVac, setEditingVac] = useState<any | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Health Case Form
  const [caseForm, setCaseForm] = useState({
    animalId: '',
    date: new Date().toISOString().slice(0, 10),
    problem: '',
    symptoms: '',
    diagnosis: '',
    medicine: '',
    dose: '',
    injection: '',
    provider: '',
    cost: '',
    status: 'Open' as 'Open' | 'Under Treatment' | 'Follow-up' | 'Recovered' | 'Closed',
    followUpDate: '',
    recoveryDate: '',
    notes: '',
  });

  // Vaccination Form
  const [vacForm, setVacForm] = useState({
    animalId: '',
    vaccineType: 'FMD',
    lastDate: new Date().toISOString().slice(0, 10),
    nextDueDate: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
    product: 'Aftovaxpur',
    dose: '2ml SC',
    provider: 'Government Livestock Dept',
    cost: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [list, vacList, animals] = await Promise.all([
        api.getHealthCases(undefined, statusFilter || undefined),
        api.getVaccinations(),
        api.getAnimals(),
      ]);
      setCases(list);
      setVaccinations(vacList);
      setCows(animals);

      if (animals.length > 0 && !caseForm.animalId) {
        setCaseForm(prev => ({ ...prev, animalId: animals[0].id }));
      }
      if (animals.length > 0 && !vacForm.animalId) {
        setVacForm(prev => ({ ...prev, animalId: animals[0].id }));
      }
    } catch (err) {
      console.error('Error loading health data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  useEffect(() => {
    if (autoOpenNonce) {
      if (activeTab === 'vaccinations') {
        setShowVacModal(true);
      } else {
        handleOpenAddCase();
      }
    }
  }, [autoOpenNonce]);

  const handleOpenAddCase = () => {
    setEditingCase(null);
    setCaseForm({
      animalId: cows[0]?.id || '',
      date: new Date().toISOString().slice(0, 10),
      problem: '',
      symptoms: '',
      diagnosis: '',
      medicine: '',
      dose: '',
      injection: '',
      provider: '',
      cost: '',
      status: 'Open',
      followUpDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      recoveryDate: '',
      notes: '',
    });
    setShowCaseModal(true);
  };

  const handleOpenEditCase = (c: any) => {
    setEditingCase(c);
    setCaseForm({
      animalId: c.animalId,
      date: c.date,
      problem: c.problem,
      symptoms: c.symptoms || '',
      diagnosis: c.diagnosis || '',
      medicine: c.medicine || '',
      dose: c.dose || '',
      injection: c.injection || '',
      provider: c.provider || '',
      cost: c.cost ? String(c.cost) : '',
      status: c.status,
      followUpDate: c.followUpDate || '',
      recoveryDate: c.recoveryDate || '',
      notes: c.notes || '',
    });
    setShowCaseModal(true);
  };

  const handleSaveCase = async () => {
    if (!caseForm.problem.trim()) {
      alert('Problem description is required.');
      return;
    }
    try {
      const payload: any = {
        ...caseForm,
        cost: caseForm.cost ? parseFloat(caseForm.cost) : undefined,
        source: editingCase?.source || 'MANUAL',
      };
      if (editingCase) {
        await api.updateHealthCase(editingCase.id, payload);
      } else {
        await api.createHealthCase(payload);
      }
      setShowCaseModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error saving health case');
    }
  };

  const handleOpenEditVac = (v: any) => {
    setEditingVac(v);
    setVacForm({
      animalId: v.animalId || '',
      vaccineType: v.vaccineType || v.vaccine || 'FMD',
      lastDate: v.lastDate || v.administeredDate || new Date().toISOString().slice(0, 10),
      nextDueDate: v.nextDueDate || '',
      product: v.product || '',
      dose: v.dose || '',
      provider: v.provider || '',
      cost: v.cost ? String(v.cost) : '',
      notes: v.notes || '',
    });
    setShowVacModal(true);
  };

  const handleSaveVaccination = async () => {
    if (vacForm.nextDueDate && vacForm.lastDate && vacForm.nextDueDate < vacForm.lastDate) {
      alert('Next due date cannot be earlier than the vaccination date.');
      return;
    }
    const parsedCost = vacForm.cost ? parseFloat(vacForm.cost) : undefined;
    if (vacForm.cost && isNaN(parsedCost!)) {
      alert('Please enter a valid numeric cost.');
      return;
    }
    try {
      const payload = {
        ...vacForm,
        cost: parsedCost != null ? Math.max(0, parsedCost) : undefined,
      };
      if (editingVac) {
        await api.updateVaccination(editingVac.id, payload);
      } else {
        await api.recordVaccination(payload);
      }
      setEditingVac(null);
      setShowVacModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error recording vaccination');
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const overdueVacs = vaccinations.filter(v => v.nextDueDate && v.nextDueDate < todayStr);

  const filteredCases = cases.filter(c => {
    const q = searchTerm.toLowerCase();
    return (
      !q ||
      String(c.animalId || '').toLowerCase().includes(q) ||
      String(c.problem || '').toLowerCase().includes(q) ||
      String(c.medicine || '').toLowerCase().includes(q)
    );
  });

  const filteredVacs = vaccinations.filter(v => {
    const q = searchTerm.toLowerCase();
    return (
      !q ||
      String(v.animalId || '').toLowerCase().includes(q) ||
      String(v.vaccineType || '').toLowerCase().includes(q) ||
      String(v.product || '').toLowerCase().includes(q)
    );
  });

  // KPI Counts
  const activeCases = cases.filter(c => c.status !== 'Recovered' && c.status !== 'Closed').length;
  const currentMonth = new Date().toISOString().slice(0, 7);
  const treatedThisMonth = cases.filter(c => c.status === 'Recovered' && c.date?.startsWith(currentMonth)).length;

  const inputCls = 'w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38]/20 outline-none text-xs text-[#202923]';

  const statusBadge = (status: string) => {
    switch (status) {
      case 'Open': return 'bg-rose-50 text-[#DC5362] border border-rose-200';
      case 'Under Treatment': return 'bg-[#FEF3C7] text-[#E9A23B] border border-amber-200';
      case 'Recovered': return 'bg-[#DDF5E9] text-[#16A36A] border border-green-200';
      default: return 'bg-[#F5F7F6] text-[#77827B] border border-[#E7ECE8]';
    }
  };

  return (
    <div className="lg:h-full flex flex-col lg:overflow-hidden gap-2.5 animate-in fade-in duration-150">

      {/* Toolbar */}
      <div className="shrink-0 bg-white p-3.5 rounded-[18px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3">
        {/* Sub-tabs */}
        <div className="flex items-center gap-1 bg-[#F5F7F6] p-1 rounded-[14px]">
          <button
            onClick={() => setActiveTab('clinical')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'clinical'
                ? 'bg-white text-[#124B38] shadow-sm font-bold'
                : 'text-[#77827B] hover:text-[#202923]'
            }`}
          >
            <Stethoscope className="w-3.5 h-3.5" />
            <span>Clinical Cases</span>
            <span className="px-1.5 py-0.5 bg-[#FEF3C7] text-[#E9A23B] rounded-full text-[10px] font-bold">{cases.length}</span>
          </button>

          <button
            onClick={() => setActiveTab('vaccinations')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'vaccinations'
                ? 'bg-white text-[#124B38] shadow-sm font-bold'
                : 'text-[#77827B] hover:text-[#202923]'
            }`}
          >
            <Syringe className="w-3.5 h-3.5" />
            <span>Vaccination & Deworming</span>
            <span className="px-1.5 py-0.5 bg-[#DDF5E9] text-[#124B38] rounded-full text-[10px] font-bold">{vaccinations.length}</span>
            {overdueVacs.length > 0 && (
              <span className="px-1.5 py-0.5 bg-rose-50 text-[#DC5362] rounded-full text-[10px] font-bold border border-rose-200">
                {overdueVacs.length} due
              </span>
            )}
          </button>
        </div>

        {/* Search & Actions */}
        <div className="flex items-center gap-2.5">
          <div className="relative min-w-[180px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#77827B]" />
            <input
              type="text"
              placeholder={activeTab === 'clinical' ? 'Search cases…' : 'Search vaccines…'}
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-[#F5F7F6] border border-[#E7ECE8] rounded-[12px] focus:outline-none focus:border-[#124B38] focus:bg-white transition-colors text-[#202923]"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer">
                <X className="w-3 h-3 text-[#77827B]" />
              </button>
            )}
          </div>

          {activeTab === 'clinical' ? (
            <>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="text-xs px-3 py-2 bg-[#F5F7F6] border border-[#E7ECE8] rounded-[12px] text-[#77827B] font-medium focus:outline-none focus:border-[#124B38]"
              >
                <option value="">All Statuses</option>
                <option value="Open">Open</option>
                <option value="Under Treatment">Under Treatment</option>
                <option value="Follow-up">Follow-up</option>
                <option value="Recovered">Recovered</option>
                <option value="Closed">Closed</option>
              </select>

              <button
                onClick={handleOpenAddCase}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Case</span>
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setVacForm({
                  animalId: cows[0]?.id || '',
                  vaccineType: 'FMD',
                  lastDate: new Date().toISOString().slice(0, 10),
                  nextDueDate: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
                  product: 'Aftovaxpur',
                  dose: '2ml SC',
                  provider: 'Government Livestock Dept',
                  cost: '',
                  notes: '',
                });
                setShowVacModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Record Vaccination</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {[
          { label: 'Active Cases', value: activeCases, Icon: Stethoscope, bg: 'bg-[#FEF3C7]', ic: 'text-[#E9A23B]', vc: 'text-[#E9A23B]' },
          { label: 'Vaccinations Logged', value: vaccinations.length, Icon: Syringe, bg: 'bg-[#DDF5E9]', ic: 'text-[#124B38]', vc: 'text-[#124B38]' },
          { label: 'Overdue Vaccines', value: overdueVacs.length, Icon: AlertTriangle, bg: 'bg-rose-50', ic: 'text-[#DC5362]', vc: 'text-[#DC5362]' },
          { label: 'Treated This Month', value: treatedThisMonth, Icon: CheckCircle, bg: 'bg-[#DBEAFE]', ic: 'text-[#4686D9]', vc: 'text-[#4686D9]' },
        ].map(({ label, value, Icon, bg, ic, vc }) => (
          <div key={label} className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${bg}`}>
              <Icon className={`w-4 h-4 ${ic}`} />
            </div>
            <div>
              <div className={`text-lg font-black ${vc}`}>{value}</div>
              <div className="text-[10px] font-semibold text-[#77827B]">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Table Area */}
      <div className="lg:flex-1 lg:min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden flex flex-col">
        {activeTab === 'clinical' ? (
          <div className="lg:flex-1 lg:min-h-0 overflow-x-auto lg:overflow-y-auto">
            <table className="w-full text-left text-xs text-[#202923]">
              <thead className="sticky top-0 z-10 bg-[#F5F7F6] border-b border-[#E7ECE8]">
                <tr>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Date</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Animal ID</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Problem / Symptoms</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Treatment</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Follow-up</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Cost</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Status</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECE8]">
                {filteredCases.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-12 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-10 h-10 rounded-full bg-[#F5F7F6] flex items-center justify-center">
                          <Stethoscope className="w-5 h-5 text-[#77827B]" />
                        </div>
                        <span className="text-xs font-semibold text-[#77827B]">No clinical cases found</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredCases.map(c => (
                    <tr key={c.id} className="hover:bg-[#F1FAF5] transition-colors">
                      <td className="p-3 font-semibold text-[#202923]">{c.date}</td>
                      <td className="p-3 font-bold text-[#124B38]">{c.animalId}</td>
                      <td className="p-3">
                        <span className="font-bold text-[#202923] block">{c.problem}</span>
                        {c.symptoms && <span className="text-[10px] text-[#77827B]">{c.symptoms}</span>}
                      </td>
                      <td className="p-3 text-[#77827B]">
                        {c.medicine ? `${c.medicine} (${c.dose || '-'})` : '-'}
                      </td>
                      <td className="p-3 font-medium text-[#77827B]">{c.followUpDate || '-'}</td>
                      <td className="p-3 font-mono text-[#202923]">
                        {c.cost ? `₨ ${Number(c.cost).toLocaleString()}` : '-'}
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${statusBadge(c.status)}`}>
                          {c.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditCase(c)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold text-[#124B38] bg-[#DDF5E9] hover:bg-[#124B38] hover:text-white rounded-lg cursor-pointer transition-colors"
                            title="Edit Health Case"
                          >
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                          <button
                            onClick={() =>
                              setConfirmDelete({
                                title: 'Delete Health Case',
                                message: 'Are you sure you want to delete this record? This action cannot be undone.',
                                onConfirm: async () => {
                                  await api.deleteHealthCase(c.id);
                                  loadData();
                                },
                              })
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-600 hover:text-white rounded-lg cursor-pointer transition-colors"
                            title="Delete Health Case"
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
        ) : (
          <div className="lg:flex-1 lg:min-h-0 overflow-x-auto lg:overflow-y-auto">
            <table className="w-full text-left text-xs text-[#202923]">
              <thead className="sticky top-0 z-10 bg-[#F5F7F6] border-b border-[#E7ECE8]">
                <tr>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Animal ID</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Vaccine / Disease</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Product & Dose</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Administered</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Next Due</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Provider</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Cost</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Status</th>
                  <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECE8]">
                {filteredVacs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-12 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-10 h-10 rounded-full bg-[#F5F7F6] flex items-center justify-center">
                          <Syringe className="w-5 h-5 text-[#77827B]" />
                        </div>
                        <span className="text-xs font-semibold text-[#77827B]">No vaccination records found</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredVacs.map(v => {
                    const isOverdue = v.nextDueDate && v.nextDueDate < todayStr;
                    return (
                      <tr key={v.id} className="hover:bg-[#F1FAF5] transition-colors">
                        <td className="p-3 font-bold text-[#124B38]">{v.animalId}</td>
                        <td className="p-3 font-semibold text-[#202923]">{v.vaccineType || v.vaccine}</td>
                        <td className="p-3 text-[#77827B]">
                          {v.product || '-'} {v.dose && <span className="text-[#77827B]">({v.dose})</span>}
                        </td>
                        <td className="p-3 font-medium text-[#202923]">{v.lastDate || v.administeredDate}</td>
                        <td className="p-3 font-bold">
                          {v.nextDueDate ? (
                            <span className={isOverdue ? 'text-[#DC5362]' : 'text-[#16A36A]'}>{v.nextDueDate}</span>
                          ) : '-'}
                        </td>
                        <td className="p-3 text-[#77827B]">{v.provider || '-'}</td>
                        <td className="p-3 font-mono text-[#202923]">
                          {v.cost ? `₨ ${Number(v.cost).toLocaleString()}` : '-'}
                        </td>
                        <td className="p-3">
                          {isOverdue ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-rose-50 text-[#DC5362] border border-rose-200">
                              <AlertTriangle className="w-3 h-3" /> Overdue
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#DDF5E9] text-[#16A36A] border border-green-200">
                              <CheckCircle className="w-3 h-3" /> Up-to-date
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleOpenEditVac(v)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold text-[#124B38] bg-[#DDF5E9] hover:bg-[#124B38] hover:text-white rounded-lg cursor-pointer transition-colors"
                              title="Edit Vaccination"
                            >
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                            <button
                              onClick={() =>
                                setConfirmDelete({
                                  title: 'Delete Vaccination Record',
                                  message: 'Are you sure you want to delete this record? This action cannot be undone.',
                                  onConfirm: async () => {
                                    await api.deleteVaccination(v.id);
                                    loadData();
                                  },
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-600 hover:text-white rounded-lg cursor-pointer transition-colors"
                              title="Delete Vaccination"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New / Edit Health Case Modal */}
      <Modal
        title={editingCase ? `Update Health Case` : 'New Clinical Health Case'}
        subtitle={editingCase ? editingCase.animalId : 'Record a new clinical health event'}
        isOpen={showCaseModal}
        onClose={() => setShowCaseModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowCaseModal(false)}
              className="px-4 py-2.5 text-xs font-semibold text-[#77827B] hover:bg-[#F5F7F6] hover:text-[#202923] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveCase}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              Save Case
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Animal *</label>
              <select
                value={caseForm.animalId}
                onChange={e => setCaseForm({ ...caseForm, animalId: e.target.value })}
                className={inputCls}
              >
                {cows.map(cow => (
                  <option key={cow.id} value={cow.id}>{cow.id} ({cow.breed})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Date *</label>
              <input
                type="date"
                value={caseForm.date}
                onChange={e => setCaseForm({ ...caseForm, date: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Problem / Symptoms *</label>
            <input
              type="text"
              placeholder="e.g. Mastitis in left rear quarter, off-feed, fever"
              value={caseForm.problem}
              onChange={e => setCaseForm({ ...caseForm, problem: e.target.value })}
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Medicine / Treatment</label>
              <input
                type="text"
                placeholder="e.g. Penicillin, Flunixin"
                value={caseForm.medicine}
                onChange={e => setCaseForm({ ...caseForm, medicine: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Dose / Route</label>
              <input
                type="text"
                placeholder="e.g. 20ml IM daily"
                value={caseForm.dose}
                onChange={e => setCaseForm({ ...caseForm, dose: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Status</label>
              <select
                value={caseForm.status}
                onChange={e => setCaseForm({ ...caseForm, status: e.target.value as any })}
                className={inputCls}
              >
                <option value="Open">Open</option>
                <option value="Under Treatment">Under Treatment</option>
                <option value="Follow-up">Follow-up</option>
                <option value="Recovered">Recovered</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Follow-up Date</label>
              <input
                type="date"
                value={caseForm.followUpDate}
                onChange={e => setCaseForm({ ...caseForm, followUpDate: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Veterinarian / Provider</label>
              <input
                type="text"
                placeholder="e.g. Dr. Tariq"
                value={caseForm.provider}
                onChange={e => setCaseForm({ ...caseForm, provider: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Cost (₨)</label>
              <input
                type="number"
                placeholder="0"
                value={caseForm.cost}
                onChange={e => setCaseForm({ ...caseForm, cost: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Diagnosis Notes</label>
            <textarea
              rows={2}
              value={caseForm.notes}
              onChange={e => setCaseForm({ ...caseForm, notes: e.target.value })}
              className={`${inputCls} resize-none`}
            />
          </div>
        </div>
      </Modal>

      {/* Record Vaccination Modal */}
      <Modal
        title={editingVac ? 'Edit Vaccination Record' : 'Record Vaccination or Deworming'}
        subtitle={editingVac ? editingVac.animalId : 'Administered to animal — schedule next due date'}
        isOpen={showVacModal}
        onClose={() => {
          setEditingVac(null);
          setShowVacModal(false);
        }}
        footer={
          <>
            <button
              onClick={() => {
                setEditingVac(null);
                setShowVacModal(false);
              }}
              className="px-4 py-2.5 text-xs font-semibold text-[#77827B] hover:bg-[#F5F7F6] hover:text-[#202923] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveVaccination}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              {editingVac ? 'Update Vaccination' : 'Save Vaccination'}
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Animal Ear Tag / ID *</label>
            <AnimalSearchInput
              animals={cows}
              value={vacForm.animalId}
              onChange={id => setVacForm({ ...vacForm, animalId: id })}
              placeholder="Search ID, tag, breed…"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Vaccine / Disease *</label>
              <select
                value={vacForm.vaccineType}
                onChange={e => setVacForm({ ...vacForm, vaccineType: e.target.value })}
                className={inputCls}
              >
                <option value="FMD">Foot and Mouth (FMD)</option>
                <option value="HS">Hemorrhagic Septicemia (HS)</option>
                <option value="BQ">Blackleg / Black Quarter (BQ)</option>
                <option value="Anthrax">Anthrax</option>
                <option value="Brucellosis">Brucellosis (RB51/S19)</option>
                <option value="Deworming">Internal Dewormer (Albendazole/Ivermectin)</option>
                <option value="Theileria">Theileriosis (Tick Fever)</option>
                <option value="Other">Other Vaccine</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Product / Brand</label>
              <input
                type="text"
                placeholder="e.g. Aftovaxpur"
                value={vacForm.product}
                onChange={e => setVacForm({ ...vacForm, product: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Date Given *</label>
              <input
                type="date"
                value={vacForm.lastDate}
                onChange={e => setVacForm({ ...vacForm, lastDate: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Next Due Date *</label>
              <input
                type="date"
                value={vacForm.nextDueDate}
                onChange={e => setVacForm({ ...vacForm, nextDueDate: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Dose & Route</label>
              <input
                type="text"
                placeholder="e.g. 2ml SC"
                value={vacForm.dose}
                onChange={e => setVacForm({ ...vacForm, dose: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Cost (₨)</label>
              <input
                type="number"
                placeholder="0"
                value={vacForm.cost}
                onChange={e => setVacForm({ ...vacForm, cost: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Administered By / Provider</label>
            <input
              type="text"
              placeholder="e.g. Govt Vet Hospital / Staff Tech"
              value={vacForm.provider}
              onChange={e => setVacForm({ ...vacForm, provider: e.target.value })}
              className={inputCls}
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Notes</label>
            <textarea
              rows={2}
              placeholder="e.g. Batch #, reaction or follow-up notes"
              value={vacForm.notes}
              onChange={e => setVacForm({ ...vacForm, notes: e.target.value })}
              className={`${inputCls} resize-none`}
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title={confirmDelete?.title || 'Delete Record'}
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
