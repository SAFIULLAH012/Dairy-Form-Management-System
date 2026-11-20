import React, { useEffect, useState, useRef } from 'react';
import { api } from '../api/api.ts';
import { calculateAge, addDays } from '../domain/calculations.ts';
import {
  Search,
  X,
  ArrowLeft,
  Milk,
  Heart,
  Dna,
  Activity,
  Calendar,
  Tag,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertCircle,
  CheckCircle2,
  Printer,
  Sparkles,
  Stethoscope,
  Syringe,
  Clock,
  Check,
  ChevronDown,
} from 'lucide-react';

// ─── Mini bar chart using canvas-free SVG ───────────────────────────────────
const MilkSparkline: React.FC<{ data: number[]; color?: string }> = ({ data, color = '#16a34a' }) => {
  if (!data || data.length === 0) return <span className="text-[10px] text-stone-400">No data</span>;
  const max = Math.max(...data, 0.1);
  const w = 160;
  const h = 40;
  const denom = data.length > 1 ? data.length - 1 : 1;
  const pts = data.map((v, i) => {
    const x = (i / denom) * w;
    const y = h - (v / max) * h;
    return `${x},${y}`;
  });
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
      <polyline
        points={pts.join(' ')}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {data.map((v, i) => {
        const x = (i / denom) * w;
        const y = h - (v / max) * h;
        return <circle key={i} cx={x} cy={y} r={2.5} fill={color} />;
      })}
    </svg>
  );
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getFormattedAge(dob: string): string {
  if (!dob) return '–';
  return calculateAge(dob).display;
}

function statusColor(status: string) {
  if (status === 'Active') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  if (status === 'Sold') return 'bg-blue-100 text-blue-800 border-blue-300';
  return 'bg-rose-100 text-rose-800 border-rose-300';
}

function reproColor(repro: string) {
  if (repro === 'Pregnant') return 'bg-amber-100 text-amber-800';
  if (repro === 'Milking') return 'bg-emerald-100 text-emerald-800';
  if (repro === 'Dry') return 'bg-stone-100 text-stone-700';
  return 'bg-purple-100 text-purple-800';
}

// ─── Cow Card (grid item) ─────────────────────────────────────────────────────
const CowCard: React.FC<{ animal: any; onClick: () => void }> = ({ animal, onClick }) => {
  const initials = (animal.id || 'XX').slice(0, 2).toUpperCase();
  return (
    <button
      onClick={onClick}
      className="bg-white rounded-2xl border border-stone-200 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-200 text-left overflow-hidden group cursor-pointer w-full"
    >
      {/* Photo / Avatar */}
      <div className="relative h-28 bg-gradient-to-br from-emerald-50 to-stone-100 flex items-center justify-center overflow-hidden">
        {animal.photoUrl ? (
          <img src={animal.photoUrl} alt={animal.id} className="w-full h-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-1">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white font-black text-xl flex items-center justify-center shadow-md">
              {initials}
            </div>
            <span className="text-[10px] text-stone-400">No photo</span>
          </div>
        )}
        {/* Sex badge */}
        <span className={`absolute top-2 right-2 text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${
          animal.sex === 'Female' ? 'bg-pink-100 text-pink-700 border-pink-300' : 'bg-sky-100 text-sky-700 border-sky-300'
        }`}>
          {animal.sex === 'Female' ? '♀ Female' : '♂ Male'}
        </span>
      </div>

      {/* Info */}
      <div className="p-3 space-y-2">
        <div>
          <div className="font-extrabold text-stone-900 text-sm truncate group-hover:text-emerald-700 transition-colors">
            {animal.id}
          </div>
          {animal.tag1 && (
            <div className="text-[10px] text-stone-400 flex items-center gap-1 mt-0.5">
              <Tag className="w-2.5 h-2.5" /> {animal.tag1}
            </div>
          )}
        </div>

        <div className="text-[10px] text-stone-600 font-medium">{animal.breed || '–'}</div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${statusColor(animal.status)}`}>
            {animal.status}
          </span>
          {animal.reproStatus && (
            <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${reproColor(animal.reproStatus)}`}>
              {animal.reproStatus}
            </span>
          )}
        </div>

        <div className="flex justify-between text-[10px] text-stone-500 pt-1 border-t border-stone-100">
          <span>🎂 {getFormattedAge(animal.dob)}</span>
          <span className="text-emerald-700 font-bold">{animal.group || '–'}</span>
        </div>
      </div>
    </button>
  );
};

