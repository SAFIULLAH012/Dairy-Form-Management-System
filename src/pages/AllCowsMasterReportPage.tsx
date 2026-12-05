/**
 * AllCowsMasterReportPage.tsx
 * Printable All Cows Master Report — 1-2 A4 Landscape pages
 */
import React, { useEffect, useState } from 'react';
import { printCurrentPage } from '../domain/services/DirectReportPrinter.ts';
import { api } from '../api/api.ts';
import { calculateAge, addDays } from '../domain/calculations.ts';
import { Printer, RefreshCw, FileSpreadsheet } from 'lucide-react';

function age(dob: string) {
  if (!dob) return '—';
  const a = calculateAge(dob);
  return a.display;
}

function expectedCalving(lastBreeding: any) {
  if (!lastBreeding) return '—';
  const aiDate = lastBreeding.date || lastBreeding.breedingDate;
  if (!aiDate) return '—';
  if (lastBreeding.status !== 'Confirmed Pregnant' && lastBreeding.status !== 'Pregnant') return '—';
  return addDays(aiDate, 283);
}

function reproStatusBadge(status: string) {
  const map: Record<string, string> = {
    Pregnant: 'PG',
    Milking: 'ML',
    Dry: 'DY',
    Open: 'OP',
    Heifer: 'HF',
    'Pending Check': 'PC',
  };
  return map[status] || status?.slice(0, 2).toUpperCase() || '—';
}

