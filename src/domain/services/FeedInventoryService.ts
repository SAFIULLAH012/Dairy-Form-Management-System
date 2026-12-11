import {
  FeedTransaction,
  InventoryItem,
  InventoryTransaction,
} from '../types.ts';
import {
  IFeedRepository,
  IInventoryRepository,
  IReminderRepository,
  IAuditRepository,
} from '../repositories.ts';
import { maundToKg, calculateFeedCost, calculateDaysRemaining } from '../calculations.ts';

export class FeedInventoryService {
  constructor(
    private feedRepo: IFeedRepository,
    private inventoryRepo: IInventoryRepository,
    private reminderRepo: IReminderRepository,
    private auditRepo: IAuditRepository
  ) {}

  async recordFeedConsumption(params: {
    date: string;
    group: string;
    feedType: string;
    maund: number;
    pricePerKg: number;
    supplier?: string;
    notes?: string;
    user?: string;
    cowCount?: number;
  }): Promise<FeedTransaction> {
    const kg = maundToKg(params.maund);
    const now = new Date().toISOString();

    // Check if feed entry already exists for the same date, group, and feedType
    const existingList = await this.feedRepo.listTransactions(params.date, params.date, params.group);
    const existing = existingList.find(
      tx => tx.feedType.toLowerCase().trim() === params.feedType.toLowerCase().trim()
    );

    let saved: FeedTransaction;
    if (existing) {
      // Consolidate / Upsert into single record for that day
      const combinedMaund = Number(existing.maund) + Number(params.maund);
      const combinedKg = maundToKg(combinedMaund);
      const effectivePrice = Number(params.pricePerKg) || existing.pricePerKg || 0;
      const combinedCost = calculateFeedCost(combinedKg, effectivePrice);

      const updatedTx: FeedTransaction = {
        ...existing,
        maund: combinedMaund,
        kg: combinedKg,
        pricePerKg: effectivePrice,
        totalCost: combinedCost,
        cowCount: params.cowCount || existing.cowCount,
        notes: params.notes ? (existing.notes ? `${existing.notes}; ${params.notes}` : params.notes) : existing.notes,
      };

      // UPDATE: feedRepo.createTransaction uses INSERT OR REPLACE, so passing updatedTx
      // with the same existing.id correctly replaces the row in-place (upsert by PK).
      saved = await this.feedRepo.createTransaction(updatedTx);

      await this.auditRepo.log({
        id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        timestamp: now,
        action: 'UPDATE',
        module: 'FEED',
        recordId: saved.id,
        oldValues: existing,
        newValues: saved,
        user: params.user || 'Operator',
      });
    } else {
      const totalCost = calculateFeedCost(kg, params.pricePerKg);
      const tx: FeedTransaction = {
        id: `FEED_TX_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        date: params.date,
        group: params.group,
        feedType: params.feedType,
        maund: Number(params.maund),
        kg,
        pricePerKg: Number(params.pricePerKg),
        totalCost,
        supplier: params.supplier,
        notes: params.notes,
        cowCount: params.cowCount,
        createdAt: now,
      };

      saved = await this.feedRepo.createTransaction(tx);

      await this.auditRepo.log({
        id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        timestamp: now,
        action: 'CREATE',
        module: 'FEED',
        recordId: saved.id,
        newValues: saved,
        user: params.user || 'Operator',
      });
    }

    // Automatically deduct the newly consumed quantity from Inventory
    const invItem = await this.inventoryRepo.findItemByName(params.feedType);
    if (invItem) {
      let qtyToDeduct = kg;
      const unitUpper = (invItem.unit || '').toUpperCase();
      if (unitUpper === 'MAUND') {
        qtyToDeduct = Number(params.maund);
      } else if (unitUpper === 'KG') {
        qtyToDeduct = kg;
      }
      await this.recordStockMovement({
        itemId: invItem.id,
        date: params.date,
        type: 'STOCK_OUT',
        quantity: qtyToDeduct,
        unitCost: params.pricePerKg,
        reference: saved.id,
        notes: `Feed consumption for group ${params.group} (${params.maund} Maund = ${kg} KG)`,
        user: params.user,
      });
    }

    return saved;
  }

  async updateFeedConsumption(
    id: string,
    updates: Partial<FeedTransaction>,
    user: string = 'Operator'
  ): Promise<FeedTransaction> {
    const existing = this.feedRepo.findTransactionById
      ? await this.feedRepo.findTransactionById(id)
      : (await this.feedRepo.listTransactions()).find(t => t.id === id) || null;
    if (!existing) throw new Error(`Feed transaction ${id} not found.`);

    const nextMaund = updates.maund != null ? Number(updates.maund) : Number(existing.maund);
    const nextKg = maundToKg(nextMaund);
    const nextPrice = updates.pricePerKg != null ? Number(updates.pricePerKg) : Number(existing.pricePerKg || 0);
    const nextTotalCost = calculateFeedCost(nextKg, nextPrice);
    const nextFeedType = updates.feedType ?? existing.feedType;

    // Adjust inventory stock for the delta if matched in inventory
    const oldInv = await this.inventoryRepo.findItemByName(existing.feedType);
    const newInv = await this.inventoryRepo.findItemByName(nextFeedType);
    const dateForMovement = updates.date || existing.date;

    if (oldInv && newInv && oldInv.id === newInv.id) {
      const unitUpper = (newInv.unit || '').toUpperCase();
      const diff = unitUpper === 'MAUND' ? nextMaund - Number(existing.maund) : nextKg - Number(existing.kg);
      if (Math.abs(diff) > 0.0001) {
        await this.recordStockMovement({
          itemId: newInv.id,
          date: dateForMovement,
          type: diff > 0 ? 'STOCK_OUT' : 'STOCK_IN',
          quantity: Math.abs(diff),
          unitCost: nextPrice,
          reference: id,
          notes: `Adjusted feed edit for ${updates.group || existing.group}`,
          user,
        });
      }
    } else {
      if (oldInv) {
        const unitUpper = (oldInv.unit || '').toUpperCase();
        const restoreQty = unitUpper === 'MAUND' ? Number(existing.maund) : Number(existing.kg);
        await this.recordStockMovement({
          itemId: oldInv.id,
          date: dateForMovement,
          type: 'STOCK_IN',
          quantity: restoreQty,
          unitCost: existing.pricePerKg,
          reference: id,
          notes: `Restored stock after feed edit (${existing.feedType})`,
          user,
        });
      }
      if (newInv) {
        const unitUpper = (newInv.unit || '').toUpperCase();
        const deductQty = unitUpper === 'MAUND' ? nextMaund : nextKg;
        await this.recordStockMovement({
          itemId: newInv.id,
          date: dateForMovement,
          type: 'STOCK_OUT',
          quantity: deductQty,
          unitCost: nextPrice,
          reference: id,
          notes: `Deducted stock after feed edit (${nextFeedType})`,
          user,
        });
      }
    }

    const updated: FeedTransaction = {
      ...existing,
      ...updates,
      id,
      feedType: nextFeedType,
      maund: nextMaund,
      kg: nextKg,
      pricePerKg: nextPrice,
      totalCost: nextTotalCost,
    };
    const saved = await this.feedRepo.createTransaction(updated);

    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: new Date().toISOString(),
      action: 'UPDATE',
      module: 'FEED',
      recordId: id,
      oldValues: existing,
      newValues: saved,
      user,
    });

    return saved;
  }

  async deleteFeedConsumption(id: string, user: string = 'Operator'): Promise<void> {
    const existing = this.feedRepo.findTransactionById
      ? await this.feedRepo.findTransactionById(id)
      : (await this.feedRepo.listTransactions()).find(t => t.id === id) || null;
    if (!existing) throw new Error(`Feed transaction ${id} not found.`);

    // Restore deducted inventory stock if matched
    const invItem = await this.inventoryRepo.findItemByName(existing.feedType);
    if (invItem) {
      const unitUpper = (invItem.unit || '').toUpperCase();
      const restoreQty = unitUpper === 'MAUND' ? Number(existing.maund) : Number(existing.kg);
      await this.recordStockMovement({
        itemId: invItem.id,
        date: existing.date,
        type: 'STOCK_IN',
        quantity: restoreQty,
        unitCost: existing.pricePerKg,
        reference: id,
        notes: `Restored stock on delete of feed entry (${existing.group})`,
        user,
      });
    }

    await this.feedRepo.deleteTransaction(id);

    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: new Date().toISOString(),
      action: 'DELETE',
      module: 'FEED',
      recordId: id,
      oldValues: existing,
      user,
    });
  }

  async recordStockMovement(params: {
    itemId: string;
    date: string;
    type: 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT' | 'WASTAGE';
    quantity: number;
    unitCost?: number;
    reference?: string;
    notes?: string;
    user?: string;
  }): Promise<InventoryTransaction> {
    const item = await this.inventoryRepo.findItemById(params.itemId);
    if (!item) {
      throw new Error(`Inventory item ${params.itemId} not found.`);
    }

    const qty = Number(params.quantity);
    const signedQuantity =
      params.type === 'STOCK_OUT' || params.type === 'WASTAGE' ? -qty : qty;

    const newStock = Math.max(0, item.currentStock + signedQuantity);
    const cost = params.unitCost ?? 0;
    const now = new Date().toISOString();

    const tx: InventoryTransaction = {
      id: `INV_TX_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      itemId: item.id,
      itemName: item.name,
      date: params.date,
      type: params.type,
      quantity: qty,
      signedQuantity,
      unit: item.unit,
      unitCost: cost,
      totalValue: Number((qty * cost).toFixed(2)),
      reference: params.reference,
      notes: params.notes,
      createdAt: now,
    };

    const savedTx = await this.inventoryRepo.recordTransaction(tx);

    // Moving Weighted Average Cost (WAC) Calculation
    let updatedUnitCost = item.unitCost != null ? Number(item.unitCost) : 0;
    let updatedTotalValue = item.totalValue != null ? Number(item.totalValue) : Number((item.currentStock * updatedUnitCost).toFixed(2));

    if (params.type === 'STOCK_IN') {
      const incomingValue = qty * cost;
      const combinedTotalValue = (item.currentStock * updatedUnitCost) + incomingValue;
      if (newStock > 0) {
        updatedUnitCost = Number((combinedTotalValue / newStock).toFixed(4));
        updatedTotalValue = Number(combinedTotalValue.toFixed(2));
      } else {
        updatedUnitCost = cost;
        updatedTotalValue = 0;
      }
    } else {
      // For STOCK_OUT, WASTAGE, etc., unit cost remains steady and total value updates proportionally
      updatedTotalValue = Number((newStock * updatedUnitCost).toFixed(2));
    }

    // Update item current stock, weighted unit cost and total value
    const updatedItem = await this.inventoryRepo.saveItem({
      ...item,
      currentStock: Number(newStock.toFixed(2)),
      unitCost: updatedUnitCost,
      totalValue: updatedTotalValue,
      updatedAt: now,
    });

    // Check low stock threshold
    if (updatedItem.currentStock <= updatedItem.minStockThreshold) {
      await this.reminderRepo.saveTask({
        id: `TASK_LOW_STOCK_${updatedItem.id}`,
        title: `Low Stock Alert: ${updatedItem.name} (${updatedItem.currentStock} ${updatedItem.unit} remaining)`,
        sourceModule: 'inventory',
        dueDate: params.date,
        dueTime: '08:00',
        status: 'Due',
        linkedRecordId: updatedItem.id,
        autoKey: `LOW_STOCK_${updatedItem.id}`,
        createdAt: now,
      });
    } else {
      // Auto-complete low stock task if stock was replenished (Issue #24)
      try {
        const existingTask = await this.reminderRepo.findTaskByAutoKey(`LOW_STOCK_${updatedItem.id}`);
        if (existingTask && existingTask.status !== 'Completed') {
          await this.reminderRepo.completeTask(existingTask.id);
        }
      } catch (err) {
        console.warn('Could not complete low stock reminder:', err);
      }
    }

    return savedTx;
  }

  async getInventoryStatus() {
    const items = await this.inventoryRepo.listItems();
    return items.map(item => {
      const daysRemaining = calculateDaysRemaining(
        item.currentStock,
        item.avgDailyConsumption || 0
      );
      const isLowStock = item.currentStock <= item.minStockThreshold;

      return {
        ...item,
        daysRemaining,
        isLowStock,
      };
    });
  }
}
