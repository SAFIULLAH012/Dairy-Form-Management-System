import React, { useEffect, useState } from 'react';
import { api } from '../api/api.ts';
import { Modal } from '../components/Modal.tsx';
import {
  Package,
  Plus,
  History,
  AlertTriangle,
  Pencil,
  Trash2,
  DollarSign,
  TrendingDown,
  Layers,
  Archive,
  ArrowUpDown,
  Search,
} from 'lucide-react';

interface InventoryPageProps {
  autoOpenNonce?: number;
}

const CATEGORIES = ['FEED', 'MEDICINE', 'VACCINE', 'SUPPLY', 'OTHER'] as const;
const UNITS = ['KG', 'MAUND', 'VIAL', 'LITRE', 'DOSE', 'ITEM'] as const;

export const InventoryPage: React.FC<InventoryPageProps> = ({ autoOpenNonce }) => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // History modal
  const [selectedItemHistory, setSelectedItemHistory] = useState<any | null>(null);
  const [historyRows, setHistoryRows] = useState<any[]>([]);

  // Add Item Form
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [itemForm, setItemForm] = useState({
    name: '',
    category: 'FEED' as typeof CATEGORIES[number],
    unit: 'KG' as typeof UNITS[number],
    minStockThreshold: '100',
    initialStock: '',
    unitCost: '',
  });

  // Edit Item Form
  const [showEditItemModal, setShowEditItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    category: 'FEED' as typeof CATEGORIES[number],
    unit: 'KG' as typeof UNITS[number],
    minStockThreshold: '',
  });

  // Movement Form
  const [showTransactionModal, setShowTransactionModal] = useState(false);
  const [txForm, setTxForm] = useState({
    itemId: '',
    date: new Date().toISOString().slice(0, 10),
    type: 'STOCK_IN' as 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT' | 'WASTAGE',
    quantity: '',
    unitCost: '',
    reference: '',
    notes: '',
  });

  // Delete confirmations
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await api.getInventoryItems();
      setItems(data);
      if (data.length > 0 && !txForm.itemId) {
        setTxForm(prev => ({ ...prev, itemId: data[0].id }));
      }
    } catch (err) {
      console.error('Error loading inventory:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (autoOpenNonce) {
      setShowTransactionModal(true);
    }
  }, [autoOpenNonce]);

  // --- Computed WAC preview for STOCK_IN ---
  const selectedItem = items.find(i => i.id === txForm.itemId);
  const inQty = parseFloat(txForm.quantity) || 0;
  const inUnitCost = parseFloat(txForm.unitCost) || 0;
  const currStock = selectedItem?.currentStock ?? 0;
  const currUnitCost = selectedItem?.unitCost ?? 0;
  const currTotalValue = currStock * currUnitCost;
  const inTotalValue = inQty * inUnitCost;
  const newStock = currStock + inQty;
  const newWAC = newStock > 0 ? (currTotalValue + inTotalValue) / newStock : 0;

  // --- Add item initial cost preview ---
  const initStock = parseFloat(itemForm.initialStock) || 0;
  const initUnitCost = parseFloat(itemForm.unitCost) || 0;
  const initTotalValue = initStock * initUnitCost;

  // ---- Handlers ----
  const handleSaveMovement = async () => {
    if (!txForm.quantity || parseFloat(txForm.quantity) <= 0) {
      alert('Quantity must be greater than zero.');
      return;
    }
    try {
      await api.recordStockMovement({
        itemId: txForm.itemId,
        date: txForm.date,
        type: txForm.type,
        quantity: parseFloat(txForm.quantity),
        unitCost: txForm.unitCost ? parseFloat(txForm.unitCost) : undefined,
        reference: txForm.reference,
        notes: txForm.notes,
      });
      setShowTransactionModal(false);
      setTxForm(prev => ({ ...prev, quantity: '', unitCost: '', reference: '', notes: '' }));
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error recording inventory movement');
    }
  };

  const handleSaveItem = async () => {
    const trimmedName = itemForm.name.trim();
    if (!trimmedName) {
      alert('Please enter an item name.');
      return;
    }
    const threshold = parseFloat(itemForm.minStockThreshold || '0');
    if (isNaN(threshold) || threshold < 0) {
      alert('Threshold must be 0 or greater.');
      return;
    }
    const initialStockQty = parseFloat(itemForm.initialStock) || 0;
    const unitCostVal = parseFloat(itemForm.unitCost) || 0;
    const totalVal = initialStockQty * unitCostVal;

    try {
      await api.createInventoryItem({
        id: `INV_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        name: trimmedName,
        category: itemForm.category,
        unit: itemForm.unit,
        minStockThreshold: threshold,
        currentStock: initialStockQty,
        avgDailyConsumption: 0,
        unitCost: unitCostVal,
        totalValue: totalVal,
        updatedAt: new Date().toISOString(),
      });
      setShowAddItemModal(false);
      setItemForm({ name: '', category: 'FEED', unit: 'KG', minStockThreshold: '100', initialStock: '', unitCost: '' });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error creating inventory item');
    }
  };

  const handleOpenEdit = (item: any) => {
    setEditingItem(item);
    setEditForm({
      name: item.name,
      category: item.category,
      unit: item.unit,
      minStockThreshold: String(item.minStockThreshold ?? ''),
    });
    setShowEditItemModal(true);
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    const trimmedName = editForm.name.trim();
    if (!trimmedName) {
      alert('Please enter an item name.');
      return;
    }
    const threshold = parseFloat(editForm.minStockThreshold || '0');
    try {
      await (api as any).updateInventoryItem(editingItem.id, {
        name: trimmedName,
        category: editForm.category,
        unit: editForm.unit,
        minStockThreshold: isNaN(threshold) ? 0 : threshold,
        updatedAt: new Date().toISOString(),
      });
      setShowEditItemModal(false);
      setEditingItem(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error updating item');
    }
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await (api as any).deleteInventoryItem(id);
      setDeletingItemId(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error deleting item');
    }
  };

  const handleDeleteCategory = async (category: string) => {
    try {
      await (api as any).deleteInventoryCategory(category);
      setDeletingCategory(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Error deleting category');
    }
  };

  const handleViewHistory = async (item: any) => {
    setSelectedItemHistory(item);
    try {
      const rows = await api.getInventoryTransactions(item.id);
      setHistoryRows(rows);
    } catch (err) {
      console.error(err);
      setHistoryRows([]);
    }
  };

  // Filter and search
  const filteredByCategory =
    filterCategory === 'ALL' ? items : items.filter(i => i.category === filterCategory);

  const displayedItems = filteredByCategory.filter(i =>
    searchTerm.trim() ? i.name.toLowerCase().includes(searchTerm.toLowerCase()) : true
  );

  const categories = Array.from(new Set(items.map((i: any) => i.category)));

  // Analytics Metrics (Reference A)
  const totalInventoryValue = items.reduce((sum, i) => sum + (Number(i.totalValue) || 0), 0);
  const lowStockCount = items.filter(i => i.isLowStock).length;
  const feedItemsCount = items.filter(i => i.category === 'FEED').length;
  const medicineItemsCount = items.filter(i => i.category === 'MEDICINE' || i.category === 'VACCINE').length;

  return (
    <div className="min-h-full lg:h-full flex flex-col space-y-3.5 animate-in fade-in duration-150 overflow-y-auto overflow-x-hidden lg:overflow-hidden">
      {/* Top action toolbar */}
      <div className="bg-white rounded-[18px] p-3.5 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-black text-[#202923]">
            <Package className="w-4 h-4 text-[#124B38]" />
            <span className="tracking-tight">Supplies & Feed Inventory</span>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#77827B]" />
            <input
              type="text"
              placeholder="Search items..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="text-xs pl-8 pr-3 py-1.5 bg-[#F5F7F6] border border-[#E7ECE8] rounded-xl text-[#202923] placeholder-[#77827B] focus:border-[#124B38] focus:bg-white outline-none transition-all w-44"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowAddItemModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#202923] bg-[#F5F7F6] hover:bg-[#E7ECE8] border border-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#124B38]" />
            <span>Add New Item</span>
          </button>
          <button
            onClick={() => {
              setTxForm({
                itemId: items[0]?.id || '',
                date: new Date().toISOString().slice(0, 10),
                type: 'STOCK_IN',
                quantity: '',
                unitCost: '',
                reference: '',
                notes: '',
              });
              setShowTransactionModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <ArrowUpDown className="w-4 h-4 text-[#DDF5E9]" />
            <span>Record Movement</span>
          </button>
        </div>
      </div>

      {/* Analytics KPI Cards (Reference A) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Total Stock Valuation</span>
            <span className="text-xl font-black text-[#124B38] tracking-tight">₨ {totalInventoryValue.toLocaleString('en-PK', { maximumFractionDigits: 0 })}</span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#DDF5E9] flex items-center justify-center text-[#124B38] shrink-0">
            <DollarSign className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Total Unique Items</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{items.length} <span className="text-xs font-bold text-[#77827B]">SKUs</span></span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F1FAF5] flex items-center justify-center text-[#1A7254] shrink-0">
            <Archive className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Low Stock Alerts</span>
            <span className={`text-xl font-black tracking-tight ${lowStockCount > 0 ? 'text-[#DC5362]' : 'text-[#16A36A]'}`}>{lowStockCount} <span className="text-xs font-bold text-[#77827B]">items</span></span>
          </div>
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${lowStockCount > 0 ? 'bg-[#FDF2F2] text-[#DC5362]' : 'bg-[#DDF5E9] text-[#124B38]'}`}>
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-[18px] p-3 border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] block">Ration & Health SKUs</span>
            <span className="text-xl font-black text-[#202923] tracking-tight">{feedItemsCount} <span className="text-xs font-semibold text-[#77827B]">Feed</span> / {medicineItemsCount} <span className="text-xs font-semibold text-[#77827B]">Meds</span></span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F0F5FF] flex items-center justify-center text-[#4686D9] shrink-0">
            <Layers className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Category Filter Pills (Reference A) */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap gap-1.5 items-center">
          {['ALL', ...CATEGORIES].map(cat => {
            const count = cat === 'ALL' ? items.length : items.filter(i => i.category === cat).length;
            const isActive = filterCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setFilterCategory(cat)}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[#124B38] text-white border-[#124B38] shadow-2xs'
                    : 'bg-white text-[#77827B] border-[#E7ECE8] hover:text-[#202923] hover:bg-[#F5F7F6]'
                }`}
              >
                <span>{cat === 'ALL' ? 'All Inventory' : cat}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  isActive ? 'bg-[#DDF5E9] text-[#124B38]' : 'bg-[#F5F7F6] text-[#77827B]'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {filterCategory !== 'ALL' && categories.includes(filterCategory) && (
          <button
            onClick={() => setDeletingCategory(filterCategory)}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-[#DC5362] border border-[#DC5362]/30 bg-[#FDF2F2] hover:bg-[#DC5362]/10 rounded-xl cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete "{filterCategory}" Category</span>
          </button>
        )}
      </div>

      {/* Items Table (Reference A Clean Grid) */}
      <div className="flex-1 min-h-0 bg-white rounded-[20px] border border-[#E7ECE8] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col overflow-hidden">
        <div className="overflow-x-auto flex-1 overflow-y-auto">
          <table className="w-full text-left text-xs text-[#202923]">
            <thead className="bg-[#F5F7F6] text-[10px] font-extrabold uppercase tracking-wider text-[#77827B] border-b border-[#E7ECE8] sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="px-4 py-2.5">Item Name</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Current Stock</th>
                <th className="px-4 py-2.5">Unit Cost (WAC)</th>
                <th className="px-4 py-2.5">Total Value</th>
                <th className="px-4 py-2.5">Est. Runway</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE8]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[#77827B]">
                    Loading inventory records...
                  </td>
                </tr>
              ) : displayedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[#77827B]">
                    No inventory items found matching current filters.
                  </td>
                </tr>
              ) : (
                displayedItems.map(item => (
                  <tr key={item.id} className="hover:bg-[#F1FAF5]/40 transition-colors">
                    <td className="px-4 py-2.5 font-bold text-[#202923] text-xs">{item.name}</td>
                    <td className="px-4 py-2.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F5F7F6] border border-[#E7ECE8] text-[#77827B]">
                        {item.category}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-black text-[#202923]">
                      {item.currentStock} <span className="text-[10px] font-bold text-[#77827B]">{item.unit}</span>
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#202923]">
                      {item.unitCost != null && item.unitCost > 0
                        ? `₨ ${Number(item.unitCost).toFixed(2)}`
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-black text-[#124B38]">
                      {item.totalValue != null && item.totalValue > 0
                        ? `₨ ${Number(item.totalValue).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#77827B]">
                      {item.daysRemaining != null ? `~${item.daysRemaining} days` : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      {item.isLowStock ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FDF2F2] border border-[#DC5362]/30 text-[#DC5362]">
                          <AlertTriangle className="w-3 h-3 text-[#DC5362]" />
                          LOW STOCK
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DDF5E9] border border-[#16A36A]/20 text-[#124B38]">
                          ADEQUATE
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleViewHistory(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#77827B] hover:text-[#124B38] bg-[#F5F7F6] hover:bg-[#DDF5E9]/50 border border-[#E7ECE8] rounded-lg transition-colors cursor-pointer"
                          title="View movement history"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>Audit</span>
                        </button>
                        <button
                          onClick={() => handleOpenEdit(item)}
                          className="p-1.5 text-[#4686D9] hover:bg-[#F0F5FF] rounded-lg transition-colors cursor-pointer"
                          title="Edit item parameters"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletingItemId(item.id)}
                          className="p-1.5 text-[#DC5362] hover:bg-[#FDF2F2] rounded-lg transition-colors cursor-pointer"
                          title="Delete item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Movement Modal (Reference B) */}
      <Modal
        title="Record Stock Movement"
        subtitle="Log incoming stock purchases, consumption, or batch wastage adjustments"
        isOpen={showTransactionModal}
        onClose={() => setShowTransactionModal(false)}
        maxWidth="md"
        footer={
          <>
            <button
              onClick={() => setShowTransactionModal(false)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveMovement}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Save Movement
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Inventory Item *</label>
            <select
              value={txForm.itemId}
              onChange={e => setTxForm({ ...txForm, itemId: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            >
              {items.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.currentStock} {item.unit} available)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Date *</label>
              <input
                type="date"
                value={txForm.date}
                onChange={e => setTxForm({ ...txForm, date: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Movement Type *</label>
              <select
                value={txForm.type}
                onChange={e => setTxForm({ ...txForm, type: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              >
                <option value="STOCK_IN">Stock In (Purchase / Intake)</option>
                <option value="STOCK_OUT">Stock Out (Direct Consumption)</option>
                <option value="ADJUSTMENT">Stock Adjustment (Physical Audit)</option>
                <option value="WASTAGE">Wastage / Spoilage</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Quantity *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 50"
                value={txForm.quantity}
                onChange={e => setTxForm({ ...txForm, quantity: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-sm font-black text-[#124B38] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">
                {txForm.type === 'STOCK_IN'
                  ? `Purchase Unit Price (₨ / ${selectedItem?.unit === 'MAUND' ? 'Maund · 40 KG' : selectedItem?.unit || 'Unit'}) *`
                  : `Unit Cost (₨ / ${selectedItem?.unit === 'MAUND' ? 'Maund · 40 KG' : selectedItem?.unit || 'Unit'})`}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={txForm.unitCost}
                onChange={e => setTxForm({ ...txForm, unitCost: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-sm font-black text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
          </div>

          {/* STOCK_IN WAC preview */}
          {txForm.type === 'STOCK_IN' && inQty > 0 && inUnitCost > 0 && (
            <div className="p-3.5 bg-[#F1FAF5] border border-[#DDF5E9] rounded-[16px] space-y-2">
              <div className="font-extrabold text-[#124B38] text-[11px] uppercase tracking-wider">
                Weighted Average Cost (WAC) Impact
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
                <div className="bg-white rounded-xl p-2.5 border border-[#E7ECE8]">
                  <div className="text-[10px] text-[#77827B] font-bold">Incoming Value</div>
                  <div className="font-black text-[#202923]">₨ {inTotalValue.toFixed(2)}</div>
                  <div className="text-[9px] text-[#77827B]">{inQty} × ₨ {inUnitCost}</div>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-[#E7ECE8]">
                  <div className="text-[10px] text-[#77827B] font-bold">New Balance</div>
                  <div className="font-black text-[#202923]">{newStock.toFixed(2)}</div>
                  <div className="text-[9px] text-[#77827B]">{currStock} + {inQty}</div>
                </div>
                <div className="bg-[#DDF5E9] rounded-xl p-2.5 border border-[#16A36A]/20">
                  <div className="text-[10px] text-[#124B38] font-bold">Updated WAC</div>
                  <div className="font-black text-[#124B38]">₨ {newWAC.toFixed(2)}</div>
                  <div className="text-[9px] text-[#16A36A]">per {selectedItem?.unit || 'unit'}</div>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Reference / Invoice #</label>
            <input
              type="text"
              placeholder="e.g. PO-8831, Bill #124"
              value={txForm.reference}
              onChange={e => setTxForm({ ...txForm, reference: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Notes</label>
            <textarea
              rows={2}
              placeholder="Any details on quality, supplier, delivery notes..."
              value={txForm.notes}
              onChange={e => setTxForm({ ...txForm, notes: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none resize-none"
            />
          </div>
        </div>
      </Modal>

      {/* Item History Modal */}
      <Modal
        title={`Audit Trail: ${selectedItemHistory?.name || ''}`}
        subtitle="Complete ledger of stock arrivals, farm consumption and adjustments"
        isOpen={Boolean(selectedItemHistory)}
        onClose={() => setSelectedItemHistory(null)}
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between p-3.5 bg-[#F5F7F6] rounded-[16px] border border-[#E7ECE8]">
            <span>
              Current Stock: <b className="text-[#202923] font-black text-sm">{selectedItemHistory?.currentStock} {selectedItemHistory?.unit}</b>
            </span>
            <span className="text-[#77827B] font-semibold">
              WAC: ₨ {selectedItemHistory?.unitCost?.toFixed(2) ?? '—'}
            </span>
            <span className="text-[#124B38] font-bold">
              Total Value: ₨ {selectedItemHistory?.totalValue != null
                ? Number(selectedItemHistory.totalValue).toLocaleString('en-PK', { minimumFractionDigits: 2 })
                : '—'}
            </span>
          </div>

          <div className="max-h-72 overflow-y-auto border border-[#E7ECE8] rounded-[16px] overflow-hidden">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-[#F5F7F6] text-[#77827B] font-bold uppercase tracking-wider sticky top-0 border-b border-[#E7ECE8]">
                <tr>
                  <th className="px-3.5 py-2">Date</th>
                  <th className="px-3.5 py-2">Type</th>
                  <th className="px-3.5 py-2">Quantity</th>
                  <th className="px-3.5 py-2">Unit Cost</th>
                  <th className="px-3.5 py-2">Total Value</th>
                  <th className="px-3.5 py-2">Notes / Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7ECE8]">
                {historyRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-[#77827B]">
                      No stock transactions recorded for this item.
                    </td>
                  </tr>
                ) : (
                  historyRows.map(row => (
                    <tr key={row.id} className="hover:bg-[#F1FAF5]/40">
                      <td className="px-3.5 py-2 font-bold text-[#202923]">{row.date}</td>
                      <td className="px-3.5 py-2">
                        <span
                          className={`font-black ${
                            row.signedQuantity > 0 ? 'text-[#124B38]' : 'text-[#DC5362]'
                          }`}
                        >
                          {row.type}
                        </span>
                      </td>
                      <td className="px-3.5 py-2 font-mono font-bold text-[#202923]">
                        {row.signedQuantity > 0 ? `+${row.quantity}` : `-${row.quantity}`} {row.unit}
                      </td>
                      <td className="px-3.5 py-2 font-semibold">₨ {row.unitCost}</td>
                      <td className="px-3.5 py-2 font-black text-[#124B38]">₨ {row.totalValue?.toLocaleString()}</td>
                      <td className="px-3.5 py-2 text-[#77827B]">{row.notes || row.reference || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      {/* Add Item Modal (Reference B) */}
      <Modal
        title="Add New Inventory Item"
        subtitle="Create an SKU record for feeds, veterinary medicines or farm supplies"
        isOpen={showAddItemModal}
        onClose={() => setShowAddItemModal(false)}
        maxWidth="md"
        footer={
          <>
            <button
              onClick={() => setShowAddItemModal(false)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveItem}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Save Item
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Item Name *</label>
            <input
              type="text"
              placeholder="e.g. Silage, Wanda 13%, Mastitis Cream"
              value={itemForm.name}
              onChange={e => setItemForm({ ...itemForm, name: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Category *</label>
              <select
                value={itemForm.category}
                onChange={e => setItemForm({ ...itemForm, category: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              >
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Measurement Unit *</label>
              <select
                value={itemForm.unit}
                onChange={e => setItemForm({ ...itemForm, unit: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              >
                {UNITS.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Min Stock Alert Threshold</label>
            <input
              type="number"
              min="0"
              value={itemForm.minStockThreshold}
              onChange={e => setItemForm({ ...itemForm, minStockThreshold: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            />
            <span className="text-[10px] text-[#77827B] mt-1 block">
              Automated notifications will trigger whenever balance drops below this level.
            </span>
          </div>

          {/* Initial stock & cost */}
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Opening Stock Quantity</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 100"
                value={itemForm.initialStock}
                onChange={e => setItemForm({ ...itemForm, initialStock: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-sm font-black text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">
                Initial Unit Price (₨ / {itemForm.unit === 'MAUND' ? 'Maund · 40 KG' : itemForm.unit})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 25"
                value={itemForm.unitCost}
                onChange={e => setItemForm({ ...itemForm, unitCost: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-sm font-black text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              />
            </div>
          </div>
          {initStock > 0 && initUnitCost > 0 && (
            <div className="flex items-center justify-between p-3.5 bg-[#F1FAF5] border border-[#DDF5E9] rounded-[16px]">
              <div>
                <span className="text-[#124B38] font-bold text-[11px] uppercase tracking-wider block">
                  Opening Valuation
                </span>
                <span className="font-black text-[#124B38] text-base">
                  ₨ {initTotalValue.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#77827B]">
                {initStock} × ₨ {initUnitCost}
              </span>
            </div>
          )}
        </div>
      </Modal>

      {/* Edit Item Modal */}
      <Modal
        title={`Edit Item: ${editingItem?.name || ''}`}
        subtitle="Update item classification and minimum reorder alert threshold"
        isOpen={showEditItemModal}
        onClose={() => setShowEditItemModal(false)}
        maxWidth="md"
        footer={
          <>
            <button
              onClick={() => setShowEditItemModal(false)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveEdit}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Save Changes
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Item Name *</label>
            <input
              type="text"
              value={editForm.name}
              onChange={e => setEditForm({ ...editForm, name: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Category</label>
              <select
                value={editForm.category}
                onChange={e => setEditForm({ ...editForm, category: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              >
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#202923] mb-1.5">Unit</label>
              <select
                value={editForm.unit}
                onChange={e => setEditForm({ ...editForm, unit: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-semibold text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
              >
                {UNITS.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#202923] mb-1.5">Min Stock Threshold</label>
            <input
              type="number"
              min="0"
              value={editForm.minStockThreshold}
              onChange={e => setEditForm({ ...editForm, minStockThreshold: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E7ECE8] rounded-[14px] text-xs font-medium text-[#202923] focus:border-[#124B38] focus:ring-1 focus:ring-[#124B38] outline-none"
            />
          </div>
          <p className="text-[10px] text-[#77827B]">
            Note: Live stock balance and unit cost are maintained strictly through stock movements.
          </p>
        </div>
      </Modal>

      {/* Delete Item Confirm Modal */}
      <Modal
        title="Delete Inventory Item"
        subtitle="Permanent deletion confirmation"
        isOpen={Boolean(deletingItemId)}
        onClose={() => setDeletingItemId(null)}
        footer={
          <>
            <button
              onClick={() => setDeletingItemId(null)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={() => deletingItemId && handleDeleteItem(deletingItemId)}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#DC5362] hover:bg-[#be3e4d] rounded-xl shadow-xs cursor-pointer"
            >
              Yes, Delete Item
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="flex items-start gap-3 p-3.5 bg-[#FDF2F2] border border-[#DC5362]/30 rounded-[16px]">
            <AlertTriangle className="w-4 h-4 text-[#DC5362] mt-0.5 shrink-0" />
            <div>
              <div className="font-extrabold text-[#DC5362]">This will permanently delete the item and all associated movement ledger entries.</div>
              <div className="text-[#DC5362]/80 mt-1">This operation cannot be reversed.</div>
            </div>
          </div>
          <p className="text-[#202923] font-semibold">
            Target Item: <strong>{items.find(i => i.id === deletingItemId)?.name}</strong>
          </p>
        </div>
      </Modal>

      {/* Delete Category Confirm Modal */}
      <Modal
        title="Delete Entire Category"
        subtitle="Bulk deletion confirmation"
        isOpen={Boolean(deletingCategory)}
        onClose={() => setDeletingCategory(null)}
        footer={
          <>
            <button
              onClick={() => setDeletingCategory(null)}
              className="px-4 py-2.5 text-xs font-bold text-[#77827B] hover:text-[#202923] hover:bg-[#E7ECE8] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={() => deletingCategory && handleDeleteCategory(deletingCategory)}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#DC5362] hover:bg-[#be3e4d] rounded-xl shadow-xs cursor-pointer"
            >
              Yes, Delete Category
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="flex items-start gap-3 p-3.5 bg-[#FDF2F2] border border-[#DC5362]/30 rounded-[16px]">
            <AlertTriangle className="w-4 h-4 text-[#DC5362] mt-0.5 shrink-0" />
            <div>
              <div className="font-extrabold text-[#DC5362]">
                This will permanently delete ALL items in the &ldquo;{deletingCategory}&rdquo; category along with their complete history.
              </div>
              <div className="text-[#DC5362]/80 mt-1">This action cannot be undone.</div>
            </div>
          </div>
          <p className="text-[#202923]">
            Affected items:{' '}
            <strong>{items.filter(i => i.category === deletingCategory).map(i => i.name).join(', ')}</strong>
          </p>
        </div>
      </Modal>
    </div>
  );
};
