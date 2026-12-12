import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { NavItem } from '../components/Sidebar.tsx';
import { Bell, Plus, CheckCircle, Trash2, Clock, AlertTriangle, Calendar, Layers } from 'lucide-react';

interface RemindersPageProps {
  onNavigateToModule: (module: NavItem) => void;
  autoOpenNonce?: number;
}

const moduleToTab: Record<string, NavItem> = {
  health: 'health',
  vaccine: 'health',
  vaccination: 'health',
  milk: 'milk',
  milking: 'milk',
  feed: 'feed',
  inventory: 'inventory',
  breeding: 'breeding',
  sales: 'deliveries',
  delivery: 'deliveries',
  deliveries: 'deliveries',
  workers: 'workers',
  worker: 'workers',
  expenses: 'expenses',
  expense: 'expenses',
  animal: 'cowprofiles',
  animals: 'cowprofiles',
};

const statusColors: Record<string, string> = {
  Overdue: 'bg-rose-50 text-[#DC5362] border border-rose-200',
  Due: 'bg-[#FEF3C7] text-[#E9A23B] border border-amber-200',
  Completed: 'bg-[#DDF5E9] text-[#16A36A] border border-green-200',
  Scheduled: 'bg-[#DBEAFE] text-[#4686D9] border border-blue-200',
};

