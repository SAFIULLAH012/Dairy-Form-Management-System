import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { AnimalSearchInput } from '../components/AnimalSearchInput.tsx';
import { Stethoscope, Syringe, Plus, CheckCircle, Clock, AlertTriangle, Search, X } from 'lucide-react';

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
      await api.recordVaccination({
        ...vacForm,
        cost: parsedCost != null ? Math.max(0, parsedCost) : undefined,
      });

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

  return (
    <div className="h-full flex flex-col overflow-hidden gap-2.5 animate-in fade-in duration-150">
      {/* Top Toolbar */}
      <div className="shrink-0 bg-white p-3 rounded-xl border border-stone-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Sub-tabs */}
        <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('clinical')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'clinical'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Stethoscope className="w-3.5 h-3.5" />
            <span>Clinical Health Cases</span>
            <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded-full text-[10px]">
              {cases.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('vaccinations')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'vaccinations'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Syringe className="w-3.5 h-3.5" />
            <span>Vaccination & Deworming</span>
            <span className="px-1.5 py-0.2 bg-blue-100 text-blue-800 rounded-full text-[10px]">
              {vaccinations.length}
            </span>
            {overdueVacs.length > 0 && (
              <span className="px-1.5 py-0.2 bg-rose-100 text-rose-700 rounded-full text-[10px] font-bold">
                {overdueVacs.length} due
              </span>
            )}
          </button>
        </div>

        {/* Search & Actions */}
        <div className="flex items-center gap-2.5">
          <div className="relative min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-stone-400" />
            <input
              type="text"
              placeholder={activeTab === 'clinical' ? 'Search cases...' : 'Search vaccines...'}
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

          {activeTab === 'clinical' ? (
            <>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-700 font-medium"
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg shadow-xs transition-colors cursor-pointer"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Record Vaccination</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 bg-white rounded-xl border border-stone-200 shadow-xs overflow-hidden flex flex-col">
        {activeTab === 'clinical' ? (
          /* Clinical Cases Table */
          <div className="flex-1 min-h-0 overflow-y-auto">
            <table className="w-full text-left text-xs text-stone-700">
              <thead className="sticky top-0 z-10 bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Animal ID</th>
                  <th className="p-3">Problem / Symptoms</th>
                  <th className="p-3">Treatment / Medicine</th>
                  <th className="p-3">Follow-up Date</th>
                  <th className="p-3">Cost</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredCases.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-stone-400">
                      No clinical health cases found.
                    </td>
                  </tr>
                ) : (
                  filteredCases.map(c => (
                    <tr key={c.id} className="hover:bg-stone-50/70">
                      <td className="p-3 font-semibold text-stone-900">{c.date}</td>
                      <td className="p-3 font-bold text-emerald-800">{c.animalId}</td>
                      <td className="p-3">
                        <span className="font-bold text-stone-900 block">{c.problem}</span>
                        {c.symptoms && (
                          <span className="text-[10px] text-stone-500">{c.symptoms}</span>
                        )}
                      </td>
                      <td className="p-3 text-stone-600">
                        {c.medicine ? `${c.medicine} (${c.dose || '-'})` : '-'}
                      </td>
                      <td className="p-3 font-medium text-stone-600">{c.followUpDate || '-'}</td>
                      <td className="p-3 font-mono">{c.cost ? `Rs. ${Number(c.cost).toLocaleString()}` : '-'}</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            c.status === 'Open'
                              ? 'bg-rose-100 text-rose-800'
                              : c.status === 'Under Treatment'
                              ? 'bg-amber-100 text-amber-800'
                              : c.status === 'Recovered'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-stone-100 text-stone-700'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => handleOpenEditCase(c)}
                          className="px-2.5 py-1 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded cursor-pointer"
                        >
                          Update
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Vaccination Table */
          <div className="flex-1 min-h-0 overflow-y-auto">
            <table className="w-full text-left text-xs text-stone-700">
              <thead className="sticky top-0 z-10 bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200">
                <tr>
                  <th className="p-3">Animal ID</th>
                  <th className="p-3">Vaccine / Disease</th>
                  <th className="p-3">Product & Dose</th>
                  <th className="p-3">Administered Date</th>
                  <th className="p-3">Next Due Date</th>
                  <th className="p-3">Provider</th>
                  <th className="p-3">Cost</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredVacs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-stone-400">
                      No vaccination or deworming records found.
                    </td>
                  </tr>
                ) : (
                  filteredVacs.map(v => {
                    const isOverdue = v.nextDueDate && v.nextDueDate < todayStr;
                    return (
                      <tr key={v.id} className="hover:bg-stone-50/70">
                        <td className="p-3 font-bold text-emerald-800">{v.animalId}</td>
                        <td className="p-3 font-semibold text-stone-900">{v.vaccineType || v.vaccine}</td>
                        <td className="p-3 text-stone-600">
                          {v.product || '-'} {v.dose && <span className="text-stone-400">({v.dose})</span>}
                        </td>
                        <td className="p-3 font-medium text-stone-700">{v.lastDate || v.administeredDate}</td>
                        <td className="p-3 font-bold">
                          {v.nextDueDate ? (
                            <span className={isOverdue ? 'text-rose-600' : 'text-emerald-700'}>
                              {v.nextDueDate}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="p-3 text-stone-600">{v.provider || '-'}</td>
                        <td className="p-3 font-mono">{v.cost ? `Rs. ${Number(v.cost).toLocaleString()}` : '-'}</td>
                        <td className="p-3">
                          {isOverdue ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                              <AlertTriangle className="w-3 h-3 text-rose-600" /> Overdue
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              <CheckCircle className="w-3 h-3 text-emerald-600" /> Up-to-date
                            </span>
                          )}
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

      {/* Record / Edit Health Case Modal */}
      <Modal
        title={editingCase ? `Update Health Case: ${editingCase.animalId}` : 'New Clinical Health Case'}
        isOpen={showCaseModal}
        onClose={() => setShowCaseModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowCaseModal(false)}
              className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveCase}
              className="px-4 py-2 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg cursor-pointer"
            >
              Save Case
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Animal *</label>
              <select
                value={caseForm.animalId}
                onChange={e => setCaseForm({ ...caseForm, animalId: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg bg-white"
              >
                {cows.map(cow => (
                  <option key={cow.id} value={cow.id}>
                    {cow.id} ({cow.breed})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Date *</label>
              <input
                type="date"
                value={caseForm.date}
                onChange={e => setCaseForm({ ...caseForm, date: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-stone-700 font-bold mb-1">Problem / Symptoms *</label>
            <input
              type="text"
              placeholder="e.g. Mastitis in left rear quarter, off-feed, fever"
              value={caseForm.problem}
              onChange={e => setCaseForm({ ...caseForm, problem: e.target.value })}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Medicine / Treatment</label>
              <input
                type="text"
                placeholder="e.g. Penicillin, Flunixin"
                value={caseForm.medicine}
                onChange={e => setCaseForm({ ...caseForm, medicine: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Dose / Route</label>
              <input
                type="text"
                placeholder="e.g. 20ml IM daily"
                value={caseForm.dose}
                onChange={e => setCaseForm({ ...caseForm, dose: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Status</label>
              <select
                value={caseForm.status}
                onChange={e => setCaseForm({ ...caseForm, status: e.target.value as any })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg bg-white"
              >
                <option value="Open">Open</option>
                <option value="Under Treatment">Under Treatment</option>
                <option value="Follow-up">Follow-up</option>
                <option value="Recovered">Recovered</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Follow-up Date</label>
              <input
                type="date"
                value={caseForm.followUpDate}
                onChange={e => setCaseForm({ ...caseForm, followUpDate: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Veterinarian / Provider</label>
              <input
                type="text"
                placeholder="e.g. Dr. Tariq"
                value={caseForm.provider}
                onChange={e => setCaseForm({ ...caseForm, provider: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Cost (Rs.)</label>
              <input
                type="number"
                placeholder="0"
                value={caseForm.cost}
                onChange={e => setCaseForm({ ...caseForm, cost: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-stone-600 font-semibold mb-1">Diagnosis Notes</label>
            <textarea
              rows={2}
              value={caseForm.notes}
              onChange={e => setCaseForm({ ...caseForm, notes: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
            />
          </div>
        </div>
      </Modal>

      {/* Record Vaccination Modal */}
      <Modal
        title="Record Vaccination or Deworming"
        isOpen={showVacModal}
        onClose={() => setShowVacModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowVacModal(false)}
              className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveVaccination}
              className="px-4 py-2 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg cursor-pointer"
            >
              Save Vaccination
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-stone-600 font-semibold mb-1">Animal Ear Tag / ID *</label>
            <AnimalSearchInput
              animals={cows}
              value={vacForm.animalId}
              onChange={id => setVacForm({ ...vacForm, animalId: id })}
              placeholder="Search ID, tag, breed..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Vaccine / Disease *</label>
              <select
                value={vacForm.vaccineType}
                onChange={e => setVacForm({ ...vacForm, vaccineType: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg bg-white"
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
              <label className="block text-stone-600 font-semibold mb-1">Product / Brand</label>
              <input
                type="text"
                placeholder="e.g. Aftovaxpur"
                value={vacForm.product}
                onChange={e => setVacForm({ ...vacForm, product: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Date Given *</label>
              <input
                type="date"
                value={vacForm.lastDate}
                onChange={e => setVacForm({ ...vacForm, lastDate: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Next Due Date *</label>
              <input
                type="date"
                value={vacForm.nextDueDate}
                onChange={e => setVacForm({ ...vacForm, nextDueDate: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Dose & Route</label>
              <input
                type="text"
                placeholder="e.g. 2ml SC"
                value={vacForm.dose}
                onChange={e => setVacForm({ ...vacForm, dose: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Cost (Rs.)</label>
              <input
                type="number"
                placeholder="0"
                value={vacForm.cost}
                onChange={e => setVacForm({ ...vacForm, cost: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-stone-600 font-semibold mb-1">Administered By / Provider</label>
            <input
              type="text"
              placeholder="e.g. Govt Vet Hospital / Staff Tech"
              value={vacForm.provider}
              onChange={e => setVacForm({ ...vacForm, provider: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-stone-600 font-semibold mb-1">Notes</label>
            <textarea
              rows={2}
              placeholder="e.g. Batch #, reaction or follow-up notes"
              value={vacForm.notes}
              onChange={e => setVacForm({ ...vacForm, notes: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
