import React, { useEffect, useState, useRef } from 'react';
import { api } from '../api/api.ts';
import { calculateAge, addDays } from '../domain/calculations.ts';
import { DirectReportPrinter } from '../domain/services/DirectReportPrinter.ts';
import { Modal } from '../components/Modal.tsx';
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
  Sparkles,
  Stethoscope,
  Syringe,
  Clock,
  Check,
  ChevronDown,
  Plus,
  Upload,
  Wheat,
  Printer,
  Pencil,
  FileSpreadsheet,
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
  if (status === 'Active') return 'bg-[#F1FAF5] text-[#124B38] border-[#DDF5E9]';
  if (status === 'Sold') return 'bg-[#EBF3FC] text-[#4686D9] border-[#D6E7FC]';
  return 'bg-[#FDF2F2] text-[#DC5362] border-[#F9D2D2]';
}

function reproColor(repro: string) {
  if (repro === 'Pregnant') return 'bg-[#FFF8ED] text-[#E9A23B] border border-[#FBE3B5]';
  if (repro === 'Milking') return 'bg-[#F1FAF5] text-[#16A36A] border border-[#DDF5E9]';
  if (repro === 'Dry') return 'bg-[#F5F7F6] text-[#77827B] border border-[#E7ECE8]';
  return 'bg-[#F5F0FA] text-[#7C3AED] border border-[#EBDFF8]';
}