export const RemindersPage: React.FC<RemindersPageProps> = ({ onNavigateToModule, autoOpenNonce }) => {
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const getLocalToday = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const [formData, setFormData] = useState({
    title: '',
    sourceModule: 'manual' as any,
    dueDate: getLocalToday(),
    dueTime: '09:00',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const list = await api.getTasks(statusFilter || undefined);
      setTasks(list);
    } catch (err) {
      console.error('Error loading tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  useEffect(() => {
    const onSync = () => loadData();
    window.addEventListener('farm-sync-updated', onSync);
    return () => window.removeEventListener('farm-sync-updated', onSync);
  }, [statusFilter]);

  useEffect(() => {
    if (autoOpenNonce) {
      setShowAddModal(true);
    }
  }, [autoOpenNonce]);

  const handleSaveTask = async () => {
    if (!formData.title.trim()) {
      alert('Task title is required.');
      return;
    }
    try {
      await api.createTask({ ...formData });
      setShowAddModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error creating task');
    }
  };

  const handleCompleteTask = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setTasks(prev => prev.filter(t => t.id !== id));
    try {
      await api.deleteTask(id);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error completing task');
      loadData();
    }
  };

  const handleDeleteTask = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteTask(id);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error deleting task');
    }
  };

  // KPI Counts
  const overdueCount = tasks.filter(t => t.status === 'Overdue').length;
  const dueCount = tasks.filter(t => t.status === 'Due').length;
  const completedCount = tasks.filter(t => t.status === 'Completed').length;
  const pendingCount = tasks.filter(t => t.status === 'Due' || t.status === 'Overdue').length;

  const inputCls = 'w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38]/20 outline-none text-xs text-[#202923]';

  return (
    <div className="lg:h-full flex flex-col lg:overflow-hidden gap-2.5 animate-in fade-in duration-150">
      {/* Toolbar */}
      <div className="shrink-0 bg-white p-3 rounded-[18px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-black text-[#202923]">
            <Bell className="w-4 h-4 text-[#124B38]" />
            <span>Reminders</span>
          </div>

          <button
            onClick={() => {
              setFormData({
                title: '',
                sourceModule: 'manual',
                dueDate: getLocalToday(),
                dueTime: '09:00',
                notes: '',
              });
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Reminder</span>
          </button>
        </div>

        {/* Single-line horizontal filter pills */}
        <div className="flex items-center gap-1 bg-[#F5F7F6] p-1 rounded-[14px] overflow-x-auto whitespace-nowrap">
          {[
            { val: '', label: 'All' },
            { val: 'Overdue', label: 'Overdue' },
            { val: 'Due', label: 'Due Today' },
            { val: 'Scheduled', label: 'Scheduled' },
            { val: 'Completed', label: 'Completed' },
          ].map(opt => (
            <button
              key={opt.val}
              onClick={() => setStatusFilter(opt.val)}
              className={`px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                statusFilter === opt.val
                  ? 'bg-white text-[#124B38] shadow-sm font-bold'
                  : 'text-[#77827B] hover:text-[#202923]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {[
          {
            label: 'Pending Tasks',
            value: pendingCount,
            icon: Clock,
            badgeBg: 'bg-[#FEF3C7]',
            iconColor: 'text-[#E9A23B]',
            valColor: 'text-[#202923]',
          },
          {
            label: 'Due Today',
            value: dueCount,
            icon: Calendar,
            badgeBg: 'bg-[#DBEAFE]',
            iconColor: 'text-[#4686D9]',
            valColor: 'text-[#4686D9]',
          },
          {
            label: 'Overdue',
            value: overdueCount,
            icon: AlertTriangle,
            badgeBg: 'bg-rose-50',
            iconColor: 'text-[#DC5362]',
            valColor: 'text-[#DC5362]',
          },
          {
            label: 'Completed',
            value: completedCount,
            icon: CheckCircle,
            badgeBg: 'bg-[#DDF5E9]',
            iconColor: 'text-[#16A36A]',
            valColor: 'text-[#16A36A]',
          },
        ].map(({ label, value, icon: Icon, badgeBg, iconColor, valColor }) => (
          <div key={label} className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${badgeBg}`}>
              <Icon className={`w-4 h-4 ${iconColor}`} />
            </div>
            <div>
              <div className={`text-lg font-black ${valColor}`}>{value}</div>
              <div className="text-[10px] font-semibold text-[#77827B]">{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Info Banner */}
      {/* Table */}
      <div className="lg:flex-1 lg:min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] overflow-hidden flex flex-col shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="lg:flex-1 lg:min-h-0 overflow-x-auto lg:overflow-y-auto">
          <table className="w-full text-left text-xs text-[#202923]">
            <thead className="sticky top-0 z-10 bg-[#F5F7F6] border-b border-[#E7ECE8]">
              <tr>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Due Date & Time</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Reminder / Task</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Module</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B]">Status</th>
                <th className="p-3 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8]">
              {tasks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-10 h-10 rounded-full bg-[#F5F7F6] flex items-center justify-center">
                        <Bell className="w-5 h-5 text-[#77827B]" />
                      </div>
                      <span className="text-xs font-semibold text-[#77827B]">No tasks found</span>
                      <span className="text-[10px] text-[#77827B]">Add a reminder to track upcoming farm activities</span>
                    </div>
                  </td>
                </tr>
              ) : (
                tasks.map(t => {
                  const targetTab = moduleToTab[t.sourceModule?.toLowerCase()] || (t.sourceModule as NavItem);
                  return (
                    <tr
                      key={t.id}
                      onClick={() => onNavigateToModule(targetTab)}
                      className="hover:bg-[#F1FAF5] transition-colors cursor-pointer"
                    >
                      <td className="p-3">
                        <span className="font-semibold text-[#202923]">{t.dueDate}</span>
                        <span className="text-[10px] text-[#77827B] font-mono ml-1.5">({t.dueTime})</span>
                      </td>
                      <td className="p-3 font-bold text-[#202923]">{t.title}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#F5F7F6] text-[#77827B] uppercase border border-[#E7ECE8]">
                          {t.sourceModule}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${statusColors[t.status] || 'bg-[#F5F7F6] text-[#77827B]'}`}>
                          {t.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {t.status !== 'Completed' && (
                            <button
                              onClick={e => handleCompleteTask(t.id, e)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold text-[#16A36A] bg-[#DDF5E9] hover:bg-[#124B38] hover:text-white rounded-lg cursor-pointer transition-colors"
                              title="Mark as Completed"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>Done</span>
                            </button>
                          )}
                          <button
                            onClick={e => handleDeleteTask(t.id, e)}
                            className="p-1.5 text-[#77827B] hover:text-[#DC5362] hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                            title="Delete"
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

      {/* Add Task Modal */}
      <Modal
        title="Create Farm Reminder"
        subtitle="Set a reminder linked to any farm module"
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2.5 text-xs font-semibold text-[#77827B] hover:bg-[#F5F7F6] hover:text-[#202923] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveTask}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              Save Reminder
            </button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs">
          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Reminder Title *</label>
            <input
              type="text"
              placeholder="e.g. Order Wanda feed, Check milk chiller temp"
              value={formData.title}
              onChange={e => setFormData({ ...formData, title: e.target.value })}
              className={inputCls}
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Target Screen to Open</label>
            <select
              value={formData.sourceModule}
              onChange={e => setFormData({ ...formData, sourceModule: e.target.value as any })}
              className={inputCls}
            >
              <option value="milk">Milk Production</option>
              <option value="feed">Daily Feed</option>
              <option value="inventory">Inventory & Stock</option>
              <option value="health">Health & Vet</option>
              <option value="vaccination">Vaccination Schedule</option>
              <option value="breeding">Breeding & Cycles</option>
              <option value="deliveries">Milk Sales & Invoices</option>
              <option value="workers">Workers & Advances</option>
              <option value="expenses">Expenses</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Due Date *</label>
              <input
                type="date"
                value={formData.dueDate}
                onChange={e => setFormData({ ...formData, dueDate: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Due Time</label>
              <input
                type="time"
                value={formData.dueTime}
                onChange={e => setFormData({ ...formData, dueTime: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#77827B] mb-1 block">Notes</label>
            <textarea
              rows={2}
              placeholder="Additional details..."
              value={formData.notes}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              className={`${inputCls} resize-none`}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
