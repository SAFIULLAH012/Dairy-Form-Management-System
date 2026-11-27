import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { GitBranch, Plus, Sparkles, Baby, TrendingUp, Calendar, Heart, Printer, Syringe, ShieldCheck, Search, Check } from 'lucide-react';
import { calculateBreedingPredictions } from '../domain/calculations.ts';
import { DirectReportPrinter } from '../domain/services/DirectReportPrinter.ts';

interface BreedingPageProps {
  autoOpenNonce?: number;
}

export const BreedingPage: React.FC<BreedingPageProps> = ({ autoOpenNonce }) => {
  const [records, setRecords] = useState<any[]>([]);
  const [cows, setCows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showEventModal, setShowEventModal] = useState(false);
  const [showCalvingModal, setShowCalvingModal] = useState(false);
  const [showGrowthModal, setShowGrowthModal] = useState<any | null>(null);
  const [growthList, setGrowthList] = useState<any[]>([]);

  // Search cow inside breeding modal
  const [cowSearchQuery, setCowSearchQuery] = useState('');

  // Breeding Event Form with requested defaults: Semen ID, Semen Name, Date, Dr. Umair Aslam
  const [eventForm, setEventForm] = useState({
    animalId: '',
    date: new Date().toISOString().slice(0, 10),
    event: 'Insemination' as any,
    breedingMethod: 'AI' as 'AI' | 'Natural' | 'Hormone' | 'Other',
    semenId: 'SEM-402',
    semenName: 'Semex Friesian #402',
    strawNumber: 'SEM-402',
    bullId: '',
    sireBreedOrId: 'Semex Friesian #402',
    injectionName: '',
    injectionBatchOrNo: '',
    injectionDose: '',
    inseminatorName: 'Dr. Umair Aslam',
    status: 'Pending Check',
    notes: '',
  });

  // Calving Workflow Form
  const [calvingForm, setCalvingForm] = useState({
    damId: '',
    calvingDate: new Date().toISOString().slice(0, 10),
    calfSex: 'Female' as 'Female' | 'Male',
    calfId: '',
    calfBreed: 'Friesian Cross',
    birthWeight: '38',
    sireId: '',
    notes: 'Normal unassisted birth',
  });

  // Growth Form
  const [growthForm, setGrowthForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    weightKg: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [recs, femaleCows] = await Promise.all([
        api.getBreedingRecords(),
        api.getAnimals({ sex: 'Female', status: 'Active' }),
      ]);
      setRecords(recs);
      setCows(femaleCows);
      if (femaleCows.length > 0) {
        if (!eventForm.animalId) setEventForm(prev => ({ ...prev, animalId: femaleCows[0].id }));
        if (!calvingForm.damId) setCalvingForm(prev => ({ ...prev, damId: femaleCows[0].id }));
      }
    } catch (err) {
      console.error('Error loading breeding data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (autoOpenNonce) {
      setShowEventModal(true);
    }
  }, [autoOpenNonce]);

  // Real-time biological predictions
  const predictions = calculateBreedingPredictions({
    inseminationDate: eventForm.event === 'Insemination' ? eventForm.date : undefined,
    lastHeatDate: eventForm.event === 'Heat' ? eventForm.date : undefined,
    isPregnant: eventForm.event === 'Pregnant',
  });

  const handleSaveEvent = async () => {
    const today = new Date().toISOString().slice(0, 10);
    if (eventForm.date > today) {
      alert('Breeding event date cannot be in the future.');
      return;
    }
    if (!eventForm.animalId) {
      alert('Please select a cow.');
      return;
    }
    try {
      const status = eventForm.status || (eventForm.event === 'Insemination' ? 'Pending Check' : eventForm.event === 'Pregnant' ? 'Confirmed Pregnant' : 'Completed');
      await api.recordBreedingEvent({
        ...eventForm,
        strawNumber: eventForm.semenId || eventForm.strawNumber,
        sireBreedOrId: eventForm.semenName || eventForm.sireBreedOrId,
        inseminatorName: eventForm.inseminatorName || 'Dr. Umair Aslam',
        status,
      });
      setShowEventModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error recording breeding event');
    }
  };

  const handleSaveCalving = async () => {
    if (!calvingForm.calfId.trim()) {
      alert('New Calf ID is required.');
      return;
    }
    try {
      await api.recordCalving({
        ...calvingForm,
        birthWeight: calvingForm.birthWeight ? parseFloat(calvingForm.birthWeight) : undefined,
      });
      setShowCalvingModal(false);
      loadData();
      alert(`Calf ${calvingForm.calfId} successfully created and registered! Dam updated to Milking Adult.`);
    } catch (err: any) {
      alert(err.message || 'Error processing calving workflow');
    }
  };

  const handleOpenGrowth = async (animal: any) => {
    setShowGrowthModal(animal);
    try {
      const g = await api.getGrowth(animal.animalId || animal.id);
      setGrowthList(g);
    } catch (err) {
      console.error(err);
      setGrowthList([]);
    }
  };

  const handleSaveGrowth = async () => {
    if (!showGrowthModal || !growthForm.weightKg) {
      alert('Weight in KG is required.');
      return;
    }
    try {
      await api.recordGrowth(showGrowthModal.animalId || showGrowthModal.id, {
        date: growthForm.date,
        weightKg: parseFloat(growthForm.weightKg),
        notes: growthForm.notes,
      });
      setGrowthForm({ date: new Date().toISOString().slice(0, 10), weightKg: '', notes: '' });
      const updated = await api.getGrowth(showGrowthModal.animalId || showGrowthModal.id);
      setGrowthList(updated);
    } catch (err: any) {
      alert(err.message || 'Error recording growth');
    }
  };

  // KPI Counts
  const inseminationsCount = records.filter(r => r.event === 'Insemination').length;
  const pregnantCount = records.filter(r => r.event === 'Pregnant' || (r.status || '').includes('Pregnant')).length;
  const expectedCalvings = records.filter(r => r.expectedCalvingDate).length;

  const inputCls = 'w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38]/20 outline-none text-xs text-[#202923]';

  const eventBadge = (event: string) => {
    switch (event) {
      case 'Pregnant': return 'bg-[#FEF3C7] text-[#E9A23B]';
      case 'Calving': return 'bg-purple-50 text-purple-700';
      case 'Insemination': return 'bg-[#DBEAFE] text-[#4686D9]';
      default: return 'bg-[#F5F7F6] text-[#77827B]';
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden gap-2.5 animate-in fade-in duration-150">

      {/* Toolbar */}
      <div className="shrink-0 bg-white p-3.5 rounded-[18px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#202923]">
          <GitBranch className="w-4 h-4 text-[#124B38]" />
          <span>Reproductive Cycles &amp; Gestation Management</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => DirectReportPrinter.printBreedingReport()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#581c87] bg-[#f3e8ff] hover:bg-[#581c87] hover:text-white rounded-xl transition-colors cursor-pointer"
            title="Print Full Reproduction, Insemination &amp; Gestation Audit Dossier"
          >
            <Printer className="w-4 h-4" />
            <span>Print Breeding Report</span>
          </button>

          <button
            onClick={() => {
              setCalvingForm({
                damId: cows[0]?.id || '',
                calvingDate: new Date().toISOString().slice(0, 10),
                calfSex: 'Female',
                calfId: `CALF-${Date.now().toString().slice(-4)}`,
                calfBreed: 'Friesian Cross',
                birthWeight: '38',
                sireId: '',
                notes: '',
              });
              setShowCalvingModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#124B38] bg-[#DDF5E9] hover:bg-[#124B38] hover:text-white rounded-xl transition-colors cursor-pointer"
          >
            <Baby className="w-4 h-4" />
            <span>Record Calving</span>
          </button>

          <button
            onClick={() => setShowEventModal(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record Breeding Event</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="shrink-0 grid grid-cols-4 gap-2.5">
        {[
          { label: 'Total Records', value: records.length, Icon: GitBranch, bg: 'bg-[#DDF5E9]', ic: 'text-[#124B38]', vc: 'text-[#124B38]' },
          { label: 'Inseminations', value: inseminationsCount, Icon: Heart, bg: 'bg-[#DBEAFE]', ic: 'text-[#4686D9]', vc: 'text-[#4686D9]' },
          { label: 'Confirmed Pregnant', value: pregnantCount, Icon: Baby, bg: 'bg-[#FEF3C7]', ic: 'text-[#E9A23B]', vc: 'text-[#E9A23B]' },
          { label: 'Expected Calvings', value: expectedCalvings, Icon: Calendar, bg: 'bg-rose-50', ic: 'text-[#DC5362]', vc: 'text-[#DC5362]' },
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

      {/* Info Banner */}
      <div className="shrink-0 bg-[#DDF5E9] rounded-[14px] px-4 py-2.5 text-xs text-[#124B38] border border-[#124B38]/10">
        💡 <b>Scientific Predictions:</b> Insemination triggers a <b>~283-day</b> gestation expected calving date and a <b>~60-day</b> prior dry-off target. Heat events compute a <b>~21-day</b> next-heat monitoring reminder.
      </div>

      {/* Table */}
      <div className="flex-1 min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto">
          <table className="w-full text-left text-xs text-[#202923]">
            <thead className="sticky top-0 z-10 bg-[#F5F7F6] border-b border-[#E7ECE8]">
              <tr>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Date</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Cow ID &amp; Lactation</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Breeding Event &amp; Method</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Semen ID (Straw #)</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Semen Name (Sire / Breed)</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Doctor / Vet</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Exp. Calving (283d)</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Dry-off (-60d)</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Next Heat (~21d)</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Growth</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8]">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-10 h-10 rounded-full bg-[#F5F7F6] flex items-center justify-center">
                        <GitBranch className="w-5 h-5 text-[#77827B]" />
                      </div>
                      <span className="text-xs font-semibold text-[#77827B]">No breeding records found</span>
                    </div>
                  </td>
                </tr>
              ) : (
                records.map(r => {
                  const cowObj = cows.find(c => c.id === r.animalId);
                  const lactNum = cowObj?.lactationNumber !== undefined ? cowObj.lactationNumber : 1;
                  const isBull = r.breedingMethod === 'Natural' ||
                    (Boolean(r.bullId) && !r.strawNumber && !r.semenId) ||
                    (r.sireBreedOrId && !r.strawNumber && /\bbull\b/i.test(r.sireBreedOrId) && !/\bstraw\b/i.test(r.sireBreedOrId));

                  return (
                    <tr key={r.id} className="hover:bg-[#F1FAF5] transition-colors">
                      <td className="p-3 font-semibold text-[#202923]">{r.date}</td>
                      <td className="p-3">
                        <div className="font-extrabold text-[#124B38] text-xs flex items-center gap-1.5">
                          <span>{r.animalId}</span>
                          <span className="bg-amber-100 text-amber-900 px-1.5 py-0.2 rounded text-[9.5px] font-black border border-amber-200">
                            Lact #{lactNum}
                          </span>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-col gap-1 items-start">
                          <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${eventBadge(r.event)}`}>
                            {r.event}
                          </span>
                          {isBull ? (
                            <span className="text-[9.5px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-100">
                              🐂 Natural Bull
                            </span>
                          ) : (r.semenId || r.strawNumber || r.event === 'Insemination' || r.breedingMethod === 'AI') ? (
                            <span className="text-[9.5px] font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-100">
                              💉 A.I. Straw
                            </span>
                          ) : r.injectionName ? (
                            <span className="text-[9.5px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">
                              💉 Hormone Inj
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="p-3 font-bold text-purple-900">
                        {isBull ? `🐂 ${r.bullId || r.sireBreedOrId || 'Farm Bull'}` : (r.semenId || r.strawNumber || '—')}
                      </td>
                      <td className="p-3 text-[#202923] font-semibold">
                        {isBull ? (r.bullId || 'Natural Bull Service') : (r.semenName || r.sireBreedOrId || '—')}
                      </td>
                      <td className="p-3 text-[#124B38] font-bold">
                        {r.inseminatorName || 'Dr. Umair Aslam'}
                      </td>
                      <td className="p-3 font-bold text-[#202923]">
                        {r.expectedCalvingDate ? (
                          <span className="flex items-center gap-1 text-[#124B38]">
                            <Calendar className="w-3.5 h-3.5" />
                            {r.expectedCalvingDate}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="p-3 font-medium text-[#77827B]">{r.recommendedDryOffDate || '—'}</td>
                      <td className="p-3 font-medium text-[#77827B]">{r.expectedNextHeatDate || '—'}</td>
                      <td className="p-3">
                        <button
                          onClick={() => handleOpenGrowth(r)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#124B38] hover:underline cursor-pointer"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                          Growth Log
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Breeding Event Modal */}
      <Modal
        title="Record Breeding / Insemination Event"
        subtitle="Search cow, enter semen ID & name, date, and doctor details"
        isOpen={showEventModal}
        onClose={() => setShowEventModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowEventModal(false)}
              className="px-4 py-2.5 text-xs font-semibold text-[#77827B] hover:bg-[#F5F7F6] hover:text-[#202923] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveEvent}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              Save Breeding Record
            </button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs">
          {/* Cow Search & Selection Box */}
          <div className="bg-[#F5F7F6] p-3 rounded-[14px] border border-[#E7ECE8] space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-[#202923] flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-[#124B38]" />
                <span>Search &amp; Select Cow *</span>
              </label>
              {(() => {
                const cur = cows.find(c => c.id === eventForm.animalId);
                return cur ? (
                  <span className="text-[10.5px] font-extrabold text-[#124B38] bg-[#DDF5E9] px-2 py-0.5 rounded-md flex items-center gap-1">
                    <Check className="w-3 h-3 text-[#124B38]" /> Selected: {cur.id}
                  </span>
                ) : null;
              })()}
            </div>

            <div className="relative">
              <input
                type="text"
                placeholder="Type cow Tag / ID / Breed (e.g. C-101, Sahiwal, High)..."
                value={cowSearchQuery}
                onChange={e => setCowSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 bg-white border border-[#E7ECE8] rounded-[12px] text-xs outline-none focus:border-[#124B38] font-medium"
              />
              <Search className="w-3.5 h-3.5 text-[#77827B] absolute left-2.5 top-2.5" />
            </div>

            {/* Quick Filtered Cows Chips */}
            <div className="max-h-28 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
              {cows
                .filter(c =>
                  !cowSearchQuery ||
                  c.id.toLowerCase().includes(cowSearchQuery.toLowerCase()) ||
                  (c.tag1 && c.tag1.toLowerCase().includes(cowSearchQuery.toLowerCase())) ||
                  (c.breed && c.breed.toLowerCase().includes(cowSearchQuery.toLowerCase())) ||
                  (c.group && c.group.toLowerCase().includes(cowSearchQuery.toLowerCase()))
                )
                .map(cow => {
                  const isSelected = eventForm.animalId === cow.id;
                  const lact = cow.lactationNumber !== undefined ? cow.lactationNumber : 1;
                  return (
                    <button
                      key={cow.id}
                      type="button"
                      onClick={() => setEventForm({ ...eventForm, animalId: cow.id })}
                      className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'bg-[#124B38] text-white border-[#124B38] shadow-xs'
                          : 'bg-white hover:bg-[#F1FAF5] border-[#E7ECE8] text-[#202923]'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-extrabold text-xs">{cow.id}</span>
                        <span className={`text-[9px] px-1 py-0.2 rounded font-black ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-[#FEF3C7] text-[#92400e]'
                        }`}>
                          Lact #{lact}
                        </span>
                      </div>
                      <div className={`text-[9.5px] truncate mt-0.5 ${isSelected ? 'text-emerald-100' : 'text-[#77827B]'}`}>
                        {cow.breed || 'Cross'} · {cow.reproStatus || 'Open'}
                      </div>
                    </button>
                  );
                })}
            </div>

            {/* Selected Cow Detail Banner */}
            {(() => {
              const cur = cows.find(c => c.id === eventForm.animalId);
              if (!cur) return null;
              const lact = cur.lactationNumber !== undefined ? cur.lactationNumber : 1;
              return (
                <div className="bg-white p-2 rounded-[12px] border border-[#124B38]/20 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-black text-[#124B38]">{cur.id}</span>
                    <span className="text-[#77827B] ml-1.5 font-medium">({cur.breed || 'Cross'} · {cur.group || 'High'} Group)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="bg-amber-100 text-amber-900 font-extrabold px-2 py-0.5 rounded text-[10px] border border-amber-200">
                      Lactation #{lact} ({lact} calves calved)
                    </span>
                    <span className="bg-emerald-100 text-emerald-900 font-bold px-2 py-0.5 rounded text-[10px] border border-emerald-200">
                      {cur.reproStatus || 'Open'}
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Date & Doctor (Default Dr. Umair Aslam, custom selectable) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Breeding Date (Default / Custom) *</label>
              <input
                type="date"
                value={eventForm.date}
                onChange={e => setEventForm({ ...eventForm, date: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Attending Doctor / Inseminator *</label>
              <input
                type="text"
                placeholder="Dr. Umair Aslam"
                value={eventForm.inseminatorName}
                onChange={e => setEventForm({ ...eventForm, inseminatorName: e.target.value })}
                className={`${inputCls} font-bold text-[#124B38]`}
              />
              <span className="text-[9.5px] text-[#77827B] mt-0.5 block">Default: Dr. Umair Aslam (Aap change bhi kar saktay hain)</span>
            </div>
          </div>

          {/* Semen ID & Semen Name (Default / Custom) */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Semen ID / Straw # (Default / Custom) *</label>
              <input
                type="text"
                placeholder="e.g. SEM-402, ST-101"
                value={eventForm.semenId}
                onChange={e => setEventForm({ ...eventForm, semenId: e.target.value, strawNumber: e.target.value })}
                className={`${inputCls} font-bold text-purple-900`}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Semen Name / Sire Breed (Default / Custom) *</label>
              <input
                type="text"
                placeholder="e.g. Semex Friesian #402"
                value={eventForm.semenName}
                onChange={e => setEventForm({ ...eventForm, semenName: e.target.value, sireBreedOrId: e.target.value })}
                className={`${inputCls} font-bold text-[#202923]`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Event Type *</label>
              <select
                value={eventForm.event}
                onChange={e => setEventForm({ ...eventForm, event: e.target.value as any })}
                className={inputCls}
              >
                <option value="Insemination">Insemination (AI / Natural Service)</option>
                <option value="Heat">Heat Detected</option>
                <option value="Pregnancy Check">Pregnancy Diagnosis (PD Check)</option>
                <option value="Pregnant">Confirmed Pregnant</option>
                <option value="Not Pregnant">Not Pregnant (Open)</option>
                <option value="Repeat">Repeat Breeder</option>
                <option value="Dry-off">Dry-off Transition</option>
                <option value="Nil">Nil (Non-responsive)</option>
                <option value="Other">Other Event</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Service Method *</label>
              <select
                value={eventForm.breedingMethod}
                onChange={e => setEventForm({ ...eventForm, breedingMethod: e.target.value as any })}
                className={inputCls}
              >
                <option value="AI">💉 Artificial Insemination (A.I. Straw)</option>
                <option value="Natural">🐂 Natural Service (Bull)</option>
                <option value="Hormone">💉 Hormonal Therapy / Injection</option>
                <option value="Other">Routine Check / Other</option>
              </select>
            </div>
          </div>

          {/* Biological Predictions */}
          {(predictions.expectedCalvingDate || predictions.expectedNextHeatDate) && (
            <div className="p-3 bg-[#F1FAF5] rounded-[14px] border border-[#DDF5E9] space-y-1 text-xs">
              <span className="font-bold text-[#124B38] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#1A7254]" />
                Automatic Gestation &amp; Cycle Projections:
              </span>
              {predictions.expectedCalvingDate && (
                <div className="text-[#1A7254]">• Expected Calving Date: <b>{predictions.expectedCalvingDate}</b> (+283 days)</div>
              )}
              {predictions.recommendedDryOffDate && (
                <div className="text-[#1A7254]">• Recommended Dry-off Target: <b>{predictions.recommendedDryOffDate}</b> (60 days before calving)</div>
              )}
              {predictions.expectedNextHeatDate && (
                <div className="text-[#1A7254]">• Expected Next Heat: <b>{predictions.expectedNextHeatDate}</b> (~21 days)</div>
              )}
            </div>
          )}

          {/* Dynamic Service Inputs: Natural Bull */}
          {eventForm.breedingMethod === 'Natural' && (
            <div className="p-3 bg-sky-50/60 rounded-[14px] border border-sky-100 space-y-2.5">
              <span className="font-bold text-sky-950 block text-[11px]">🐂 Natural Service Bull Details</span>
              <div>
                <label className="text-[10.5px] font-bold text-[#57534e] mb-1 block">Bull Name / Tag ID *</label>
                <input
                  type="text"
                  placeholder="e.g. Bull #12 (Pure Sahiwal), Sultan"
                  value={eventForm.bullId}
                  onChange={e => setEventForm({ ...eventForm, bullId: e.target.value, sireBreedOrId: e.target.value, semenName: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {/* Injection & Hormonal details (Optional / Protocol) */}
          <div className="p-3 bg-emerald-50/60 rounded-[14px] border border-emerald-100 space-y-2.5">
            <span className="font-bold text-emerald-950 block text-[11px]">💉 Injection / Medicine Administered (Optional / Protocol)</span>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] font-bold text-[#57534e] mb-1 block">Injection Name</label>
                <input
                  type="text"
                  placeholder="e.g. Dalmazin, Conceptal, Lutalyse"
                  value={eventForm.injectionName}
                  onChange={e => setEventForm({ ...eventForm, injectionName: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-[#57534e] mb-1 block">Batch / Vial #</label>
                <input
                  type="text"
                  placeholder="e.g. B-9980"
                  value={eventForm.injectionBatchOrNo}
                  onChange={e => setEventForm({ ...eventForm, injectionBatchOrNo: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-[#57534e] mb-1 block">Dose</label>
                <input
                  type="text"
                  placeholder="e.g. 2 ml IM"
                  value={eventForm.injectionDose}
                  onChange={e => setEventForm({ ...eventForm, injectionDose: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Notes &amp; Protocol Details</label>
            <input
              type="text"
              placeholder="e.g. First service post-calving, Ovsynch protocol day 0"
              value={eventForm.notes}
              onChange={e => setEventForm({ ...eventForm, notes: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      </Modal>

      {/* Record Calving Modal */}
      <Modal
        title="Record Calving & Register Newborn Calf"
        subtitle="Automatically updates dam status to Milking Adult"
        isOpen={showCalvingModal}
        onClose={() => setShowCalvingModal(false)}
        maxWidth="lg"
        footer={
          <>
            <button
              onClick={() => setShowCalvingModal(false)}
              className="px-4 py-2.5 text-xs font-semibold text-[#77827B] hover:bg-[#F5F7F6] hover:text-[#202923] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveCalving}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              Complete Calving & Create Calf
            </button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs">
          <div className="p-2.5 bg-[#DDF5E9] border border-[#124B38]/10 rounded-[14px] text-[#0C382B] text-xs">
            ✨ This workflow automatically:
            <br />1. Registers the new calf in the farm herd with dam/sire pedigree.
            <br />2. Updates mother (Dam) to Adult Milking status.
            <br />3. Creates initial birth weight growth record.
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Mother (Dam) *</label>
              <select
                value={calvingForm.damId}
                onChange={e => setCalvingForm({ ...calvingForm, damId: e.target.value })}
                className={inputCls}
              >
                {cows.map(cow => (
                  <option key={cow.id} value={cow.id}>{cow.id} ({cow.breed})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Calving Date *</label>
              <input
                type="date"
                value={calvingForm.calvingDate}
                onChange={e => setCalvingForm({ ...calvingForm, calvingDate: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">New Calf ID / Tag *</label>
              <input
                type="text"
                placeholder="e.g. C-105"
                value={calvingForm.calfId}
                onChange={e => setCalvingForm({ ...calvingForm, calfId: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Calf Sex *</label>
              <select
                value={calvingForm.calfSex}
                onChange={e => setCalvingForm({ ...calvingForm, calfSex: e.target.value as any })}
                className={inputCls}
              >
                <option value="Female">Female (Heifer Calf)</option>
                <option value="Male">Male (Bull Calf)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Calf Breed</label>
              <input
                type="text"
                value={calvingForm.calfBreed}
                onChange={e => setCalvingForm({ ...calvingForm, calfBreed: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Birth Weight (KG)</label>
              <input
                type="number"
                step="0.1"
                placeholder="e.g. 38"
                value={calvingForm.birthWeight}
                onChange={e => setCalvingForm({ ...calvingForm, birthWeight: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Father (Sire ID / Straw)</label>
            <input
              type="text"
              placeholder="e.g. Semex Bull #901"
              value={calvingForm.sireId}
              onChange={e => setCalvingForm({ ...calvingForm, sireId: e.target.value })}
              className={inputCls}
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Calving Notes</label>
            <textarea
              rows={2}
              value={calvingForm.notes}
              onChange={e => setCalvingForm({ ...calvingForm, notes: e.target.value })}
              className={`${inputCls} resize-none`}
            />
          </div>
        </div>
      </Modal>

      {/* Growth History Modal */}
      <Modal
        title="Weight & Growth Log"
        subtitle={showGrowthModal?.animalId || ''}
        isOpen={Boolean(showGrowthModal)}
        onClose={() => setShowGrowthModal(null)}
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs">
          {/* Add measurement */}
          <div className="p-3 bg-[#F5F7F6] border border-[#E7ECE8] rounded-[14px] space-y-2">
            <span className="font-bold text-[#202923] block">Add Weighing Measurement</span>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="date"
                value={growthForm.date}
                onChange={e => setGrowthForm({ ...growthForm, date: e.target.value })}
                className="px-3 py-2 bg-white border border-[#E7ECE8] rounded-[12px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38]/20 outline-none text-xs text-[#202923]"
              />
              <input
                type="number"
                step="0.1"
                placeholder="Weight (KG) e.g. 65"
                value={growthForm.weightKg}
                onChange={e => setGrowthForm({ ...growthForm, weightKg: e.target.value })}
                className="px-3 py-2 bg-white border border-[#E7ECE8] rounded-[12px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38]/20 outline-none text-xs text-[#202923] font-bold"
              />
              <button
                onClick={handleSaveGrowth}
                className="px-3 py-2 font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-[12px] cursor-pointer text-xs transition-colors"
              >
                Record Weight
              </button>
            </div>
          </div>

          {/* Growth Table */}
          <div className="border border-[#E7ECE8] rounded-[14px] overflow-hidden">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-[#F5F7F6] border-b border-[#E7ECE8]">
                <tr>
                  <th className="p-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Date</th>
                  <th className="p-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Weight (KG)</th>
                  <th className="p-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Age at Weighing</th>
                  <th className="p-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">ADG (kg/day)</th>
                  <th className="p-2.5 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECE8]">
                {growthList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-[#77827B]">No weight measurements recorded yet.</td>
                  </tr>
                ) : (
                  growthList.map(g => (
                    <tr key={g.id} className="hover:bg-[#F1FAF5] transition-colors">
                      <td className="p-2.5 font-medium text-[#202923]">{g.date}</td>
                      <td className="p-2.5 font-extrabold text-[#124B38]">{g.weightKg} KG</td>
                      <td className="p-2.5 text-[#77827B]">{g.ageDaysAtWeighing} days</td>
                      <td className="p-2.5 font-bold text-[#16A36A]">
                        {g.averageDailyGain ? `${g.averageDailyGain} kg/day` : '—'}
                      </td>
                      <td className="p-2.5 text-[#77827B]">{g.notes || '-'}</td>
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
