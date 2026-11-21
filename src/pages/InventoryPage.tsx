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

  const displayedItems =
    filterCategory === 'ALL' ? items : items.filter(i => i.category === filterCategory);

  const categories = Array.from(new Set(items.map((i: any) => i.category)));

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Top action toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold text-stone-700">
          <Package className="w-4 h-4 text-emerald-700" />
          <span>Farm Supplies &amp; Feed Stock</span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowAddItemModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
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
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Stock Movement</span>
          </button>
        </div>
      </div>

      {/* Category filter row */}
      <div className="flex flex-wrap gap-2 items-center">
        {['ALL', ...CATEGORIES].map(cat => (
          <button
            key={cat}
            onClick={() => setFilterCategory(cat)}
            className={`px-3 py-1 text-[11px] font-bold rounded-full border transition-colors cursor-pointer ${
              filterCategory === cat
                ? 'bg-[#16734b] text-white border-[#16734b]'
                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
            }`}
          >
            {cat}
          </button>
        ))}
        {/* Delete category button */}
        {filterCategory !== 'ALL' && categories.includes(filterCategory) && (
          <button
            onClick={() => setDeletingCategory(filterCategory)}
            className="ml-auto inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold text-rose-600 border border-rose-200 bg-rose-50 hover:bg-rose-100 rounded-full cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            Delete &ldquo;{filterCategory}&rdquo; Category &amp; All Items
          </button>
        )}
      </div>

      {/* Items Table */}
      <div className="bg-white rounded-xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-stone-700">
            <thead className="bg-stone-50 text-[11px] font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200">
              <tr>
                <th className="p-3">Item Name</th>
                <th className="p-3">Category</th>
                <th className="p-3">Current Stock</th>
                <th className="p-3">Unit Cost (WAC)</th>
                <th className="p-3">Total Value</th>
                <th className="p-3">Est. Days Left</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-stone-400">
                    Loading...
                  </td>
                </tr>
              ) : displayedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-stone-400">
                    No inventory items found.
                  </td>
                </tr>
              ) : (
                displayedItems.map(item => (
                  <tr key={item.id} className="hover:bg-stone-50/70">
                    <td className="p-3 font-bold text-stone-900">{item.name}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 text-stone-700">
                        {item.category}
                      </span>
                    </td>
                    <td className="p-3 font-extrabold text-stone-900 text-sm">
                      {item.currentStock} {item.unit}
                    </td>
                    <td className="p-3 font-semibold text-stone-700">
                      {item.unitCost != null && item.unitCost > 0
                        ? `Rs. ${Number(item.unitCost).toFixed(2)}`
                        : '—'}
                    </td>
                    <td className="p-3 font-semibold text-stone-700">
                      {item.totalValue != null && item.totalValue > 0
                        ? `Rs. ${Number(item.totalValue).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        : '—'}
                    </td>
                    <td className="p-3 font-medium text-stone-600">
                      {item.daysRemaining != null ? `~${item.daysRemaining} days` : '—'}
                    </td>
                    <td className="p-3">
                      {item.isLowStock ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                          <AlertTriangle className="w-3 h-3 text-rose-600" />
                          LOW STOCK
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          ADEQUATE
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleViewHistory(item)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded cursor-pointer"
                          title="View movement history"
                        >
                          <History className="w-3.5 h-3.5" />
                          Log
                        </button>
                        <button
                          onClick={() => handleOpenEdit(item)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 rounded cursor-pointer"
                          title="Edit item"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          onClick={() => setDeletingItemId(item.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 rounded cursor-pointer"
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

      {/* New Movement Modal */}
      <Modal
        title="Record Stock Movement"
        isOpen={showTransactionModal}
        onClose={() => setShowTransactionModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowTransactionModal(false)}
              className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveMovement}
              className="px-4 py-2 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg cursor-pointer"
            >
              Save Movement
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-stone-600 font-semibold mb-1">Item *</label>
            <select
              value={txForm.itemId}
              onChange={e => setTxForm({ ...txForm, itemId: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-200 rounded-lg bg-white"
            >
              {items.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.currentStock} {item.unit} in stock)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Date *</label>
              <input
                type="date"
                value={txForm.date}
                onChange={e => setTxForm({ ...txForm, date: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Movement Type *</label>
              <select
                value={txForm.type}
                onChange={e => setTxForm({ ...txForm, type: e.target.value as any })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg bg-white"
              >
                <option value="STOCK_IN">Stock In (Purchase)</option>
                <option value="STOCK_OUT">Stock Out (Consumption)</option>
                <option value="ADJUSTMENT">Adjustment (Count check)</option>
                <option value="WASTAGE">Wastage / Spoilage</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-700 font-bold mb-1">Quantity *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 50"
                value={txForm.quantity}
                onChange={e => setTxForm({ ...txForm, quantity: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-300 rounded-lg font-bold"
              />
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">
                {txForm.type === 'STOCK_IN' ? 'Price Per Unit (Rs.) *' : 'Unit Cost (Rs.)'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="0"
                value={txForm.unitCost}
                onChange={e => setTxForm({ ...txForm, unitCost: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
              />
            </div>
          </div>

          {/* STOCK_IN WAC preview */}
          {txForm.type === 'STOCK_IN' && inQty > 0 && inUnitCost > 0 && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg space-y-1">
              <div className="font-bold text-emerald-900 text-[11px] uppercase tracking-wide">
                Weighted Average Cost Preview
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white rounded p-2 border border-emerald-100">
                  <div className="text-[10px] text-stone-500">Incoming Value</div>
                  <div className="font-extrabold text-stone-900">Rs. {inTotalValue.toFixed(2)}</div>
                  <div className="text-[10px] text-stone-400">
                    {inQty} × Rs. {inUnitCost}
                  </div>
                </div>
                <div className="bg-white rounded p-2 border border-emerald-100">
                  <div className="text-[10px] text-stone-500">New Total Stock</div>
                  <div className="font-extrabold text-stone-900">{newStock.toFixed(2)}</div>
                  <div className="text-[10px] text-stone-400">
                    {currStock} + {inQty}
                  </div>
                </div>
                <div className="bg-emerald-100 rounded p-2 border border-emerald-200">
                  <div className="text-[10px] text-emerald-700">New WAC / Unit</div>
                  <div className="font-extrabold text-emerald-900">Rs. {newWAC.toFixed(4)}</div>
                  <div className="text-[10px] text-emerald-600">
                    Rs. {(currTotalValue + inTotalValue).toFixed(2)} ÷ {newStock.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-stone-600 font-semibold mb-1">Reference / Invoice Number</label>
            <input
              type="text"
              placeholder="e.g. BILL-4412"
              value={txForm.reference}
              onChange={e => setTxForm({ ...txForm, reference: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-stone-600 font-semibold mb-1">Notes</label>
            <textarea
              rows={2}
              value={txForm.notes}
              onChange={e => setTxForm({ ...txForm, notes: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
            />
          </div>
        </div>
      </Modal>

      {/* Item History Modal */}
      <Modal
        title={`Movement History: ${selectedItemHistory?.name || ''}`}
        isOpen={Boolean(selectedItemHistory)}
        onClose={() => setSelectedItemHistory(null)}
        maxWidth="lg"
      >
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between p-3 bg-stone-50 rounded-lg border border-stone-200">
            <span>
              Current Stock:{' '}
              <b className="text-stone-900 text-sm">
                {selectedItemHistory?.currentStock} {selectedItemHistory?.unit}
              </b>
            </span>
            <span className="text-stone-500">
              WAC: Rs. {selectedItemHistory?.unitCost?.toFixed(2) ?? '—'}
            </span>
            <span className="text-stone-500">
              Total Value: Rs.{' '}
              {selectedItemHistory?.totalValue != null
                ? Number(selectedItemHistory.totalValue).toLocaleString('en-PK', { minimumFractionDigits: 2 })
                : '—'}
            </span>
          </div>

          <div className="max-h-72 overflow-y-auto border border-stone-200 rounded-lg">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-stone-50 text-stone-500 sticky top-0">
                <tr>
                  <th className="p-2">Date</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Quantity</th>
                  <th className="p-2">Unit Cost</th>
                  <th className="p-2">Total Value</th>
                  <th className="p-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {historyRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-4 text-center text-stone-400">
                      No stock transactions recorded.
                    </td>
                  </tr>
                ) : (
                  historyRows.map(row => (
                    <tr key={row.id}>
                      <td className="p-2 font-medium">{row.date}</td>
                      <td className="p-2">
                        <span
                          className={`font-bold ${
                            row.signedQuantity > 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {row.type}
                        </span>
                      </td>
                      <td className="p-2 font-mono font-bold">
                        {row.signedQuantity > 0 ? `+${row.quantity}` : `-${row.quantity}`} {row.unit}
                      </td>
                      <td className="p-2">Rs. {row.unitCost}</td>
                      <td className="p-2 font-semibold">Rs. {row.totalValue?.toLocaleString()}</td>
                      <td className="p-2 text-stone-500">{row.notes || row.reference || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      {/* Add Item Modal */}
      <Modal
        title="Add New Inventory Item"
        isOpen={showAddItemModal}
        onClose={() => setShowAddItemModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowAddItemModal(false)}
              className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveItem}
              className="px-4 py-2 text-xs font-bold text-white bg-[#16734b] hover:bg-[#125e3d] rounded-lg cursor-pointer"
            >
              Save Item
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-stone-600 font-semibold mb-1">Item Name *</label>
            <input
              type="text"
              placeholder="e.g. Silage, Wanda 13%"
              value={itemForm.name}
              onChange={e => setItemForm({ ...itemForm, name: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Category *</label>
              <select
                value={itemForm.category}
                onChange={e => setItemForm({ ...itemForm, category: e.target.value as any })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg bg-white"
              >
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Unit *</label>
              <select
                value={itemForm.unit}
                onChange={e => setItemForm({ ...itemForm, unit: e.target.value as any })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg bg-white"
              >
                {UNITS.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-stone-600 font-semibold mb-1">Min Stock Alert Threshold</label>
            <input
              type="number"
              min="0"
              value={itemForm.minStockThreshold}
              onChange={e => setItemForm({ ...itemForm, minStockThreshold: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
            />
            <span className="text-[10px] text-stone-500 mt-1 block">
              You will be alerted when stock falls below this amount.
            </span>
          </div>

          {/* Initial stock & cost */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-700 font-bold mb-1">Opening Stock Quantity</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 100"
                value={itemForm.initialStock}
                onChange={e => setItemForm({ ...itemForm, initialStock: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-stone-700 font-bold mb-1">Price Per Unit (Rs.)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 3"
                value={itemForm.unitCost}
                onChange={e => setItemForm({ ...itemForm, unitCost: e.target.value })}
                className="w-full px-3 py-1.5 border border-stone-300 rounded-lg"
              />
            </div>
          </div>
          {initStock > 0 && initUnitCost > 0 && (
            <div className="flex items-center justify-between p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
              <span className="text-stone-700 font-semibold">
                Opening Total Value:
              </span>
              <span className="font-extrabold text-emerald-900 text-sm">
                Rs. {initTotalValue.toLocaleString('en-PK', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-[10px] text-stone-500">
                {initStock} × Rs. {initUnitCost} = Rs. {initTotalValue.toFixed(2)}
              </span>
            </div>
          )}
        </div>
      </Modal>

      {/* Edit Item Modal */}
      <Modal
        title={`Edit Item: ${editingItem?.name || ''}`}
        isOpen={showEditItemModal}
        onClose={() => setShowEditItemModal(false)}
        footer={
          <>
            <button
              onClick={() => setShowEditItemModal(false)}
              className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveEdit}
              className="px-4 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              Save Changes
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-stone-600 font-semibold mb-1">Item Name *</label>
            <input
              type="text"
              value={editForm.name}
              onChange={e => setEditForm({ ...editForm, name: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Category</label>
              <select
                value={editForm.category}
                onChange={e => setEditForm({ ...editForm, category: e.target.value as any })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg bg-white"
              >
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Unit</label>
              <select
                value={editForm.unit}
                onChange={e => setEditForm({ ...editForm, unit: e.target.value as any })}
                className="w-full px-3 py-1.5 border border-stone-200 rounded-lg bg-white"
              >
                {UNITS.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-stone-600 font-semibold mb-1">Min Stock Threshold</label>
            <input
              type="number"
              min="0"
              value={editForm.minStockThreshold}
              onChange={e => setEditForm({ ...editForm, minStockThreshold: e.target.value })}
              className="w-full px-3 py-1.5 border border-stone-200 rounded-lg"
            />
          </div>
          <p className="text-[10px] text-stone-400">
            Note: Stock quantity and unit cost can only be changed via Stock Movements.
          </p>
        </div>
      </Modal>

      {/* Delete Item Confirm Modal */}
      <Modal
        title="Delete Inventory Item"
        isOpen={Boolean(deletingItemId)}
        onClose={() => setDeletingItemId(null)}
        footer={
          <>
            <button
              onClick={() => setDeletingItemId(null)}
              className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={() => deletingItemId && handleDeleteItem(deletingItemId)}
              className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
            >
              Yes, Delete Item
            </button>
          </>
        }
      >
        <div className="space-y-2 text-xs">
          <div className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-200 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
            <div>
              <div className="font-bold text-rose-800">This will permanently delete the item and all its stock movement history.</div>
              <div className="text-rose-700 mt-1">This action cannot be undone.</div>
            </div>
          </div>
          <p className="text-stone-600">
            Item: <strong>{items.find(i => i.id === deletingItemId)?.name}</strong>
          </p>
        </div>
      </Modal>

      {/* Delete Category Confirm Modal */}
      <Modal
        title="Delete Entire Category"
        isOpen={Boolean(deletingCategory)}
        onClose={() => setDeletingCategory(null)}
        footer={
          <>
            <button
              onClick={() => setDeletingCategory(null)}
              className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={() => deletingCategory && handleDeleteCategory(deletingCategory)}
              className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
            >
              Yes, Delete Entire Category
            </button>
          </>
        }
      >
        <div className="space-y-2 text-xs">
          <div className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-200 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
            <div>
              <div className="font-bold text-rose-800">
                This will permanently delete ALL items in the &ldquo;{deletingCategory}&rdquo; category along with their complete stock history.
              </div>
              <div className="text-rose-700 mt-1">This action cannot be undone.</div>
            </div>
          </div>
          <p className="text-stone-600">
            Affected items:{' '}
            <strong>{items.filter(i => i.category === deletingCategory).map(i => i.name).join(', ')}</strong>
          </p>
        </div>
      </Modal>
    </div>
  );
};
