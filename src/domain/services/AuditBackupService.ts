import {
  IAnimalRepository,
  IMilkRepository,
  IFeedRepository,
  IInventoryRepository,
  IHealthRepository,
  IVaccinationRepository,
  IBreedingRepository,
  IGrowthRepository,
  ICustomerRepository,
  IDeliveryRepository,
  IPaymentRepository,
  IWorkerRepository,
  IExpenseRepository,
  IReminderRepository,
  ISettingsRepository,
  IAuditRepository,
} from '../repositories.ts';

export interface BackupPayload {
  formatVersion: '1.0';
  schemaVersion?: number;
  exportedAt: string;
  appVersion: string;
  data: {
    animals: any[];
    statusHistory?: any[];
    groups: string[];
    shifts: any[];
    milkDailyTotals: any[];       // daily-grain primary table
    milkIndividualDaily: any[];   // daily-grain per-cow table
    milkAllocations?: any[];      // calf & farm use allocations
    milkTotals: any[];            // legacy (kept for compat)
    milkIndividuals: any[];       // legacy (kept for compat)
    feedTransactions: any[];
    inventoryItems: any[];
    inventoryTransactions: any[];
    healthCases: any[];
    vaccinations: any[];
    breedingRecords: any[];
    growthMeasurements: any[];
    customers: any[];
    invoices: any[];
    payments: any[];
    workers: any[];
    workerTransactions: any[];
    expenses: any[];
    reminders: any[];
    settings: any;
    auditLogs?: any[];
  };
}

export class AuditBackupService {
  constructor(
    private animalRepo: IAnimalRepository,
    private milkRepo: IMilkRepository,
    private feedRepo: IFeedRepository,
    private inventoryRepo: IInventoryRepository,
    private healthRepo: IHealthRepository,
    private vaccineRepo: IVaccinationRepository,
    private breedingRepo: IBreedingRepository,
    private growthRepo: IGrowthRepository,
    private customerRepo: ICustomerRepository,
    private deliveryRepo: IDeliveryRepository,
    private paymentRepo: IPaymentRepository,
    private workerRepo: IWorkerRepository,
    private expenseRepo: IExpenseRepository,
    private reminderRepo: IReminderRepository,
    private settingsRepo: ISettingsRepository,
    private auditRepo: IAuditRepository
  ) {}

  async generateFullBackup(): Promise<BackupPayload> {
    const animals = await this.animalRepo.listAll();
    const groups = await this.settingsRepo.getGroups();
    const settings = await this.settingsRepo.getSettings();
    const shifts = await this.milkRepo.getShifts();
    const milkDailyTotals = await this.milkRepo.listDailyTotals();
    const milkIndividualDaily = await this.milkRepo.listIndividualDaily();
    const milkAllocations = (await this.milkRepo.listAllocations?.()) || [];
    // Legacy tables (kept for backward compat — will be empty after migration 007 if already migrated)
    const milkTotals = await this.milkRepo.listTotalEntries();
    const milkIndividuals = await this.milkRepo.listIndividualEntries();
    const feedTxs = await this.feedRepo.listTransactions();
    const invItems = await this.inventoryRepo.listItems();
    const invTxs = await this.inventoryRepo.listTransactions();
    const healthCases = await this.healthRepo.listCases();
    const vaccinations = await this.vaccineRepo.listRecords();
    const breeding = await this.breedingRepo.listRecords();
    const growthMeasurements = await this.growthRepo.listByAnimal();
    const customers = await this.customerRepo.listAll();
    const invoices = await this.deliveryRepo.listInvoices();
    const payments = await this.paymentRepo.listAll();
    const workers = await this.workerRepo.listWorkers();
    const workerTxs = await this.workerRepo.listTransactions();
    const expenses = await this.expenseRepo.listExpenses();
    const reminders = await this.reminderRepo.listTasks();

    return {
      formatVersion: '1.0',
      schemaVersion: 9,
      exportedAt: new Date().toISOString(),
      appVersion: '1.0.0',
      data: {
        animals,
        groups,
        shifts,
        milkDailyTotals,
        milkIndividualDaily,
        milkAllocations,
        milkTotals,
        milkIndividuals,
        feedTransactions: feedTxs,
        inventoryItems: invItems,
        inventoryTransactions: invTxs,
        healthCases,
        vaccinations,
        breedingRecords: breeding,
        growthMeasurements,
        customers,
        invoices,
        payments,
        workers,
        workerTransactions: workerTxs,
        expenses,
        reminders,
        settings,
      },
    };
  }