export const AllCowsMasterReportPage: React.FC = () => {
  const [animals, setAnimals] = useState<any[]>([]);
  const [breedingMap, setBreedingMap] = useState<Record<string, any>>({});
  const [milkMap, setMilkMap] = useState<Record<string, number>>({});
  const [healthMap, setHealthMap] = useState<Record<string, string>>({});
  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [generatedAt] = useState(() => new Date().toLocaleString('en-PK'));

  // Switch to landscape orientation when printing
  useEffect(() => {
    const styleId = 'landscape-print-style';
    const beforePrint = () => {
      if (!document.getElementById(styleId)) {
        const s = document.createElement('style');
        s.id = styleId;
        s.textContent = '@page { size: A4 landscape; margin: 10mm; }';
        document.head.appendChild(s);
      }
    };
    const afterPrint = () => {
      document.getElementById(styleId)?.remove();
    };
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    return () => {
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
      document.getElementById(styleId)?.remove();
    };
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [allAnimals, allBreeding, allHealth, allVacs, farmSettings] = await Promise.all([
        api.getAnimals({ sex: 'Female' }),
        api.getBreedingRecords(),
        api.getHealthCases(),
        api.getVaccinations(),
        api.getSettings(),
      ]);

      setSettings(farmSettings || {});

      // Build breeding map: animalId -> latest breeding record
      const bMap: Record<string, any> = {};
      allBreeding.forEach((b: any) => {
        const aid = b.animalId;
        if (!bMap[aid] || (b.date || '') > (bMap[aid].date || '')) {
          bMap[aid] = b;
        }
      });
      setBreedingMap(bMap);

      // Build health map: animalId -> latest notes
      const hMap: Record<string, string[]> = {};
      allHealth.forEach((h: any) => {
        if (!hMap[h.animalId]) hMap[h.animalId] = [];
        if (h.status === 'Under Treatment') hMap[h.animalId].push(`Tx: ${h.diagnosis || h.disease || ''}`);
      });
      allVacs.forEach((v: any) => {
        if (!hMap[v.animalId]) hMap[v.animalId] = [];
        const nd = v.nextDueDate;
        if (nd && nd <= new Date().toISOString().slice(0, 10)) {
          hMap[v.animalId].push(`Vac due: ${nd}`);
        }
      });
      const hMapFinal: Record<string, string> = {};
      Object.entries(hMap).forEach(([id, notes]) => {
        hMapFinal[id] = notes.slice(0, 2).join('; ') || '—';
      });
      setHealthMap(hMapFinal);

      // We don't load per-animal milk history (too slow for all animals)
      // Use aggregate from milk totals if animalId is tracked
      setMilkMap({});

      setAnimals((allAnimals || []).filter((a: any) => a.status === 'Active'));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const farmName = settings?.farmName || 'BA Dairy Farm';

  return (
    <div className="space-y-3 animate-in fade-in duration-150">
      {/* Controls */}
      <div className="bg-white rounded-xl border border-stone-200 shadow-xs p-3 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2 text-sm font-bold text-stone-800">
          <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
          All Cows Master Report
          <span className="ml-2 text-xs font-normal text-stone-500">
            ({animals.length} active female cows) — Landscape A4 Print
          </span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => printCurrentPage('All Cows Master Report')}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            Print All Cows
          </button>
        </div>
      </div>

      {/* ═══════════════════════════════════════════
          PRINTABLE MASTER TABLE
      ═══════════════════════════════════════════ */}
      <div className="cow-master-printable bg-white rounded-xl border border-stone-200 shadow-xs overflow-hidden">
        {/* Report Header */}
        <div className="cow-report-header px-5 py-3 bg-gradient-to-r from-[#103b2a] to-[#1a5c40] text-white flex items-center justify-between">
          <div>
            <div className="text-base font-black tracking-wide">{farmName}</div>
            <div className="text-emerald-200 text-xs">All Cows Master Report — Active Female Herd</div>
          </div>
          <div className="text-right text-xs text-emerald-200">
            <div>Total: <strong className="text-white">{animals.length} cows</strong></div>
            <div className="text-[10px] text-emerald-300/70 mt-0.5">Generated: {generatedAt}</div>
          </div>
        </div>

        {loading ? (
          <div className="p-16 text-center text-stone-400 animate-pulse">Loading all cow data…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="cow-master-table w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-100 text-stone-600 text-[10px] font-bold uppercase tracking-wide border-b border-stone-300">
                  <th className="px-2 py-2 w-6">#</th>
                  <th className="px-2 py-2">Tag / ID</th>
                  <th className="px-2 py-2">Breed</th>
                  <th className="px-2 py-2">Age / DOB</th>
                  <th className="px-2 py-2">Status</th>
                  <th className="px-2 py-2">Repro</th>
                  <th className="px-2 py-2">Avg Milk/Day</th>
                  <th className="px-2 py-2">Last Calving</th>
                  <th className="px-2 py-2">Expected Calving</th>
                  <th className="px-2 py-2">Group</th>
                  <th className="px-2 py-2">Health / Notes</th>
                </tr>
              </thead>
              <tbody>
                {animals.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="p-8 text-center text-stone-400 text-sm">
                      No active female cows found.
                    </td>
                  </tr>
                ) : (
                  animals.map((a: any, i) => {
                    const breed = breedingMap[a.id];
                    const lastCalving = (() => {
                      // Find most recent calving record
                      return breed?.event === 'Calving'
                        ? (breed.date || '—')
                        : (a.lastCalvingDate || '—');
                    })();
                    const expCalv = expectedCalving(breed);
                    const avgMilk = milkMap[a.id] ? `${milkMap[a.id].toFixed(1)} L` : (a.avgDailyMilk ? `${Number(a.avgDailyMilk).toFixed(1)} L` : '—');
                    const healthNote = healthMap[a.id] || '✓';
                    const isPregnant = a.reproStatus === 'Pregnant';
                    const isSick = healthMap[a.id] && healthMap[a.id] !== '✓';

                    return (
                      <tr
                        key={a.id}
                        className={`border-b border-stone-100 ${i % 2 === 0 ? 'bg-white' : 'bg-stone-50/50'} ${isPregnant ? 'bg-amber-50/40' : ''} ${isSick ? 'bg-rose-50/30' : ''}`}
                      >
                        <td className="px-2 py-1.5 text-stone-400 text-[10px] font-mono">{i + 1}</td>
                        <td className="px-2 py-1.5">
                          <div className="font-black text-stone-900 text-[11px]">{a.id}</div>
                          {a.tag1 && <div className="text-[9px] text-stone-400 font-mono">🏷 {a.tag1}</div>}
                        </td>
                        <td className="px-2 py-1.5 text-[10px] text-stone-700 font-medium">{a.breed || '—'}</td>
                        <td className="px-2 py-1.5">
                          <div className="text-[10px] font-semibold text-stone-800">{age(a.dob)}</div>
                          {a.dob && <div className="text-[9px] text-stone-400 font-mono">{a.dob}</div>}
                        </td>
                        <td className="px-2 py-1.5">
                          <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            a.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-600'
                          }`}>
                            {a.status}
                          </span>
                        </td>
                        <td className="px-2 py-1.5">
                          <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            a.reproStatus === 'Pregnant' ? 'bg-amber-100 text-amber-800' :
                            a.reproStatus === 'Milking' ? 'bg-sky-100 text-sky-800' :
                            a.reproStatus === 'Dry' ? 'bg-stone-100 text-stone-700' :
                            'bg-purple-100 text-purple-800'
                          }`}>
                            {a.reproStatus || '—'}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-[10px] font-semibold text-stone-700 text-center">{avgMilk}</td>
                        <td className="px-2 py-1.5 text-[10px] text-stone-600 font-mono">{lastCalving !== '—' ? lastCalving : '—'}</td>
                        <td className="px-2 py-1.5">
                          {expCalv !== '—'
                            ? <span className="text-[10px] font-bold text-amber-700 font-mono">{expCalv}</span>
                            : <span className="text-[10px] text-stone-300">—</span>
                          }
                        </td>
                        <td className="px-2 py-1.5 text-[10px] text-emerald-800 font-semibold">{a.group || '—'}</td>
                        <td className="px-2 py-1.5 text-[9px] text-stone-500 max-w-28">
                          <span className={isSick ? 'text-rose-600 font-semibold' : 'text-stone-400'}>
                            {healthNote}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Report Footer */}
        <div className="cow-report-footer px-5 py-2.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-[10px] text-stone-400">
          <span>{farmName} — All Cows Master Report — CONFIDENTIAL</span>
          <span>Total Active Cows: {animals.length}</span>
          <span>Generated: {generatedAt}</span>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-[10px] text-stone-500 no-print">
        {[
          { badge: 'PG', label: 'Pregnant', cls: 'bg-amber-100 text-amber-800' },
          { badge: 'ML', label: 'Milking', cls: 'bg-sky-100 text-sky-800' },
          { badge: 'DY', label: 'Dry', cls: 'bg-stone-100 text-stone-700' },
          { badge: 'OP', label: 'Open', cls: 'bg-purple-100 text-purple-800' },
        ].map(l => (
          <div key={l.badge} className="flex items-center gap-1">
            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${l.cls}`}>{l.badge}</span>
            <span>{l.label}</span>
          </div>
        ))}
        <span className="text-stone-300">|</span>
        <span className="text-rose-500">Pink rows = Active health treatment</span>
        <span className="text-stone-300">|</span>
        <span className="text-amber-600">Yellow rows = Pregnant</span>
      </div>
    </div>
  );
};