// ─── Cow Card (grid item) ─────────────────────────────────────────────────────
const CowCard: React.FC<{ animal: any; onClick: () => void }> = ({ animal, onClick }) => {
  return (
    <button
      onClick={onClick}
      className="bg-white rounded-[18px] border border-[#E7ECE8] shadow-2xs hover:shadow-md hover:border-[#124B38]/40 hover:-translate-y-0.5 transition-all duration-200 text-left overflow-hidden group cursor-pointer w-full flex flex-col justify-between"
    >
      {/* Photo / Avatar */}
      <div className="relative h-28 bg-[#F5F7F6] border-b border-[#E7ECE8] flex items-center justify-center overflow-hidden">
        {animal.photoUrl ? (
          <img src={animal.photoUrl} alt={animal.id} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-[#77827B]">
            <div className="w-12 h-12 rounded-2xl bg-[#E7ECE8] text-[#124B38] font-bold text-sm flex items-center justify-center shadow-2xs font-mono">
              {(animal.id || 'COW').slice(-3)}
            </div>
            <span className="text-[10px] text-[#77827B] font-medium tracking-wide">No Photo</span>
          </div>
        )}
        {/* Sex badge */}
        <span className={`absolute top-2.5 right-2.5 text-[9.5px] font-bold px-2 py-0.5 rounded-full border shadow-2xs ${
          animal.sex === 'Female' ? 'bg-[#FDF2F2] text-[#DC5362] border-[#F9D2D2]' : 'bg-[#EBF3FC] text-[#4686D9] border-[#D6E7FC]'
        }`}>
          {animal.sex === 'Female' ? '♀ Female' : '♂ Male'}
        </span>
      </div>

      {/* Info */}
      <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
        <div>
          <div className="font-extrabold text-[#202923] text-sm truncate group-hover:text-[#124B38] transition-colors tracking-tight">
            {animal.id}
          </div>
          {animal.tag1 && animal.tag1 !== animal.id && (
            <div className="text-[10.5px] text-[#77827B] flex items-center gap-1 mt-0.5 font-medium">
              <Tag className="w-2.5 h-2.5 text-[#124B38]" /> {animal.tag1}
            </div>
          )}
          <div className="text-[11px] text-[#77827B] font-medium mt-0.5 truncate">{animal.breed || '–'}</div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${statusColor(animal.status)}`}>
            {animal.status}
          </span>
          {animal.reproStatus && (
            <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${reproColor(animal.reproStatus)}`}>
              {animal.reproStatus}
            </span>
          )}
        </div>

        <div className="flex justify-between text-[10.5px] text-[#77827B] pt-2 border-t border-[#E7ECE8]">
          <span>{getFormattedAge(animal.dob)}</span>
          <span className="text-[#124B38] font-bold bg-[#F1FAF5] px-2 py-0.2 rounded-md border border-[#DDF5E9]">
            {animal.group || '–'}
          </span>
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
  const [feedHistory, setFeedHistory] = useState<any[]>([]);
  const [groupCowCount, setGroupCowCount] = useState<number>(0);
  const [availableGroups, setAvailableGroups] = useState<string[]>(['High', 'Medium', 'Low', 'Dry']);
  const [editingStats, setEditingStats] = useState(false);
  const [editLactation, setEditLactation] = useState(String(initialAnimal.lactationNumber ?? 1));
  const [editGroup, setEditGroup] = useState(initialAnimal.group || 'High');
  const [editStage, setEditStage] = useState(initialAnimal.stage || 'Adult');
  const [savingStats, setSavingStats] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updatingRepro, setUpdatingRepro] = useState(false);

  // Custom Date Filters for Cow Dossier
  const [milkDateFrom, setMilkDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [milkDateTo, setMilkDateTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [hoveredPoint, setHoveredPoint] = useState<{ date: string; totalLitres: number; morningLitres: number; eveningLitres: number; x: number; y: number } | null>(null);

  const [feedDateFrom, setFeedDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [feedDateTo, setFeedDateTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [hoveredFeedDate, setHoveredFeedDate] = useState<{ date: string; x: number; topY: number; items: { feedType: string; color: string; kg: number; maund: number }[] } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const targetGroup = initialAnimal.group || 'High';
      const [anim, milk, health, breeding, vacs, hist, feedTxs, grpAnimals, grpList] = await Promise.all([
        api.getAnimal(initialAnimal.id),
        api.getAnimalDailyMilkHistory(initialAnimal.id),
        api.getHealthCases(initialAnimal.id),
        api.getBreedingRecords(initialAnimal.id),
        api.getVaccinations(initialAnimal.id),
        api.getTimeline(initialAnimal.id),
        api.getFeedTransactions(undefined, undefined, targetGroup).catch(() => []),
        api.getAnimals({ status: 'Active', group: targetGroup }).catch(() => []),
        api.getGroups().catch(() => ['High', 'Medium', 'Low', 'Dry']),
      ]);
      if (anim) {
        setCurAnimal(anim);
        setEditLactation(String(anim.lactationNumber ?? 1));
        setEditGroup(anim.group || 'High');
        setEditStage(anim.stage || 'Adult');
      }
      if (grpList && grpList.length > 0) setAvailableGroups(grpList);
      setMilkHistory(milk || []);
      setHealthCases(health || []);
      setBreedingRecords(breeding || []);
      setVaccinations(vacs || []);
      setTimeline(hist || []);
      setFeedHistory(feedTxs || []);
      setGroupCowCount((grpAnimals && grpAnimals.length) || 1);
    } catch (e) {
      console.error('Failed to load animal detail', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [initialAnimal.id]);

  // Feed & Daily Cost Calculations (Rozana Khercha)
  let totalFeedMaund = 0;
  let totalFeedKg = 0;
  let totalFeedCost = 0;
  const distinctFeedDays = new Set<string>();

  for (const f of feedHistory) {
    const cCount = f.cowCount > 0 ? f.cowCount : (groupCowCount || 1);
    const m = (f.maund || 0) / cCount;
    const k = (f.kg || f.maund * 40 || 0) / cCount;
    const c = (f.totalCost || 0) / cCount;
    totalFeedMaund += m;
    totalFeedKg += k;
    totalFeedCost += c;
    if (f.date) distinctFeedDays.add(f.date);
  }

  const daysFedCount = Math.max(1, distinctFeedDays.size);
  const avgDailyMaund = feedHistory.length > 0 ? totalFeedMaund / daysFedCount : 0;
  const avgDailyCost = feedHistory.length > 0 ? totalFeedCost / daysFedCount : 0;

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
  const handleSetMilkStatus = async (newMilkStatus: string) => {
    setUpdatingRepro(true);
    try {
      await api.updateAnimal(curAnimal.id, { milkStatus: newMilkStatus });
      setCurAnimal((prev: any) => ({ ...prev, milkStatus: newMilkStatus }));
      const anim = await api.getAnimal(curAnimal.id);
      if (anim) setCurAnimal(anim);
      if (onAnimalUpdated) onAnimalUpdated();
    } catch (err: any) {
      alert(err.message || 'Failed to update milk status');
    } finally {
      setUpdatingRepro(false);
    }
  };

  const handleSetReproStatus = async (newRepro: string) => {
    setUpdatingRepro(true);
    try {
      const updates: any = { reproStatus: newRepro };
      if (newRepro === 'Milking') updates.milkStatus = 'Milking';
      else if (newRepro === 'Dry') updates.milkStatus = 'Dry';
      await api.updateAnimal(curAnimal.id, updates);
      setCurAnimal((prev: any) => ({ ...prev, ...updates }));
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

  // Daily-grain: use totalLitres per day (one point per date)
  const milkValues = milkHistory.slice(0, 14).map((m: any) => Number(m.totalLitres ?? m.litres ?? 0)).reverse();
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
          {curAnimal.photoUrl && (
            <img src={curAnimal.photoUrl} alt="" className="w-14 h-14 rounded-full object-cover border-2 border-white/50 shadow shrink-0" />
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-10 w-10 border-4 border-emerald-600 border-t-transparent" />
          </div>
        ) : (
          <div className="p-5 space-y-5">

            {/* Key stats (Age + Editable Lactation, Group, Stage) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Profile Overview
                </span>
                {!editingStats ? (
                  <button
                    onClick={() => {
                      setEditLactation(String(curAnimal.lactationNumber ?? 1));
                      setEditGroup(curAnimal.group || availableGroups[0] || 'High');
                      setEditStage(curAnimal.stage || 'Adult');
                      setEditingStats(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit Lactation / Group / Stage</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={savingStats}
                      onClick={async () => {
                        setSavingStats(true);
                        try {
                          const updated = await api.updateAnimal(
                            curAnimal.id,
                            {
                              ...(curAnimal.sex === 'Female' ? { lactationNumber: Math.max(0, parseInt(editLactation || '0', 10) || 0) } : {}),
                              group: editGroup,
                              stage: editStage,
                            }
                          );
                          setCurAnimal(updated);
                          setEditingStats(false);
                          onAnimalUpdated?.();
                          await loadData();
                        } catch (e: any) {
                          alert(e.message || 'Failed to update cow profile');
                        } finally {
                          setSavingStats(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      <span>{savingStats ? 'Saving...' : 'Save Changes'}</span>
                    </button>
                    <button
                      disabled={savingStats}
                      onClick={() => setEditingStats(false)}
                      className="px-2.5 py-1 text-[11px] font-bold text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-stone-50 rounded-xl p-3 text-center border border-stone-200">
                  <Calendar className="w-4 h-4 mx-auto mb-1 text-amber-600" />
                  <div className="font-extrabold text-stone-900 text-sm">{getFormattedAge(curAnimal.dob)}</div>
                  <div className="text-[10px] text-stone-500">Age</div>
                </div>

                <div className={`rounded-xl p-3 text-center border ${editingStats ? 'bg-purple-50/50 border-purple-300' : 'bg-stone-50 border-stone-200'}`}>
                  <Tag className="w-4 h-4 mx-auto mb-1 text-purple-600" />
                  {editingStats && curAnimal.sex === 'Female' ? (
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={editLactation}
                      onChange={e => setEditLactation(e.target.value)}
                      className="w-20 mx-auto text-center px-2 py-1 text-xs font-extrabold text-stone-900 bg-white border border-purple-300 rounded-lg outline-none focus:border-purple-600"
                    />
                  ) : (
                    <div className="font-extrabold text-stone-900 text-sm">
                      {curAnimal.sex === 'Female' ? `Lactation #${curAnimal.lactationNumber !== undefined ? curAnimal.lactationNumber : 1}` : 'N/A'}
                    </div>
                  )}
                  <div className="text-[10px] text-stone-500 mt-0.5">Lactation</div>
                </div>

                <div className={`rounded-xl p-3 text-center border ${editingStats ? 'bg-emerald-50/50 border-emerald-300' : 'bg-stone-50 border-stone-200'}`}>
                  <Activity className="w-4 h-4 mx-auto mb-1 text-emerald-700" />
                  {editingStats ? (
                    <select
                      value={editGroup}
                      onChange={e => setEditGroup(e.target.value)}
                      className="w-full px-2 py-1 text-xs font-extrabold text-stone-900 bg-white border border-emerald-300 rounded-lg outline-none focus:border-emerald-600"
                    >
                      {availableGroups.map(g => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  ) : (
                    <div className="font-extrabold text-stone-900 text-sm">{curAnimal.group || '–'}</div>
                  )}
                  <div className="text-[10px] text-stone-500 mt-0.5">Group</div>
                </div>

                <div className={`rounded-xl p-3 text-center border ${editingStats ? 'bg-blue-50/50 border-blue-300' : 'bg-stone-50 border-stone-200'}`}>
                  <Tag className="w-4 h-4 mx-auto mb-1 text-blue-600" />
                  {editingStats ? (
                    <select
                      value={editStage}
                      onChange={e => setEditStage(e.target.value)}
                      className="w-full px-2 py-1 text-xs font-extrabold text-stone-900 bg-white border border-blue-300 rounded-lg outline-none focus:border-blue-600"
                    >
                      <option value="Calf">Calf</option>
                      <option value="Heifer">Heifer</option>
                      <option value="Adult">Adult</option>
                      <option value="Male">Male</option>
                      <option value="Breeding Bull">Breeding Bull</option>
                    </select>
                  ) : (
                    <div className="font-extrabold text-stone-900 text-sm">{curAnimal.stage || '–'}</div>
                  )}
                  <div className="text-[10px] text-stone-500 mt-0.5">Stage</div>
                </div>
              </div>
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

                {/* Direct Milk & Repro Status Modifiers */}
                {curAnimal.sex === 'Female' && (
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-stone-600">Milk:</span>
                      <select
                        value={curAnimal.milkStatus || 'Milking'}
                        disabled={updatingRepro}
                        onChange={e => handleSetMilkStatus(e.target.value)}
                        className="text-xs bg-white border border-sky-300 rounded-lg px-2.5 py-1 font-semibold text-sky-900 shadow-xs focus:outline-none focus:border-sky-600 cursor-pointer disabled:opacity-50"
                      >
                        <option value="Milking">Milking</option>
                        <option value="Dry">Dry</option>
                        <option value="Not Milking">Not Milking</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-stone-600">Repro:</span>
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

            {/* ─── INTERACTIVE MILK PRODUCTION DOSSIER & SVG CURVE (CUSTOM DATES) ─── */}
            {curAnimal.sex === 'Female' && (() => {
              const filteredMilk = milkHistory
                .filter((m: any) => (!milkDateFrom || m.date >= milkDateFrom) && (!milkDateTo || m.date <= milkDateTo))
                .sort((a: any, b: any) => a.date.localeCompare(b.date));

              const totL = filteredMilk.reduce((s: number, m: any) => s + (Number(m.totalLitres ?? m.litres) || 0), 0);
              const avgL = filteredMilk.length > 0 ? (totL / filteredMilk.length).toFixed(1) : '0.0';
              const maxL = Math.max(1, ...filteredMilk.map((m: any) => Number(m.totalLitres ?? m.litres) || 0));

              const W = 520;
              const H = 90;
              const baselineY = 74;
              const topY = 16;
              const hRange = baselineY - topY;

              const points = filteredMilk.map((m: any, i: number) => {
                const x = 16 + (i / Math.max(1, filteredMilk.length - 1)) * (W - 32);
                const y = baselineY - ((Number(m.totalLitres ?? m.litres) || 0) / maxL) * hRange;
                return { ...m, x, y };
              });

              const polylinePoints = points.map((p: any) => `${p.x},${p.y}`).join(' ');

              return (
                <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Milk className="w-4 h-4 text-emerald-600" />
                      <div>
                        <span className="font-bold text-stone-800 text-sm block">Milk Yield Dossier</span>
                        <span className="text-[10px] font-bold">Avg: {avgL} L/day</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-1 text-[11px] bg-stone-50 border border-stone-200 px-2 py-1 rounded-lg">
                        <input
                          type="date"
                          value={milkDateFrom}
                          onChange={e => setMilkDateFrom(e.target.value)}
                          className="bg-transparent text-[11px] font-semibold text-stone-700 outline-none"
                        />
                        <span className="text-stone-400">to</span>
                        <input
                          type="date"
                          value={milkDateTo}
                          onChange={e => setMilkDateTo(e.target.value)}
                          className="bg-transparent text-[11px] font-semibold text-stone-700 outline-none"
                        />
                      </div>
                      <button
                        onClick={() => DirectReportPrinter.printCowMilkReport(curAnimal.id, milkDateFrom, milkDateTo)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg shadow-xs cursor-pointer transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print Milk Report</span>
                      </button>
                    </div>
                  </div>

                  {filteredMilk.length > 0 ? (
                    <div className="relative pt-1 pb-1 flex items-center justify-center bg-stone-50 rounded-xl border border-stone-100 p-2">
                      <div className="w-full relative">
                        <svg
                          viewBox={`0 0 ${W} ${H}`}
                          className="w-full h-24 overflow-visible select-none"
                          preserveAspectRatio="none"
                          onMouseMove={e => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const mouseX = ((e.clientX - rect.left) / rect.width) * W;
                            let closest = points[0];
                            let minDist = Math.abs(mouseX - points[0].x);
                            for (let i = 1; i < points.length; i++) {
                              const dist = Math.abs(mouseX - points[i].x);
                              if (dist < minDist) {
                                minDist = dist;
                                closest = points[i];
                              }
                            }
                            setHoveredPoint(closest);
                          }}
                          onMouseLeave={() => setHoveredPoint(null)}
                        >
                          {/* Baseline */}
                          <line x1="10" y1={baselineY} x2={W - 10} y2={baselineY} stroke="#e5e7eb" strokeWidth="1" />

                          {/* Histogram lines */}
                          {points.map((p: any, idx: number) => (
                            <line
                              key={idx}
                              x1={p.x}
                              y1={baselineY}
                              x2={p.x}
                              y2={p.y}
                              stroke="#dcfce7"
                              strokeWidth="2"
                            />
                          ))}

                          {/* Curve */}
                          <polyline
                            fill="none"
                            stroke="#15803d"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={polylinePoints}
                          />

                          {/* Yellow Dots on Curve */}
                          {points.map((p: any, idx: number) => {
                            const isH = hoveredPoint?.date === p.date;
                            return (
                              <circle
                                key={idx}
                                cx={p.x}
                                cy={p.y}
                                r={isH ? 5 : 3}
                                fill={isH ? '#f59e0b' : '#eab308'}
                                stroke="#ffffff"
                                strokeWidth={isH ? 2 : 1}
                              />
                            );
                          })}
                        </svg>

                        {/* Interactive Tooltip showing Date + Milk */}
                        {hoveredPoint && (
                          <div
                            className="absolute pointer-events-none z-30 transition-all duration-75"
                            style={{
                              left: `${(hoveredPoint.x / W) * 100}%`,
                              top: `${(hoveredPoint.y / H) * 100}%`,
                              transform: 'translate(-50%, -125%)',
                            }}
                          >
                            <div className="bg-stone-900 text-white px-2.5 py-1 rounded-lg text-center shadow-lg border border-stone-700 text-xs whitespace-nowrap">
                              <div className="text-[9px] text-amber-400 font-bold">{hoveredPoint.date}</div>
                              <div className="font-black text-white">{Number(hoveredPoint.totalLitres || 0).toFixed(1)} <span className="text-[9px] font-normal text-emerald-300">Litres/day</span></div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6 text-stone-400 text-xs">
                      No milk entries logged in this date range.
                    </div>
                  )}
                </div>
              );
            })()}

            {/* ─── DAILY FEED INTAKE & FEED COST (ROZANA KHERCHA) ────────────────────── */}
            <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Wheat className="w-4 h-4 text-amber-600" />
                  <div>
                    <span className="font-bold text-stone-800 text-sm block">
                      Feed Intake &amp; Daily Nutrition ({curAnimal.group || 'High'} Group)
                    </span>
                    <span className="text-[10px] text-stone-400">
                      {groupCowCount > 0 ? `${groupCowCount} Cows in Group` : 'Per-Cow Share'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1 text-[11px] bg-stone-50 border border-stone-200 px-2 py-1 rounded-lg">
                    <input
                      type="date"
                      value={feedDateFrom}
                      onChange={e => setFeedDateFrom(e.target.value)}
                      className="bg-transparent text-[11px] font-semibold text-stone-700 outline-none"
                    />
                    <span className="text-stone-400">to</span>
                    <input
                      type="date"
                      value={feedDateTo}
                      onChange={e => setFeedDateTo(e.target.value)}
                      className="bg-transparent text-[11px] font-semibold text-stone-700 outline-none"
                    />
                  </div>
                  <button
                    onClick={() => DirectReportPrinter.printCowFeedReport(curAnimal.id, feedDateFrom, feedDateTo)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-lg shadow-xs cursor-pointer transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Feed Report</span>
                  </button>
                </div>
              </div>

              {/* Filtered Feed Data (respects custom feedDateFrom / feedDateTo) */}
              {(() => {
                const filteredFeed = feedHistory
                  .filter((f: any) => (!feedDateFrom || f.date >= feedDateFrom) && (!feedDateTo || f.date <= feedDateTo));

                let fMaund = 0;
                let fKg = 0;
                let fCost = 0;
                const fDaysSet = new Set<string>();
                const dayFeedMap: Record<string, Record<string, { kg: number; maund: number }>> = {};
                const feedTypeTotals: Record<string, number> = {};

                for (const f of filteredFeed) {
                  const count = f.cowCount > 0 ? f.cowCount : (groupCowCount || 1);
                  const m = (f.maund || 0) / count;
                  const k = (f.kg || (f.maund || 0) * 40) / count;
                  const c = (f.totalCost || 0) / count;
                  fMaund += m;
                  fKg += k;
                  fCost += c;
                  if (f.date) {
                    fDaysSet.add(f.date);
                    const ft = String(f.feedType || 'Other').trim() || 'Other';
                    if (!dayFeedMap[f.date]) dayFeedMap[f.date] = {};
                    if (!dayFeedMap[f.date][ft]) dayFeedMap[f.date][ft] = { kg: 0, maund: 0 };
                    dayFeedMap[f.date][ft].kg += k;
                    dayFeedMap[f.date][ft].maund += m;
                    feedTypeTotals[ft] = (feedTypeTotals[ft] || 0) + k;
                  }
                }

                const fDaysCount = Math.max(1, fDaysSet.size);
                const fAvgMaund = filteredFeed.length > 0 ? fMaund / fDaysCount : 0;
                const fAvgCost = filteredFeed.length > 0 ? fCost / fDaysCount : 0;

                const sortedFeedDates = Array.from(fDaysSet).sort((a, b) => a.localeCompare(b));
                const feedTypes = Object.keys(feedTypeTotals).sort((a, b) => feedTypeTotals[b] - feedTypeTotals[a]);
                const lineColors = ['#15803d', '#2563eb', '#d97706', '#7c3aed', '#0891b2', '#db2777'];

                const maxFeedKg = Math.max(
                  1,
                  ...sortedFeedDates.flatMap(d => feedTypes.map(ft => dayFeedMap[d]?.[ft]?.kg || 0))
                );

                const FW = 520;
                const FH = 96;
                const fBaseY = 78;
                const fTopY = 16;
                const fHRange = fBaseY - fTopY;

                const dateCoords = sortedFeedDates.map((d, i) => ({
                  date: d,
                  x: 16 + (i / Math.max(1, sortedFeedDates.length - 1)) * (FW - 32),
                }));

                return (
                  <>
                    {/* Feed Cost & Intake Summary Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 text-center">
                        <span className="text-[10px] text-amber-800 font-bold uppercase tracking-wider block">
                          Daily Intake (Avg)
                        </span>
                        <div className="text-base font-black text-amber-950 mt-0.5">
                          {fAvgMaund.toFixed(2)} Mann
                        </div>
                        <span className="text-[10px] text-amber-700 font-medium">
                          ({(fAvgMaund * 40).toFixed(1)} KG / day)
                        </span>
                      </div>

                      <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-2.5 text-center">
                        <span className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider block">
                          Daily Feed Cost
                        </span>
                        <div className="text-base font-black text-emerald-950 mt-0.5">
                          ₨ {Math.round(fAvgCost).toLocaleString()}
                        </div>
                        <span className="text-[10px] text-emerald-700 font-medium">per cow / day</span>
                      </div>

                      <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-center">
                        <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                          Total Feed Consumed
                        </span>
                        <div className="text-sm font-extrabold text-stone-900 mt-0.5">
                          {fMaund.toFixed(1)} Mann
                        </div>
                        <span className="text-[10px] text-stone-500">
                          ({Math.round(fKg).toLocaleString()} KG)
                        </span>
                      </div>

                      <div className="bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-center">
                        <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                          Total Feed Expense
                        </span>
                        <div className="text-sm font-extrabold text-stone-900 mt-0.5">
                          ₨ {Math.round(fCost).toLocaleString()}
                        </div>
                        <span className="text-[10px] text-stone-500">{filteredFeed.length} logs</span>
                      </div>
                    </div>

                    {/* Multi-Line Feed Trajectory Graph (one line per feed type, red dots for quantity) */}
                    {sortedFeedDates.length > 0 ? (
                      <div className="bg-stone-50 rounded-xl border border-stone-100 p-2.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                            Daily Cow Feed Curve (KG / Day)
                          </span>
                          <div className="flex flex-wrap items-center gap-2.5">
                            {feedTypes.map((ft, idx) => (
                              <span key={ft} className="inline-flex items-center gap-1 text-[10px] font-bold text-stone-700">
                                <span
                                  className="w-2.5 h-2.5 rounded-full inline-block"
                                  style={{ backgroundColor: lineColors[idx % lineColors.length] }}
                                />
                                {ft}
                              </span>
                            ))}
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-600">
                              <span className="w-2 h-2 rounded-full bg-red-600 inline-block" />
                              Qty Point
                            </span>
                          </div>
                        </div>

                        <div className="relative w-full">
                          <svg
                            viewBox={`0 0 ${FW} ${FH}`}
                            className="w-full h-24 overflow-visible select-none"
                            preserveAspectRatio="none"
                            onMouseMove={e => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              const mouseX = ((e.clientX - rect.left) / rect.width) * FW;
                              let closest = dateCoords[0];
                              let minDist = Math.abs(mouseX - dateCoords[0].x);
                              for (let i = 1; i < dateCoords.length; i++) {
                                const dist = Math.abs(mouseX - dateCoords[i].x);
                                if (dist < minDist) {
                                  minDist = dist;
                                  closest = dateCoords[i];
                                }
                              }
                              const items = feedTypes.map((ft, idx) => {
                                const entry = dayFeedMap[closest.date]?.[ft] || { kg: 0, maund: 0 };
                                return {
                                  feedType: ft,
                                  color: lineColors[idx % lineColors.length],
                                  kg: entry.kg,
                                  maund: entry.maund,
                                };
                              }).filter(it => it.kg > 0);
                              const maxValOnDay = Math.max(0, ...items.map(it => it.kg));
                              const topDotY = fBaseY - (maxValOnDay / maxFeedKg) * fHRange;
                              setHoveredFeedDate({ date: closest.date, x: closest.x, topY: topDotY, items });
                            }}
                            onMouseLeave={() => setHoveredFeedDate(null)}
                          >
                            <line x1="10" y1={fBaseY} x2={FW - 10} y2={fBaseY} stroke="#e5e7eb" strokeWidth="1" />

                            {feedTypes.map((ft, tIdx) => {
                              const color = lineColors[tIdx % lineColors.length];
                              const pts = dateCoords.map(dc => {
                                const kgVal = dayFeedMap[dc.date]?.[ft]?.kg || 0;
                                const y = fBaseY - (kgVal / maxFeedKg) * fHRange;
                                return { date: dc.date, x: dc.x, y, kg: kgVal };
                              });
                              const poly = pts.map(p => `${p.x},${p.y}`).join(' ');
                              return (
                                <g key={ft}>
                                  <polyline
                                    fill="none"
                                    stroke={color}
                                    strokeWidth="2.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    points={poly}
                                  />
                                  {pts.map((p, pIdx) => {
                                    if (p.kg <= 0) return null;
                                    const isH = hoveredFeedDate?.date === p.date;
                                    return (
                                      <circle
                                        key={pIdx}
                                        cx={p.x}
                                        cy={p.y}
                                        r={isH ? 5 : 3}
                                        fill={isH ? '#b91c1c' : '#ef4444'}
                                        stroke="#ffffff"
                                        strokeWidth={isH ? 2 : 1}
                                      />
                                    );
                                  })}
                                </g>
                              );
                            })}
                          </svg>

                          {hoveredFeedDate && (
                            <div
                              className="absolute pointer-events-none z-30 transition-all duration-75"
                              style={{
                                left: `${(hoveredFeedDate.x / FW) * 100}%`,
                                top: `${(hoveredFeedDate.topY / FH) * 100}%`,
                                transform: 'translate(-50%, -115%)',
                              }}
                            >
                              <div className="bg-stone-900 text-white px-2.5 py-1.5 rounded-lg shadow-lg border border-stone-700 text-[11px] whitespace-nowrap space-y-0.5">
                                <div className="text-[9px] text-amber-400 font-bold text-center">{hoveredFeedDate.date}</div>
                                {hoveredFeedDate.items.map(it => (
                                  <div key={it.feedType} className="flex items-center justify-between gap-3">
                                    <span className="inline-flex items-center gap-1 text-stone-200 font-semibold">
                                      <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: it.color }} />
                                      {it.feedType}:
                                    </span>
                                    <span className="font-black text-white">
                                      {it.kg.toFixed(1)} KG <span className="text-[9px] font-normal text-stone-400">({it.maund.toFixed(2)} M)</span>
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-4 text-xs text-stone-400 bg-stone-50 rounded-lg border border-dashed border-stone-200">
                        No feed consumption logged for {curAnimal.group || 'this'} group in selected date range.
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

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
                  ['Ear Tag / ID', curAnimal.id],
                  ['DOB', curAnimal.dob || '–'],
                  ['Breed', curAnimal.breed || '–'],
                  ['Group', curAnimal.group || '–'],
                  ['Stage', curAnimal.stage || '–'],
                  ['Origin', curAnimal.originType || (curAnimal.purchasePrice ? 'Purchased' : 'Farm Born')],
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
interface CowProfilesPageProps {
  autoOpenNonce?: number;
}

export const CowProfilesPage: React.FC<CowProfilesPageProps> = ({ autoOpenNonce }) => {
  const [animals, setAnimals] = useState<any[]>([]);
  const [groups, setGroups] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sexFilter, setSexFilter] = useState<'All' | 'Female' | 'Male'>('All');
  const [statusFilter, setStatusFilter] = useState('Active');
  const [selectedAnimal, setSelectedAnimal] = useState<any | null>(null);

  // Add Animal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    id: '',
    sex: 'Female' as 'Female' | 'Male',
    dob: new Date().toISOString().slice(0, 10),
    breed: 'Cross',
    originType: 'Farm Born',
    purchasePrice: '',
    supplier: '',
    group: 'High',
    simpleState: 'Milking',
    maleState: 'Adult Sire',
    lactationNumber: '1',
    notes: '',
    photoUrl: '',
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [data, grpList] = await Promise.all([
        api.getAnimals({ status: statusFilter || undefined }),
        api.getGroups().catch(() => ['High', 'Medium', 'Low', 'Dry']),
      ]);
      setAnimals(data);
      setGroups(grpList);
      if (grpList.length > 0 && !formData.group) {
        setFormData(prev => ({ ...prev, group: grpList[0] }));
      }
    } catch (err) {
      console.error('Failed to load animals', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [statusFilter]);

  useEffect(() => {
    if (autoOpenNonce) {
      setShowAddModal(true);
    }
  }, [autoOpenNonce]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('Image size should be under 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFormData(prev => ({ ...prev, photoUrl: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAnimal = async () => {
    const tag = formData.id.trim();
    if (!tag) {
      alert('Animal Tag ID is required.');
      return;
    }

    const targetTag = tag.toUpperCase();
    const isDuplicate = animals.some(a =>
      a.id?.trim().toUpperCase() === targetTag ||
      a.tag1?.trim().toUpperCase() === targetTag ||
      a.cowNumber?.trim().toUpperCase() === targetTag
    );
    if (isDuplicate) {
      alert(`⚠️ Tag "${tag}" is already registered on this farm! Duplicate tag numbers are not allowed.`);
      return;
    }

    let stage = 'Adult';
    let reproStatus = 'Milking';
    let milkStatus = 'Milking';

    if (formData.sex === 'Female') {
      switch (formData.simpleState) {
        case 'Calf':
          stage = 'Calf';
          reproStatus = 'Nil';
          milkStatus = 'Not Milking';
          break;
        case 'Heifer':
          stage = 'Heifer';
          reproStatus = 'Open';
          milkStatus = 'Not Milking';
          break;
        case 'Milking':
          stage = 'Adult';
          reproStatus = 'Milking';
          milkStatus = 'Milking';
          break;
        case 'Pregnant':
          stage = 'Adult';
          reproStatus = 'Pregnant';
          milkStatus = 'Dry';
          break;
        case 'Dry':
          stage = 'Adult';
          reproStatus = 'Open';
          milkStatus = 'Dry';
          break;
      }
    } else {
      milkStatus = 'Not Milking';
      switch (formData.maleState) {
        case 'Bull Calf':
          stage = 'Calf';
          reproStatus = 'Immature';
          break;
        case 'Young Bull':
          stage = 'Heifer';
          reproStatus = 'Immature';
          break;
        default:
          stage = 'Adult';
          reproStatus = 'Active Sire';
          break;
      }
    }

    const payload: any = {
      id: tag,
      cowNumber: tag,
      tag1: tag,
      sex: formData.sex,
      dob: formData.dob || new Date().toISOString().slice(0, 10),
      breed: formData.breed?.trim() || 'Cross',
      group: formData.group || (groups[0] || 'High'),
      stage,
      reproStatus,
      milkStatus,
      status: 'Active',
      lactationNumber: formData.sex === 'Female' ? Math.max(0, parseInt(formData.lactationNumber || '0', 10)) : 0,
      notes: formData.notes?.trim() || undefined,
      photoUrl: formData.photoUrl || undefined,
    };

    if (formData.originType === 'Purchased') {
      const parsedPrice = parseFloat(formData.purchasePrice || '0');
      payload.purchasePrice = isNaN(parsedPrice) ? 0 : Math.max(0, parsedPrice);
      payload.supplier = formData.supplier.trim();
      payload.purchaseDate = new Date().toISOString().slice(0, 10);
    } else {
      payload.purchasePrice = 0;
      payload.supplier = '';
    }

    try {
      await api.createAnimal(payload);
      setShowAddModal(false);
      setFormData({
        id: '',
        sex: 'Female',
        dob: new Date().toISOString().slice(0, 10),
        breed: 'Cross',
        originType: 'Farm Born',
        purchasePrice: '',
        supplier: '',
        group: groups[0] || 'High',
        simpleState: 'Milking',
        maleState: 'Adult Sire',
        lactationNumber: '1',
        notes: '',
        photoUrl: '',
      });
      loadAll();
    } catch (err: any) {
      alert(err.message || 'Error saving animal');
    }
  };

  const filtered = animals.filter(a => {
    const q = searchTerm.toLowerCase();
    const matchSearch =
      !q ||
      String(a.id || '').toLowerCase().includes(q) ||
      String(a.tag1 || '').toLowerCase().includes(q) ||
      String(a.breed || '').toLowerCase().includes(q) ||
      String(a.cowNumber || '').toLowerCase().includes(q);
    const matchSex = sexFilter === 'All' || a.sex === sexFilter;
    return matchSearch && matchSex;
  });

  return (
    <div className="min-h-full lg:h-full flex flex-col overflow-y-auto overflow-x-hidden lg:overflow-hidden gap-3 animate-in fade-in duration-150">
      {/* Toolbar */}
      <div className="shrink-0 bg-white border border-[#E7ECE8] rounded-[16px] p-3 shadow-2xs flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#77827B]" />
          <input
            type="text"
            placeholder="Search Tag, Breed, Stage..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl focus:outline-none focus:border-[#124B38] focus:bg-white text-[#202923] font-medium"
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="absolute right-2 top-2 cursor-pointer">
              <X className="w-3.5 h-3.5 text-[#77827B]" />
            </button>
          )}
        </div>

        {/* Sex filter */}
        <div className="flex rounded-xl overflow-hidden border border-[#E7ECE8] text-xs font-bold bg-[#F5F7F6] p-0.5">
          {(['All', 'Female', 'Male'] as const).map(s => (
            <button
              key={s}
              onClick={() => setSexFilter(s)}
              className={`px-3 py-1 rounded-lg cursor-pointer transition-all ${
                sexFilter === s ? 'bg-[#124B38] text-white shadow-2xs' : 'text-[#77827B] hover:text-[#202923]'
              }`}
            >
              {s === 'Female' ? '♀ Female' : s === 'Male' ? '♂ Male' : 'All'}
            </button>
          ))}
        </div>

        {/* Status filter */}
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="text-xs px-3 py-1.5 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] font-semibold"
        >
          <option value="Active">Active</option>
          <option value="Sold">Sold</option>
          <option value="Deceased">Deceased</option>
          <option value="">All Statuses</option>
        </select>

        <span className="text-xs font-bold text-[#77827B] px-2">
          {filtered.length} cattle
        </span>

        {/* Add Animal Button */}
        <button
          onClick={() => setShowAddModal(true)}
          className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Animal</span>
        </button>
      </div>

      {/* Grid Container */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-8 w-8 border-3 border-[#124B38] border-t-transparent" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#E7ECE8] rounded-[18px] p-12 text-center text-[#77827B]">
            <div className="text-4xl mb-3">🐄</div>
            <div className="font-extrabold text-[#202923] text-sm mb-1">No Cattle Found</div>
            <div className="text-xs">Click "+ Add Animal" to register a female or male cattle.</div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
            {filtered.map(animal => (
              <CowCard
                key={animal.id || Math.random()}
                animal={animal}
                onClick={() => setSelectedAnimal(animal)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Add Animal Modal (Reference B Style) */}
      <Modal
        title="Register New Cattle Profile"
        subtitle="Add a new female dairy cow, heifer or breeding bull into the herd roster"
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        maxWidth="lg"
        footer={
          <>
            <button
              onClick={() => setShowAddModal(false)}
              className="btn-secondary-base"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveAnimal}
              className="btn-primary-base"
            >
              Save Animal Profile
            </button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs max-h-[72vh] overflow-y-auto pr-1">
          {/* Sex toggle */}
          <div>
            <label className="block text-[#202923] font-bold mb-1.5">Sex / Gender *</label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, sex: 'Female' })}
                className={`py-2.5 px-3 rounded-xl border font-bold text-center cursor-pointer transition-all ${
                  formData.sex === 'Female'
                    ? 'bg-[#FDF2F2] border-[#F9D2D2] text-[#DC5362] shadow-2xs'
                    : 'bg-[#F5F7F6] border-[#E7ECE8] text-[#77827B]'
                }`}
              >
                ♀ Female (Cow / Heifer)
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, sex: 'Male' })}
                className={`py-2.5 px-3 rounded-xl border font-bold text-center cursor-pointer transition-all ${
                  formData.sex === 'Male'
                    ? 'bg-[#EBF3FC] border-[#D6E7FC] text-[#4686D9] shadow-2xs'
                    : 'bg-[#F5F7F6] border-[#E7ECE8] text-[#77827B]'
                }`}
              >
                ♂ Male (Bull / Sire)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#202923] font-bold mb-1">Ear Tag / ID Number *</label>
              <input
                type="text"
                placeholder="e.g. TAG-101"
                value={formData.id}
                onChange={e => setFormData({ ...formData, id: e.target.value })}
                className="form-input-base font-bold"
              />
            </div>
            <div>
              <label className="block text-[#202923] font-bold mb-1">Breed *</label>
              <input
                type="text"
                placeholder="e.g. Sahiwal, Holstein, Cross"
                value={formData.breed}
                onChange={e => setFormData({ ...formData, breed: e.target.value })}
                className="form-input-base"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#77827B] font-semibold mb-1">Date of Birth</label>
              <input
                type="date"
                value={formData.dob}
                onChange={e => setFormData({ ...formData, dob: e.target.value })}
                className="form-input-base"
              />
            </div>
            <div>
              <label className="block text-[#77827B] font-semibold mb-1">Group / Shed</label>
              <select
                value={formData.group}
                onChange={e => setFormData({ ...formData, group: e.target.value })}
                className="form-input-base bg-white"
              >
                {groups.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Life Stage */}
          {formData.sex === 'Female' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#77827B] font-semibold mb-1">Current Production State</label>
                <select
                  value={formData.simpleState}
                  onChange={e => setFormData({ ...formData, simpleState: e.target.value })}
                  className="form-input-base bg-white font-semibold"
                >
                  <option value="Milking">Milking Cow</option>
                  <option value="Pregnant">Pregnant &amp; Dry</option>
                  <option value="Dry">Dry Cow</option>
                  <option value="Heifer">Heifer (Not Yet Calved)</option>
                  <option value="Calf">Calf</option>
                </select>
              </div>
              <div>
                <label className="block text-[#77827B] font-semibold mb-1">
                  Lactation # (Bachay kitnay diye hain) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="e.g. 0 (Heifer), 1, 2, 3..."
                  value={formData.lactationNumber}
                  onChange={e => setFormData({ ...formData, lactationNumber: e.target.value })}
                  className="form-input-base font-bold text-stone-800"
                />
                <span className="text-[10px] text-stone-400">Delivery par ye khud barh jaye ga.</span>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-[#77827B] font-semibold mb-1">Male Life Stage</label>
              <select
                value={formData.maleState}
                onChange={e => setFormData({ ...formData, maleState: e.target.value })}
                className="form-input-base bg-white font-semibold"
              >
                <option value="Adult Sire">Adult Breeding Bull</option>
                <option value="Young Bull">Young Growing Bull</option>
                <option value="Bull Calf">Bull Calf</option>
              </select>
            </div>
          )}

          {/* Origin */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#77827B] font-semibold mb-1">Origin</label>
              <select
                value={formData.originType}
                onChange={e => setFormData({ ...formData, originType: e.target.value })}
                className="form-input-base bg-white font-semibold"
              >
                <option value="Farm Born">Farm Born</option>
                <option value="Purchased">Purchased</option>
              </select>
            </div>
            {formData.originType === 'Purchased' && (
              <div>
                <label className="block text-[#77827B] font-semibold mb-1">Purchase Price (Rs.)</label>
                <input
                  type="number"
                  placeholder="e.g. 250000"
                  value={formData.purchasePrice}
                  onChange={e => setFormData({ ...formData, purchasePrice: e.target.value })}
                  className="form-input-base"
                />
              </div>
            )}
          </div>

          {formData.originType === 'Purchased' && (
            <div>
              <label className="block text-[#77827B] font-semibold mb-1">Seller / Supplier Name</label>
              <input
                type="text"
                placeholder="Market or Seller name"
                value={formData.supplier}
                onChange={e => setFormData({ ...formData, supplier: e.target.value })}
                className="form-input-base"
              />
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-[#77827B] font-semibold mb-1">Notes / Identification Marks</label>
            <textarea
              rows={2}
              placeholder="e.g. White star on forehead, high pedigree"
              value={formData.notes}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              className="form-input-base"
            />
          </div>

          {/* Photo Upload */}
          <div>
            <label className="block text-[#77827B] font-semibold mb-1">Animal Photograph (Optional)</label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#F5F7F6] hover:bg-[#E7ECE8] rounded-xl cursor-pointer text-[#202923] text-xs font-semibold border border-[#E7ECE8] transition-colors">
                <Upload className="w-4 h-4 text-[#124B38]" />
                <span>Upload Photograph</span>
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
              {formData.photoUrl && (
                <img src={formData.photoUrl} alt="Preview" className="w-12 h-12 rounded-xl object-cover border border-[#E7ECE8] shadow-2xs" />
              )}
            </div>
          </div>
        </div>
      </Modal>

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
