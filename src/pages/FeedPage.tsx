import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { Wheat, Plus, Calculator, Users, Package, AlertTriangle, CheckCircle, Scale, Coins, Calendar, Printer, Pencil, Trash2 } from 'lucide-react';
import { maundToKg, calculateFeedCost } from '../domain/calculations.ts';
import { DirectReportPrinter } from '../domain/services/DirectReportPrinter.ts';

interface FeedPageProps {
  autoOpenNonce?: number;
}

export const FeedPage: React.FC<FeedPageProps> = ({ autoOpenNonce }) => {
  const [feedLogs, setFeedLogs] = useState<any[]>([]);
  const [groups, setGroups] = useState<string[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupFilter, setGroupFilter] = useState('');
  const [fromDate, setFromDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingFeed, setEditingFeed] = useState<any | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ title: string; message: string; onConfirm: () => Promise<void> } | null>(null);
  const [cowCountInGroup, setCowCountInGroup] = useState<number>(0);

  // Form state
  const [feedForm, setFeedForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    group: 'High',
    feedType: '',
    maund: '',
    pricePerKg: '',
    supplier: '',
    notes: '',
  });

  // The matched inventory item (for stock warning)
  const [matchedInventoryItem, setMatchedInventoryItem] = useState<any>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [txs, grps, items] = await Promise.all([
        api.getFeedTransactions(fromDate, toDate, groupFilter || undefined),
        api.getGroups(),
        api.getInventoryItems(),
      ]);
      setFeedLogs(txs);
      setGroups(grps);
      setInventoryItems(items.filter((i: any) => i.category === 'FEED'));
    } catch (err) {
      console.error('Error loading feed data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadCowCount = async (group: string) => {
    try {
      const cows = await api.getAnimals({ status: 'Active', group });
      setCowCountInGroup(cows.length);
    } catch {
      setCowCountInGroup(0);
    }
  };

  const loadLastFeedForGroup = async (group: string) => {
    try {
      const history = await api.getFeedTransactions(undefined, undefined, group);
      if (Array.isArray(history) && history.length > 0) {
        const sorted = [...history].sort((a, b) =>
          (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '')
        );
        const last = sorted[0];
        setFeedForm(prev => {
          if (prev.group !== group) return prev;
          return {
            ...prev,
            feedType: last.feedType || prev.feedType,
            maund: last.maund != null ? String(last.maund) : '',
            pricePerKg: last.pricePerKg != null ? String(last.pricePerKg) : prev.pricePerKg,
            supplier: last.supplier || '',
            notes: last.notes || '',
          };
        });
      } else {
        setFeedForm(prev => {
          if (prev.group !== group) return prev;
          return {
            ...prev,
            maund: '',
            supplier: '',
            notes: '',
          };
        });
      }
    } catch {
      // ignore fetch error
    }
  };

  useEffect(() => { loadData(); }, [groupFilter, fromDate, toDate]);

  useEffect(() => {
    const onSync = () => loadData();
    window.addEventListener('farm-sync-updated', onSync);
    return () => window.removeEventListener('farm-sync-updated', onSync);
  }, [groupFilter, fromDate, toDate]);

  useEffect(() => {
    if (autoOpenNonce) {
      setShowAddModal(true);
    }
  }, [autoOpenNonce]);

  useEffect(() => {
    if (showAddModal && feedForm.group) {
      loadCowCount(feedForm.group);
      if (!editingFeed) {
        loadLastFeedForGroup(feedForm.group);
      }
    }
  }, [showAddModal, feedForm.group, editingFeed]);

  // Auto-match inventory item and fill price when feedType changes
  useEffect(() => {
    if (!feedForm.feedType) { setMatchedInventoryItem(null); return; }
    const found = inventoryItems.find(
      i => i.name.toLowerCase() === feedForm.feedType.toLowerCase()
    );
    setMatchedInventoryItem(found || null);
    // Auto-fill price per KG from inventory item's unit cost (divide by 40 if inventory unit is MAUND)
    if (found && found.unitCost && !feedForm.pricePerKg) {
      const perKg = found.unit?.toUpperCase() === 'MAUND'
        ? Number((found.unitCost / 40).toFixed(2))
        : Number(found.unitCost);
      setFeedForm(prev => ({ ...prev, pricePerKg: String(perKg) }));
    }
  }, [feedForm.feedType, inventoryItems]);

  // Live calculations
  const calculatedKg    = feedForm.maund    ? maundToKg(parseFloat(feedForm.maund))     : 0;
  const priceNum        = feedForm.pricePerKg ? parseFloat(feedForm.pricePerKg)          : 0;
  const calculatedCost  = calculateFeedCost(calculatedKg, priceNum);
  const perCowMaund     = cowCountInGroup > 0 && feedForm.maund ? parseFloat(feedForm.maund) / cowCountInGroup : 0;
  const perCowKg        = perCowMaund * 40;
  const perCowCost      = perCowKg * priceNum;

  const handleOpenEditFeed = (log: any) => {
    setEditingFeed(log);
    setFeedForm({
      date: log.date || new Date().toISOString().slice(0, 10),
      group: log.group || groups[0] || 'High',
      feedType: log.feedType || '',
      maund: log.maund != null ? String(log.maund) : '',
      pricePerKg: log.pricePerKg != null ? String(log.pricePerKg) : '',
      supplier: log.supplier || '',
      notes: log.notes || '',
    });
    setShowAddModal(true);
  };

  const handleSaveFeed = async () => {
    if (!feedForm.feedType.trim()) { alert('Please select or enter a Feed Type.'); return; }
    const today = new Date().toISOString().slice(0, 10);
    if (feedForm.date > today) { alert('Feed date cannot be in the future.'); return; }
    const maundNum = parseFloat(feedForm.maund);
    if (isNaN(maundNum) || maundNum <= 0) { alert('Please enter a valid positive quantity in Maund.'); return; }
    const priceNum = parseFloat(feedForm.pricePerKg || '0');
    if (isNaN(priceNum) || priceNum < 0) { alert('Price per KG must be 0 or greater.'); return; }
    const payload = {
      date: feedForm.date,
      group: feedForm.group,
      feedType: feedForm.feedType,
      maund: maundNum,
      pricePerKg: priceNum,
      supplier: feedForm.supplier,
      notes: feedForm.notes,
    };
    const wasEditing = editingFeed;
    setEditingFeed(null);
    setShowAddModal(false);
    try {
      if (wasEditing) {
        await api.updateFeedTransaction(wasEditing.id, payload);
      } else {
        await api.recordFeed(payload);
      }
      await loadData();
      window.dispatchEvent(new CustomEvent('farm-sync-updated'));
    } catch (err: any) {
      alert(err.message || 'Error saving feed record');
    }
  };

  // Group logs by date for daily totals
  const logsByDate: Record<string, any[]> = {};
  feedLogs.forEach(log => {
    if (!logsByDate[log.date]) logsByDate[log.date] = [];
    logsByDate[log.date].push(log);
  });
  const sortedDates = Object.keys(logsByDate).sort((a, b) => b.localeCompare(a));

  // Overall totals
  const totalMaundAll = feedLogs.reduce((s, l) => s + (l.maund || 0), 0);
  const totalCostAll = feedLogs.reduce((s, l) => s + (l.totalCost || 0), 0);

  return (
    <div className="lg:h-full flex flex-col space-y-3.5 animate-in fade-in duration-150 lg:overflow-hidden">
      {/* Toolbar */}
      <div className="bg-white rounded-[18px] p-3.5 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-[#77827B] font-bold uppercase tracking-wider">
            <Calendar className="w-3.5 h-3.5 text-[#124B38]" />
            <span>Range:</span>
          </div>
          <input
            type="date"
            value={fromDate}
            onChange={e => setFromDate(e.target.value)}
            className="text-xs px-3 py-1.5 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] font-semibold focus:border-[#124B38] focus:bg-white outline-none transition-all"
          />
          <span className="text-[#77827B] text-xs font-semibold">to</span>
          <input
            type="date"
            value={toDate}
            onChange={e => setToDate(e.target.value)}
            className="text-xs px-3 py-1.5 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] font-semibold focus:border-[#124B38] focus:bg-white outline-none transition-all"
          />
          <div className="flex items-center gap-2 ml-1">
            <label className="text-xs font-bold text-[#77827B] uppercase tracking-wider">Group:</label>
            <select
              value={groupFilter}
              onChange={e => setGroupFilter(e.target.value)}
              className="text-xs px-3 py-1.5 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] font-bold focus:border-[#124B38] focus:bg-white outline-none transition-all"
            >
              <option value="">All Herd Groups</option>
              {groups.map(g => <option key={g} value={g}>{g} Group</option>)}
            </select>
          </div>
          <div className="hidden xl:flex items-center gap-1.5 text-xs text-[#77827B] ml-1">
            <span className="w-2 h-2 rounded-full bg-[#16A36A]"></span>
            <span>1 Maund = 40 KG</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => DirectReportPrinter.printFarmFeedReport(fromDate, toDate, groupFilter || undefined)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#124B38] bg-[#DDF5E9] hover:bg-[#c5ebd8] border border-[#16A36A]/30 rounded-xl transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#124B38]" />
            <span>Print Report</span>
          </button>

          <button
            onClick={() => {
              const firstItem = inventoryItems[0];
              setFeedForm({
                date: new Date().toISOString().slice(0, 10),
                group: groups[0] || 'High',
                feedType: firstItem?.name || '',
                maund: '',
                pricePerKg: firstItem?.unitCost ? String(firstItem.unitCost) : '',
                supplier: '',
                notes: '',
              });
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#DDF5E9]" />
            <span>Record Daily Feed</span>
          </button>
        </div>
      </div>

      {/* Top Analytics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Total Feed Distributed</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{totalMaundAll.toLocaleString('en-PK', { maximumFractionDigits: 1 })} <span className="text-xs font-bold text-[#77827B]">Maund</span></span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#DDF5E9] flex items-center justify-center text-[#124B38] shrink-0">
            <Wheat className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Metric Weight</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{(totalMaundAll * 40).toLocaleString('en-PK', { maximumFractionDigits: 0 })} <span className="text-xs font-bold text-[#77827B]">KG</span></span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F1FAF5] flex items-center justify-center text-[#1A7254] shrink-0">
            <Scale className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Total Feed Expenditure</span>
            <span className="text-xl font-black text-[#124B38] tracking-tight">₨ {totalCostAll.toLocaleString('en-PK', { maximumFractionDigits: 0 })}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#FFF8EC] flex items-center justify-center text-[#E9A23B] shrink-0">
            <Coins className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Recorded Batches</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{feedLogs.length} <span className="text-xs font-bold text-[#77827B]">entries</span></span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F0F5FF] flex items-center justify-center text-[#4686D9] shrink-0">
            <Package className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Feed Log — grouped by date */}
      <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto space-y-3.5 pr-0.5">
        {loading ? (
          <div className="p-12 text-center text-[#77827B] text-xs bg-white rounded-[20px] border border-[#E7ECE8]">Loading feed records...</div>
        ) : sortedDates.length === 0 ? (
          <div className="p-12 text-center text-[#77827B] text-xs bg-white rounded-[20px] border border-[#E7ECE8]">
            No feed consumption recorded yet. Click "Record Daily Feed" to distribute feed to animal groups.
          </div>
        ) : (
          sortedDates.map(date => {
            const dayLogs = logsByDate[date];
            const dayTotalMaund = dayLogs.reduce((s, l) => s + (l.maund || 0), 0);
            const dayTotalCost  = dayLogs.reduce((s, l) => s + (l.totalCost || 0), 0);
            const dayTotalKg    = dayLogs.reduce((s, l) => s + (l.kg || 0), 0);

            return (
              <div key={date} className="bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden">
                {/* Day header row */}
                <div className="flex items-center justify-between px-4 py-2.5 bg-[#F5F7F6] border-b border-[#E7ECE8]">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#124B38]" />
                    <span className="text-xs font-extrabold text-[#202923]">{date}</span>
                    <span className="text-[10px] font-bold text-[#77827B] bg-white border border-[#E7ECE8] px-2 py-0.5 rounded-full">{dayLogs.length} Entr{dayLogs.length > 1 ? 'ies' : 'y'}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-bold">
                    <span className="text-[#202923] font-mono">{dayTotalMaund.toFixed(2)} Maund <span className="text-[#77827B] font-sans font-medium">({dayTotalKg.toFixed(1)} KG)</span></span>
                    <span className="text-[#124B38] font-black">Day Total: ₨ {dayTotalCost.toLocaleString()}</span>
                  </div>
                </div>

                {/* Entries table for this day */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-[#202923]">
                    <thead className="bg-[#F5F7F6]/50 text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] border-b border-[#E7ECE8]">
                      <tr>
                        <th className="px-4 py-2">Group</th>
                        <th className="px-4 py-2">Feed Type</th>
                        <th className="px-4 py-2">Quantity</th>
                        <th className="px-4 py-2">Metric KG</th>
                        <th className="px-4 py-2">Rate/KG</th>
                        <th className="px-4 py-2">Total Cost</th>
                        <th className="px-4 py-2">Daily Per Cow</th>
                        <th className="px-4 py-2">Supplier / Batch</th>
                        <th className="px-4 py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7ECE8]">
                      {dayLogs.map(log => (
                        <tr key={log.id} className="hover:bg-[#F1FAF5]/40 transition-colors">
                          <td className="px-4 py-2.5">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DDF5E9] text-[#124B38] border border-[#16A36A]/20">
                              {log.group} Group
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-bold text-[#202923]">{log.feedType}</td>
                          <td className="px-4 py-2.5 font-mono font-bold text-[#202923]">{log.maund} M</td>
                          <td className="px-4 py-2.5 font-mono text-[#77827B]">{log.kg} KG</td>
                          <td className="px-4 py-2.5 font-mono text-[#77827B]">₨ {log.pricePerKg}</td>
                          <td className="px-4 py-2.5 font-black text-[#124B38]">₨ {log.totalCost?.toLocaleString()}</td>
                          <td className="px-4 py-2.5">
                            {log.cowCount && log.cowCount > 0 ? (
                              <div>
                                <div className="font-extrabold text-[#124B38]">₨ {((log.totalCost || 0) / log.cowCount).toFixed(0)}</div>
                                <div className="text-[10px] text-[#77827B]">{(log.maund / log.cowCount).toFixed(2)} M / cow ({log.cowCount} cows)</div>
                              </div>
                            ) : <span className="text-[#77827B]">—</span>}
                          </td>
                          <td className="px-4 py-2.5 text-[#77827B] text-xs">{log.supplier || '—'}</td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => handleOpenEditFeed(log)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold text-[#124B38] bg-[#DDF5E9] hover:bg-[#124B38] hover:text-white rounded-lg cursor-pointer transition-colors"
                                title="Edit Feed Entry"
                              >
                                <Pencil className="w-3 h-3" /> Edit
                              </button>
                              <button
                                onClick={() =>
                                  setConfirmDelete({
                                    title: 'Delete Feed Entry',
                                    message: 'Are you sure you want to delete this record? Linked inventory stock will be restored and daily totals recalculated.',
                                    onConfirm: async () => {
                                      await api.deleteFeedTransaction(log.id);
                                      await loadData();
                                      window.dispatchEvent(new CustomEvent('farm-sync-updated'));
                                    },
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-600 hover:text-white rounded-lg cursor-pointer transition-colors"
                                title="Delete Feed Entry"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Feed Modal */}
      <Modal
        title={editingFeed ? 'Update Feed Entry' : 'Record Feed Consumption'}
        subtitle={editingFeed ? `${editingFeed.group} Group • ${editingFeed.date}` : 'Distribute daily ration to herd groups with automated cost & per-cow share calculation'}
        isOpen={showAddModal}
        onClose={() => {
          setEditingFeed(null);
          setShowAddModal(false);
        }}
        maxWidth="md"
        footer={
          <>
            <button onClick={() => { setEditingFeed(null); setShowAddModal(false); }} className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer">Cancel</button>
            <button onClick={handleSaveFeed} className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer">{editingFeed ? 'Update Feed Record' : 'Save Feed Record'}</button>
          </>
        }
      >
        <div
          className="space-y-4 text-xs"
          onKeyDown={e => {
            if (e.key === 'Enter' && (e.target as HTMLElement)?.tagName === 'INPUT') {
              e.preventDefault();
              handleSaveFeed();
            }
          }}
        >
          {/* Date + Group */}
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Date *</label>
              <input type="date" value={feedForm.date}
                onChange={e => setFeedForm({ ...feedForm, date: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Cow Group *</label>
              <select value={feedForm.group}
                onChange={e => setFeedForm({ ...feedForm, group: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none">
                {groups.map(g => <option key={g} value={g}>{g} Group</option>)}
              </select>
              <div className="mt-1 flex items-center gap-1 text-[10px] text-[#124B38] font-bold">
                <Users className="w-3 h-3 text-[#16A36A]" />
                {cowCountInGroup > 0
                  ? `${cowCountInGroup} active animals currently in "${feedForm.group}" group`
                  : `No active animals in "${feedForm.group}" group`}
              </div>
            </div>
          </div>

          {/* Feed Type — dropdown from inventory + manual option */}
          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Feed Type *</label>
            {inventoryItems.length > 0 ? (
              <select
                value={feedForm.feedType}
                onChange={e => {
                  const selected = inventoryItems.find(i => i.name === e.target.value);
                  const perKg = selected?.unitCost
                    ? selected.unit?.toUpperCase() === 'MAUND'
                      ? Number((selected.unitCost / 40).toFixed(2))
                      : Number(selected.unitCost)
                    : null;
                  setFeedForm(prev => ({
                    ...prev,
                    feedType: e.target.value,
                    pricePerKg: perKg != null ? String(perKg) : prev.pricePerKg,
                  }));
                }}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              >
                <option value="">-- Select Feed Item from Inventory --</option>
                {inventoryItems.map(i => (
                  <option key={i.id} value={i.name}>
                    {i.name} (Live Stock: {i.currentStock} {i.unit})
                  </option>
                ))}
                <option value="__manual__">+ Custom / Enter Manually</option>
              </select>
            ) : (
              <input type="text" placeholder="e.g. Silage, Wanda, Green Fodder"
                value={feedForm.feedType}
                onChange={e => setFeedForm({ ...feedForm, feedType: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none" />
            )}
            {feedForm.feedType === '__manual__' && (
              <input type="text" placeholder="Type custom feed name..."
                onChange={e => setFeedForm({ ...feedForm, feedType: e.target.value })}
                className="mt-2 w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none" autoFocus />
            )}

            {/* Inventory match status */}
            {feedForm.feedType && feedForm.feedType !== '__manual__' && (
              matchedInventoryItem ? (
                <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-[#124B38] font-bold">
                  <CheckCircle className="w-3 h-3 text-[#16A36A]" />
                  <span>Inventory Match: <b>{matchedInventoryItem.currentStock} {matchedInventoryItem.unit}</b> available. Will auto-deduct upon saving.</span>
                </div>
              ) : (
                <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-[#E9A23B] font-bold">
                  <AlertTriangle className="w-3 h-3 text-[#E9A23B]" />
                  <span>Manual item. Stock will NOT be deducted from Inventory.</span>
                </div>
              )
            )}
          </div>

          {/* Quantity + Price */}
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Total Quantity (Maund) *</label>
              <input type="number" step="0.1" min="0" placeholder="e.g. 15"
                value={feedForm.maund}
                onChange={e => setFeedForm({ ...feedForm, maund: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-sm font-black text-[#124B38] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">
                Price per KG (₨)
                {matchedInventoryItem?.unitCost && (
                  <span className="ml-1 text-[10px] font-normal text-[#16A36A]">
                    {matchedInventoryItem.unit?.toUpperCase() === 'MAUND'
                      ? `← ₨${matchedInventoryItem.unitCost}/Maund (40kg) ÷ 40`
                      : '← auto from WAC'}
                  </span>
                )}
              </label>
              <input type="number" step="0.01" min="0" placeholder="e.g. 18.5"
                value={feedForm.pricePerKg}
                onChange={e => setFeedForm({ ...feedForm, pricePerKg: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-sm font-black text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none" />
            </div>
          </div>

          {/* Live Calculation card */}
          <div className="p-3.5 bg-[#F1FAF5] rounded-[18px] border border-[#DDF5E9] space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[#124B38] font-bold text-[11px] uppercase tracking-wider block">Total Batch Feed</span>
                <span className="text-base font-black text-[#202923]">
                  {feedForm.maund || 0} Maund <span className="text-xs font-bold text-[#77827B]">({calculatedKg.toFixed(1)} KG)</span>
                </span>
              </div>
              <div className="text-right">
                <span className="text-[#124B38] font-bold text-[11px] uppercase tracking-wider block">Total Cost</span>
                <span className="text-base font-black text-[#124B38]">
                  ₨ {calculatedCost.toLocaleString()}
                </span>
              </div>
            </div>

            {cowCountInGroup > 0 && feedForm.maund && parseFloat(feedForm.maund) > 0 && (
              <div className="pt-2 border-t border-[#DDF5E9] flex items-center justify-between bg-white rounded-xl px-3 py-2 border border-[#E7ECE8]">
                <div>
                  <span className="text-[#124B38] font-black block text-[10px] uppercase tracking-wider">Per Animal Daily Share</span>
                  <span className="text-sm font-black text-[#202923]">{perCowMaund.toFixed(2)} Maund</span>
                  <span className="text-[10px] text-[#77827B] ml-1">({perCowKg.toFixed(1)} KG)</span>
                </div>
                <div className="text-right">
                  <span className="text-[#124B38] font-black block text-[10px] uppercase tracking-wider">Rozana Khercha</span>
                  <span className="text-sm font-black text-[#124B38]">₨ {perCowCost.toFixed(0)}</span>
                </div>
              </div>
            )}

            {/* Stock availability warning */}
            {matchedInventoryItem && calculatedKg > matchedInventoryItem.currentStock && (
              <div className="flex items-center gap-1.5 text-[11px] text-[#DC5362] bg-[#FDF2F2] border border-[#DC5362]/30 rounded-xl px-2.5 py-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  <b>Stock Alert:</b> Consuming {calculatedKg.toFixed(1)} KG but only {matchedInventoryItem.currentStock} {matchedInventoryItem.unit} recorded in stock.
                </span>
              </div>
            )}
          </div>

          {/* Supplier + Notes */}
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Supplier / Batch</label>
              <input type="text" placeholder="e.g. Al-Madina Feed Mills"
                value={feedForm.supplier}
                onChange={e => setFeedForm({ ...feedForm, supplier: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Notes</label>
              <input type="text" placeholder="Optional notes..."
                value={feedForm.notes}
                onChange={e => setFeedForm({ ...feedForm, notes: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none" />
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title={confirmDelete?.title || 'Delete Feed Entry'}
        message={confirmDelete?.message || 'Are you sure?'}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (confirmDelete) {
            await confirmDelete.onConfirm();
            setConfirmDelete(null);
          }
        }}
      />
    </div>
  );
};