  async generateDeltaBackup(since?: string) {
    const full = await this.generateFullBackup();
    if (!since) return full;
    const sinceMs = Date.parse(since);
    const effectiveSince = isNaN(sinceMs) ? since : new Date(sinceMs - 120_000).toISOString();
    const isAfter = (item: any) => String(item?.updatedAt || item?.createdAt || '') > effectiveSince;
    const d = full.data;
    const db = (this.animalRepo as any).db;
    let deletions: any[] = [];
    try {
      if (db?.all) {
        deletions = db.all(
          'SELECT entity_type AS entityType, entity_id AS entityId, deleted_at AS deletedAt FROM sync_deletions WHERE deleted_at > ?',
          [effectiveSince]
        );
      }
    } catch {}
    return {
      ...full,
      data: {
        animals: d.animals.filter(isAfter),
        groups: d.groups,
        shifts: d.shifts,
        milkDailyTotals: d.milkDailyTotals.filter(isAfter),
        milkIndividualDaily: d.milkIndividualDaily.filter(isAfter),
        milkAllocations: (d.milkAllocations || []).filter(isAfter),
        milkTotals: d.milkTotals.filter(isAfter),
        milkIndividuals: d.milkIndividuals.filter(isAfter),
        feedTransactions: d.feedTransactions.filter(isAfter),
        inventoryItems: d.inventoryItems.filter(isAfter),
        inventoryTransactions: d.inventoryTransactions.filter(isAfter),
        healthCases: d.healthCases.filter(isAfter),
        vaccinations: d.vaccinations.filter(isAfter),
        breedingRecords: d.breedingRecords.filter(isAfter),
        growthMeasurements: d.growthMeasurements.filter(isAfter),
        customers: d.customers.filter(isAfter),
        invoices: d.invoices.filter(isAfter),
        payments: d.payments.filter(isAfter),
        workers: d.workers.filter(isAfter),
        workerTransactions: d.workerTransactions.filter(isAfter),
        expenses: d.expenses.filter(isAfter),
        reminders: d.reminders.filter(isAfter),
        settings: d.settings,
        deletions,
      },
    };
  }

  validateBackupFile(content: any): {
    isValid: boolean;
    errors: string[];
    counts: Record<string, number>;
  } {
    const errors: string[] = [];
    const counts: Record<string, number> = {};

    if (!content || typeof content !== 'object') {
      return { isValid: false, errors: ['Invalid backup: Not a valid JSON object.'], counts: {} };
    }

    if (content.formatVersion !== '1.0') {
      errors.push(`Unsupported backup format version: ${content.formatVersion}. Expected '1.0'.`);
    }

    if (!content.data || typeof content.data !== 'object') {
      errors.push('Backup payload is missing root "data" dictionary.');
      return { isValid: false, errors, counts: {} };
    }

    const expectedKeys = [
      'animals',
      'milkTotals',
      'feedTransactions',
      'inventoryItems',
      'customers',
      'invoices',
      'expenses',
    ];

    for (const key of expectedKeys) {
      if (!Array.isArray(content.data[key])) {
        errors.push(`Missing or corrupt table array: data.${key}`);
      } else {
        counts[key] = content.data[key].length;
      }
    }

    counts.groups = Array.isArray(content.data.groups) ? content.data.groups.length : 0;
    counts.healthCases = Array.isArray(content.data.healthCases) ? content.data.healthCases.length : 0;
    counts.vaccinations = Array.isArray(content.data.vaccinations) ? content.data.vaccinations.length : 0;
    counts.breedingRecords = Array.isArray(content.data.breedingRecords) ? content.data.breedingRecords.length : 0;
    counts.workers = Array.isArray(content.data.workers) ? content.data.workers.length : 0;
    counts.statusHistory = Array.isArray(content.data.statusHistory) ? content.data.statusHistory.length : 0;
    counts.milkDailyTotals = Array.isArray(content.data.milkDailyTotals) ? content.data.milkDailyTotals.length : 0;
    counts.milkIndividualDaily = Array.isArray(content.data.milkIndividualDaily) ? content.data.milkIndividualDaily.length : 0;
    counts.milkIndividuals = Math.max(
      counts.milkIndividualDaily,
      Array.isArray(content.data.milkIndividuals) ? content.data.milkIndividuals.length : 0
    );
    counts.milkTotals = Math.max(counts.milkDailyTotals, counts.milkTotals || 0);
    counts.growthMeasurements = Array.isArray(content.data.growthMeasurements) ? content.data.growthMeasurements.length : 0;

    return {
      isValid: errors.length === 0,
      errors,
      counts,
    };
  }

