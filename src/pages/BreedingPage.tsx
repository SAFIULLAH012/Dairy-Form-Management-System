import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import {
  GitBranch,
  Plus,
  Sparkles,
  Baby,
  Calendar,
  Heart,
  Printer,
  Search,
  Check,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { addDays, calculateAge, calculateBreedingPredictions } from '../domain/calculations.ts';

interface BreedingPageProps {
  autoOpenNonce?: number;
  prefillBreeding?: { animalId: string; event?: string; nonce: number } | null;
  onOpenCowProfile?: (animalId: string) => void;
}

export const BreedingPage: React.FC<BreedingPageProps> = ({
  autoOpenNonce,
  prefillBreeding,
  onOpenCowProfile,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'breeding' | 'calving'>('breeding');
  const [breedingFilter, setBreedingFilter] = useState<'all' | 'pregnant' | 'pending'>('all');
  const [records, setRecords] = useState<any[]>([]);
  const [cows, setCows] = useState<any[]>([]);
  const [allAnimals, setAllAnimals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingBreedingId, setEditingBreedingId] = useState<string | null>(null);
  const [showCalvingModal, setShowCalvingModal] = useState(false);
  const [editingCalf, setEditingCalf] = useState<any | null>(null);
  const [cowSearchQuery, setCowSearchQuery] = useState('');

  // Global delete confirmation
  const [confirmDelete, setConfirmDelete] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Breeding Event Form (NO Semen ID — only Company Name & Semen Name)
  const [eventForm, setEventForm] = useState({
    animalId: '',
    date: new Date().toISOString().slice(0, 10),
    event: 'Protocols' as any,
    breedingMethod: 'AI' as 'AI' | 'Natural' | 'Hormone' | 'Other',
    companyName: 'Semex',
    semenName: 'Semex Friesian #402',
    bullId: '',
    inseminatorName: 'Dr. Umair Aslam',
    status: 'Pending / Unconfirmed',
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

  const loadData = async () => {
    try {
      setLoading(true);
      const [recs, activeAll] = await Promise.all([
        api.getBreedingRecords(),
        api.getAnimals({ status: 'Active' }),
      ]);
      const femaleCows = (activeAll || []).filter((a: any) => a.sex === 'Female');
      setRecords(recs || []);
      setAllAnimals(activeAll || []);
      setCows(femaleCows);
      if (femaleCows.length > 0) {
        setEventForm(prev => (prev.animalId ? prev : { ...prev, animalId: femaleCows[0].id }));
        setCalvingForm(prev => (prev.damId ? prev : { ...prev, damId: femaleCows[0].id }));
      }
    } catch (err) {
      console.error('Error loading breeding data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const onSync = () => loadData();
    window.addEventListener('farm-sync-updated', onSync);
    return () => window.removeEventListener('farm-sync-updated', onSync);
  }, []);

  useEffect(() => {
    if (autoOpenNonce) {
      setEditingBreedingId(null);
      setActiveSubTab('breeding');
      setShowEventModal(true);
    }
  }, [autoOpenNonce]);

  useEffect(() => {
    if (prefillBreeding?.animalId) {
      setActiveSubTab('breeding');
      setEditingBreedingId(null);
      setEventForm(prev => ({
        ...prev,
        animalId: prefillBreeding.animalId,
        date: new Date().toISOString().slice(0, 10),
        event: prefillBreeding.event || 'Natural Heat',
        status: 'Pending / Unconfirmed',
        notes: 'Repeat Heat — re-breeding entry',
      }));
      setCowSearchQuery('');
      setShowEventModal(true);
    }
  }, [prefillBreeding?.nonce]);

  const predictions = calculateBreedingPredictions({
    inseminationDate: eventForm.date,
    lastHeatDate: eventForm.event === 'Natural Heat' ? eventForm.date : undefined,
    isPregnant: eventForm.status === 'Confirmed Pregnant',
  });
  const previewCheckDate = eventForm.status === 'Confirmed Pregnant' ? undefined : addDays(eventForm.date, 60);

  const openNewEventModal = () => {
    setEditingBreedingId(null);
    setEventForm({
      animalId: cows[0]?.id || '',
      date: new Date().toISOString().slice(0, 10),
      event: 'Protocols',
      breedingMethod: 'AI',
      companyName: 'Semex',
      semenName: 'Semex Friesian #402',
      bullId: '',
      inseminatorName: 'Dr. Umair Aslam',
      status: 'Pending / Unconfirmed',
      notes: '',
    });
    setCowSearchQuery('');
    setShowEventModal(true);
  };

  const openEditEventModal = (r: any) => {
    setEditingBreedingId(r.id);
    setEventForm({
      animalId: r.animalId,
      date: r.date || new Date().toISOString().slice(0, 10),
      event: r.event || 'Protocols',
      breedingMethod: r.breedingMethod || 'AI',
      companyName: r.companyName || '',
      semenName: r.semenName || r.sireBreedOrId || '',
      bullId: r.bullId || '',
      inseminatorName: r.inseminatorName || 'Dr. Umair Aslam',
      status: r.status || 'Pending / Unconfirmed',
      notes: r.notes || '',
    });
    setShowEventModal(true);
  };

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
      if (editingBreedingId) {
        const isPreg = eventForm.status === 'Confirmed Pregnant';
        const expCalv = isPreg ? addDays(eventForm.date, 283) : undefined;
        const dryOff = isPreg && expCalv ? addDays(expCalv, -60) : undefined;
        const expCheck = isPreg ? undefined : addDays(eventForm.date, 60);
        await api.updateBreedingRecord(editingBreedingId, {
          date: eventForm.date,
          event: eventForm.event,
          breedingMethod: eventForm.breedingMethod,
          companyName: eventForm.companyName,
          sireBreedOrId: eventForm.semenName,
          bullId: eventForm.bullId,
          inseminatorName: eventForm.inseminatorName || 'Dr. Umair Aslam',
          status: eventForm.status,
          expectedCheckDate: expCheck || null,
          expectedCalvingDate: expCalv || null,
          recommendedDryOffDate: dryOff || null,
          notes: eventForm.notes,
        });
        if (isPreg) {
          await api.updateAnimal(eventForm.animalId, { reproStatus: 'Pregnant' }).catch(() => {});
        } else if (eventForm.status === 'Open' || eventForm.status === 'Failed / Open') {
          await api.updateAnimal(eventForm.animalId, { reproStatus: 'Open' }).catch(() => {});
        }
      } else {
        await api.recordBreedingEvent({
          animalId: eventForm.animalId,
          date: eventForm.date,
          event: eventForm.event,
          breedingMethod: eventForm.breedingMethod,
          companyName: eventForm.companyName,
          sireBreedOrId: eventForm.semenName,
          bullId: eventForm.bullId,
          inseminatorName: eventForm.inseminatorName || 'Dr. Umair Aslam',
          status: eventForm.status,
          notes: eventForm.notes,
        });
      }
      setShowEventModal(false);
      setEditingBreedingId(null);
      await loadData();
      window.dispatchEvent(new CustomEvent('farm-sync-updated'));
    } catch (err: any) {
      alert(err.message || 'Error recording breeding event');
    }
  };

  const handleConfirmPregnant = async (rec: any) => {
    try {
      const expCalv = rec.expectedCalvingDate || addDays(rec.date, 283);
      const dryOff = rec.recommendedDryOffDate || addDays(expCalv, -60);
      await api.updateBreedingRecord(rec.id, {
        status: 'Confirmed Pregnant',
        expectedCheckDate: null,
        expectedCalvingDate: expCalv,
        recommendedDryOffDate: dryOff,
      });
      await api.updateAnimal(rec.animalId, { reproStatus: 'Pregnant' });
      await loadData();
      window.dispatchEvent(new CustomEvent('farm-sync-updated'));
    } catch (err: any) {
      alert(err.message || 'Failed to confirm pregnancy');
    }
  };

  const handleMarkOpen = async (rec: any) => {
    try {
      await api.updateBreedingRecord(rec.id, {
        status: 'Open',
        expectedCheckDate: null,
        expectedCalvingDate: null,
        recommendedDryOffDate: null,
      });
      await api.updateAnimal(rec.animalId, { reproStatus: 'Open' });
      await loadData();
      window.dispatchEvent(new CustomEvent('farm-sync-updated'));
    } catch (err: any) {
      alert(err.message || 'Failed to mark cow Open');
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
      setCalvingForm(prev => ({ ...prev, calfId: '' }));
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error processing calving workflow');
    }
  };

  // ── Filter Breeding Report: Latest record per cow, ONLY Pregnant or Pending Pregnancy Check (Exclude Open) ──
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayMs = new Date(todayStr + 'T00:00:00Z').getTime();

  const latestRecordByCow = new Map<string, any>();
  const sortedAllRecs = [...records].sort(
    (a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')
  );
  for (const r of sortedAllRecs) {
    if (!latestRecordByCow.has(r.animalId)) {
      latestRecordByCow.set(r.animalId, r);
    }
  }

  const breedingReportRows = Array.from(latestRecordByCow.values()).filter(r => {
    const ev = (r.event || '').toLowerCase().trim();
    if (ev === 'calving' || ev === 'abortion' || ev === 'not pregnant') return false;
    const cow = cows.find(c => c.id === r.animalId);
    const cowRepro = (cow?.reproStatus || '').toLowerCase().trim();
    if (cowRepro === 'open') return false;
    const st = (r.status || '').toLowerCase().trim();
    if (st.includes('open') || st.includes('fail') || st.includes('abort')) return false;
    const isPreg = st.includes('pregnant') || ev === 'pregnant' || cowRepro === 'pregnant';
    const isPending =
      st.includes('pending') ||
      st.includes('unconfirmed') ||
      st.includes('inseminated') ||
      Boolean(r.expectedCheckDate) ||
      ['protocols', 'natural heat', 'insemination', 'heat', 'repeat', 'repeat heat', 'other'].includes(ev);
    return isPreg || isPending;
  });

  const filteredBreedingRows = breedingReportRows.filter(r => {
    const st = (r.status || '').toLowerCase().trim();
    const ev = (r.event || '').toLowerCase().trim();
    const cow = cows.find(c => c.id === r.animalId);
    const isPreg = st.includes('pregnant') || ev === 'pregnant' || (cow?.reproStatus || '').toLowerCase().trim() === 'pregnant';
    if (breedingFilter === 'pregnant') return isPreg;
    if (breedingFilter === 'pending') return !isPreg;
    return true;
  });

  const handlePrintBreedingReport = () => {
    const printRows = filteredBreedingRows;
    const printPregCount = printRows.filter(r => (r.status || '').toLowerCase().includes('pregnant') || r.event === 'Pregnant').length;
    const printPendingCount = printRows.length - printPregCount;
    const avgDays =
      printRows.length > 0
        ? Math.round(
            printRows.reduce((s, r) => {
              const t = r.date ? new Date(r.date + 'T00:00:00Z').getTime() : NaN;
              return s + (isNaN(t) ? 0 : Math.max(0, Math.floor((todayMs - t) / 86400000)));
            }, 0) / printRows.length
          )
        : 0;
    const filterTitle =
      breedingFilter === 'pregnant' ? 'Confirmed Pregnant' : breedingFilter === 'pending' ? 'Pending Pregnancy Check' : 'All (Pregnant & Pending)';

    const rowsHtml = printRows
      .map(r => {
        const cowObj = cows.find(c => c.id === r.animalId);
        const cowAge = cowObj?.dob ? calculateAge(cowObj.dob).display : '—';
        const dMs = r.date ? new Date(r.date + 'T00:00:00Z').getTime() : NaN;
        const daysSince = isNaN(dMs) ? 0 : Math.max(0, Math.floor((todayMs - dMs) / 86400000));
        const isPreg = (r.status || '').toLowerCase().includes('pregnant') || r.event === 'Pregnant';
        const checkDate = r.expectedCheckDate || (!isPreg && r.date ? addDays(r.date, 60) : null);
        const statusCol = isPreg
          ? `<span class="badge preg">Pregnant</span> Calving: <b>${r.expectedCalvingDate || addDays(r.date, 283)}</b><br/>Dry-Off: ${r.recommendedDryOffDate || addDays(addDays(r.date, 283), -60)}`
          : `<span class="badge pend">Pending</span> Check: <b>${checkDate || '—'}</b>`;
        return `
          <tr>
            <td><b>${cowObj?.cowNumber || cowObj?.tag1 || r.animalId}</b></td>
            <td>${cowAge}</td>
            <td>${r.companyName || '—'}</td>
            <td>${r.semenName || r.sireBreedOrId || '—'}</td>
            <td>${r.event}</td>
            <td>${daysSince} d</td>
            <td>${r.repeatCount ?? 0}</td>
            <td>${statusCol}</td>
          </tr>
        `;
      })
      .join('');

    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Breeding Report - BA Farm</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #202923; }
            .hdr { display:flex; justify-content:space-between; align-items:flex-end; border-bottom: 2px solid #124B38; padding-bottom: 10px; margin-bottom: 14px; }
            h1 { margin: 0 0 4px; font-size: 18px; color: #124B38; }
            p { margin: 0; font-size: 11px; color: #555; }
            .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
            .kpi { border: 1px solid #d5ddd8; border-radius: 10px; padding: 8px 10px; background: #f8fbf9; }
            .kpi .lbl { font-size: 9px; text-transform: uppercase; color: #666; font-weight: 700; }
            .kpi .val { font-size: 16px; font-weight: 900; color: #124B38; margin-top: 2px; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; }
            th, td { border: 1px solid #d5ddd8; padding: 6px 8px; text-align: left; }
            th { background: #f1faf5; color: #124B38; font-weight: 700; text-transform: uppercase; font-size: 10px; }
            .badge { display:inline-block; padding: 1px 6px; border-radius: 99px; font-size: 9px; font-weight: 800; margin-right: 4px; }
            .badge.preg { background: #fef3c7; color: #92400e; }
            .badge.pend { background: #dbeafe; color: #1e40af; }
          </style>
        </head>
        <body>
          <div class="hdr">
            <div>
              <h1>BA Farm — Breeding Report</h1>
              <p>Filter: <b>${filterTitle}</b> · Printed on ${todayStr}</p>
            </div>
            <p>Total Listed: <b>${printRows.length}</b></p>
          </div>
          <div class="kpis">
            <div class="kpi"><div class="lbl">Total Active</div><div class="val">${printRows.length}</div></div>
            <div class="kpi"><div class="lbl">Confirmed Pregnant</div><div class="val">${printPregCount}</div></div>
            <div class="kpi"><div class="lbl">Pending Check</div><div class="val">${printPendingCount}</div></div>
            <div class="kpi"><div class="lbl">Avg Days Since AI</div><div class="val">${avgDays} d</div></div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Cow Tag</th>
                <th>Age</th>
                <th>Company</th>
                <th>Semen Name</th>
                <th>Event</th>
                <th>Days</th>
                <th>Repeat</th>
                <th>Check / Calving &amp; Dry-Off</th>
              </tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="8">No active cows match this filter.</td></tr>'}</tbody>
          </table>
        </body>
      </html>
    `;
    const androidPrint = (window as any).AndroidPrint;
    if (androidPrint?.printHtml) {
      androidPrint.printHtml(html, 'Breeding Report');
      return;
    }
    const w = window.open('', '_blank', 'width=960,height=650');
    if (w) {
      w.document.write(html);
      w.document.close();
      w.focus();
      setTimeout(() => w.print(), 250);
    }
  };

  // ── Filter Calving Report: ONLY calves currently in "Calf" stage ──
  const calfStageAnimals = allAnimals
    .filter(a => {
      if (a.stage === 'Calf') return true;
      if (a.sex === 'Male' && a.dob) {
        const age = calculateAge(a.dob);
        return age.years === 0 && age.months < 12;
      }
      return false;
    })
    .sort((a, b) => (b.dob || '').localeCompare(a.dob || ''));

  const getDamLatestBreeding = (damId?: string) => {
    if (!damId) return null;
    return records.find(r => r.animalId === damId && r.event !== 'Calving') || null;
  };

  const handlePrintCalvingReport = () => {
    const rowsHtml = calfStageAnimals
      .map(calf => {
        const daysOld = calf.dob
          ? Math.max(0, Math.floor((todayMs - new Date(calf.dob + 'T00:00:00Z').getTime()) / 86400000))
          : 0;
        const mother = allAnimals.find(a => a.id === calf.damId);
        const damBreed = getDamLatestBreeding(calf.damId);
        return `
          <tr>
            <td>${calf.cowNumber || calf.tag1 || calf.id}</td>
            <td>${calf.dob || '—'}</td>
            <td>${daysOld} d</td>
            <td>${mother ? mother.cowNumber || mother.tag1 || mother.id : calf.damId || '—'}</td>
            <td>${damBreed?.companyName || '—'}</td>
            <td>${damBreed?.semenName || damBreed?.sireBreedOrId || calf.sireId || '—'}</td>
            <td>${calf.stage}</td>
          </tr>
        `;
      })
      .join('');

    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Calving Report - BA Farm</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #202923; }
            h1 { margin: 0 0 4px; font-size: 18px; color: #124B38; }
            p { margin: 0 0 14px; font-size: 12px; color: #555; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #d5ddd8; padding: 7px 9px; text-align: left; }
            th { background: #f1faf5; color: #124B38; font-weight: 700; text-transform: uppercase; font-size: 10px; }
          </style>
        </head>
        <body>
          <h1>BA Farm — Active Calving Report (Calf Stage)</h1>
          <p>Printed on ${todayStr} · Total Calves in Calf Stage: ${calfStageAnimals.length}</p>
          <table>
            <thead>
              <tr>
                <th>Calf Tag</th>
                <th>Birth Date</th>
                <th>Days Old</th>
                <th>Mother's Tag</th>
                <th>Company Name</th>
                <th>Semen Name</th>
                <th>Current Stage</th>
              </tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="7">No calves currently in Calf stage.</td></tr>'}</tbody>
          </table>
        </body>
      </html>
    `;
    const androidPrint = (window as any).AndroidPrint;
    if (androidPrint?.printHtml) {
      androidPrint.printHtml(html, 'Calving Report');
      return;
    }
    const w = window.open('', '_blank', 'width=900,height=650');
    if (w) {
      w.document.write(html);
      w.document.close();
      w.focus();
      setTimeout(() => w.print(), 250);
    }
  };

  const pendingCount = breedingReportRows.filter(r => !(r.status || '').toLowerCase().includes('pregnant')).length;
  const pregnantCount = breedingReportRows.filter(r => (r.status || '').toLowerCase().includes('pregnant')).length;
  const inputCls = 'w-full px-3 py-2 bg-white border border-[#E7ECE8] rounded-[12px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38]/20 outline-none text-xs text-[#202923]';

  return (
    <div className="lg:h-full flex flex-col lg:overflow-hidden gap-2.5 animate-in fade-in duration-150">
      {/* Top Sub-Screen Navigation + Primary Actions */}
      <div className="shrink-0 bg-white p-2.5 sm:p-3 rounded-[18px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 bg-[#F5F7F6] p-1 rounded-xl border border-[#E7ECE8]">
          <button
            type="button"
            onClick={() => setActiveSubTab('breeding')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
              activeSubTab === 'breeding'
                ? 'bg-[#124B38] text-white shadow-2xs'
                : 'text-[#77827B] hover:text-[#202923]'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Breeding ({breedingReportRows.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('calving')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
              activeSubTab === 'calving'
                ? 'bg-[#124B38] text-white shadow-2xs'
                : 'text-[#77827B] hover:text-[#202923]'
            }`}
          >
            <Baby className="w-3.5 h-3.5" />
            <span>Calving ({calfStageAnimals.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeSubTab === 'breeding' ? (
            <>
              <button
                type="button"
                onClick={handlePrintBreedingReport}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#124B38] bg-[#DDF5E9] hover:bg-[#c5ebd8] border border-[#16A36A]/30 rounded-xl cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Report</span>
              </button>
              <button
                type="button"
                onClick={openNewEventModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Record Breeding Event</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handlePrintCalvingReport}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#124B38] bg-[#DDF5E9] hover:bg-[#c5ebd8] border border-[#16A36A]/30 rounded-xl cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Report</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCalvingModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs cursor-pointer"
              >
                <Baby className="w-4 h-4" />
                <span>Record Calving</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* TAB 1: BREEDING REPORT */}
      {activeSubTab === 'breeding' && (
        <>
          {/* Compact KPI Strip */}
          <div className="shrink-0 grid grid-cols-3 gap-2">
            <div className="bg-white rounded-[14px] p-2.5 border border-[#E7ECE8] flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#DBEAFE] flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4 text-[#4686D9]" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-black text-[#4686D9] leading-tight">{pendingCount}</div>
                <div className="text-[10px] font-semibold text-[#77827B] truncate">Pending Check</div>
              </div>
            </div>
            <div className="bg-white rounded-[14px] p-2.5 border border-[#E7ECE8] flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] flex items-center justify-center shrink-0">
                <Heart className="w-4 h-4 text-[#E9A23B]" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-black text-[#E9A23B] leading-tight">{pregnantCount}</div>
                <div className="text-[10px] font-semibold text-[#77827B] truncate">Confirmed Pregnant</div>
              </div>
            </div>
            <div className="bg-white rounded-[14px] p-2.5 border border-[#E7ECE8] flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#DDF5E9] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-[#124B38]" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-black text-[#124B38] leading-tight">{breedingReportRows.length}</div>
                <div className="text-[10px] font-semibold text-[#77827B] truncate">Active Breeding</div>
              </div>
            </div>
          </div>

          <div className="lg:flex-1 lg:min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden flex flex-col">
            <div className="px-3.5 py-2 bg-[#F5F7F6] border-b border-[#E7ECE8] flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-[#202923] shrink-0">
              <span>Breeding Report ({filteredBreedingRows.length} cows)</span>
              <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-[#E7ECE8]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'pregnant', label: 'Confirmed Pregnant' },
                    { id: 'pending', label: 'Pending' },
                  ] as const
                ).map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBreedingFilter(opt.id)}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                      breedingFilter === opt.id
                        ? 'bg-[#124B38] text-white'
                        : 'text-[#77827B] hover:text-[#202923]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="lg:flex-1 lg:min-h-0 overflow-x-auto lg:overflow-y-auto">
              <table className="w-full text-left text-[11px] sm:text-xs text-[#202923]">
                <thead className="sticky top-0 z-10 bg-[#F5F7F6] border-b border-[#E7ECE8] text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">
                  <tr>
                    <th className="px-2 py-2.5">Cow Tag</th>
                    <th className="px-2 py-2.5">Age</th>
                    <th className="px-2 py-2.5">Company</th>
                    <th className="px-2 py-2.5">Semen Name</th>
                    <th className="px-2 py-2.5">Event</th>
                    <th className="px-2 py-2.5">Days</th>
                    <th className="px-2 py-2.5">Repeat</th>
                    <th className="px-2 py-2.5">Check / Calving &amp; Dry-Off</th>
                    <th className="px-2 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7ECE8]">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-[#77827B]">Loading breeding report...</td>
                    </tr>
                  ) : filteredBreedingRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-[#77827B]">
                        No pregnant or pending pregnancy check cows found.
                      </td>
                    </tr>
                  ) : (
                    filteredBreedingRows.map(r => {
                      const cowObj = cows.find(c => c.id === r.animalId);
                      const cowAge = cowObj?.dob ? calculateAge(cowObj.dob).display : '—';
                      const daysSince = r.date
                        ? Math.max(0, Math.floor((todayMs - new Date(r.date + 'T00:00:00Z').getTime()) / 86400000))
                        : 0;
                      const isPreg = (r.status || '').toLowerCase().includes('pregnant') || r.event === 'Pregnant';
                      const checkDate = r.expectedCheckDate || (!isPreg && r.date ? addDays(r.date, 60) : null);

                      return (
                        <tr key={r.id} className="hover:bg-[#F1FAF5]/60">
                          <td className="px-2 py-2 font-black text-[#124B38] whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onOpenCowProfile?.(r.animalId)}
                              className="hover:underline cursor-pointer"
                            >
                              {cowObj?.cowNumber || cowObj?.tag1 || r.animalId}
                            </button>
                          </td>
                          <td className="px-2 py-2 whitespace-nowrap text-[#77827B] font-semibold">{cowAge}</td>
                          <td className="px-2 py-2 font-bold text-purple-900">{r.companyName || '—'}</td>
                          <td className="px-2 py-2 font-semibold">{r.semenName || r.sireBreedOrId || '—'}</td>
                          <td className="px-2 py-2">
                            <span className="px-1.5 py-0.5 rounded bg-[#DBEAFE] text-[#4686D9] text-[10px] font-bold whitespace-nowrap">
                              {r.event}
                            </span>
                          </td>
                          <td className="px-2 py-2 font-bold whitespace-nowrap">{daysSince}d</td>
                          <td className="px-2 py-2 font-black text-amber-800 whitespace-nowrap">
                            {r.repeatCount ?? 0}
                          </td>
                          <td className="px-2 py-2 whitespace-nowrap">
                            {isPreg ? (
                              <div className="space-y-0.5">
                                <div className="text-[10.5px] font-extrabold text-[#124B38]">
                                  Calving: {r.expectedCalvingDate || addDays(r.date, 283)}
                                </div>
                                <div className="text-[10px] font-semibold text-[#77827B]">
                                  Dry-Off: {r.recommendedDryOffDate || addDays(addDays(r.date, 283), -60)}
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <span className="inline-block px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                                  Check: {checkDate || '—'}
                                </span>
                                <div className="text-[9.5px] text-[#77827B]">Pending / Unconfirmed</div>
                              </div>
                            )}
                          </td>
                          <td className="px-2 py-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {!isPreg && (
                                <button
                                  type="button"
                                  onClick={() => handleConfirmPregnant(r)}
                                  className="p-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded cursor-pointer"
                                  title="Confirm Pregnant"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleMarkOpen(r)}
                                className="p-1 text-stone-600 bg-stone-100 hover:bg-stone-200 rounded cursor-pointer"
                                title="Mark Open"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditEventModal(r)}
                                className="p-1 text-[#77827B] hover:text-[#124B38] rounded cursor-pointer"
                                title="Edit Breeding Record"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({
                                    title: 'Delete Breeding Record',
                                    message: 'Are you sure you want to delete this record? This action cannot be undone.',
                                    onConfirm: async () => {
                                      await api.deleteBreedingRecord(r.id);
                                      loadData();
                                    },
                                  })
                                }
                                className="p-1 text-[#77827B] hover:text-[#DC5362] rounded cursor-pointer"
                                title="Delete Breeding Record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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
          </div>
        </>
      )}

      {/* TAB 2: CALVING REPORT (Calf-stage animals ONLY) */}
      {activeSubTab === 'calving' && (
        <div className="lg:flex-1 lg:min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden flex flex-col">
          <div className="px-3.5 py-2 bg-[#F5F7F6] border-b border-[#E7ECE8] flex items-center justify-between text-xs font-extrabold text-[#202923] shrink-0">
            <span>Calving Report (Active Calf-Stage Offspring Only)</span>
            <span className="text-[10px] font-bold text-[#77827B]">{calfStageAnimals.length} calves</span>
          </div>
          <div className="lg:flex-1 lg:min-h-0 overflow-x-auto lg:overflow-y-auto">
            <table className="w-full text-left text-[11px] sm:text-xs text-[#202923]">
              <thead className="sticky top-0 z-10 bg-[#F5F7F6] border-b border-[#E7ECE8] text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">
                <tr>
                  <th className="px-2 py-2.5">Calf Tag</th>
                  <th className="px-2 py-2.5">Birth Date</th>
                  <th className="px-2 py-2.5">Days Old</th>
                  <th className="px-2 py-2.5">Mother's Tag</th>
                  <th className="px-2 py-2.5">Company</th>
                  <th className="px-2 py-2.5">Semen Name</th>
                  <th className="px-2 py-2.5">Stage</th>
                  <th className="px-2 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECE8]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-[#77827B]">Loading calving report...</td>
                  </tr>
                ) : calfStageAnimals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-[#77827B]">
                      No animals currently in the Calf stage. Click "Record Calving" to register a newborn calf.
                    </td>
                  </tr>
                ) : (
                  calfStageAnimals.map(calf => {
                    const daysOld = calf.dob
                      ? Math.max(0, Math.floor((todayMs - new Date(calf.dob + 'T00:00:00Z').getTime()) / 86400000))
                      : 0;
                    const mother = allAnimals.find(a => a.id === calf.damId);
                    const damBreed = getDamLatestBreeding(calf.damId);
                    return (
                      <tr key={calf.id} className="hover:bg-[#F1FAF5]/60">
                        <td className="px-2 py-2 font-black text-[#124B38] whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenCowProfile?.(calf.id)}
                            className="hover:underline cursor-pointer"
                          >
                            {calf.cowNumber || calf.tag1 || calf.id}
                          </button>
                        </td>
                        <td className="px-2 py-2 whitespace-nowrap font-semibold">{calf.dob || '—'}</td>
                        <td className="px-2 py-2 whitespace-nowrap font-bold text-[#124B38]">{daysOld} d</td>
                        <td className="px-2 py-2 whitespace-nowrap font-bold">
                          {calf.damId ? (
                            <button
                              type="button"
                              onClick={() => onOpenCowProfile?.(calf.damId)}
                              className="text-[#124B38] hover:underline cursor-pointer"
                            >
                              {mother ? mother.cowNumber || mother.tag1 || mother.id : calf.damId}
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-2 py-2 font-semibold text-purple-900">{damBreed?.companyName || '—'}</td>
                        <td className="px-2 py-2 font-semibold">{damBreed?.semenName || damBreed?.sireBreedOrId || calf.sireId || '—'}</td>
                        <td className="px-2 py-2">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DDF5E9] text-[#124B38]">
                            {calf.stage}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingCalf({ ...calf })}
                              className="p-1 text-[#77827B] hover:text-[#124B38] rounded cursor-pointer"
                              title="Edit Calf"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  title: 'Delete Calf Record',
                                  message: 'Are you sure you want to delete this record? This action cannot be undone.',
                                  onConfirm: async () => {
                                    await api.deleteAnimal(calf.id);
                                    loadData();
                                  },
                                })
                              }
                              className="p-1 text-[#77827B] hover:text-[#DC5362] rounded cursor-pointer"
                              title="Delete Calf"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
        </div>
      )}

      {/* Record / Edit Breeding Event Modal (NO Semen ID) */}
      <Modal
        title={editingBreedingId ? 'Edit Breeding Event' : 'Record Breeding Event'}
        subtitle="Select cow, enter Company Name, Semen Name, date, and doctor"
        isOpen={showEventModal}
        onClose={() => {
          setShowEventModal(false);
          setEditingBreedingId(null);
        }}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setShowEventModal(false);
                setEditingBreedingId(null);
              }}
              className="px-4 py-2 text-xs font-semibold text-[#77827B] hover:bg-[#F5F7F6] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveEvent}
              className="px-5 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl cursor-pointer"
            >
              {editingBreedingId ? 'Update Breeding Record' : 'Save Breeding Record'}
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {!editingBreedingId && (
            <div className="bg-[#F5F7F6] p-3 rounded-[14px] border border-[#E7ECE8] space-y-2">
              <div className="relative">
                <input
                  type="text"
                  data-no-enter-save
                  placeholder="Search cow Tag / ID / Breed..."
                  value={cowSearchQuery}
                  onChange={e => setCowSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 bg-white border border-[#E7ECE8] rounded-[12px] text-xs outline-none focus:border-[#124B38]"
                />
                <Search className="w-3.5 h-3.5 text-[#77827B] absolute left-2.5 top-2.5" />
              </div>
              <div className="max-h-24 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {cows
                  .filter(
                    c =>
                      !cowSearchQuery ||
                      c.id.toLowerCase().includes(cowSearchQuery.toLowerCase()) ||
                      (c.tag1 && c.tag1.toLowerCase().includes(cowSearchQuery.toLowerCase())) ||
                      (c.breed && c.breed.toLowerCase().includes(cowSearchQuery.toLowerCase()))
                  )
                  .map(cow => (
                    <button
                      key={cow.id}
                      type="button"
                      onClick={() => setEventForm({ ...eventForm, animalId: cow.id })}
                      className={`p-2 rounded-xl border text-left cursor-pointer ${
                        eventForm.animalId === cow.id
                          ? 'bg-[#124B38] text-white border-[#124B38]'
                          : 'bg-white border-[#E7ECE8] text-[#202923]'
                      }`}
                    >
                      <div className="font-extrabold">{cow.cowNumber || cow.id}</div>
                      <div className="text-[9.5px] opacity-80 truncate">{cow.reproStatus || 'Open'}</div>
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Date *</label>
              <input
                type="date"
                value={eventForm.date}
                onChange={e => setEventForm({ ...eventForm, date: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Doctor / Inseminator</label>
              <input
                type="text"
                value={eventForm.inseminatorName}
                onChange={e => setEventForm({ ...eventForm, inseminatorName: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Company Name</label>
              <input
                type="text"
                placeholder="e.g. Semex, ABS, Alta"
                value={eventForm.companyName}
                onChange={e => setEventForm({ ...eventForm, companyName: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Semen Name *</label>
              <input
                type="text"
                placeholder="e.g. Semex Friesian #402"
                value={eventForm.semenName}
                onChange={e => setEventForm({ ...eventForm, semenName: e.target.value })}
                className={inputCls}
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
                <option value="Protocols">Protocols</option>
                <option value="Natural Heat">Natural Heat</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Pregnancy Status</label>
              <select
                value={eventForm.status}
                onChange={e => setEventForm({ ...eventForm, status: e.target.value })}
                className={inputCls}
              >
                <option value="Pending / Unconfirmed">Pending / Unconfirmed</option>
                <option value="Confirmed Pregnant">Confirmed Pregnant</option>
                <option value="Open">Open</option>
              </select>
            </div>
          </div>

          <div className="p-2.5 bg-[#F1FAF5] rounded-xl border border-[#DDF5E9] text-[11px] text-[#124B38]">
            {eventForm.status === 'Confirmed Pregnant' ? (
              <>
                <div>• Expected Calving: <b>{predictions.expectedCalvingDate || addDays(eventForm.date, 283)}</b></div>
                <div>• Dry-Off Date: <b>{predictions.recommendedDryOffDate || addDays(addDays(eventForm.date, 283), -60)}</b></div>
              </>
            ) : (
              <div>• Expected Pregnancy Check Date (+60 days): <b>{previewCheckDate}</b></div>
            )}
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Notes</label>
            <input
              type="text"
              value={eventForm.notes}
              onChange={e => setEventForm({ ...eventForm, notes: e.target.value })}
              placeholder="Optional notes..."
              className={inputCls}
            />
          </div>
        </div>
      </Modal>

      {/* Record Calving Modal */}
      <Modal
        title="Record Calving"
        subtitle="Newborn calf is automatically added to Calf stage & linked to Mother"
        isOpen={showCalvingModal}
        onClose={() => setShowCalvingModal(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowCalvingModal(false)}
              className="px-4 py-2 text-xs font-semibold text-[#77827B] hover:bg-[#F5F7F6] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveCalving}
              className="px-5 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl cursor-pointer"
            >
              Save Calving
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Mother (Dam) *</label>
              <select
                value={calvingForm.damId}
                onChange={e => setCalvingForm({ ...calvingForm, damId: e.target.value })}
                className={inputCls}
              >
                {cows.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.cowNumber || c.tag1 || c.id} ({c.breed})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Birth Date *</label>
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
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">New Calf Tag *</label>
              <input
                type="text"
                placeholder="e.g. CALF-105"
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
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Breed</label>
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
                step="0.5"
                value={calvingForm.birthWeight}
                onChange={e => setCalvingForm({ ...calvingForm, birthWeight: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Edit Calf Modal */}
      <Modal
        title={`Edit Calf (${editingCalf?.cowNumber || editingCalf?.id || ''})`}
        isOpen={Boolean(editingCalf)}
        onClose={() => setEditingCalf(null)}
        maxWidth="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingCalf(null)}
              className="px-4 py-2 text-xs font-bold text-[#77827B] hover:bg-[#E7ECE8] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!editingCalf) return;
                try {
                  await api.updateAnimal(editingCalf.id, {
                    cowNumber: editingCalf.cowNumber,
                    tag1: editingCalf.cowNumber,
                    dob: editingCalf.dob,
                    breed: editingCalf.breed,
                    damId: editingCalf.damId || undefined,
                    stage: editingCalf.stage,
                  });
                  setEditingCalf(null);
                  loadData();
                } catch (err: any) {
                  alert(err.message || 'Failed to update calf');
                }
              }}
              className="px-5 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl cursor-pointer"
            >
              Save Changes
            </button>
          </>
        }
      >
        {editingCalf && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-[#77827B] mb-1">Calf Tag</label>
              <input
                type="text"
                value={editingCalf.cowNumber || editingCalf.id}
                onChange={e => setEditingCalf({ ...editingCalf, cowNumber: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-bold text-[#77827B] mb-1">Birth Date</label>
              <input
                type="date"
                value={editingCalf.dob || ''}
                onChange={e => setEditingCalf({ ...editingCalf, dob: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-bold text-[#77827B] mb-1">Stage</label>
              <select
                value={editingCalf.stage || 'Calf'}
                onChange={e => setEditingCalf({ ...editingCalf, stage: e.target.value })}
                className={inputCls}
              >
                <option value="Calf">Calf</option>
                <option value="Heifer">Heifer</option>
                <option value="Adult">Adult</option>
                <option value="Male">Male</option>
              </select>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title={confirmDelete?.title}
        message={confirmDelete?.message}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          await confirmDelete.onConfirm();
          setConfirmDelete(null);
        }}
      />
    </div>
  );
};
