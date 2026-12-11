import React, { useEffect, useState, useRef } from 'react';
import { api } from '../api/api.ts';
import { getPlatformAdapters } from '../infrastructure/platform/index.ts';
import { Modal } from '../components/Modal.tsx';
import { Capacitor } from '@capacitor/core';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  calculateSnfFromLrAndFat,
  calculateMilkPrice,
  evaluateSafeMathExpression,
} from '../domain/calculations.ts';
import {
  Settings,
  ShieldCheck,
  Download,
  Upload,
  Database,
  Layers,
  AlertTriangle,
  CheckCircle,
  Trash2,
  Clock,
  Pencil,
  Milk,
  Plus,
  Server,
  RefreshCw,
  Sparkles,
  FileSpreadsheet,
  Users,
  X,
  Calculator,
  Wifi,
  QrCode,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const isMobileApk = Capacitor.isNativePlatform();
  const [activeTab, setActiveTab] = useState<'farm' | 'formulas' | 'sync' | 'groups' | 'shifts' | 'health' | 'backup' | 'danger'>(
    isMobileApk ? 'sync' : 'farm'
  );
  const [testFat, setTestFat] = useState('4.2');
  const [testLr, setTestLr] = useState('28');
  const [testLitres, setTestLitres] = useState('10');
  const [syncInfo, setSyncInfo] = useState<any | null>(null);
  const [syncConflicts, setSyncConflicts] = useState<any[]>([]);
  const [syncLogs, setSyncLogs] = useState<any[]>([]);
  const [syncDevices, setSyncDevices] = useState<any[]>([]);
  const [deviceNameDrafts, setDeviceNameDrafts] = useState<Record<string, string>>({});
  const [devicePriorityDrafts, setDevicePriorityDrafts] = useState<Record<string, number>>({});
  const [syncQrDataUrl, setSyncQrDataUrl] = useState<string>('');
  const [syncPeerUrl, setSyncPeerUrl] = useState(() => {
    try { return localStorage.getItem('ba_sync_peer_url') || ''; } catch { return ''; }
  });
  const [syncFallbackUrls, setSyncFallbackUrls] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('ba_sync_fallback_urls') || '[]'); } catch { return []; }
  });
  const [syncPeerPin, setSyncPeerPin] = useState(() => {
    try { return localStorage.getItem('ba_sync_peer_pin') || ''; } catch { return ''; }
  });
  const [syncing, setSyncing] = useState(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState('');
  const [syncStatusType, setSyncStatusType] = useState<'info' | 'success' | 'error'>('info');
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [qrScanError, setQrScanError] = useState('');
  const qrVideoRef = useRef<HTMLVideoElement | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const applyScannedQrRaw = (rawValue: string) => {
    const raw = (rawValue || '').trim();
    if (!raw) return false;
    try {
      if (raw.startsWith('http://') || raw.startsWith('https://')) {
        const u = new URL(raw);
        setSyncPeerUrl(u.origin);
        const qp = u.searchParams.get('syncPin');
        if (qp) setSyncPeerPin(qp);
        try {
          localStorage.setItem('ba_sync_peer_url', u.origin);
          if (qp) localStorage.setItem('ba_sync_peer_pin', qp);
          localStorage.setItem('ba_sync_pending', '1');
        } catch {}
        return true;
      }
      const parsed = JSON.parse(raw);
      const urls = [...(parsed.lanUrls || []), parsed.remoteUrl].filter(Boolean);
      if (urls.length > 0) {
        setSyncPeerUrl(urls[0]);
        setSyncFallbackUrls(urls.slice(1));
        try {
          localStorage.setItem('ba_sync_peer_url', urls[0]);
          localStorage.setItem('ba_sync_fallback_urls', JSON.stringify(urls.slice(1)));
        } catch {}
      }
      if (parsed.pin) {
        setSyncPeerPin(parsed.pin);
        try { localStorage.setItem('ba_sync_peer_pin', parsed.pin); } catch {}
      }
      try { localStorage.setItem('ba_sync_pending', '1'); } catch {}
      return true;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    if (!showQrScanner) return;
    let active = true;
    let stream: MediaStream | null = null;
    let timer: any = null;

    const startScanner = async () => {
      setQrScanError('');
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        if (qrVideoRef.current) {
          qrVideoRef.current.srcObject = stream;
          await qrVideoRef.current.play();
        }
        timer = setInterval(() => {
          const video = qrVideoRef.current;
          const canvas = qrCanvasRef.current;
          if (!video || !canvas || video.readyState < 2) return;
          const w = video.videoWidth;
          const h = video.videoHeight;
          if (!w || !h) return;
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(video, 0, 0, w, h);
          const img = ctx.getImageData(0, 0, w, h);
          const code = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
          if (code?.data && applyScannedQrRaw(code.data)) {
            clearInterval(timer);
            setShowQrScanner(false);
            alert('✅ QR Scanned! Tap "Sync to Admin Laptop".');
          }
        }, 200);
      } catch (err: any) {
        setQrScanError(err?.message || 'Camera access denied. Allow Camera permission or enter URL & PIN manually.');
      }
    };

    startScanner();
    return () => {
      active = false;
      if (timer) clearInterval(timer);
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, [showQrScanner]);
  const [settings, setSettings] = useState<any | null>(null);
  const [groups, setGroups] = useState<string[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [healthData, setHealthData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [cleaning, setCleaning] = useState(false);

  // Groups Form & Migration
  const [newGroupInput, setNewGroupInput] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [groupAnimals, setGroupAnimals] = useState<any[]>([]);
  const [loadingGroupAnimals, setLoadingGroupAnimals] = useState(false);
  const [migratingAnimalId, setMigratingAnimalId] = useState<string | null>(null);

  const loadAnimalsForGroup = async (grp: string) => {
    setSelectedGroup(grp);
    setLoadingGroupAnimals(true);
    try {
      const list = await api.getAnimals({ status: 'Active', group: grp });
      setGroupAnimals(list || []);
    } catch {
      setGroupAnimals([]);
    } finally {
      setLoadingGroupAnimals(false);
    }
  };

  const handleMigrateAnimal = async (animalId: string, targetGroup: string) => {
    if (!targetGroup || targetGroup === selectedGroup) return;
    setMigratingAnimalId(animalId);
    try {
      await api.updateAnimal(animalId, { group: targetGroup });
      setGroupAnimals(prev => prev.filter(a => a.id !== animalId));
    } catch (err: any) {
      alert(err.message || 'Failed to migrate animal');
    } finally {
      setMigratingAnimalId(null);
    }
  };

  // Shifts Form
  const [newShiftName, setNewShiftName] = useState('');
  const [newShiftTime, setNewShiftTime] = useState('06:00');
  const [editingShift, setEditingShift] = useState<any | null>(null);
  const [showEditShiftModal, setShowEditShiftModal] = useState(false);

  // Backup & Restore
  const [restorePreview, setRestorePreview] = useState<any | null>(null);
  const [restorePayload, setRestorePayload] = useState<any | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');

  // CSV Animal Import
  const [csvPreview, setCsvPreview] = useState<any | null>(null);
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvResult, setCsvResult] = useState<{ count: number } | null>(null);

  // Factory Reset
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const RESET_PHRASE = 'DELETE ALL DATA';

  const loadAll = async () => {
    try {
      setLoading(true);
      const [s, g, h, sh, sInfo, sConf, sLogs, sDevs] = await Promise.all([
        api.getSettings(),
        api.getGroups(),
        api.getDatabaseHealth(),
        api.getMilkShifts().catch(() => []),
        api.getSyncInfo().catch(() => null),
        api.getSyncConflicts('pending').catch(() => []),
        api.getSyncLogs().catch(() => []),
        api.getSyncDevices().catch(() => []),
      ]);
      setSettings(s);
      setGroups(g);
      setHealthData(h);
      setShifts(sh || []);
      if (sInfo) {
        setSyncInfo(sInfo);
        if (!syncPeerUrl && sInfo.peerUrl) setSyncPeerUrl(sInfo.peerUrl);
        if (sInfo.lanUrls?.length > 0 || sInfo.remoteUrl) {
          const primaryUrl = sInfo.lanUrls?.[0] || sInfo.remoteUrl || '';
          const qrTarget = primaryUrl
            ? `${primaryUrl}/?syncPin=${encodeURIComponent(sInfo.syncPin || '')}`
            : '';
          if (qrTarget) {
            QRCode.toDataURL(qrTarget, { width: 180, margin: 1 }).then(setSyncQrDataUrl).catch(() => {});
          }
        }
      }
      setSyncConflicts(sConf || []);
      setSyncLogs(sLogs || []);
      setSyncDevices(sDevs || []);
    } catch (err) {
      console.error('Error loading settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    const onSyncUpdate = () => {
      loadAll();
    };
    window.addEventListener('farm-sync-updated', onSyncUpdate);
    return () => window.removeEventListener('farm-sync-updated', onSyncUpdate);
  }, []);

  const handleAddShift = async () => {
    const name = newShiftName.trim();
    if (!name) {
      alert('Please enter a shift name (e.g. Morning, Afternoon, Evening).');
      return;
    }
    if (!newShiftTime) {
      alert('Please select a shift time.');
      return;
    }
    try {
      const shiftObj = {
        id: `shift_${Date.now()}`,
        name,
        startTime: newShiftTime,
        endTime: '',
        active: true,
        reminderMinutes: 15,
      };
      await api.saveMilkShift(shiftObj);
      const updated = await api.getMilkShifts();
      setShifts(updated);
      setNewShiftName('');
      setNewShiftTime('06:00');
    } catch (err: any) {
      alert(err.message || 'Error saving shift');
    }
  };

  const handleUpdateShift = async () => {
    if (!editingShift || !editingShift.name.trim()) return;
    try {
      await api.saveMilkShift(editingShift);
      const updated = await api.getMilkShifts();
      setShifts(updated);
      setShowEditShiftModal(false);
      setEditingShift(null);
    } catch (err: any) {
      alert(err.message || 'Error updating shift');
    }
  };

  const handleDeleteShift = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete the "${name}" milking shift?`)) return;
    try {
      await api.deleteMilkShift(id);
      const updated = await api.getMilkShifts();
      setShifts(updated);
    } catch (err: any) {
      alert(err.message || 'Error deleting shift');
    }
  };

  useEffect(() => {
    if (activeTab !== 'sync' || isMobileApk) return;
    const poll = setInterval(() => {
      api.getSyncDevices().then(d => setSyncDevices(d || [])).catch(() => {});
      api.getSyncConflicts('pending').then(c => setSyncConflicts(c || [])).catch(() => {});
    }, 4000);
    return () => clearInterval(poll);
  }, [activeTab, isMobileApk]);

  const handleSaveFarmSettings = async () => {
    if (!settings) return;
    try {
      await api.saveSettings(settings);
      alert('Farm configuration saved successfully.');
    } catch (err: any) {
      alert(err.message || 'Error saving settings');
    }
  };

  const handleAddGroup = async () => {
    const trimmed = newGroupInput.trim();
    if (!trimmed) return;
    if (groups.includes(trimmed)) {
      alert('Group already exists.');
      return;
    }
    try {
      const updated = [...groups, trimmed];
      await api.saveGroups(updated);
      setGroups(updated);
      setNewGroupInput('');
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const json = JSON.parse(reader.result as string);
        const validation = await api.validateBackup(json);
        if (!validation.isValid) {
          alert(`Backup validation failed:\n${validation.errors.join('\n')}`);
          return;
        }
        setRestorePreview(validation);
        setRestorePayload(json);
      } catch (err: any) {
        alert('Invalid JSON file format: ' + err.message);
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  // ─── CSV Animal Import ──────────────────────────────────────────────────────
  const handleDownloadSampleCsv = () => {
    const headers = [
      'tagNumber', 'name', 'breed', 'category', 'group', 'stage', 'lactation',
      'reproStatus', 'dob', 'origin', 'purchaseDate', 'purchaseRate',
      'motherTag', 'semenName', 'lastBreedingDate', 'expectedDeliveryDate',
      'dryDate', 'dailyMilkAvg', 'notes',
    ].join(',');
    const sampleRows = [
      'C-201,Noor,Friesian,Female,High,Adult,2,Milking,2022-03-15,Purchased,2024-06-01,285000,,Semex Friesian #402,,,,22.5,High yielding purchased cow',
      'C-202,Rani,Friesian Cross,Female,Dry,Adult,1,Pregnant,2023-01-20,Farm Born,,,C-101,ABS Holstein #112,2026-06-01,2027-03-11,2027-01-10,0,Confirmed pregnant farm-born cow',
      'C-203,Chanda,Sahiwal,Female,Calf,Calf,0,Nil,2026-09-10,Farm Born,,,C-201,Sahiwal Elite #7,,,,0,Heifer calf from Noor',
    ];
    const csv = `${headers}\n${sampleRows.join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ba_farm_bulk_cows_sample.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      alert('Please select a .csv file.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const csvText = reader.result as string;
        const preview = await api.previewAnimalsCsv(csvText);
        setCsvPreview({ ...preview, _rawCsv: csvText });
        setCsvResult(null);
      } catch (err: any) {
        alert('Error reading CSV: ' + err.message);
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmCsvImport = async () => {
    if (!csvPreview) return;
    if (!window.confirm(`Import ${csvPreview.validRows.length} animals? ${csvPreview.invalidRows.length} invalid rows will be skipped.`)) return;
    try {
      setCsvImporting(true);
      const validRows = csvPreview.validRows || [];
      const result = await api.importAnimalsCsv(csvPreview._rawCsv);
      // Sync purchase expenses & optional breeding events for imported rows
      for (const r of validRows) {
        if (r.origin === 'Purchased' && Number(r.purchasePrice) > 0) {
          await api.recordExpense({
            date: r.purchaseDate || new Date().toISOString().slice(0, 10),
            category: 'Animal Purchase',
            amount: Number(r.purchasePrice),
            paymentMethod: 'Cash',
            reference: r.tag1 || r.id,
            notes: `Bulk CSV Purchase: ${r.tag1 || r.id}${r.name ? ` (${r.name})` : ''}`,
          }).catch(() => {});
        }
        if (r.lastBreedingDate && r.sex === 'Female') {
          await api.recordBreedingEvent({
            animalId: r.id,
            date: r.lastBreedingDate,
            event: 'Other',
            breedingMethod: 'AI',
            semenName: r.semenName || undefined,
            notes: 'Imported from Bulk CSV',
          }).catch(() => {});
        }
      }
      setCsvResult(result);
      setCsvPreview(null);
      window.dispatchEvent(new CustomEvent('farm-sync-updated'));
      alert(`✅ Successfully imported ${result.count} animals!`);
    } catch (err: any) {
      alert('Import failed: ' + err.message);
    } finally {
      setCsvImporting(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      setLoading(true);
      const backupData = await api.exportBackup();
      const jsonStr = JSON.stringify(backupData, null, 2);
      const now = new Date().toISOString().slice(0, 10);
      await getPlatformAdapters().backup.exportBackup(jsonStr, `dairy_farm_backup_${now}.json`);
    } catch (err: any) {
      alert('Failed to generate backup: ' + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  const handleCleanDatabase = async () => {
    try {
      setCleaning(true);
      const res = await api.cleanDatabase();
      await loadAll();
      alert(
        `✅ Database Cleaned & Optimized!\n\n` +
        `• Expired scheduled tasks removed: ${res.expiredTasksRemoved}\n` +
        `• Zero-litre milk entries cleaned: ${res.zeroMilkEntriesRemoved}\n` +
        `• Waste tables removed: ${res.wasteTablesDropped ? 'Yes' : 'No'}\n` +
        `• SQLite VACUUM compacted: ${res.vacuumed ? 'Yes' : 'Skipped'}`
      );
    } catch (err: any) {
      alert('Database cleanup failed: ' + (err.message || err));
    } finally {
      setCleaning(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restorePayload) return;
    const msg =
      restoreMode === 'replace'
        ? 'REPLACE ALL DATA: Existing local data will be cleared and replaced atomically with this backup. Continue?'
        : 'MERGE DATA: Backup records will be safely merged with your existing database. Continue?';
    const confirmed = window.confirm(msg);
    if (!confirmed) return;
    try {
      setLoading(true);
      const res = await api.restoreBackup(restorePayload, restoreMode);
      alert(`Backup restored successfully!\nRestored: ${JSON.stringify(res.restoredCounts || {}, null, 2)}`);
      setRestorePreview(null);
      setRestorePayload(null);
      await loadAll();
    } catch (err: any) {
      alert(err.message || 'Error executing restore');
    } finally {
      setLoading(false);
    }
  };

  const handleFactoryReset = async () => {
    if (resetConfirmText !== RESET_PHRASE) {
      alert(`Please type exactly: ${RESET_PHRASE}`);
      return;
    }
    try {
      setLoading(true);
      await (api as any).resetAllData();
      try { localStorage.clear(); } catch { }
      try { sessionStorage.clear(); } catch { }
      setShowResetModal(false);
      setResetConfirmText('');
      alert('✅ All farm data has been wiped clean. The system is ready for a fresh start.\n\nThe page will now reload.');
      window.location.reload();
    } catch (err: any) {
      alert('Factory reset failed: ' + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  const inputCls = 'w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38]/20 outline-none text-xs text-[#202923]';

  const ALL_TABS = [
    { id: 'farm', label: 'Farm Profile', icon: Settings },
    { id: 'formulas', label: 'Milk & Pricing Formulas', icon: Calculator },
    { id: 'sync', label: 'Sync', icon: Wifi },
    { id: 'groups', label: 'Animal Groups', icon: Layers },
    { id: 'shifts', label: 'Milking Shifts', icon: Milk },
    { id: 'health', label: 'System Health', icon: Database },
    { id: 'backup', label: 'Backup & Restore', icon: Download },
    { id: 'danger', label: 'Danger Zone', icon: AlertTriangle },
  ];
  const TABS = isMobileApk
    ? ALL_TABS.filter(t => t.id === 'sync')
    : ALL_TABS;

  return (
    <div className="lg:h-full flex flex-col lg:overflow-hidden gap-2.5 animate-in fade-in duration-150">
      {/* Tab Bar */}
      <div className="shrink-0 bg-white p-1.5 rounded-[18px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center gap-1 overflow-x-auto">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const isDanger = tab.id === 'danger';
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-[12px] text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${isActive
                ? isDanger
                  ? 'bg-[#DC5362] text-white shadow-sm font-bold'
                  : 'bg-[#124B38] text-white shadow-sm font-bold'
                : isDanger
                  ? 'text-[#DC5362] hover:bg-rose-50'
                  : 'text-[#77827B] hover:bg-[#F5F7F6] hover:text-[#202923]'
                }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT */}
      <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pb-16">

        {/* TAB 1: Farm Profile */}
        {activeTab === 'farm' && settings && (
          <div className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E7ECE8] pb-3">
              <div>
                <h3 className="font-bold text-sm text-[#202923]">Farm Configuration</h3>
                <p className="text-[11px] text-[#77827B] mt-0.5">General settings for your dairy farm operation</p>
              </div>
            </div>

            {/* Circular Farm Profile Picture / Logo Upload */}
            <div className="flex items-center gap-4 p-3.5 bg-[#F5F7F6] rounded-[16px] border border-[#E7ECE8]">
              <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#124B38] bg-[#DDF5E9] flex items-center justify-center shrink-0 shadow-xs">
                {settings.logoUrl ? (
                  <img src={settings.logoUrl} alt="Farm Logo" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-lg font-black text-[#124B38]">
                    {(settings.farmName || 'BA').slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-extrabold text-[#202923]">Farm Profile Picture / Logo</div>
                <div className="text-[11px] text-[#77827B]">
                  Displayed in the mobile &amp; desktop top header
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#124B38] hover:bg-[#0C382B] text-white rounded-xl text-[11px] font-bold cursor-pointer transition-colors">
                    <span>Upload Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={e => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 2 * 1024 * 1024) {
                          alert('Image size should be under 2MB.');
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = async () => {
                          const dataUrl = reader.result as string;
                          const updated = { ...settings, logoUrl: dataUrl };
                          setSettings(updated);
                          try {
                            await api.saveSettings({ logoUrl: dataUrl });
                            window.dispatchEvent(new CustomEvent('farm-settings-updated'));
                          } catch {}
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  {settings.logoUrl && (
                    <button
                      type="button"
                      onClick={async () => {
                        const updated = { ...settings, logoUrl: '' };
                        setSettings(updated);
                        try {
                          await api.saveSettings({ logoUrl: '' });
                          window.dispatchEvent(new CustomEvent('farm-settings-updated'));
                        } catch {}
                      }}
                      className="px-2.5 py-1.5 bg-white hover:bg-rose-50 text-rose-600 border border-[#E7ECE8] rounded-xl text-[11px] font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Farm Name</label>
                <input
                  type="text"
                  value={settings.farmName}
                  onChange={e => setSettings({ ...settings, farmName: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Farm Address / Location</label>
                <input
                  type="text"
                  value={settings.farmAddress}
                  onChange={e => setSettings({ ...settings, farmAddress: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Contact Phone</label>
                <input
                  type="text"
                  value={settings.phone}
                  onChange={e => setSettings({ ...settings, phone: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Contact Email</label>
                <input
                  type="email"
                  value={settings.email}
                  onChange={e => setSettings({ ...settings, email: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Currency Code</label>
                <input
                  type="text"
                  value={settings.currency}
                  onChange={e => setSettings({ ...settings, currency: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Default Milk Payment Terms (Days)</label>
                <input
                  type="number"
                  value={settings.defaultPaymentTermsDays}
                  onChange={e => setSettings({ ...settings, defaultPaymentTermsDays: parseInt(e.target.value, 10) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Low Stock Warning Horizon (Days)</label>
                <input
                  type="number"
                  value={settings.lowStockHorizonDays}
                  onChange={e => setSettings({ ...settings, lowStockHorizonDays: parseInt(e.target.value, 10) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Daily Task Reminder Grace (Minutes)</label>
                <input
                  type="number"
                  value={settings.reminderMinutes}
                  onChange={e => setSettings({ ...settings, reminderMinutes: parseInt(e.target.value, 10) })}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end border-t border-[#E7ECE8]">
              <button
                onClick={handleSaveFarmSettings}
                className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm cursor-pointer transition-colors"
              >
                Save Farm Settings
              </button>
            </div>
          </div>
        )}

        {/* TAB 1b: Milk & Pricing Formulas */}
        {activeTab === 'formulas' && settings && (() => {
          const sampleFat = parseFloat(testFat) || 0;
          const sampleLr = parseFloat(testLr) || 0;
          const sampleLitres = parseFloat(testLitres) || 0;
          const previewSnf = calculateSnfFromLrAndFat(sampleLr, sampleFat, settings);
          const previewPrice = calculateMilkPrice(
            { fat: sampleFat, lr: sampleLr, snf: previewSnf, liters: sampleLitres },
            settings
          );
          const customExprValid =
            settings.milkPriceFormulaType !== 'custom' ||
            Number.isFinite(
              evaluateSafeMathExpression(settings.milkPriceCustomExpression || '{base_rate} * {liters}', {
                fat: sampleFat,
                snf: previewSnf,
                lr: sampleLr,
                liters: sampleLitres,
                base_rate: Number(settings.milkPriceBaseRate ?? 150),
                ts: sampleFat + previewSnf,
              })
            );

          return (
            <div className="space-y-4">
              {/* SNF Formula Card */}
              <div className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7ECE8] pb-3">
                  <div>
                    <h3 className="font-bold text-sm text-[#202923]">SNF (%) Calculation Formula</h3>
                    <p className="text-[11px] text-[#77827B] mt-0.5">
                      Auto-calculates SNF (%) from Lactometer Reading (LR) and Fat (%) across Milk Production &amp; Reports
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        snfLrDivisor: 4,
                        snfFatMultiplier: 0.21,
                        snfConstant: 0.36,
                      })
                    }
                    className="px-3 py-1.5 text-[11px] font-bold text-[#124B38] bg-[#F1FAF5] border border-[#DDF5E9] rounded-xl hover:bg-[#DDF5E9] cursor-pointer"
                  >
                    Reset Standard (0.21 / 0.36)
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-[#F5F7F6] border border-[#E7ECE8] text-xs font-mono text-[#202923] overflow-x-auto">
                  SNF (%) = (LR / <span className="text-[#124B38] font-bold">{settings.snfLrDivisor ?? 4}</span>) + (
                  <span className="text-[#124B38] font-bold">{settings.snfFatMultiplier ?? 0.21}</span> × Fat) +{' '}
                  <span className="text-[#124B38] font-bold">{settings.snfConstant ?? 0.36}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="text-[11px] font-bold text-[#77827B] mb-1 block">LR Divisor (Default: 4)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={settings.snfLrDivisor ?? 4}
                      onChange={e => setSettings({ ...settings, snfLrDivisor: parseFloat(e.target.value) || 4 })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Fat Multiplier (Default: 0.21)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={settings.snfFatMultiplier ?? 0.21}
                      onChange={e => setSettings({ ...settings, snfFatMultiplier: parseFloat(e.target.value) || 0 })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Constant (Default: 0.36)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={settings.snfConstant ?? 0.36}
                      onChange={e => setSettings({ ...settings, snfConstant: parseFloat(e.target.value) || 0 })}
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>

              {/* Milk Price Formula Card */}
              <div className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-4 sm:p-5 space-y-4">
                <div className="border-b border-[#E7ECE8] pb-3">
                  <h3 className="font-bold text-sm text-[#202923]">Milk Price Formula (Auto Rate Calculation)</h3>
                  <p className="text-[11px] text-[#77827B] mt-0.5">
                    Calculated rate &amp; amount are saved with each milk record so future formula edits never alter past financials.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Pricing Method</label>
                    <select
                      value={settings.milkPriceFormulaType || 'base_only'}
                      onChange={e => setSettings({ ...settings, milkPriceFormulaType: e.target.value })}
                      className={inputCls}
                    >
                      <option value="base_only">Base Rate per Liter</option>
                      <option value="fat_snf_multiplier">Base Rate + Fat % &amp; SNF % Multipliers</option>
                      <option value="ts_rate">Total Solids (TS = Fat + SNF) Rate</option>
                      <option value="custom">Custom Math Expression</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#77827B] mb-1 block">
                      Base Rate ({settings.currency || 'PKR'} / Litre)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={settings.milkPriceBaseRate ?? 150}
                      onChange={e => setSettings({ ...settings, milkPriceBaseRate: parseFloat(e.target.value) || 0 })}
                      className={inputCls}
                    />
                  </div>

                  {settings.milkPriceFormulaType === 'fat_snf_multiplier' && (
                    <>
                      <div>
                        <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Fat % Rate Multiplier</label>
                        <input
                          type="number"
                          step="0.01"
                          value={settings.milkPriceFatMultiplier ?? 0}
                          onChange={e => setSettings({ ...settings, milkPriceFatMultiplier: parseFloat(e.target.value) || 0 })}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#77827B] mb-1 block">SNF % Rate Multiplier</label>
                        <input
                          type="number"
                          step="0.01"
                          value={settings.milkPriceSnfMultiplier ?? 0}
                          onChange={e => setSettings({ ...settings, milkPriceSnfMultiplier: parseFloat(e.target.value) || 0 })}
                          className={inputCls}
                        />
                      </div>
                    </>
                  )}

                  {settings.milkPriceFormulaType === 'ts_rate' && (
                    <div className="sm:col-span-2">
                      <label className="text-[11px] font-bold text-[#77827B] mb-1 block">
                        TS Rate Multiplier (Rate = Base + (Fat + SNF) × TS Rate)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={settings.milkPriceTsRate ?? 0}
                        onChange={e => setSettings({ ...settings, milkPriceTsRate: parseFloat(e.target.value) || 0 })}
                        className={inputCls}
                      />
                    </div>
                  )}

                  {settings.milkPriceFormulaType === 'custom' && (
                    <div className="sm:col-span-2 space-y-2">
                      <label className="text-[11px] font-bold text-[#77827B] block">
                        Custom Expression (calculates Total Price)
                      </label>
                      <input
                        type="text"
                        value={settings.milkPriceCustomExpression ?? '{base_rate} * {liters}'}
                        onChange={e => setSettings({ ...settings, milkPriceCustomExpression: e.target.value })}
                        placeholder="e.g. ({base_rate} + ({fat} * 12) + ({snf} * 6)) * {liters}"
                        className={`${inputCls} font-mono ${!customExprValid ? 'border-rose-500' : ''}`}
                      />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] text-[#77827B] font-semibold">Insert variable:</span>
                        {['{fat}', '{snf}', '{lr}', '{liters}', '{base_rate}', '{ts}'].map(v => (
                          <button
                            key={v}
                            type="button"
                            onClick={() =>
                              setSettings({
                                ...settings,
                                milkPriceCustomExpression: `${settings.milkPriceCustomExpression || ''} ${v}`.trim(),
                              })
                            }
                            className="px-2 py-0.5 rounded-md bg-[#F1FAF5] text-[#124B38] border border-[#DDF5E9] text-[10px] font-mono font-bold hover:bg-[#DDF5E9] cursor-pointer"
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                      {!customExprValid && (
                        <p className="text-[11px] text-rose-600 font-semibold">
                          Invalid expression syntax. Use numbers, +, -, *, /, parentheses, and supported variables.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Live Formula Preview / Tester */}
                <div className="p-4 rounded-2xl bg-[#F1FAF5] border border-[#DDF5E9] space-y-3">
                  <div className="flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-[#124B38]" />
                    <h4 className="text-xs font-bold text-[#124B38]">Live Formula Preview &amp; Tester</h4>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] font-bold text-[#124B38] mb-1 block">Sample Fat (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={testFat}
                        onChange={e => setTestFat(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-[#124B38] mb-1 block">Sample LR (Lactometer)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={testLr}
                        onChange={e => setTestLr(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-[#124B38] mb-1 block">Sample Liters</label>
                      <input
                        type="number"
                        step="1"
                        value={testLitres}
                        onChange={e => setTestLitres(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div className="bg-white rounded-xl p-3 border border-[#DDF5E9]">
                      <div className="text-[10px] font-bold text-[#77827B] uppercase">Calculated SNF %</div>
                      <div className="text-lg font-black text-[#124B38] tabular-nums">{previewSnf.toFixed(2)}%</div>
                    </div>
                    <div className="bg-white rounded-xl p-3 border border-[#DDF5E9]">
                      <div className="text-[10px] font-bold text-[#77827B] uppercase">Rate / Litre</div>
                      <div className="text-lg font-black text-[#124B38] tabular-nums">
                        {settings.currency || 'PKR'} {previewPrice.ratePerLiter.toFixed(2)}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl p-3 border border-[#DDF5E9]">
                      <div className="text-[10px] font-bold text-[#77827B] uppercase">Total Price</div>
                      <div className="text-lg font-black text-[#124B38] tabular-nums">
                        {settings.currency || 'PKR'} {previewPrice.totalAmount.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end border-t border-[#E7ECE8]">
                  <button
                    onClick={handleSaveFarmSettings}
                    disabled={!customExprValid}
                    className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] disabled:opacity-50 rounded-xl shadow-sm cursor-pointer transition-colors"
                  >
                    Save Formulas &amp; Settings
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* TAB 1c: Sync (Admin Laptop: QR + PIN + Devices Priority | APK: Sync to Admin Laptop) */}
        {activeTab === 'sync' && (
          <div className="space-y-4">
            {/* ADMIN LAPTOP VIEW: QR Code + PIN + Remote URL + Devices Priority */}
            {!isMobileApk && (
              <>
                <div className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7ECE8] pb-2.5">
                    <h3 className="font-bold text-sm text-[#202923]">Sync</h3>
                    {syncInfo?.lastSyncAt && (
                      <span className="text-[10px] font-bold text-[#124B38] bg-[#F1FAF5] border border-[#DDF5E9] px-2.5 py-0.5 rounded-full">
                        Last Sync: {new Date(syncInfo.lastSyncAt).toLocaleString()}
                      </span>
                    )}
                  </div>

                  {syncQrDataUrl && (
                    <div className="p-3.5 rounded-2xl bg-[#F1FAF5] border border-[#DDF5E9] flex flex-wrap items-center gap-4">
                      <img
                        src={syncQrDataUrl}
                        alt="Sync QR Code"
                        className="w-36 h-36 rounded-xl border border-[#DDF5E9] bg-white p-1.5 shrink-0"
                      />
                      <div className="space-y-1.5 text-xs flex-1 min-w-[180px]">
                        <div className="font-bold text-[#124B38] flex items-center gap-1.5">
                          <QrCode className="w-4 h-4" />
                          <span>Scan with Mobile APK</span>
                        </div>
                        <div className="text-[11px] font-bold text-[#202923]">
                          PIN: <span className="font-mono text-[#124B38]">{syncInfo?.syncPin}</span>
                        </div>
                        {syncInfo?.lanUrls?.[0] && (
                          <code className="inline-block px-2 py-0.5 rounded-md bg-white border border-[#DDF5E9] font-mono text-[10px] text-[#124B38] font-bold">
                            {syncInfo.lanUrls[0]}
                          </code>
                        )}
                      </div>
                    </div>
                  )}

                  {syncInfo && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Pairing PIN</label>
                        <input
                          type="text"
                          value={syncInfo.syncPin || ''}
                          onChange={e => setSyncInfo({ ...syncInfo, syncPin: e.target.value })}
                          className={`${inputCls} font-mono font-bold`}
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Remote / Internet URL (Optional)</label>
                        <input
                          type="text"
                          placeholder="https://your-tunnel-or-tailscale"
                          value={syncInfo.remoteUrl || ''}
                          onChange={e => setSyncInfo({ ...syncInfo, remoteUrl: e.target.value })}
                          className={inputCls}
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          onClick={async () => {
                            const updated = await api.updateSyncConfig({
                              syncPin: syncInfo.syncPin,
                              remoteUrl: syncInfo.remoteUrl,
                            });
                            setSyncInfo((prev: any) => ({ ...prev, ...updated }));
                            await loadAll();
                            alert('✅ Sync settings saved.');
                          }}
                          className="w-full px-4 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Device Connection Requests & Priority */}
                <div className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-[#202923]">
                      Devices &amp; Priority ({syncDevices.length})
                    </h3>
                    <button
                      type="button"
                      onClick={async () => {
                        const devs = await api.getSyncDevices().catch(() => []);
                        setSyncDevices(devs || []);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#124B38] bg-[#F1FAF5] border border-[#DDF5E9] rounded-lg cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Refresh</span>
                    </button>
                  </div>
                  {syncDevices.length === 0 ? (
                    <p className="text-xs text-[#77827B]">No devices have requested connection yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {syncDevices.map(dev => (
                        <div key={dev.deviceId} className="p-3 rounded-xl bg-[#F5F7F6] border border-[#E7ECE8] flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="space-y-1.5 flex-1 min-w-[200px]">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[10px] text-[#77827B]">{dev.deviceId}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                dev.status === 'approved'
                                  ? 'bg-[#DDF5E9] text-[#124B38]'
                                  : dev.status === 'rejected'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-amber-100 text-amber-800'
                              }`}>
                                {dev.status.toUpperCase()}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={deviceNameDrafts[dev.deviceId] ?? dev.customName}
                                onChange={e => setDeviceNameDrafts(prev => ({ ...prev, [dev.deviceId]: e.target.value }))}
                                placeholder="Device name..."
                                className={inputCls}
                              />
                              <select
                                value={devicePriorityDrafts[dev.deviceId] ?? dev.priority ?? 3}
                                onChange={e => setDevicePriorityDrafts(prev => ({ ...prev, [dev.deviceId]: Number(e.target.value) }))}
                                className={inputCls}
                              >
                                <option value={1}>Priority 1 (Highest)</option>
                                <option value={2}>Priority 2 (Supervisor)</option>
                                <option value={3}>Priority 3 (Standard)</option>
                                <option value={4}>Priority 4 (Low)</option>
                                <option value={5}>Priority 5 (Lowest)</option>
                              </select>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={async () => {
                                try {
                                  const customName = deviceNameDrafts[dev.deviceId] ?? dev.customName;
                                  const prio = devicePriorityDrafts[dev.deviceId] ?? dev.priority ?? 3;
                                  await api.approveSyncDevice(dev.deviceId, customName, prio);
                                  const devs = await api.getSyncDevices().catch(() => []);
                                  setSyncDevices(devs || []);
                                  alert(`✅ "${customName}" authorized (Priority ${prio})! Mobile can now sync.`);
                                } catch (err: any) {
                                  alert('Failed to save device: ' + (err.message || err));
                                }
                              }}
                              className="px-3 py-1.5 text-[11px] font-bold bg-[#124B38] hover:bg-[#0C382B] text-white rounded-lg cursor-pointer"
                            >
                              {dev.status === 'approved' ? 'Save' : 'Accept'}
                            </button>
                            {dev.status !== 'rejected' && (
                              <button
                                onClick={async () => {
                                  await api.rejectSyncDevice(dev.deviceId);
                                  await loadAll();
                                }}
                                className="px-3 py-1.5 text-[11px] font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-lg cursor-pointer"
                              >
                                Reject
                              </button>
                            )}
                            <button
                              onClick={async () => {
                                if (!confirm(`Delete "${dev.customName || dev.deviceId}" from paired devices?`)) return;
                                await api.deleteSyncDevice(dev.deviceId);
                                await loadAll();
                              }}
                              className="px-3 py-1.5 text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* MOBILE APK VIEW (Only Sync to Admin Laptop) */}
            {isMobileApk && (
              <div className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-sm text-[#202923]">Sync to Admin Laptop</h3>
                  <button
                    type="button"
                    onClick={() => setShowQrScanner(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#124B38] bg-[#F1FAF5] hover:bg-[#DDF5E9] border border-[#DDF5E9] rounded-xl cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Scan QR</span>
                  </button>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Admin Laptop URL</label>
                    <input
                      type="text"
                      placeholder="http://10.62.218.91:3001"
                      value={syncPeerUrl}
                      onChange={e => setSyncPeerUrl(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Pairing PIN</label>
                    <input
                      type="text"
                      placeholder="6-digit PIN"
                      value={syncPeerPin}
                      onChange={e => setSyncPeerPin(e.target.value)}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>

                <button
                  disabled={syncing}
                  onClick={async () => {
                    try {
                      setSyncing(true);
                      setSyncStatusType('info');
                      setSyncStatusMsg('Connecting to Admin Laptop...');
                      const res: any = await api.syncWithPeer(
                        syncPeerUrl,
                        syncPeerPin,
                        syncFallbackUrls,
                        (msg) => {
                          setSyncStatusType('info');
                          setSyncStatusMsg(msg);
                        }
                      );
                      if (res?.pendingApproval) {
                        setSyncStatusType('info');
                        setSyncStatusMsg(res.message);
                        try {
                          localStorage.setItem('ba_sync_peer_url', syncPeerUrl);
                          localStorage.setItem('ba_sync_peer_pin', syncPeerPin);
                          localStorage.setItem('ba_sync_fallback_urls', JSON.stringify(syncFallbackUrls || []));
                          localStorage.setItem('ba_sync_pending', '1');
                        } catch {}
                        alert(`📩 ${res.message}`);
                        return;
                      }
                      try {
                        localStorage.setItem('ba_sync_peer_url', syncPeerUrl);
                        localStorage.setItem('ba_sync_peer_pin', syncPeerPin);
                        localStorage.setItem('ba_sync_fallback_urls', JSON.stringify(syncFallbackUrls || []));
                        localStorage.removeItem('ba_sync_pending');
                        localStorage.setItem('ba_sync_paired', '1');
                        localStorage.setItem('ba_last_synced_write_at', localStorage.getItem('ba_local_write_at') || '0');
                      } catch {}
                      const okMsg = `Synced! Pushed: ${res.summary?.pushedCount ?? 0} • Pulled: ${res.summary?.pulledCount ?? 0} • Conflicts: ${res.summary?.conflictsCount ?? 0}`;
                      setSyncStatusType('success');
                      setSyncStatusMsg(okMsg);
                      alert(
                        `✅ Synced with Admin Laptop!\n` +
                        `• Pushed: ${res.summary?.pushedCount ?? 0}\n` +
                        `• Pulled: ${res.summary?.pulledCount ?? 0}\n` +
                        `• Conflicts: ${res.summary?.conflictsCount ?? 0}`
                      );
                      await loadAll();
                    } catch (err: any) {
                      const errMsg = err?.message || String(err);
                      setSyncStatusType('error');
                      setSyncStatusMsg(`Sync failed: ${errMsg}`);
                      alert('Sync error: ' + errMsg);
                    } finally {
                      setSyncing(false);
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] disabled:opacity-50 rounded-xl cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'Syncing...' : 'Sync to Admin Laptop'}</span>
                </button>
                {syncStatusMsg && (
                  <div
                    className={`p-2.5 rounded-xl text-xs font-semibold border ${
                      syncStatusType === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : syncStatusType === 'error'
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-sky-50 border-sky-200 text-sky-800'
                    }`}
                  >
                    {syncStatusMsg}
                  </div>
                )}
              </div>
            )}

            {/* Live QR Scanner Modal */}
            <Modal
              title="Scan Admin Laptop QR Code"
              subtitle="Point camera at the QR code on Laptop → Settings → Sync"
              isOpen={showQrScanner}
              onClose={() => setShowQrScanner(false)}
              maxWidth="sm"
            >
              <div className="space-y-3 text-xs">
                {qrScanError ? (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                    {qrScanError}
                  </div>
                ) : (
                  <div className="relative rounded-2xl overflow-hidden bg-black aspect-square flex items-center justify-center">
                    <video
                      ref={qrVideoRef}
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-8 border-2 border-emerald-400 rounded-2xl pointer-events-none" />
                  </div>
                )}
                <canvas ref={qrCanvasRef} className="hidden" />
              </div>
            </Modal>

            {/* Pending Conflicts (only shown if any exist) */}
            {syncConflicts.length > 0 && (
              <div className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-[#202923]">
                    Pending Sync Conflicts ({syncConflicts.length})
                  </h3>
                  <span className="text-[11px] text-[#77827B]">Logged to Reminders</span>
                </div>
                <div className="space-y-2.5">
                  {syncConflicts.map(c => (
                    <div key={c.id} className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-amber-950">{c.fieldSummary}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-amber-200 text-amber-800">
                          Kept: {c.winner === 'local' ? 'Laptop' : 'Mobile'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="p-2 bg-white rounded-lg border border-stone-200 overflow-x-auto">
                          <div className="font-bold text-[#124B38] mb-1">Laptop:</div>
                          <pre className="text-[10px] whitespace-pre-wrap">{JSON.stringify(c.localValue, null, 2).slice(0, 260)}</pre>
                        </div>
                        <div className="p-2 bg-white rounded-lg border border-stone-200 overflow-x-auto">
                          <div className="font-bold text-blue-700 mb-1">Mobile:</div>
                          <pre className="text-[10px] whitespace-pre-wrap">{JSON.stringify(c.remoteValue, null, 2).slice(0, 260)}</pre>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 justify-end">
                        <button
                          onClick={async () => {
                            await api.resolveSyncConflict(c.id, 'keep_local');
                            await loadAll();
                          }}
                          className="px-3 py-1.5 text-[11px] font-bold bg-[#124B38] text-white rounded-lg cursor-pointer"
                        >
                          Keep Laptop
                        </button>
                        <button
                          onClick={async () => {
                            await api.resolveSyncConflict(c.id, 'keep_remote');
                            await loadAll();
                          }}
                          className="px-3 py-1.5 text-[11px] font-bold bg-blue-600 text-white rounded-lg cursor-pointer"
                        >
                          Keep Mobile
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Animal Groups */}
        {activeTab === 'groups' && (
          <div className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E7ECE8] pb-3">
              <div>
                <h3 className="font-bold text-sm text-[#202923]">Custom Animal Groups</h3>
                <p className="text-[11px] text-[#77827B] mt-0.5">Groups created here populate the herd, milk, feed & reporting modules</p>
              </div>
              <span className="text-xs font-bold text-[#124B38] bg-[#DDF5E9] px-2.5 py-1 rounded-full">
                {groups.length} Groups
              </span>
            </div>

            {/* Add Group Input */}
            <div className="flex gap-2 max-w-md">
              <input
                type="text"
                placeholder="e.g. VIP Cows, Fresh Milkers, Sick Bay"
                value={newGroupInput}
                onChange={e => setNewGroupInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAddGroup()}
                className="flex-1 px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38]/20 outline-none text-xs text-[#202923]"
              />
              <button
                onClick={handleAddGroup}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Group
              </button>
            </div>

            {/* Group Cards (Click any group to view & migrate its animals) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {groups.length === 0 ? (
                <div className="col-span-4 p-6 text-center text-xs text-[#77827B] border border-dashed border-[#E7ECE8] rounded-[14px]">
                  No groups defined yet. Add your first group above.
                </div>
              ) : (
                groups.map(g => {
                  const isSel = selectedGroup === g;
                  return (
                    <button
                      type="button"
                      key={g}
                      onClick={() => loadAnimalsForGroup(g)}
                      className={`p-3 rounded-[14px] border flex items-center justify-between transition-colors cursor-pointer text-left ${isSel
                        ? 'bg-[#DDF5E9] border-[#124B38] shadow-xs'
                        : 'bg-[#F5F7F6] border-[#E7ECE8] hover:border-[#124B38]/30 hover:bg-[#DDF5E9]/60'
                        }`}
                    >
                      <span className="font-extrabold text-xs text-[#202923]">{g}</span>
                      <span className="text-[10px] text-[#16A36A] font-bold bg-[#DDF5E9] px-1.5 py-0.5 rounded-full">
                        {isSel ? 'Viewing' : 'Click to View'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Selected Group Animals & Migration Panel */}
            {selectedGroup && (
              <div className="mt-4 border border-[#E7ECE8] rounded-[16px] bg-[#F5F7F6]/60 p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-[#E7ECE8] pb-2.5">
                  <div>
                    <h4 className="font-extrabold text-xs text-[#202923]">
                      {selectedGroup} Group — {groupAnimals.length} Active Animals
                    </h4>
                    <p className="text-[10px] text-[#77827B]">
                      Select another group from the dropdown to migrate an animal immediately.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedGroup(null)}
                    className="text-[11px] font-bold text-[#77827B] hover:text-[#202923] px-2.5 py-1 rounded-lg bg-white border border-[#E7ECE8] cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                {loadingGroupAnimals ? (
                  <div className="py-6 text-center text-xs text-[#77827B]">Loading animals...</div>
                ) : groupAnimals.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#77827B]">
                    No active animals in {selectedGroup} group.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto bg-white rounded-[12px] border border-[#E7ECE8]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F5F7F6] text-[10px] font-extrabold uppercase text-[#77827B] border-b border-[#E7ECE8] sticky top-0">
                        <tr>
                          <th className="p-2.5">Cow Tag</th>
                          <th className="p-2.5">Breed</th>
                          <th className="p-2.5">Stage</th>
                          <th className="p-2.5">Lactation</th>
                          <th className="p-2.5 text-right">Migrate to Group</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7ECE8]">
                        {groupAnimals.map(a => (
                          <tr key={a.id} className="hover:bg-[#F5F7F6]/50">
                            <td className="p-2.5 font-extrabold text-[#202923]">
                              {a.cowNumber || a.tag1 || a.id}
                            </td>
                            <td className="p-2.5 text-[#77827B]">{a.breed || '—'}</td>
                            <td className="p-2.5 font-semibold text-[#202923]">{a.stage || '—'}</td>
                            <td className="p-2.5 text-[#77827B]">#{a.lactationNumber ?? 0}</td>
                            <td className="p-2.5 text-right">
                              <select
                                value={selectedGroup}
                                disabled={migratingAnimalId === a.id}
                                onChange={e => handleMigrateAnimal(a.id, e.target.value)}
                                className="px-2.5 py-1 text-[11px] font-bold bg-[#F5F7F6] border border-[#E7ECE8] rounded-lg text-[#124B38] focus:border-[#124B38] outline-none cursor-pointer disabled:opacity-50"
                              >
                                {groups.map(target => (
                                  <option key={target} value={target}>
                                    {target === selectedGroup ? `${target} (Current)` : `Move → ${target}`}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Milking Shifts */}
        {activeTab === 'shifts' && (
          <div className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E7ECE8] pb-3">
              <div>
                <h3 className="font-bold text-sm text-[#202923] flex items-center gap-1.5">
                  <Milk className="w-4 h-4 text-[#124B38]" />
                  Custom Milking Shifts
                </h3>
                <p className="text-[11px] text-[#77827B] mt-0.5">
                  Shifts defined here populate the daily milk log dropdown and trigger automated on-screen reminders at shift time.
                </p>
              </div>
              <span className="text-xs font-bold text-[#124B38] bg-[#DDF5E9] px-2.5 py-1 rounded-full">
                {shifts.length} Active Shifts
              </span>
            </div>

            {/* Add Shift Form */}
            <div className="flex flex-wrap gap-2.5 items-end p-3.5 bg-[#F5F7F6] rounded-[14px] border border-[#E7ECE8]">
              <div>
                <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Shift Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Morning, Afternoon, Evening"
                  value={newShiftName}
                  onChange={e => setNewShiftName(e.target.value)}
                  className="w-56 px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38]/20 outline-none text-xs text-[#202923] font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Shift Time *</label>
                <input
                  type="time"
                  value={newShiftTime}
                  onChange={e => setNewShiftTime(e.target.value)}
                  className="px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38]/20 outline-none text-xs text-[#202923] font-mono font-bold"
                />
              </div>
              <button
                onClick={handleAddShift}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Milking Shift
              </button>
            </div>

            {/* Shift Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {shifts.length === 0 ? (
                <div className="col-span-3 p-6 text-center text-xs text-[#77827B] border border-dashed border-[#E7ECE8] rounded-[14px]">
                  No milking shifts defined. Add your first shift above (e.g. Morning at 05:00).
                </div>
              ) : (
                shifts.map(s => (
                  <div
                    key={s.id}
                    className="p-4 bg-white rounded-[16px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between hover:border-[#124B38]/30 hover:shadow-md transition-all"
                  >
                    <div>
                      <div className="font-black text-[#202923] text-sm">{s.name}</div>
                      <div className="flex items-center gap-1 mt-1">
                        <div className="w-5 h-5 rounded-md bg-[#DDF5E9] flex items-center justify-center">
                          <Clock className="w-3 h-3 text-[#124B38]" />
                        </div>
                        <span className="text-xs font-mono font-bold text-[#124B38]">{s.startTime}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => { setEditingShift({ ...s }); setShowEditShiftModal(true); }}
                        className="p-1.5 text-[#77827B] hover:text-[#124B38] hover:bg-[#DDF5E9] rounded-lg cursor-pointer transition-colors"
                        title="Edit shift"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteShift(s.id, s.name)}
                        className="p-1.5 text-[#77827B] hover:text-[#DC5362] hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                        title="Delete shift"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: System Health */}
        {activeTab === 'health' && healthData && (
          <div className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E7ECE8] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#DDF5E9] flex items-center justify-center">
                  <Database className="w-4 h-4 text-[#124B38]" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#202923]">SQLite Database Diagnostics</h3>
                  <p className="text-[11px] text-[#77827B]">Real-time database health & record counts</p>
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold ${healthData.integrity.status === 'HEALTHY'
                  ? 'bg-[#DDF5E9] text-[#16A36A]'
                  : 'bg-[#FEF3C7] text-[#E9A23B]'
                  }`}
              >
                {healthData.integrity.status}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Animals', value: healthData.recordCounts.animals, color: 'text-[#124B38]', bg: 'bg-[#DDF5E9]' },
                { label: 'Milk Shifts', value: healthData.recordCounts.milkShifts, color: 'text-[#4686D9]', bg: 'bg-[#DBEAFE]' },
                { label: 'Feed Logs', value: healthData.recordCounts.feedLogs, color: 'text-[#E9A23B]', bg: 'bg-[#FEF3C7]' },
                { label: 'Invoices', value: healthData.recordCounts.invoices, color: 'text-[#DC5362]', bg: 'bg-rose-50' },
              ].map(({ label, value, color, bg }) => (
                <div key={label} className={`p-3 ${bg} rounded-[14px] border border-[#E7ECE8] text-center`}>
                  <div className={`text-2xl font-black ${color}`}>{value}</div>
                  <div className="text-[10px] font-bold text-[#77827B] mt-1">{label} Stored</div>
                </div>
              ))}
            </div>

            <div className="p-4 bg-[#DDF5E9] border border-[#124B38]/10 rounded-[14px] text-xs space-y-1 text-[#0C382B]">
              <div className="font-bold flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-[#16A36A]" />
                Database Integrity Check: Passed
              </div>
              <div className="text-[#124B38]">• Orphan Health Records: {healthData.integrity.orphanHealthCases}</div>
              <div className="text-[#124B38]">• Orphan Breeding Records: {healthData.integrity.orphanBreedingRecords}</div>
              <div className="text-[11px] text-[#77827B] pt-1">Last Checked: {healthData.lastOperationTimestamp}</div>
            </div>

            <div className="p-4 bg-[#F5F7F6] border border-[#E7ECE8] rounded-[16px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h4 className="font-bold text-xs text-[#202923] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#124B38]" />
                  1-Click Clean & Optimize Database
                </h4>
                <p className="text-[11px] text-[#77827B] mt-0.5">
                  Removes expired scheduled tasks, 0-litre milk entries, and compacts the SQLite database file.
                </p>
              </div>
              <button
                type="button"
                disabled={cleaning}
                onClick={handleCleanDatabase}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#124B38] hover:bg-[#0C382B] disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer shadow-sm transition-colors shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {cleaning ? 'Cleaning...' : 'Clean & Optimize Now'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 5: Backup & Restore */}
        {activeTab === 'backup' && (
          <div className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-5 space-y-4">
            <div className="border-b border-[#E7ECE8] pb-3">
              <h3 className="font-bold text-sm text-[#202923]">Complete Farm Backup &amp; Disaster Recovery</h3>
              <p className="text-xs text-[#77827B] mt-0.5">
                Export your complete farm database as a portable JSON backup file for safe keeping and full restore.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Export Card */}
              <div className="p-4 bg-[#F5F7F6] border border-[#E7ECE8] rounded-[16px] space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-[#DDF5E9] flex items-center justify-center">
                    <Download className="w-4 h-4 text-[#124B38]" />
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-[#202923]">Export Full Backup</h4>
                    <p className="text-[10px] text-[#77827B]">Download portable JSON restore file</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#124B38] hover:bg-[#0C382B] text-white text-xs font-bold rounded-xl cursor-pointer shadow-sm transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export JSON Backup (.json)
                  </button>
                </div>
              </div>

              {/* Import Card */}
              <div className="p-4 bg-[#F5F7F6] border border-[#E7ECE8] rounded-[16px] space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-[#DBEAFE] flex items-center justify-center">
                    <Upload className="w-4 h-4 text-[#4686D9]" />
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-[#202923]">Verify & Restore Backup</h4>
                    <p className="text-[10px] text-[#77827B]">Select a backup file — preview counts before confirming</p>
                  </div>
                </div>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileSelect}
                  className="text-xs text-[#77827B] file:mr-2 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#124B38] file:text-white hover:file:bg-[#0C382B] cursor-pointer"
                />
              </div>
            </div>

            {/* ─── CSV Animal Import Section ─────────────────────────── */}
            <div className="border-t border-[#E7ECE8] pt-4 space-y-3">
              <div>
                <h4 className="font-bold text-xs text-[#202923]">Import Animals from CSV</h4>
                <p className="text-[10px] text-[#77827B] mt-0.5">
                  Upload your farm_70_animals_import.csv (or any animals CSV) to bulk-add cows, heifers, calves, and bulls.
                  Groups are auto-created from the CSV data.
                </p>
              </div>

              <div className="p-4 bg-[#F5F7F6] border border-[#E7ECE8] rounded-[16px] space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-[#F0FDF4] flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" />
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-[#202923]">Animals CSV Import</h4>
                    <p className="text-[10px] text-[#77827B]">
                      Columns: tagNumber, name, breed, category, group, stage, lactation, reproStatus, dob, origin, purchaseDate, purchaseRate, motherTag, semenName, lastBreedingDate, expectedDeliveryDate, dryDate, dailyMilkAvg, notes
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSampleCsv}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-stone-50 text-[#124B38] border border-[#CFE3DA] text-xs font-bold rounded-xl cursor-pointer shadow-2xs transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Sample CSV
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#16A34A] hover:bg-green-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-sm transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    Select CSV File (.csv)
                    <input
                      type="file"
                      accept=".csv"
                      onChange={handleCsvFileSelect}
                      className="hidden"
                    />
                  </label>
                </div>

                {csvResult && (
                  <div className="flex items-center gap-2 text-xs text-green-700 font-semibold bg-green-50 border border-green-200 rounded-xl px-3 py-2">
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    Last import: {csvResult.count} animals added successfully
                  </div>
                )}
              </div>
            </div>

            {/* CSV Preview Panel */}
            {csvPreview && (
              <div className="p-4 bg-[#F0FDF4]/60 border border-green-200 rounded-[16px] space-y-3 text-xs text-[#202923]">
                <div className="font-bold flex items-center justify-between gap-1.5 text-green-800">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-4 h-4" />
                    CSV Preview — {csvPreview.totalRows} rows read
                  </div>
                  <button onClick={() => setCsvPreview(null)} className="text-[#77827B] hover:text-[#DC5362] p-1 rounded-lg transition-colors">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 bg-white rounded-[12px] border border-green-100 text-center">
                    <span className="text-[10px] text-[#77827B] uppercase font-bold block">Valid Rows</span>
                    <div className="font-black text-green-700 text-lg mt-0.5">{csvPreview.validRows.length}</div>
                  </div>
                  <div className="p-2.5 bg-white rounded-[12px] border border-green-100 text-center">
                    <span className="text-[10px] text-[#77827B] uppercase font-bold block">Invalid</span>
                    <div className={`font-black text-lg mt-0.5 ${csvPreview.invalidRows.length > 0 ? 'text-red-500' : 'text-[#77827B]'}`}>
                      {csvPreview.invalidRows.length}
                    </div>
                  </div>
                  <div className="p-2.5 bg-white rounded-[12px] border border-green-100 text-center">
                    <span className="text-[10px] text-[#77827B] uppercase font-bold block">Duplicates</span>
                    <div className={`font-black text-lg mt-0.5 ${csvPreview.duplicates.length > 0 ? 'text-orange-500' : 'text-[#77827B]'}`}>
                      {csvPreview.duplicates.length}
                    </div>
                  </div>
                </div>

                {/* Groups that will be created */}
                {csvPreview.validRows.length > 0 && (
                  <div className="p-2.5 bg-white rounded-[12px] border border-green-100 space-y-1">
                    <span className="text-[10px] text-[#77827B] uppercase font-bold block">Groups in this CSV</span>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {[...new Set<string>(csvPreview.validRows.map((r: any) => r.group))].map((g: string) => (
                        <span key={g} className="px-2 py-0.5 bg-[#DDF5E9] text-[#124B38] text-[10px] font-bold rounded-lg">
                          {g} ({csvPreview.validRows.filter((r: any) => r.group === g).length})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Row-by-row Preview Table */}
                {csvPreview.validRows.length > 0 && (
                  <div className="max-h-56 overflow-auto bg-white rounded-[12px] border border-green-100">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="bg-stone-50 sticky top-0 text-stone-600 font-bold">
                        <tr>
                          <th className="p-2 border-b">Tag</th>
                          <th className="p-2 border-b">Name</th>
                          <th className="p-2 border-b">Breed</th>
                          <th className="p-2 border-b">Group</th>
                          <th className="p-2 border-b">Stage / Lact</th>
                          <th className="p-2 border-b">Origin / Rate</th>
                          <th className="p-2 border-b">Mother / Semen</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {csvPreview.validRows.map((r: any, idx: number) => (
                          <tr key={idx}>
                            <td className="p-2 font-bold text-stone-800">{r.cowNumber || r.id}</td>
                            <td className="p-2">{r.name || '—'}</td>
                            <td className="p-2">{r.breed}</td>
                            <td className="p-2 font-semibold">{r.group}</td>
                            <td className="p-2">{r.stage} (L{r.lactationNumber ?? 0})</td>
                            <td className="p-2">
                              {r.origin || 'Farm Born'}
                              {r.origin === 'Purchased' && r.purchasePrice > 0 ? ` (₨${Number(r.purchasePrice).toLocaleString()})` : ''}
                            </td>
                            <td className="p-2 text-stone-600">
                              {r.damId || '—'}{r.semenName ? ` / ${r.semenName}` : ''}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Invalid row errors */}
                {csvPreview.invalidRows.length > 0 && (
                  <div className="p-2.5 bg-red-50 border border-red-100 rounded-[12px] space-y-1">
                    <span className="text-[10px] text-red-600 uppercase font-bold">Errors (these rows will be skipped)</span>
                    {csvPreview.invalidRows.slice(0, 5).map((row: any) => (
                      <div key={row.row} className="text-[10px] text-red-700">
                        Row {row.row}: {row.issues.map((i: any) => i.message).join(', ')}
                      </div>
                    ))}
                    {csvPreview.invalidRows.length > 5 && (
                      <div className="text-[10px] text-red-500">...and {csvPreview.invalidRows.length - 5} more errors</div>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-green-100">
                  <button
                    onClick={() => setCsvPreview(null)}
                    className="px-4 py-2.5 text-xs font-semibold text-[#77827B] hover:bg-[#F5F7F6] rounded-xl cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmCsvImport}
                    disabled={!csvPreview.canImport || csvImporting}
                    className="px-5 py-2.5 text-xs font-bold text-white bg-[#16A34A] hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl cursor-pointer shadow-sm transition-colors"
                  >
                    {csvImporting ? 'Importing...' : `Import ${csvPreview.validRows.length} Animals`}
                  </button>
                </div>
              </div>
            )}

            {/* Restore Preview */}
            {restorePreview && (
              <div className="p-4 bg-[#DBEAFE]/50 border border-[#4686D9]/20 rounded-[16px] space-y-3 text-xs text-[#202923]">
                <div className="font-bold flex items-center gap-1.5 text-[#4686D9]">
                  <ShieldCheck className="w-4 h-4" />
                  Backup Validation Summary
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(restorePreview.counts).map(([tbl, count]: any) => (
                    <div key={tbl} className="p-2.5 bg-white rounded-[12px] border border-[#E7ECE8] text-center">
                      <span className="text-[10px] text-[#77827B] uppercase font-bold block">{tbl}</span>
                      <div className="font-black text-[#202923] text-base mt-0.5">{count}</div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3 p-3 bg-white rounded-[12px] border border-[#E7ECE8]">
                  <span className="text-[11px] font-bold text-[#202923]">Restore Mode:</span>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold">
                    <input
                      type="radio"
                      name="restoreMode"
                      checked={restoreMode === 'merge'}
                      onChange={() => setRestoreMode('merge')}
                    />
                    <span>Merge (Keep existing + add/update)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-rose-700">
                    <input
                      type="radio"
                      name="restoreMode"
                      checked={restoreMode === 'replace'}
                      onChange={() => setRestoreMode('replace')}
                    />
                    <span>Replace All (Clean overwrite)</span>
                  </label>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-[#E7ECE8]">
                  <button
                    onClick={() => setRestorePreview(null)}
                    className="px-4 py-2.5 text-xs font-semibold text-[#77827B] hover:bg-[#F5F7F6] rounded-xl cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmRestore}
                    className="px-5 py-2.5 text-xs font-bold text-white bg-[#4686D9] hover:bg-blue-700 rounded-xl cursor-pointer shadow-sm transition-colors"
                  >
                    Confirm Restore
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 6: Danger Zone */}
        {activeTab === 'danger' && (
          <div className="bg-white rounded-[20px] border-2 border-rose-200 shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-5 space-y-5">
            <div className="border-b border-rose-100 pb-3">
              <h3 className="font-bold text-sm text-[#DC5362] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                Danger Zone — Factory Reset
              </h3>
              <p className="text-xs text-[#77827B] mt-1">
                This section contains irreversible operations. Proceed with extreme caution.
              </p>
            </div>

            <div className="p-4 bg-rose-50 border border-rose-200 rounded-[16px] space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-100 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4 text-[#DC5362]" />
                </div>
                <div>
                  <h4 className="font-bold text-xs text-rose-900">Delete All System Data</h4>
                  <p className="text-[11px] text-rose-700 mt-1">
                    Permanently deletes ALL farm data including animals, milk records, feed logs, inventory, health
                    records, vaccinations, breeding records, customers, deliveries, payments, workers, expenses, and
                    audit logs. The application will be reset to a clean state.
                  </p>
                  <p className="text-[11px] font-bold text-[#DC5362] mt-2">
                    ⚠ This action is irreversible. Export a backup first if needed.
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  onClick={() => { setResetConfirmText(''); setShowResetModal(true); }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#DC5362] hover:bg-red-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-sm transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Reset / Delete Entire System Data
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Edit Shift Modal */}
      <Modal
        title={`Edit Milking Shift`}
        subtitle={editingShift?.name || ''}
        isOpen={showEditShiftModal}
        onClose={() => setShowEditShiftModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowEditShiftModal(false)}
              className="px-4 py-2.5 text-xs font-semibold text-[#77827B] hover:bg-[#F5F7F6] hover:text-[#202923] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleUpdateShift}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              Save Changes
            </button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs">
          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Shift Name *</label>
            <input
              type="text"
              value={editingShift?.name || ''}
              onChange={e => setEditingShift({ ...editingShift, name: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Shift Time *</label>
            <input
              type="time"
              value={editingShift?.startTime || ''}
              onChange={e => setEditingShift({ ...editingShift, startTime: e.target.value })}
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>
      </Modal>

      {/* Factory Reset Confirmation Modal */}
      <Modal
        title="⚠ Confirm Factory Reset"
        subtitle="This action is permanent and cannot be undone"
        isOpen={showResetModal}
        onClose={() => setShowResetModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowResetModal(false)}
              className="px-4 py-2.5 text-xs font-semibold text-[#77827B] hover:bg-[#F5F7F6] hover:text-[#202923] rounded-xl transition-colors cursor-pointer"
            >
              Cancel — Keep My Data
            </button>
            <button
              onClick={handleFactoryReset}
              disabled={resetConfirmText !== RESET_PHRASE}
              className={`px-4 py-2.5 text-xs font-bold rounded-xl cursor-pointer transition-colors ${resetConfirmText === RESET_PHRASE
                ? 'bg-[#DC5362] hover:bg-red-700 text-white shadow-sm'
                : 'bg-rose-200 text-rose-400 cursor-not-allowed'
                }`}
            >
              Permanently Delete All Data
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-200 rounded-[14px]">
            <AlertTriangle className="w-4 h-4 text-[#DC5362] mt-0.5 shrink-0" />
            <div>
              <div className="font-bold text-rose-900">You are about to permanently erase ALL data from this system.</div>
              <div className="text-rose-700 mt-1">
                This includes every animal, milk record, feed log, inventory item, health event, vaccination, breeding
                record, customer, delivery, payment, worker, expense, and audit entry.
              </div>
            </div>
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">
              To confirm, type exactly: <span className="text-[#DC5362] font-mono">{RESET_PHRASE}</span>
            </label>
            <input
              type="text"
              value={resetConfirmText}
              onChange={e => setResetConfirmText(e.target.value)}
              placeholder={RESET_PHRASE}
              className={`w-full px-3.5 py-2.5 border-2 rounded-[14px] font-mono font-bold text-sm outline-none ${resetConfirmText === RESET_PHRASE
                ? 'border-[#DC5362] bg-rose-50 text-[#DC5362]'
                : 'border-[#E7ECE8] bg-white text-[#202923] focus:border-[#DC5362]'
                }`}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