  async restoreFromBackup(
    payload: any,
    options?: { mode?: 'merge' | 'replace' }
  ): Promise<{ success: boolean; restoredCounts: Record<string, number> }> {
    const validation = this.validateBackupFile(payload);
    if (!validation.isValid) {
      throw new Error(`Backup validation failed: ${validation.errors.join('; ')}`);
    }

    const { data } = payload;
    const mode = options?.mode === 'replace' ? 'replace' : 'merge';
    const errors: string[] = [];

    const db = (this.animalRepo as any).db;
    db?.beginBatch?.();
    let inTx = false;
    try {
      db?.run?.('BEGIN TRANSACTION');
      inTx = true;
    } catch {
      inTx = false;
    }

    try {
      if (mode === 'replace' && db?.run) {
        const tablesToClear = [
          'milk_individual_daily',
          'milk_daily_totals',
          'milk_individual_entries',
          'milk_total_entries',
          'daily_entry_audit',
          'feed_transactions',
          'inventory_transactions',
          'inventory_items',
          'health_cases',
          'vaccination_records',
          'breeding_records',
          'growth_measurements',
          'payments',
          'delivery_invoices',
          'customers',
          'worker_transactions',
          'workers',
          'expenses',
          'farm_tasks',
          'animals',
        ];
        for (const tbl of tablesToClear) {
          try {
            db.run(`DELETE FROM ${tbl}`);
          } catch {
            // Table may not exist in older schemas
          }
        }
      }
      // ── Animals ──────────────────────────────────────────────────────────────
    if (Array.isArray(data.animals)) {
      for (const item of data.animals) {
        try {
          const existing = await this.animalRepo.findById(item.id);
          if (existing) await this.animalRepo.update(item);
          else await this.animalRepo.create(item);
          await this.animalRepo.addIdentifier({
            id: `${item.id}_PRIMARY`,
            animalId: item.id,
            type: 'COW_NUMBER',
            value: item.id,
          }).catch(() => {});
        } catch (e: any) {
          errors.push(`animal ${item.id}: ${e.message}`);
        }
      }
    }

    // ── Status History ────────────────────────────────────────────────────────
    // Normalize field names — backup might export camelCase or snake_case
    if (Array.isArray(data.statusHistory)) {
      for (const raw of data.statusHistory) {
        try {
          const item = {
            id: raw.id || `sh_${Date.now()}_${Math.random().toString(36).slice(2)}`,
            animalId: raw.animalId || raw.animal_id || '',
            changeType: raw.changeType || raw.change_type || 'STATUS_CHANGE',
            oldValue: raw.oldValue ?? raw.old_value ?? null,
            newValue: raw.newValue ?? raw.new_value ?? null,
            date: raw.date || new Date().toISOString().slice(0, 10),
            reason: raw.reason || null,
            user: raw.user || raw.user_name || 'system',
            createdAt: raw.createdAt || raw.created_at || new Date().toISOString(),
          };
          if (!item.animalId) continue; // skip orphan
          await this.animalRepo.addStatusHistory(item);
        } catch (e: any) {
          errors.push(`statusHistory ${raw.id}: ${e.message}`);
        }
      }
    }

    // ── Daily-Grain Milk Totals (Primary) ─────────────────────────────────────
    if (Array.isArray(data.milkDailyTotals)) {
      for (const item of data.milkDailyTotals) {
        try { await this.milkRepo.upsertDailyTotal(item); } catch (e: any) { errors.push(`milkDailyTotal ${item.date}: ${e.message}`); }
      }
    }

    // ── Daily-Grain Milk Individuals (Primary) ────────────────────────────────
    if (Array.isArray(data.milkIndividualDaily)) {
      const groupedDaily: Record<string, any[]> = {};
      for (const item of data.milkIndividualDaily) {
        if (!groupedDaily[item.date]) groupedDaily[item.date] = [];
        groupedDaily[item.date].push(item);
      }
      for (const [date, items] of Object.entries(groupedDaily)) {
        try { await this.milkRepo.upsertIndividualDailyBatch(date, items); } catch (e: any) { errors.push(`milkIndDaily ${date}: ${e.message}`); }
      }
    }

    // ── Milk Totals (Legacy Compat) ───────────────────────────────────────────
    if (Array.isArray(data.milkTotals)) {
      for (const item of data.milkTotals) {
        try { await this.milkRepo.saveTotalEntry(item); } catch (e: any) { errors.push(`milkTotal ${item.id}: ${e.message}`); }
      }

      // ── Auto-migrate old milkTotals → new milk_daily_totals ───────────────
      // Group old shift-level entries by date and aggregate into daily totals
      // so the new UI (which only reads milk_daily_totals) can show the data.
      const byDate: Record<string, { morning: number; evening: number; other: number; fat: number[]; snf: number[]; count: number }> = {};
      for (const item of data.milkTotals) {
        const d = item.date;
        if (!byDate[d]) byDate[d] = { morning: 0, evening: 0, other: 0, fat: [], snf: [], count: 0 };
        const litres = item.totalLitres ?? 0;
        const shift = (item.shift || '').toLowerCase();
        if (shift === 'morning' || shift === 'am') byDate[d].morning += litres;
        else if (shift === 'evening' || shift === 'pm') byDate[d].evening += litres;
        else byDate[d].other += litres;
        if (item.fatPercent != null) byDate[d].fat.push(item.fatPercent);
        if (item.snfPercent != null) byDate[d].snf.push(item.snfPercent);
        byDate[d].count++;
      }
      for (const [date, agg] of Object.entries(byDate)) {
        // Only insert if no new-format row already exists for this date
        const existing = await this.milkRepo.findDailyTotal(date).catch(() => null);
        if (existing) continue;
        const totalLitres = agg.morning + agg.evening + agg.other;
        const avgFat = agg.fat.length ? agg.fat.reduce((a, b) => a + b, 0) / agg.fat.length : null;
        const avgSnf = agg.snf.length ? agg.snf.reduce((a, b) => a + b, 0) / agg.snf.length : null;
        try {
          await this.milkRepo.upsertDailyTotal({
            date,
            totalLitres,
            morningLitres: agg.morning,
            eveningLitres: agg.evening,
            otherLitres: agg.other,
            avgFatPercent: avgFat ?? undefined,
            avgSnfPercent: avgSnf ?? undefined,
            milkingCows: 0,
            mode: 'total',
            updatedAt: new Date().toISOString(),
          });
        } catch (e: any) {
          errors.push(`milkTotalMigrate ${date}: ${e.message}`);
        }
      }
    }

    // ── Milk Individuals ─────────────────────────────────────────────────────
    if (Array.isArray(data.milkIndividuals)) {
      const grouped: Record<string, any[]> = {};
      for (const item of data.milkIndividuals) {
        const key = `${item.date}__${item.shift}`;
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(item);
      }
      for (const [key, items] of Object.entries(grouped)) {
        try {
          const [date, shift] = key.split('__');
          await this.milkRepo.saveIndividualEntries(date, shift, items);
        } catch (e: any) {
          errors.push(`milkIndividuals ${key}: ${e.message}`);
        }
      }

      // ── Auto-migrate old milkIndividuals → new milk_individual_daily ──────
      // Group by date+animalId and sum across shifts so animal profiles show data.
      const byAnimalDate: Record<string, { morning: number; evening: number; other: number }> = {};
      for (const item of data.milkIndividuals) {
        const key2 = `${item.date}__${item.animalId || item.animal_id || ''}`;
        if (!byAnimalDate[key2]) byAnimalDate[key2] = { morning: 0, evening: 0, other: 0 };
        const litres = item.litres ?? item.totalLitres ?? 0;
        const shift = (item.shift || '').toLowerCase();
        if (shift === 'morning' || shift === 'am') byAnimalDate[key2].morning += litres;
        else if (shift === 'evening' || shift === 'pm') byAnimalDate[key2].evening += litres;
        else byAnimalDate[key2].other += litres;
      }
      const indivGrouped: Record<string, any[]> = {};
      for (const [k, agg] of Object.entries(byAnimalDate)) {
        const [date2, animalId2] = k.split('__');
        if (!animalId2) continue;
        if (!indivGrouped[date2]) indivGrouped[date2] = [];
        indivGrouped[date2].push({
          date: date2,
          animalId: animalId2,
          morningLitres: agg.morning,
          eveningLitres: agg.evening,
          otherLitres: agg.other,
          totalLitres: agg.morning + agg.evening + agg.other,
          updatedAt: new Date().toISOString(),
        });
      }
      for (const [date2, entries2] of Object.entries(indivGrouped)) {
        try {
          // Only migrate dates that have no new-format individual rows yet
          const existingIndiv = await this.milkRepo.listIndividualDaily(date2);
          if (existingIndiv.length > 0) continue;
          await this.milkRepo.upsertIndividualDailyBatch(date2, entries2);
        } catch (e: any) {
          errors.push(`milkIndivMigrate ${date2}: ${e.message}`);
        }
      }
    }

    // ── Feed Transactions ─────────────────────────────────────────────────────
    if (Array.isArray(data.feedTransactions)) {
      for (const item of data.feedTransactions) {
        try { await this.feedRepo.createTransaction(item); } catch (e: any) { errors.push(`feed ${item.id}: ${e.message}`); }
      }
    }

    // ── Inventory Items ───────────────────────────────────────────────────────
    if (Array.isArray(data.inventoryItems)) {
      for (const item of data.inventoryItems) {
        try { await this.inventoryRepo.saveItem(item); } catch (e: any) { errors.push(`invItem ${item.id}: ${e.message}`); }
      }
    }
    // ── Health Cases ──────────────────────────────────────────────────────────
    if (Array.isArray(data.healthCases)) {
      for (const item of data.healthCases) {
        try {
          const existing = await this.healthRepo.findCaseById(item.id);
          if (existing) await this.healthRepo.updateCase(item);
          else await this.healthRepo.createCase(item);
        } catch (e: any) { errors.push(`health ${item.id}: ${e.message}`); }
      }
    }

    // ── Vaccinations ──────────────────────────────────────────────────────────
    if (Array.isArray(data.vaccinations)) {
      for (const item of data.vaccinations) {
        try { await this.vaccineRepo.createRecord(item); } catch (e: any) { errors.push(`vaccine ${item.id}: ${e.message}`); }
      }
    }

    // ── Breeding Records ──────────────────────────────────────────────────────
    if (Array.isArray(data.breedingRecords)) {
      for (const item of data.breedingRecords) {
        try { await this.breedingRepo.createRecord(item); } catch (e: any) { errors.push(`breeding ${item.id}: ${e.message}`); }
      }
    }

    // ── Growth Measurements ───────────────────────────────────────────────────
    if (Array.isArray(data.growthMeasurements)) {
      for (const item of data.growthMeasurements) {
        try { await this.growthRepo.createMeasurement(item); } catch (e: any) { errors.push(`growth ${item.id}: ${e.message}`); }
      }
    }

    // ── Customers ─────────────────────────────────────────────────────────────
    if (Array.isArray(data.customers)) {
      for (const item of data.customers) {
        try { await this.customerRepo.save(item); } catch (e: any) { errors.push(`customer ${item.id}: ${e.message}`); }
      }
    }

    // ── Invoices ──────────────────────────────────────────────────────────────
    if (Array.isArray(data.invoices)) {
      for (const item of data.invoices) {
        try { await this.deliveryRepo.saveInvoice(item); } catch (e: any) { errors.push(`invoice ${item.id}: ${e.message}`); }
      }
    }

    // ── Payments ──────────────────────────────────────────────────────────────
    if (Array.isArray(data.payments)) {
      for (const item of data.payments) {
        try { await this.paymentRepo.createPayment(item); } catch (e: any) { errors.push(`payment ${item.id}: ${e.message}`); }
      }
    }

    // ── Workers ───────────────────────────────────────────────────────────────
    if (Array.isArray(data.workers)) {
      for (const item of data.workers) {
        try { await this.workerRepo.saveWorker(item); } catch (e: any) { errors.push(`worker ${item.id}: ${e.message}`); }
      }
    }

    // ── Worker Transactions ───────────────────────────────────────────────────
    if (Array.isArray(data.workerTransactions)) {
      for (const item of data.workerTransactions) {
        try {
          if (typeof this.workerRepo.createTransaction === 'function') {
            await this.workerRepo.createTransaction(item);
          } else if (typeof (this.workerRepo as any).saveTransaction === 'function') {
            await (this.workerRepo as any).saveTransaction(item);
          }
        } catch (e: any) { errors.push(`workerTx ${item.id}: ${e.message}`); }
      }
    }

    // ── Expenses ──────────────────────────────────────────────────────────────
    if (Array.isArray(data.expenses)) {
      for (const item of data.expenses) {
        try { await this.expenseRepo.createExpense(item); } catch (e: any) { errors.push(`expense ${item.id}: ${e.message}`); }
      }
    }

    // ── Groups & Settings ─────────────────────────────────────────────────────
    if (Array.isArray(data.groups)) {
      try { await this.settingsRepo.saveGroups(data.groups); } catch (e: any) { errors.push(`groups: ${e.message}`); }
    }
    if (data.settings) {
      try { await this.settingsRepo.saveSettings(data.settings); } catch (e: any) { errors.push(`settings: ${e.message}`); }
    }

    // ── Milk Allocations ─────────────────────────────────────────────────────
    if (Array.isArray(data.milkAllocations)) {
      for (const item of data.milkAllocations) {
        try { await this.milkRepo.saveAllocation?.(item); } catch (e: any) { errors.push(`milkAlloc ${item.date}: ${e.message}`); }
      }
    }

    // ── Milking Shifts ────────────────────────────────────────────────────────
    if (Array.isArray(data.shifts)) {
      for (const item of data.shifts) {
        try { await this.milkRepo.saveShift(item); } catch (e: any) { errors.push(`shift ${item.id}: ${e.message}`); }
      }
    }

    // ── Reminders & Tasks ─────────────────────────────────────────────────────
    if (Array.isArray(data.reminders)) {
      for (const item of data.reminders) {
        try { await this.reminderRepo.saveTask(item); } catch (e: any) { errors.push(`reminder ${item.id}: ${e.message}`); }
      }
    }

    // ── Synced Deletions (Tombstones) ─────────────────────────────────────────
    if (Array.isArray(data.deletions)) {
      for (const del of data.deletions) {
        try {
          switch (del.entityType) {
            case 'animal':
              await this.animalRepo.purgeAnimalCompletely(del.entityId);
              break;
            case 'milkDailyTotal':
              await this.milkRepo.deleteDailyTotal?.(del.entityId);
              break;
            case 'milkIndividualDaily': {
              const [d, aId] = String(del.entityId).split('__');
              if (d && aId) await this.milkRepo.deleteIndividualDaily?.(d, aId);
              break;
            }
            case 'milkAllocation':
              await this.milkRepo.deleteAllocation?.(del.entityId);
              break;
            case 'breedingRecord':
              await this.breedingRepo.deleteRecord?.(del.entityId);
              break;
            case 'healthCase':
              await this.healthRepo.deleteCase?.(del.entityId);
              break;
            case 'vaccination':
              await this.vaccineRepo.deleteRecord?.(del.entityId);
              break;
            case 'growthMeasurement':
              await this.growthRepo.deleteMeasurement?.(del.entityId);
              break;
            case 'statusHistory':
              await this.animalRepo.deleteStatusHistory?.(del.entityId);
              break;
            case 'invoice':
              await this.deliveryRepo.deleteInvoice?.(del.entityId);
              break;
            case 'feedTransaction':
              await this.feedRepo.deleteTransaction?.(del.entityId);
              break;
            case 'expense':
              await this.expenseRepo.deleteExpense?.(del.entityId);
              break;
            case 'reminder':
              await this.reminderRepo.deleteTask?.(del.entityId);
              break;
          }
        } catch {}
      }
    }

      if (errors.length > 0) {
        console.warn(`[Restore] Completed with ${errors.length} skipped record(s):`, errors.slice(0, 20));
      }

      if (inTx) {
        try { db?.run?.('COMMIT'); } catch {}
      }

      return { success: true, restoredCounts: validation.counts };
    } catch (err) {
      if (inTx) {
        try { db?.run?.('ROLLBACK'); } catch {}
      }
      throw err;
    } finally {
      db?.endBatch?.();
    }
  }

