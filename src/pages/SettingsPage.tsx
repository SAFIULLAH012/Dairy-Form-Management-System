import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import {
  Settings,
  ShieldCheck,
  Download,
  Upload,
  Database,
  Layers,
  History,
  AlertTriangle,
  CheckCircle,
  Trash2,
  Clock,
  Pencil,
  Milk,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'farm' | 'groups' | 'shifts' | 'health' | 'backup' | 'audit' | 'danger'>('farm');
  const [settings, setSettings] = useState<any | null>(null);
  const [groups, setGroups] = useState<string[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [healthData, setHealthData] = useState<any | null>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Groups Form
  const [newGroupInput, setNewGroupInput] = useState('');

  // Shifts Form
  const [newShiftName, setNewShiftName] = useState('');
  const [newShiftTime, setNewShiftTime] = useState('06:00');
  const [editingShift, setEditingShift] = useState<any | null>(null);
  const [showEditShiftModal, setShowEditShiftModal] = useState(false);

  // Backup & Restore
  const [restorePreview, setRestorePreview] = useState<any | null>(null);
  const [restorePayload, setRestorePayload] = useState<any | null>(null);

  // Factory Reset
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const RESET_PHRASE = 'DELETE ALL DATA';

  const loadAll = async () => {
    try {
      setLoading(true);
      const [s, g, h, a, sh] = await Promise.all([
        api.getSettings(),
        api.getGroups(),
        api.getDatabaseHealth(),
        api.getAuditLogs(),
        api.getMilkShifts().catch(() => []),
      ]);
      setSettings(s);
      setGroups(g);
      setHealthData(h);
      setAuditLogs(a);
      setShifts(sh || []);
    } catch (err) {
      console.error('Error loading settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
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

  const handleDownloadBackup = async () => {
    try {
      setLoading(true);
      const backupData = await api.exportBackup();
      const jsonStr = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const now = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `dairy_farm_backup_${now}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert('Failed to generate backup: ' + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restorePayload) return;
    const confirmed = window.confirm(
      'Are you sure you want to restore this backup? This will sync your local database with the backup records.'
    );
    if (!confirmed) return;

    try {
      setLoading(true);
      const res = await api.restoreBackup(restorePayload);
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
      // Clear browser/local storage
      try { localStorage.clear(); } catch {}
      try { sessionStorage.clear(); } catch {}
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

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Settings Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-xl border border-stone-200 shadow-xs text-xs font-semibold">
        {[
          { id: 'farm', label: 'Farm Settings' },
          { id: 'groups', label: 'Animal Groups' },
          { id: 'shifts', label: 'Milking Shifts' },
          { id: 'health', label: 'Database Health' },
          { id: 'backup', label: 'Backup & Restore' },
          { id: 'audit', label: 'Audit Logs' },
          { id: 'danger', label: '⚠ Danger Zone' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === tab.id
                ? tab.id === 'danger'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-[#16734b] text-white shadow-xs'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Farm Settings */}
      {activeTab === 'farm' && settings && (
        <div className="bg-white p-5 rounded-xl border border-stone-200 shadow-xs space-y-4">
          <h3 className="font-bold text-sm text-stone-900 border-b border-stone-100 pb-2">
            Dairy Farm General Configuration
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Farm Name</label>
              <input
                type="text"
                value={settings.farmName}
                onChange={e => setSettings({ ...settings, farmName: e.target.value })}
                className="w-full px-3 py-2 border border-stone-300 rounded-lg font-bold"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Farm Address / Location</label>
              <input
                type="text"
                value={settings.farmAddress}
                onChange={e => setSettings({ ...settings, farmAddress: e.target.value })}
                className="w-full px-3 py-2 border border-stone-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-stone-600 font-semibold mb-1">Contact Phone</label>
              <input
                type="text"
                value={settings.phone}
                onChange={e => setSettings({ ...settings, phone: e.target.value })}
                className="w-full px-3 py-2 border border-stone-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Contact Email</label>
              <input
                type="email"
                value={settings.email}
                onChange={e => setSettings({ ...settings, email: e.target.value })}
                className="w-full px-3 py-2 border border-stone-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-stone-600 font-semibold mb-1">Currency Code</label>
              <input
                type="text"
                value={settings.currency}
                onChange={e => setSettings({ ...settings, currency: e.target.value })}
                className="w-full px-3 py-2 border border-stone-300 rounded-lg font-bold"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">
                Default Milk Payment Terms (Days)
              </label>
              <input
                type="number"
                value={settings.defaultPaymentTermsDays}
                onChange={e =>
                  setSettings({ ...settings, defaultPaymentTermsDays: parseInt(e.target.value, 10) })
                }
                className="w-full px-3 py-2 border border-stone-300 rounded-lg font-bold"
              />
            </div>

            <div>
              <label className="block text-stone-600 font-semibold mb-1">
                Low Stock Warning Horizon (Days)
              </label>
              <input
                type="number"
                value={settings.lowStockHorizonDays}
                onChange={e =>
                  setSettings({ ...settings, lowStockHorizonDays: parseInt(e.target.value, 10) })
                }
                className="w-full px-3 py-2 border border-stone-300 rounded-lg font-bold"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">
                Daily Task Reminder Grace (Minutes)
              </label>
              <input
                type="number"
                value={settings.reminderMinutes}
                onChange={e =>
                  setSettings({ ...settings, reminderMinutes: parseInt(e.target.value, 10) })
                }
                className="w-full px-3 py-2 border border-stone-300 rounded-lg font-bold"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              onClick={handleSaveFarmSettings}
              className="px-5 py-2 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg shadow-xs cursor-pointer"
            >
              Save Farm Settings
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Animal Groups */}
      {activeTab === 'groups' && (
        <div className="bg-white p-5 rounded-xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-stone-100 pb-2">
            <h3 className="font-bold text-sm text-stone-900">Custom Animal Groups</h3>
            <span className="text-xs text-stone-500">
              Groups created here become available in herd, milk, feed & reporting
            </span>
          </div>

          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              placeholder="e.g. VIP Cows, Fresh Milkers, Sick Bay"
              value={newGroupInput}
              onChange={e => setNewGroupInput(e.target.value)}
              className="flex-1 px-3 py-1.5 border border-stone-300 rounded-lg text-xs"
            />
            <button
              onClick={handleAddGroup}
              className="px-4 py-1.5 bg-[#16734b] text-white font-bold text-xs rounded-lg hover:bg-[#125e3d] cursor-pointer"
            >
              Add Group
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
            {groups.map(g => (
              <div
                key={g}
                className="p-3 bg-stone-50 rounded-xl border border-stone-200 flex items-center justify-between text-xs"
              >
                <span className="font-extrabold text-stone-900">{g}</span>
                <span className="text-[10px] text-stone-400 font-bold uppercase">Active</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Milking Shifts */}
      {activeTab === 'shifts' && (
        <div className="bg-white p-5 rounded-xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-stone-100 pb-2">
            <div>
              <h3 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                <Milk className="w-4 h-4 text-emerald-700" />
                <span>Custom Milking Shifts</span>
              </h3>
              <span className="text-xs text-stone-500">
                Create shifts here. They populate the daily milk log dropdown and trigger automated on-screen milking reminders.
              </span>
            </div>
            <span className="text-xs font-bold text-stone-600 bg-stone-100 px-2.5 py-1 rounded-full">
              {shifts.length} Active Shifts
            </span>
          </div>

          {/* Add Shift Form */}
          <div className="flex flex-wrap gap-2.5 items-end p-3 bg-stone-50 rounded-xl border border-stone-200">
            <div>
              <label className="block text-[11px] font-bold text-stone-600 mb-1">Shift Name *</label>
              <input
                type="text"
                placeholder="e.g. Morning, Afternoon, Evening"
                value={newShiftName}
                onChange={e => setNewShiftName(e.target.value)}
                className="w-56 px-3 py-1.5 border border-stone-300 rounded-lg text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-stone-600 mb-1">Shift Time *</label>
              <input
                type="time"
                value={newShiftTime}
                onChange={e => setNewShiftTime(e.target.value)}
                className="px-3 py-1.5 border border-stone-300 rounded-lg text-xs font-mono font-bold"
              />
            </div>
            <button
              onClick={handleAddShift}
              className="px-4 py-1.5 bg-[#16734b] text-white font-bold text-xs rounded-lg hover:bg-[#125e3d] cursor-pointer shadow-xs"
            >
              Add Milking Shift
            </button>
          </div>

          {/* Shift Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {shifts.length === 0 ? (
              <div className="col-span-3 p-6 text-center text-xs text-stone-400 border border-dashed border-stone-200 rounded-xl">
                No milking shifts defined. Add your first shift above (e.g. Morning at 05:00).
              </div>
            ) : (
              shifts.map(s => (
                <div
                  key={s.id}
                  className="p-3 bg-white rounded-xl border border-stone-200 shadow-xs flex items-center justify-between text-xs hover:border-emerald-300 transition-colors"
                >
                  <div>
                    <div className="font-black text-stone-900 text-sm">{s.name}</div>
                    <div className="flex items-center gap-1 text-[11px] font-mono text-emerald-800 font-bold mt-0.5">
                      <Clock className="w-3 h-3 text-emerald-600" />
                      <span>{s.startTime}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingShift({ ...s });
                        setShowEditShiftModal(true);
                      }}
                      className="p-1 text-stone-500 hover:text-emerald-700 hover:bg-stone-100 rounded cursor-pointer"
                      title="Edit shift"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteShift(s.id, s.name)}
                      className="p-1 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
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

      {/* Edit Shift Modal */}
      <Modal
        title={`Edit Milking Shift: ${editingShift?.name || ''}`}
        isOpen={showEditShiftModal}
        onClose={() => setShowEditShiftModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowEditShiftModal(false)}
              className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleUpdateShift}
              className="px-4 py-2 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg cursor-pointer"
            >
              Save Changes
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-stone-600 font-bold mb-1">Shift Name *</label>
            <input
              type="text"
              value={editingShift?.name || ''}
              onChange={e => setEditingShift({ ...editingShift, name: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-300 rounded-lg font-bold"
            />
          </div>
          <div>
            <label className="block text-stone-600 font-bold mb-1">Shift Time *</label>
            <input
              type="time"
              value={editingShift?.startTime || ''}
              onChange={e => setEditingShift({ ...editingShift, startTime: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-300 rounded-lg font-mono font-bold"
            />
          </div>
        </div>
      </Modal>

      {/* TAB 4: Database Health */}
      {activeTab === 'health' && healthData && (
        <div className="bg-white p-5 rounded-xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-stone-100 pb-2">
            <h3 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-emerald-700" />
              <span>SQLite Database Diagnostics & Health Status</span>
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                healthData.integrity.status === 'HEALTHY'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {healthData.integrity.status}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
              <span className="text-stone-500 font-medium">Animals Stored</span>
              <div className="text-xl font-black text-stone-900 mt-1">
                {healthData.recordCounts.animals}
              </div>
            </div>
            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
              <span className="text-stone-500 font-medium">Milk Shifts Logged</span>
              <div className="text-xl font-black text-stone-900 mt-1">
                {healthData.recordCounts.milkShifts}
              </div>
            </div>
            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
              <span className="text-stone-500 font-medium">Feed Logs</span>
              <div className="text-xl font-black text-stone-900 mt-1">
                {healthData.recordCounts.feedLogs}
              </div>
            </div>
            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
              <span className="text-stone-500 font-medium">Invoices Issued</span>
              <div className="text-xl font-black text-stone-900 mt-1">
                {healthData.recordCounts.invoices}
              </div>
            </div>
          </div>

          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs space-y-1 text-emerald-950">
            <div className="font-bold flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-700" />
              Database Integrity Check: Passed
            </div>
            <div>• Orphan Health Records: {healthData.integrity.orphanHealthCases}</div>
            <div>• Orphan Breeding Records: {healthData.integrity.orphanBreedingRecords}</div>
            <div className="text-stone-500 text-[10px] pt-1">
              Last Audited Operation: {healthData.lastOperationTimestamp}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Backup & Restore */}
      {activeTab === 'backup' && (
        <div className="bg-white p-5 rounded-xl border border-stone-200 shadow-xs space-y-4">
          <div className="border-b border-stone-100 pb-2">
            <h3 className="font-bold text-sm text-stone-900">
              Versioned Complete Backup & Disaster Recovery
            </h3>
            <p className="text-xs text-stone-500">
              Exports entire SQLite database including all herds, shifts, invoices, and audit logs
              into a portable versioned JSON backup.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Export Card */}
            <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-2.5">
              <h4 className="font-bold text-xs text-stone-800 flex items-center gap-1.5">
                <Download className="w-4 h-4 text-emerald-700" />
                <span>Export Full Backup</span>
              </h4>
              <p className="text-[11px] text-stone-500">
                Download a clean, verified JSON backup file to your local computer or phone.
              </p>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#16734b] hover:bg-[#125e3d] text-white text-xs font-bold rounded-lg cursor-pointer shadow-xs transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Backup File</span>
              </button>
            </div>

            {/* Import / Restore Card */}
            <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-2.5">
              <h4 className="font-bold text-xs text-stone-800 flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-blue-700" />
                <span>Verify & Restore Backup</span>
              </h4>
              <p className="text-[11px] text-stone-500">
                Select a valid backup file. The system will inspect and preview record counts before
                asking for confirmation.
              </p>
              <input
                type="file"
                accept=".json"
                onChange={handleFileSelect}
                className="text-xs text-stone-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-stone-200 file:text-stone-700 hover:file:bg-stone-300 cursor-pointer"
              />
            </div>
          </div>

          {/* Restore Preview */}
          {restorePreview && (
            <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl space-y-3 text-xs text-blue-950">
              <div className="font-bold flex items-center gap-1.5 text-blue-900">
                <ShieldCheck className="w-4 h-4 text-blue-700" />
                <span>Backup File Validation Summary</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                {Object.entries(restorePreview.counts).map(([tbl, count]: any) => (
                  <div key={tbl} className="p-2 bg-white rounded-lg border border-blue-100">
                    <span className="text-[10px] text-stone-500 uppercase font-bold">{tbl}</span>
                    <div className="font-black text-stone-900 text-sm">{count}</div>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setRestorePreview(null)}
                  className="px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-200 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmRestore}
                  className="px-4 py-1.5 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                >
                  Confirm Restore
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Audit Logs */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-xl border border-stone-200 shadow-xs overflow-hidden">
          <div className="p-3 bg-stone-50 border-b border-stone-200 flex items-center justify-between text-xs font-bold text-stone-700">
            <span>Immutable Audit Trail (Last 100 Transactions)</span>
            <span className="text-[11px] text-stone-500">{auditLogs.length} Entries</span>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs text-stone-700">
              <thead className="bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200 sticky top-0">
                <tr>
                  <th className="p-2.5">Timestamp</th>
                  <th className="p-2.5">Action</th>
                  <th className="p-2.5">Module</th>
                  <th className="p-2.5">Record ID</th>
                  <th className="p-2.5">Reason</th>
                  <th className="p-2.5">Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {auditLogs.map(log => (
                  <tr key={log.id} className="hover:bg-stone-50/70 text-[11px]">
                    <td className="p-2.5 font-mono text-stone-500">{log.timestamp}</td>
                    <td className="p-2.5 font-bold">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          log.action === 'CREATE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : log.action === 'UPDATE'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="p-2.5 font-medium">{log.module}</td>
                    <td className="p-2.5 font-mono font-bold">{log.recordId}</td>
                    <td className="p-2.5 text-stone-500 truncate max-w-xs">{log.reason || '-'}</td>
                    <td className="p-2.5 text-stone-600">{log.user}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: Danger Zone — Factory Reset */}
      {activeTab === 'danger' && (
        <div className="bg-white p-5 rounded-xl border-2 border-rose-200 shadow-xs space-y-5">
          <div className="border-b border-rose-100 pb-3">
            <h3 className="font-bold text-sm text-rose-800 flex items-center gap-1.5">
              <Trash2 className="w-4 h-4 text-rose-600" />
              Danger Zone — Factory Reset
            </h3>
            <p className="text-xs text-stone-500 mt-1">
              This section contains irreversible operations. Proceed with extreme caution.
            </p>
          </div>

          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl space-y-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-xs text-rose-900">Delete All System Data</h4>
                <p className="text-[11px] text-rose-700 mt-1">
                  Permanently deletes ALL farm data including animals, milk records, feed logs, inventory, health
                  records, vaccinations, breeding records, customers, deliveries, payments, workers, expenses, and
                  audit logs. The application will be reset to a clean state.
                </p>
                <p className="text-[11px] font-bold text-rose-800 mt-2">
                  ⚠ This action is irreversible. Export a backup first if needed.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => { setResetConfirmText(''); setShowResetModal(true); }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg cursor-pointer shadow-xs transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset / Delete Entire System Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Factory Reset Confirmation Modal */}
      <Modal
        title="⚠ CONFIRM FACTORY RESET"
        isOpen={showResetModal}
        onClose={() => setShowResetModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowResetModal(false)}
              className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
            >
              Cancel — Keep My Data
            </button>
            <button
              onClick={handleFactoryReset}
              disabled={resetConfirmText !== RESET_PHRASE}
              className={`px-4 py-2 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                resetConfirmText === RESET_PHRASE
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-rose-200 text-rose-400 cursor-not-allowed'
              }`}
            >
              Permanently Delete All Data
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-200 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
            <div>
              <div className="font-bold text-rose-900">You are about to permanently erase ALL data from this system.</div>
              <div className="text-rose-700 mt-1">
                This includes every animal, milk record, feed log, inventory item, health event, vaccination, breeding
                record, customer, delivery, payment, worker, expense, and audit entry.
              </div>
            </div>
          </div>
          <div>
            <label className="block text-stone-700 font-bold mb-1">
              To confirm, type exactly: <span className="text-rose-700 font-mono">{RESET_PHRASE}</span>
            </label>
            <input
              type="text"
              value={resetConfirmText}
              onChange={e => setResetConfirmText(e.target.value)}
              placeholder={RESET_PHRASE}
              className={`w-full px-3 py-2 border-2 rounded-lg font-mono font-bold text-sm ${
                resetConfirmText === RESET_PHRASE
                  ? 'border-rose-500 bg-rose-50 text-rose-800'
                  : 'border-stone-300'
              }`}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};

