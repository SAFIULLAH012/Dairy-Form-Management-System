import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from './Modal.tsx';
import {
  Activity,
  Beaker,
  Heart,
  Calendar,
  Sparkles,
  Dna,
  Clock,
  Check,
  X,
  AlertCircle,
  CheckCircle2,
  Stethoscope,
  Syringe,
} from 'lucide-react';
import { calculateAge, addDays } from '../domain/calculations.ts';
import { DirectReportPrinter } from '../domain/services/DirectReportPrinter.ts';
import {
  Printer,
  Wheat,
} from 'lucide-react';

interface AnimalProfileModalProps {
  animalId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onAnimalUpdated?: () => void;
}

export const AnimalProfileModal: React.FC<AnimalProfileModalProps> = ({ animalId, isOpen, onClose, onAnimalUpdated }) => {
  const [animal, setAnimal] = useState<any | null>(null);
  const [milkHistory, setMilkHistory] = useState<any[]>([]);
  const [healthCases, setHealthCases] = useState<any[]>([]);
  const [breedingRecords, setBreedingRecords] = useState<any[]>([]);
  const [vaccinations, setVaccinations] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingRepro, setUpdatingRepro] = useState(false);

  // Custom Date Filters for Cow Dossier
  const [milkDateFrom, setMilkDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [milkDateTo, setMilkDateTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [hoveredPoint, setHoveredPoint] = useState<{ date: string; totalLitres?: number; litres?: number; x: number; y: number } | null>(null);

  const [feedDateFrom, setFeedDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [feedDateTo, setFeedDateTo] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    if (isOpen && animalId) {
      loadProfile(animalId);
    }
  }, [isOpen, animalId]);

  const loadProfile = async (id: string) => {
    setLoading(true);
    try {
      const [animRes, milkRes, healthRes, breedRes, vacsRes] = await Promise.all([
        api.getAnimal(id),
        api.getAnimalDailyMilkHistory(id, 365),
        api.getHealthCases(id),
        api.getBreedingRecords(id),
        api.getVaccinations(id),
      ]);
      setAnimal(animRes);
      setMilkHistory(milkRes || []);
      setHealthCases(healthRes || []);
      setBreedingRecords(breedRes || []);
      setVaccinations(vacsRes || []);
    } catch (err) {
      console.error('Failed to load profile', err);
    } finally {
      setLoading(false);
    }
  };

  // Breeding & Pregnancy Calculations
  const sortedBreeding = [...breedingRecords].sort(
    (a, b) => new Date(b.date || b.breedingDate || 0).getTime() - new Date(a.date || a.breedingDate || 0).getTime()
  );
  const latestInsemination = sortedBreeding.find(
    b => b.event === 'Insemination' || b.event === 'A.I.' || b.method === 'A.I.' || b.sireBreedOrId
  ) || sortedBreeding[0];

  const isPregnant = animal?.reproStatus === 'Pregnant' || latestInsemination?.status === 'Confirmed Pregnant' || latestInsemination?.status === 'Pregnant';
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

  const handleSetReproStatus = async (newRepro: string) => {
    if (!animal) return;
    setUpdatingRepro(true);
    try {
      await api.updateAnimal(animal.id, { reproStatus: newRepro });
      setAnimal((prev: any) => ({ ...prev, reproStatus: newRepro }));
      if (newRepro === 'Pregnant' && latestInsemination?.id) {
        await api.updateBreedingRecord(latestInsemination.id, { status: 'Confirmed Pregnant' });
      } else if (newRepro === 'Open' && latestInsemination?.id) {
        await api.updateBreedingRecord(latestInsemination.id, { status: 'Failed / Open' });
      }
      const [recs, anim] = await Promise.all([
        api.getBreedingRecords(animal.id),
        api.getAnimal(animal.id),
      ]);
      if (recs) setBreedingRecords(recs);
      if (anim) setAnimal(anim);
      if (onAnimalUpdated) onAnimalUpdated();
    } catch (err: any) {
      alert(err.message || 'Failed to update status');
    } finally {
      setUpdatingRepro(false);
    }
  };

  const handleUpdateBreedingStatus = async (recId: string, status: string) => {
    if (!animal) return;
    setUpdatingRepro(true);
    try {
      await api.updateBreedingRecord(recId, { status });
      const newRepro = status === 'Confirmed Pregnant' || status === 'Pregnant' ? 'Pregnant' : (status === 'Failed / Open' || status === 'Open') ? 'Open' : animal.reproStatus;
      if (newRepro !== animal.reproStatus) {
        await api.updateAnimal(animal.id, { reproStatus: newRepro });
        setAnimal((prev: any) => ({ ...prev, reproStatus: newRepro }));
      }
      const [recs, anim] = await Promise.all([
        api.getBreedingRecords(animal.id),
        api.getAnimal(animal.id),
      ]);
      if (recs) setBreedingRecords(recs);
      if (anim) setAnimal(anim);
      if (onAnimalUpdated) onAnimalUpdated();
    } catch (err: any) {
      alert(err.message || 'Failed to update breeding record');
    } finally {
      setUpdatingRepro(false);
    }
  };

  if (!isOpen || !animalId) return null;

  // Process milk data for simple bar chart
  const last14Days = milkHistory.slice(-14);
  const getYield = (m: any) => Number(m.totalLitres ?? m.litres ?? m.yield ?? 0);
  const maxMilk = Math.max(...last14Days.map(getYield), 10);

  return (
    <Modal
      title={`Cow Profile: ${animal?.id || animalId}`}
      isOpen={isOpen}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between w-full">
          <span className="text-[11px] text-stone-500">BA Dairy Herd Management Dossier</span>
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
          >
            Close
          </button>
        </div>
      }
    >
      {loading ? (
        <div className="py-10 text-center text-stone-500 animate-pulse">Loading profile data...</div>
      ) : (
        <div className="space-y-5">

          {/* Header Stats & Quick Repro Modifier */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <div className="text-stone-400 text-[10px] uppercase font-bold tracking-wider mb-1">Breed</div>
              <div className="font-bold text-stone-800 truncate">{animal?.breed || '-'}</div>
            </div>
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <div className="text-stone-400 text-[10px] uppercase font-bold tracking-wider mb-1">Age</div>
              <div className="font-bold text-stone-800">
                {animal?.dob ? calculateAge(animal.dob).display : (animal?.calculatedAge || '-')}
              </div>
            </div>
            {animal?.sex === 'Female' && (
              <div className="bg-amber-50 p-3 rounded-xl border border-amber-200">
                <div className="text-amber-700 text-[10px] uppercase font-bold tracking-wider mb-1">Lactation #</div>
                <div className="font-black text-amber-950 text-sm">
                  Lactation #{animal?.lactationNumber !== undefined ? animal.lactationNumber : 1}
                </div>
                <div className="text-[9px] text-amber-800">
                  {animal?.lactationNumber ? `${animal.lactationNumber} calves born` : 'First lactation'}
                </div>
              </div>
            )}
            <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200">
              <div className="text-emerald-700 text-[10px] uppercase font-bold tracking-wider mb-1">Milk Status</div>
              <div className="font-bold text-emerald-950">{animal?.milkStatus || '-'}</div>
            </div>
            <div className="bg-purple-50 p-3 rounded-xl border border-purple-200 flex flex-col justify-between">
              <div className="text-purple-700 text-[10px] uppercase font-bold tracking-wider mb-1">Repro Status</div>
              {animal?.sex === 'Female' ? (
                <select
                  value={animal?.reproStatus || 'Milking'}
                  disabled={updatingRepro}
                  onChange={e => handleSetReproStatus(e.target.value)}
                  className="text-xs bg-white border border-purple-300 rounded-md px-2 py-0.5 font-bold text-purple-950 focus:outline-none focus:border-purple-600 cursor-pointer disabled:opacity-50"
                >
                  <option value="Milking">Milking</option>
                  <option value="Pregnant">Pregnant</option>
                  <option value="Dry">Dry</option>
                  <option value="Open">Open</option>
                  <option value="Heifer">Heifer</option>
                </select>
              ) : (
                <div className="font-bold text-stone-800">{animal?.reproStatus || '-'}</div>
              )}
            </div>
          </div>

          {/* ─── BREEDING & PREGNANCY DOSSIER ────────────────────────────────────────── */}
          {animal?.sex === 'Female' && (
            <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Dna className="w-4 h-4 text-purple-600" />
                  <h3 className="font-bold text-stone-800 text-sm">Breeding & Pregnancy Dossier</h3>
                </div>
                {isPregnant ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-600" /> Pregnant
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-stone-100 text-stone-700">
                    {animal?.reproStatus || 'Not Pregnant'}
                  </span>
                )}
              </div>

              {latestInsemination ? (
                <div className="space-y-3">
                  {/* Semen & Insemination Details */}
                  {(() => {
                    const isBull = latestInsemination.breedingMethod === 'Natural' ||
                      (Boolean(latestInsemination.bullId) && !latestInsemination.strawNumber) ||
                      (latestInsemination.sireBreedOrId && !latestInsemination.strawNumber && /\bbull\b/i.test(latestInsemination.sireBreedOrId) && !/\bstraw\b/i.test(latestInsemination.sireBreedOrId));

                    return (
                      <div className="bg-purple-50/70 border border-purple-100 rounded-lg p-3 text-xs space-y-1.5">
                        <div className="font-bold text-purple-950 flex items-center justify-between">
                          <span>{isBull ? '🐂 Natural Service Bull Details' : '💉 Semen Insemination (A.I. Teeka) Details'}</span>
                          <span className="text-[11px] font-normal text-purple-700">
                            {daysSinceAI} days ago ({aiDate})
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-stone-700 pt-1">
                          {isBull ? (
                            <div>
                              <span className="text-stone-400 block text-[10px]">Natural Bull Tag / ID</span>
                              <span className="font-bold text-sky-900">🐂 {latestInsemination.bullId || latestInsemination.sireBreedOrId || 'Farm Bull'}</span>
                            </div>
                          ) : (
                            <>
                              <div>
                                <span className="text-stone-400 block text-[10px]">A.I. Straw #</span>
                                <span className="font-bold text-purple-900">{latestInsemination.strawNumber || 'Standard Straw'}</span>
                              </div>
                              <div>
                                <span className="text-stone-400 block text-[10px]">Sire Breed / ID</span>
                                <span className="font-bold">{latestInsemination.sireBreedOrId || latestInsemination.sireId || '—'}</span>
                              </div>
                            </>
                          )}
                          <div>
                            <span className="text-stone-400 block text-[10px]">Inseminator / Vet</span>
                            <span className="font-bold">{latestInsemination.inseminatorName || 'Staff Inseminator'}</span>
                          </div>
                          <div>
                            <span className="text-stone-400 block text-[10px]">Breeding Status</span>
                            <span className="font-bold text-purple-800">{latestInsemination.status || 'Pending Check'}</span>
                          </div>
                        </div>

                        {/* Optional Injection details */}
                        {(latestInsemination.injectionName || latestInsemination.injectionBatchOrNo) && (
                          <div className="mt-1.5 pt-1.5 border-t border-purple-200/60 flex items-center gap-2 text-[11px] text-emerald-800 font-semibold">
                            <span>💉 Injection Administered:</span>
                            <span className="font-bold">{latestInsemination.injectionName}</span>
                            {latestInsemination.injectionBatchOrNo && (
                              <span className="text-stone-500">(Batch #{latestInsemination.injectionBatchOrNo})</span>
                            )}
                            {latestInsemination.injectionDose && (
                              <span className="text-stone-600">[{latestInsemination.injectionDose}]</span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* If Pregnant: Full Gestation Countdown & Progress */}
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
                    /* Check Due Alert & Quick Actions */
                    <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 space-y-3">
                      {isCheckDue && (
                        <div className="flex items-center gap-2 p-2 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs">
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                          <div>
                            <span className="font-bold">60-Day Pregnancy Check Due!</span>
                            <div className="text-[11px] text-amber-800">
                              Inseminated {daysSinceAI} days ago. Pregnancy palpation / ultrasound check is due now.
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
                        <div className="text-xs text-stone-600">
                          Current status: <strong className="text-stone-800">{latestInsemination.status || 'Pending Check'}</strong>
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
                </div>
              ) : (
                <div className="text-xs text-stone-400 text-center py-4 bg-stone-50 rounded-lg border border-dashed border-stone-200">
                  No breeding records logged yet for this cow.
                </div>
              )}
            </div>
          )}

          {/* ─── INTERACTIVE MILK PRODUCTION DOSSIER & SVG CURVE (CUSTOM DATES) ─── */}
          {(() => {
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
              <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Beaker className="w-4 h-4 text-emerald-600" />
                    <div>
                      <span className="font-bold text-stone-800 text-sm block">Milk Yield Dossier</span>
                      <span className="text-[10px] text-stone-400">Total: <strong>{totL.toFixed(1)} L</strong> | Avg: <strong>{avgL} L/day</strong></span>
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
                      onClick={() => DirectReportPrinter.printCowMilkReport(animal.id, milkDateFrom, milkDateTo)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg shadow-xs cursor-pointer transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Milk Report</span>
                    </button>
                    <button
                      onClick={() => DirectReportPrinter.printCowFeedReport(animal.id, feedDateFrom, feedDateTo)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-lg shadow-xs cursor-pointer transition-colors"
                    >
                      <Wheat className="w-3.5 h-3.5" />
                      <span>Print Feed Report</span>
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
                            <div className="font-black text-white">{Number(hoveredPoint.totalLitres ?? hoveredPoint.litres ?? 0).toFixed(1)} <span className="text-[9px] font-normal text-emerald-300">Litres/day</span></div>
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

          {/* ─── CLINICAL HEALTH & MEDICAL CASES ─────────────────────────────────────── */}
          <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-rose-500" />
                <h3 className="font-bold text-stone-800 text-sm">Clinical Health & Illness Report</h3>
              </div>
              <span className="text-xs text-stone-400">{healthCases.length} records</span>
            </div>

            {healthCases.length === 0 ? (
              <div className="flex items-center gap-2 py-3 text-xs text-emerald-700 bg-emerald-50 rounded-lg px-3">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>No health issues recorded. Animal is healthy!</span>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {healthCases.map((h: any, i) => (
                  <div key={i} className="bg-stone-50 p-3 rounded-xl border border-stone-200 text-xs space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="font-bold text-stone-900 text-sm">{h.diagnosis || h.problem || 'Health Case'}</div>
                        {h.symptoms && <div className="text-[11px] text-stone-500">Symptoms: {h.symptoms}</div>}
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

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-white p-2 rounded-lg border border-stone-100 text-[11px]">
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
                        <span className="text-stone-400 block text-[9px] uppercase font-bold">Date</span>
                        <span className="font-medium text-stone-700">{h.date}</span>
                      </div>
                      {h.recoveryDate && (
                        <div>
                          <span className="text-stone-400 block text-[9px] uppercase font-bold">Recovered</span>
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
                  </div>
                ))}
              </div>
            )}

            {/* Vaccinations summary */}
            {vaccinations.length > 0 && (
              <div className="pt-2 border-t border-stone-100">
                <div className="flex items-center gap-1.5 font-bold text-stone-700 text-xs mb-2">
                  <Syringe className="w-3.5 h-3.5 text-blue-600" />
                  <span>Vaccinations ({vaccinations.length})</span>
                </div>
                <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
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

          {/* Official Signatures for Passport Printing */}
          <div className="pt-4 grid grid-cols-2 gap-8 text-center text-xs">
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
    </Modal>
  );
};