// ─── Profile Detail Panel ─────────────────────────────────────────────────────
const CowProfilePanel: React.FC<{ animal: any; onClose: () => void; onAnimalUpdated?: () => void }> = ({
  animal: initialAnimal,
  onClose,
  onAnimalUpdated,
}) => {
  const [curAnimal, setCurAnimal] = useState(initialAnimal);
  const [milkHistory, setMilkHistory] = useState<any[]>([]);
  const [healthCases, setHealthCases] = useState<any[]>([]);
  const [breedingRecords, setBreedingRecords] = useState<any[]>([]);
  const [vaccinations, setVaccinations] = useState<any[]>([]);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingRepro, setUpdatingRepro] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [anim, milk, health, breeding, vacs, hist] = await Promise.all([
        api.getAnimal(initialAnimal.id),
        api.getAnimalMilkHistory(initialAnimal.id),
        api.getHealthCases(initialAnimal.id),
        api.getBreedingRecords(initialAnimal.id),
        api.getVaccinations(initialAnimal.id),
        api.getTimeline(initialAnimal.id),
      ]);
      if (anim) setCurAnimal(anim);
      setMilkHistory(milk || []);
      setHealthCases(health || []);
      setBreedingRecords(breeding || []);
      setVaccinations(vacs || []);
      setTimeline(hist || []);
    } catch (e) {
      console.error('Failed to load animal detail', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [initialAnimal.id]);

  // Breeding & Pregnancy Calculations
  const sortedBreeding = [...breedingRecords].sort(
    (a, b) => new Date(b.date || b.breedingDate || 0).getTime() - new Date(a.date || a.breedingDate || 0).getTime()
  );
  const latestInsemination = sortedBreeding.find(
    b => b.event === 'Insemination' || b.event === 'A.I.' || b.method === 'A.I.' || b.sireBreedOrId
  ) || sortedBreeding[0];

  const isPregnant = curAnimal.reproStatus === 'Pregnant' || latestInsemination?.status === 'Confirmed Pregnant' || latestInsemination?.status === 'Pregnant';
  const aiDate = latestInsemination?.date || latestInsemination?.breedingDate;

  let daysSinceAI = 0;
  let expectedCalving = '';
  let recommendedDryOff = '';
  let daysRemaining = 0;
  let progressPct = 0;
  let isCheckDue = false;

  if (aiDate) {
    const today = new Date();
    const aiTime = new Date(aiDate + 'T00:00:00').getTime();
    daysSinceAI = Math.max(0, Math.floor((today.getTime() - aiTime) / (1000 * 60 * 60 * 24)));

    expectedCalving = addDays(aiDate, 283);
    recommendedDryOff = addDays(expectedCalving, -60);

    const calvingTime = new Date(expectedCalving + 'T00:00:00').getTime();
    daysRemaining = Math.ceil((calvingTime - today.getTime()) / (1000 * 60 * 60 * 24));
    progressPct = Math.min(100, Math.max(0, Math.round((daysSinceAI / 283) * 100)));

    if (
      daysSinceAI >= 45 &&
      !['Confirmed Pregnant', 'Pregnant', 'Failed', 'Open', 'Failed / Open'].includes(latestInsemination?.status || '')
    ) {
      isCheckDue = true;
    }
  }

  // Quick Action Handlers
  const handleSetReproStatus = async (newRepro: string) => {
    setUpdatingRepro(true);
    try {
      await api.updateAnimal(curAnimal.id, { reproStatus: newRepro });
      setCurAnimal((prev: any) => ({ ...prev, reproStatus: newRepro }));
      if (newRepro === 'Pregnant' && latestInsemination?.id) {
        await api.updateBreedingRecord(latestInsemination.id, { status: 'Confirmed Pregnant' });
      } else if (newRepro === 'Open' && latestInsemination?.id) {
        await api.updateBreedingRecord(latestInsemination.id, { status: 'Failed / Open' });
      }
      const [recs, anim] = await Promise.all([
        api.getBreedingRecords(curAnimal.id),
        api.getAnimal(curAnimal.id),
      ]);
      if (recs) setBreedingRecords(recs);
      if (anim) setCurAnimal(anim);
      if (onAnimalUpdated) onAnimalUpdated();
    } catch (err: any) {
      alert(err.message || 'Failed to update reproductive status');
    } finally {
      setUpdatingRepro(false);
    }
  };

  const handleUpdateBreedingStatus = async (recId: string, status: string) => {
    setUpdatingRepro(true);
    try {
      await api.updateBreedingRecord(recId, { status });
      const newRepro = status === 'Confirmed Pregnant' || status === 'Pregnant' ? 'Pregnant' : (status === 'Failed / Open' || status === 'Open') ? 'Open' : curAnimal.reproStatus;
      if (newRepro !== curAnimal.reproStatus) {
        await api.updateAnimal(curAnimal.id, { reproStatus: newRepro });
        setCurAnimal((prev: any) => ({ ...prev, reproStatus: newRepro }));
      }
      const [recs, anim] = await Promise.all([
        api.getBreedingRecords(curAnimal.id),
        api.getAnimal(curAnimal.id),
      ]);
      if (recs) setBreedingRecords(recs);
      if (anim) setCurAnimal(anim);
      if (onAnimalUpdated) onAnimalUpdated();
    } catch (err: any) {
      alert(err.message || 'Failed to update breeding record status');
    } finally {
      setUpdatingRepro(false);
    }
  };

  const milkValues = milkHistory.slice(0, 14).map((m: any) => m.litres || 0).reverse();
  const avgMilk = milkValues.length > 0 ? milkValues.reduce((a, b) => a + b, 0) / milkValues.length : 0;
  const trend = milkValues.length >= 3
    ? milkValues[milkValues.length - 1] > milkValues[0] ? 'up' : milkValues[milkValues.length - 1] < milkValues[0] ? 'down' : 'flat'
    : 'flat';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="relative w-full max-w-2xl h-full bg-white shadow-2xl overflow-y-auto animate-in slide-in-from-right duration-300"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-gradient-to-r from-[#103b2a] to-[#1a5c40] text-white p-5 flex items-start gap-4">
          <button onClick={onClose} className="mt-0.5 p-1.5 rounded-lg hover:bg-white/20 transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <div className="text-xl font-black truncate">{curAnimal.id}</div>
            <div className="text-emerald-200 text-sm">{curAnimal.breed} · {curAnimal.sex}</div>
          </div>
          <button
            onClick={() => window.print()}
            className="mt-0.5 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white font-bold text-xs transition-colors cursor-pointer shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Passport</span>
          </button>
          {curAnimal.photoUrl && (
            <img src={curAnimal.photoUrl} alt="" className="w-14 h-14 rounded-full object-cover border-2 border-white/50 shadow shrink-0" />
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-10 w-10 border-4 border-emerald-600 border-t-transparent" />
          </div>
        ) : (
          <div className="printable-sheet p-5 space-y-5">
            {/* Printable Official Header (visible on print) */}
            <div className="hidden print:flex items-center justify-between border-b-2 border-emerald-800 pb-3 mb-4">
              <div>
                <h1 className="text-xl font-black text-emerald-950 uppercase tracking-wide">BA Dairy Farm</h1>
                <p className="text-xs text-stone-500">Official Bovine Pedigree, Lactation & Medical Passport</p>
              </div>
              <div className="text-right">
                <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded font-bold text-[10px] uppercase">
                  Verified Herd Passport
                </span>
                <div className="text-[10px] text-stone-400 mt-1">Printed: {new Date().toLocaleDateString()}</div>
              </div>
            </div>

            {/* Key stats */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Age', value: getFormattedAge(curAnimal.dob), icon: Calendar, color: 'text-amber-600' },
                { label: 'Group', value: curAnimal.group || '–', icon: Activity, color: 'text-emerald-700' },
                { label: 'Stage', value: curAnimal.stage || '–', icon: Tag, color: 'text-blue-600' },
              ].map(s => (
                <div key={s.label} className="bg-stone-50 rounded-xl p-3 text-center border border-stone-200">
                  <s.icon className={`w-4 h-4 mx-auto mb-1 ${s.color}`} />
                  <div className="font-extrabold text-stone-900 text-sm">{s.value}</div>
                  <div className="text-[10px] text-stone-500">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Status & Quick Reproductive Controls */}
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${statusColor(curAnimal.status)}`}>
                    {curAnimal.status}
                  </span>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${reproColor(curAnimal.reproStatus)}`}>
                    {curAnimal.reproStatus || 'Unknown'}
                  </span>
                  {curAnimal.milkStatus && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800">
                      🥛 {curAnimal.milkStatus}
                    </span>
                  )}
                </div>

                {/* Direct Repro Status Modifier */}
                {curAnimal.sex === 'Female' && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-stone-600">Change Status:</span>
                    <select
                      value={curAnimal.reproStatus || 'Milking'}
                      disabled={updatingRepro}
                      onChange={e => handleSetReproStatus(e.target.value)}
                      className="text-xs bg-white border border-stone-300 rounded-lg px-2.5 py-1 font-semibold text-stone-800 shadow-xs focus:outline-none focus:border-emerald-600 cursor-pointer disabled:opacity-50"
                    >
                      <option value="Milking">Milking</option>
                      <option value="Pregnant">Pregnant</option>
                      <option value="Dry">Dry</option>
                      <option value="Open">Open</option>
                      <option value="Heifer">Heifer</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* ─── BREEDING & PREGNANCY DOSSIER ────────────────────────────────────────── */}
            {curAnimal.sex === 'Female' && (
              <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-xs space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Dna className="w-4 h-4 text-purple-600" />
                    <span className="font-bold text-stone-800 text-sm">Breeding & Pregnancy Status</span>
                  </div>
                  {isPregnant ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-600" /> Pregnant
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-stone-100 text-stone-700">
                      {curAnimal.reproStatus || 'Not Pregnant'}
                    </span>
                  )}
                </div>

                {latestInsemination ? (
                  <div className="space-y-3">
                    {/* Semen & Insemination Details */}
                    <div className="bg-purple-50/70 border border-purple-100 rounded-lg p-3 text-xs space-y-1.5">
                      <div className="font-bold text-purple-950 flex items-center justify-between">
                        <span>💉 Semen Insemination (A.I. Teeka) Details</span>
                        <span className="text-[11px] font-normal text-purple-700">
                          {daysSinceAI} days ago ({aiDate})
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-stone-700 pt-1">
                        <div>
                          <span className="text-stone-400 block text-[10px]">Sire / Bull ID</span>
                          <span className="font-bold">{latestInsemination.sireBreedOrId || latestInsemination.sireId || 'Standard Straw'}</span>
                        </div>
                        <div>
                          <span className="text-stone-400 block text-[10px]">Inseminator / Vet</span>
                          <span className="font-bold">{latestInsemination.inseminatorName || 'Staff Inseminator'}</span>
                        </div>
                        <div>
                          <span className="text-stone-400 block text-[10px]">Record Status</span>
                          <span className="font-bold text-purple-800">{latestInsemination.status || 'Pending Check'}</span>
                        </div>
                      </div>
                    </div>

                    {/* If Pregnant: Comprehensive Gestation Countdown */}
                    {isPregnant ? (
                      <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-3.5 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-amber-950 text-xs flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                            Gestation Progress: Day {daysSinceAI} of 283 ({progressPct}%)
                          </span>
                          <span className="text-xs font-bold text-amber-800">
                            {daysRemaining > 0 ? `⏳ ${daysRemaining} days remaining` : '⚠️ Expected Delivery Overdue'}
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full bg-amber-200/60 h-2.5 rounded-full overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-amber-500 to-orange-500 h-full rounded-full transition-all duration-500"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>

                        {/* Timeline Highlights */}
                        <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                          <div className="bg-white/80 p-2.5 rounded-lg border border-amber-100">
                            <div className="text-[10px] text-stone-500 uppercase font-bold">🎯 Expected Calving / Delivery</div>
                            <div className="font-black text-amber-950 text-sm mt-0.5">{expectedCalving || 'Calculated from AI'}</div>
                            <div className="text-[10px] text-stone-500">{daysRemaining > 0 ? `${daysRemaining} days left` : 'Due now'}</div>
                          </div>
                          <div className="bg-white/80 p-2.5 rounded-lg border border-amber-100">
                            <div className="text-[10px] text-stone-500 uppercase font-bold">🥛 Recommended Dry-off Date</div>
                            <div className="font-black text-stone-900 text-sm mt-0.5">{recommendedDryOff || '60 days before calving'}</div>
                            <div className="text-[10px] text-stone-500">Stop milking 60d prior</div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* Not Confirmed Pregnant: 60-Day Pregnancy Check Alert & Quick Action Buttons */
                      <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 space-y-3">
                        {isCheckDue && (
                          <div className="flex items-center gap-2 p-2 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                            <div>
                              <span className="font-bold">60-Day Pregnancy Check Due!</span>
                              <div className="text-[11px] text-amber-800">
                                Inseminated {daysSinceAI} days ago. Vet palpation / ultrasound check is recommended now.
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
                          <div className="text-xs text-stone-600">
                            Status after check:{' '}
                            <strong className="text-stone-800">{latestInsemination.status || 'Pending Check'}</strong>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={updatingRepro}
                              onClick={() => handleUpdateBreedingStatus(latestInsemination.id, 'Confirmed Pregnant')}
                              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Confirm Pregnant</span>
                            </button>
                            <button
                              type="button"
                              disabled={updatingRepro}
                              onClick={() => handleUpdateBreedingStatus(latestInsemination.id, 'Failed / Open')}
                              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-stone-200 hover:bg-stone-300 text-stone-800 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Repeat Heat / Open</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Historical Breeding List */}
                    {sortedBreeding.length > 1 && (
                      <div className="pt-2 border-t border-stone-100">
                        <div className="text-[11px] font-bold text-stone-500 mb-1.5 uppercase">Past Breeding History</div>
                        <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                          {sortedBreeding.slice(1).map((b, i) => (
                            <div key={i} className="flex items-center justify-between text-xs p-2 bg-stone-50 rounded-lg border border-stone-100">
                              <div>
                                <span className="font-semibold text-stone-800">{b.event || 'A.I.'}</span>
                                {b.sireBreedOrId && <span className="text-stone-500"> ({b.sireBreedOrId})</span>}
                              </div>
                              <div className="text-stone-500 text-[11px]">
                                {b.date || b.breedingDate} · <span className="font-medium text-stone-700">{b.status || 'Done'}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-stone-400 text-center py-4 bg-stone-50 rounded-lg border border-dashed border-stone-200">
                    No breeding or semen insemination events logged yet for this cow.
                  </div>
                )}
              </div>
            )}

            {/* Milk Production Chart */}
            {curAnimal.sex === 'Female' && (
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Milk className="w-4 h-4 text-emerald-600" />
                    <span className="font-bold text-stone-800 text-sm">Milk Production (last 14 days)</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-bold">
                    {trend === 'up' && <><TrendingUp className="w-3.5 h-3.5 text-emerald-600" /><span className="text-emerald-700">Improving</span></>}
                    {trend === 'down' && <><TrendingDown className="w-3.5 h-3.5 text-rose-600" /><span className="text-rose-700">Declining</span></>}
                    {trend === 'flat' && <><Minus className="w-3.5 h-3.5 text-stone-500" /><span className="text-stone-600">Stable</span></>}
                  </div>
                </div>

                {milkValues.length > 0 ? (
                  <>
                    <MilkSparkline data={milkValues} />
                    <div className="mt-3 flex justify-between text-[11px] text-stone-500 border-t border-stone-100 pt-2">
                      <span>Avg: <strong className="text-stone-800">{avgMilk.toFixed(1)}L/day</strong></span>
                      <span>Peak: <strong className="text-emerald-700">{Math.max(...milkValues).toFixed(1)}L</strong></span>
                      <span>Entries: <strong className="text-stone-800">{milkValues.length}</strong></span>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-6 text-stone-400 text-xs">
                    No individual milk entries recorded for this cow.
                    <br />Record milk in the Milk Production page.
                  </div>
                )}
              </div>
            )}

            {/* ─── HEALTH REPORT & CLINICAL DOSSIER ───────────────────────────────────── */}
            <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-rose-500" />
                  <span className="font-bold text-stone-800 text-sm">Clinical Health & Illness Report</span>
                </div>
                <span className="text-xs text-stone-400">{healthCases.length} records</span>
              </div>

              {healthCases.length === 0 ? (
                <div className="flex items-center gap-2 py-3 text-xs text-emerald-700 bg-emerald-50 rounded-lg px-3">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>No illnesses or health cases recorded. Animal is healthy!</span>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {healthCases.map((h: any, i) => (
                    <div key={i} className="p-3 bg-stone-50 border border-stone-200 rounded-xl text-xs space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-1.5">
                          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                          <div>
                            <div className="font-bold text-stone-900 text-sm">
                              {h.diagnosis || h.problem || 'Clinical Case'}
                            </div>
                            {h.symptoms && (
                              <div className="text-stone-500 text-[11px] mt-0.5">
                                Symptoms: {h.symptoms}
                              </div>
                            )}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            h.status === 'Recovered' || h.status === 'Closed'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : h.status === 'Under Treatment'
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-rose-100 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {h.status || 'Active'}
                        </span>
                      </div>

                      {/* Medicine, Dosage & Doctor */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-white p-2.5 rounded-lg border border-stone-100 text-[11px]">
                        <div>
                          <span className="text-stone-400 block text-[9px] uppercase font-bold">Medicines & Dose</span>
                          <span className="font-semibold text-stone-800">
                            {[h.medicine, h.dose].filter(Boolean).join(' - ') || 'Prescribed treatment'}
                          </span>
                        </div>
                        {h.injection && (
                          <div>
                            <span className="text-stone-400 block text-[9px] uppercase font-bold">💉 Injection</span>
                            <span className="font-semibold text-stone-800">{h.injection}</span>
                          </div>
                        )}
                        <div>
                          <span className="text-stone-400 block text-[9px] uppercase font-bold">👨‍⚕️ Attending Vet</span>
                          <span className="font-semibold text-stone-800">{h.provider || 'Staff Vet'}</span>
                        </div>
                        <div>
                          <span className="text-stone-400 block text-[9px] uppercase font-bold">Treatment Date</span>
                          <span className="font-medium text-stone-700">{h.date}</span>
                        </div>
                        {h.recoveryDate && (
                          <div>
                            <span className="text-stone-400 block text-[9px] uppercase font-bold">Recovered On</span>
                            <span className="font-medium text-emerald-700">{h.recoveryDate}</span>
                          </div>
                        )}
                        {h.cost > 0 && (
                          <div>
                            <span className="text-stone-400 block text-[9px] uppercase font-bold">Cost</span>
                            <span className="font-bold text-stone-900">₨{Number(h.cost).toLocaleString()}</span>
                          </div>
                        )}
                      </div>

                      {h.notes && (
                        <div className="text-[11px] text-stone-500 italic bg-stone-100/50 p-1.5 rounded">
                          Notes: {h.notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Vaccinations summary */}
              {vaccinations.length > 0 && (
                <div className="pt-2 border-t border-stone-100">
                  <div className="flex items-center gap-1.5 font-bold text-stone-700 text-xs mb-2">
                    <Syringe className="w-3.5 h-3.5 text-blue-600" />
                    <span>Immunization / Vaccination Records ({vaccinations.length})</span>
                  </div>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                    {vaccinations.map((v, i) => (
                      <div key={i} className="flex items-center justify-between text-xs p-2 bg-blue-50/50 rounded-lg border border-blue-100">
                        <div>
                          <span className="font-semibold text-stone-800">{v.vaccineName || v.vaccine || 'Vaccine'}</span>
                          {v.product && <span className="text-stone-500"> ({v.product})</span>}
                        </div>
                        <div className="text-stone-500 text-[11px]">
                          Administered: <strong className="text-stone-700">{v.date || v.administeredDate}</strong>
                          {v.nextDueDate && <span className="text-blue-700 ml-1">· Next Due: {v.nextDueDate}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Timeline */}
            {timeline.length > 0 && (
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Activity className="w-4 h-4 text-blue-500" />
                  <span className="font-bold text-stone-800 text-sm">Activity Timeline</span>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {timeline.slice(0, 10).map((t: any, i) => (
                    <div key={i} className="flex gap-3 text-xs">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                      <div>
                        <span className="font-medium text-stone-700">{t.changeType || t.eventType || 'Event'}</span>
                        {t.newValue && <span className="text-stone-500"> → {t.newValue}</span>}
                        <div className="text-stone-400">{t.date || t.createdAt || ''}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Basic info */}
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-4">
              <div className="font-bold text-stone-700 text-xs mb-3 uppercase tracking-wide">Animal Details</div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                {[
                  ['ID', curAnimal.id],
                  ['Cow #', curAnimal.cowNumber || '–'],
                  ['Tag 1', curAnimal.tag1 || '–'],
                  ['Tag 2', curAnimal.tag2 || '–'],
                  ['DOB', curAnimal.dob || '–'],
                  ['Breed', curAnimal.breed || '–'],
                  ['Supplier', curAnimal.supplier || '–'],
                  ['Purchase Date', curAnimal.purchaseDate || '–'],
                  ['Purchase Price', curAnimal.purchasePrice ? `₨${curAnimal.purchasePrice.toLocaleString()}` : '–'],
                  ['Notes', curAnimal.notes || '–'],
                ].map(([k, v]) => (
                  <div key={k}>
                    <span className="text-stone-400">{k}: </span>
                    <span className="font-medium text-stone-800 break-all">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Official Certification & Veterinary Signatures */}
            <div className="pt-6 grid grid-cols-2 gap-8 text-center text-xs">
              <div className="signature-box pt-3 border-t border-stone-300">
                <div className="font-bold text-stone-900">Herd Manager / Registrar</div>
                <div className="text-[10px] text-stone-400">Pedigree Authenticity & Life Event Seal</div>
              </div>
              <div className="signature-box pt-3 border-t border-stone-300">
                <div className="font-bold text-stone-900">Attending Veterinarian</div>
                <div className="text-[10px] text-stone-400">Clinical Health & Immunization Verification</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────
export const CowProfilesPage: React.FC = () => {
  const [animals, setAnimals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sexFilter, setSexFilter] = useState<'All' | 'Female' | 'Male'>('All');
  const [statusFilter, setStatusFilter] = useState('Active');
  const [selectedAnimal, setSelectedAnimal] = useState<any | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const data = await api.getAnimals({ status: statusFilter || undefined });
      setAnimals(data);
    } catch (err) {
      console.error('Failed to load animals', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [statusFilter]);

  const filtered = animals.filter(a => {
    const q = searchTerm.toLowerCase();
    const matchSearch = !q ||
      String(a.id || '').toLowerCase().includes(q) ||
      String(a.tag1 || '').toLowerCase().includes(q) ||
      String(a.breed || '').toLowerCase().includes(q) ||
      String(a.cowNumber || '').toLowerCase().includes(q);
    const matchSex = sexFilter === 'All' || a.sex === sexFilter;
    return matchSearch && matchSex;
  });

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Toolbar */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-stone-400" />
          <input
            type="text"
            placeholder="Search ID, tag, breed, cow number..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:border-emerald-600 focus:bg-white"
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="absolute right-2 top-2 cursor-pointer">
              <X className="w-3.5 h-3.5 text-stone-400" />
            </button>
          )}
        </div>

        {/* Sex filter */}
        <div className="flex rounded-lg overflow-hidden border border-stone-200 text-xs font-bold">
          {(['All', 'Female', 'Male'] as const).map(s => (
            <button
              key={s}
              onClick={() => setSexFilter(s)}
              className={`px-3 py-1.5 cursor-pointer transition-colors ${sexFilter === s ? 'bg-[#16734b] text-white' : 'bg-white text-stone-600 hover:bg-stone-50'}`}
            >
              {s === 'Female' ? '♀ Female' : s === 'Male' ? '♂ Male' : 'All'}
            </button>
          ))}
        </div>

        {/* Status filter */}
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="text-xs px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-700 font-medium"
        >
          <option value="Active">Active</option>
          <option value="Sold">Sold</option>
          <option value="Deceased">Deceased</option>
          <option value="">All Statuses</option>
        </select>

        <span className="ml-auto text-xs font-bold text-stone-500">
          {filtered.length} animals
        </span>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-emerald-600 border-t-transparent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-16 text-center text-stone-400">
          <div className="text-4xl mb-3">🐄</div>
          <div className="font-bold text-stone-600 mb-1">No animals found</div>
          <div className="text-xs">Add animals using Female Cows or Male Animals tabs in the sidebar.</div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filtered.map(animal => (
            <CowCard
              key={animal.id || Math.random()}
              animal={animal}
              onClick={() => setSelectedAnimal(animal)}
            />
          ))}
        </div>
      )}

      {/* Profile Slide-in Panel */}
      {selectedAnimal && (
        <CowProfilePanel
          animal={selectedAnimal}
          onClose={() => setSelectedAnimal(null)}
          onAnimalUpdated={loadAll}
        />
      )}
    </div>
  );
};