  async getDatabaseHealth() {
    const animals = await this.animalRepo.listAll();
    const milk = await this.milkRepo.listDailyTotals();
    const feed = await this.feedRepo.listTransactions();
    const inv = await this.inventoryRepo.listItems();
    const health = await this.healthRepo.listCases();
    const breeding = await this.breedingRepo.listRecords();
    const invoices = await this.deliveryRepo.listInvoices();
    const payments = await this.paymentRepo.listAll();
    const expenses = await this.expenseRepo.listExpenses();

    // Integrity check: look for orphan records
    const animalIdSet = new Set(animals.map(a => a.id));
    const orphanHealth = health.filter(h => !animalIdSet.has(h.animalId));
    const orphanBreeding = breeding.filter(b => !animalIdSet.has(b.animalId));

    return {
      recordCounts: {
        animals: animals.length,
        milkShifts: milk.length,
        feedLogs: feed.length,
        inventoryItems: inv.length,
        healthCases: health.length,
        breedingRecords: breeding.length,
        invoices: invoices.length,
        payments: payments.length,
        expenses: expenses.length,
      },
      integrity: {
        orphanHealthCases: orphanHealth.length,
        orphanBreedingRecords: orphanBreeding.length,
        status: orphanHealth.length === 0 && orphanBreeding.length === 0 ? 'HEALTHY' : 'WARNING',
      },
      lastOperationTimestamp: new Date().toISOString(),
    };
  }

  async cleanDatabase(): Promise<{
    expiredTasksRemoved: number;
    zeroMilkEntriesRemoved: number;
    wasteTablesDropped: boolean;
    vacuumed: boolean;
  }> {
    const db = (this.animalRepo as any).db;
    if (!db) {
      return {
        expiredTasksRemoved: 0,
        zeroMilkEntriesRemoved: 0,
        wasteTablesDropped: false,
        vacuumed: false,
      };
    }

    const today = new Date().toISOString().slice(0, 10);

    // Count before deleting
    const expiredCountRow = db.get?.(
      `SELECT COUNT(*) as cnt FROM farm_tasks WHERE status = 'Scheduled' AND due_date < ?`,
      [today]
    );
    const expiredTasksRemoved = expiredCountRow?.cnt || 0;

    const zeroMilkRow = db.get?.(
      `SELECT COUNT(*) as cnt FROM milk_individual_entries WHERE litres <= 0`
    );
    const zeroMilkEntriesRemoved = zeroMilkRow?.cnt || 0;

    db.run?.(`DELETE FROM farm_tasks WHERE status = 'Scheduled' AND due_date < ?`, [today]);
    db.run?.(`DELETE FROM milk_individual_entries WHERE litres <= 0`);

    db.exec?.(`
      DROP TABLE IF EXISTS animal_identifiers;
      DROP TABLE IF EXISTS status_history;
      DROP TABLE IF EXISTS audit_logs;
      DROP TABLE IF EXISTS milk_corrections_audit;
    `);

    let vacuumed = false;
    try {
      db.exec?.('VACUUM');
      vacuumed = true;
    } catch (e) {
      console.warn('VACUUM skipped:', e);
    }

    return {
      expiredTasksRemoved,
      zeroMilkEntriesRemoved,
      wasteTablesDropped: true,
      vacuumed,
    };
  }
}
