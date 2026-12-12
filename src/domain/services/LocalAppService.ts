/**
 * Local Application Service for Dairy Farm ERP
 * Executes domain services directly in-process against local SQLite repository adapters.
 * Enables 100% standalone offline operation on desktop and in the browser WITHOUT Express.
 */

import { IDatabaseAdapter, IFileStorageAdapter } from '../../infrastructure/platform/interfaces.ts';
import {
  SQLiteAnimalRepository,
  SQLiteMilkRepository,
  SQLiteFeedRepository,
  SQLiteInventoryRepository,
  SQLiteHealthRepository,
  SQLiteVaccinationRepository,
  SQLiteBreedingRepository,
  SQLiteGrowthRepository,
  SQLiteCustomerRepository,
  SQLiteDeliveryRepository,
  SQLitePaymentRepository,
  SQLiteWorkerRepository,
  SQLiteExpenseRepository,
  SQLiteReminderRepository,
  SQLiteSettingsRepository,
  SQLiteAuditRepository,
  SQLiteAttachmentRepository,
} from '../../infrastructure/database/repositories.ts';
import { AnimalService } from './AnimalService.ts';
import { MilkCalculationService } from './MilkCalculationService.ts';
import { FeedInventoryService } from './FeedInventoryService.ts';
import { HealthBreedingService } from './HealthBreedingService.ts';
import { SalesInvoiceService } from './SalesInvoiceService.ts';
import { ReminderService } from './ReminderService.ts';
import { ReportService } from './ReportService.ts';
import { AuditBackupService } from './AuditBackupService.ts';
import { CsvDataService } from './CsvDataService.ts';
import { SyncService, hashSyncObject } from './SyncService.ts';

export class LocalAppService {
  private initialized = false;
  public csvService!: CsvDataService;

  // Repositories
  public animalRepo!: SQLiteAnimalRepository;
  public milkRepo!: SQLiteMilkRepository;
  public feedRepo!: SQLiteFeedRepository;
  public inventoryRepo!: SQLiteInventoryRepository;
  public healthRepo!: SQLiteHealthRepository;
  public vaccineRepo!: SQLiteVaccinationRepository;
  public breedingRepo!: SQLiteBreedingRepository;
  public growthRepo!: SQLiteGrowthRepository;
  public customerRepo!: SQLiteCustomerRepository;
  public deliveryRepo!: SQLiteDeliveryRepository;
  public paymentRepo!: SQLitePaymentRepository;
  public workerRepo!: SQLiteWorkerRepository;
  public expenseRepo!: SQLiteExpenseRepository;
  public reminderRepo!: SQLiteReminderRepository;
  public settingsRepo!: SQLiteSettingsRepository;
  public auditRepo!: SQLiteAuditRepository;
  public attachmentRepo!: SQLiteAttachmentRepository;

  // Domain Services
  public animalService!: AnimalService;
  public milkService!: MilkCalculationService;
  public feedService!: FeedInventoryService;
  public healthBreedingService!: HealthBreedingService;
  public salesService!: SalesInvoiceService;
  public reminderService!: ReminderService;
  public reportService!: ReportService;
  public auditBackupService!: AuditBackupService;
  public syncService!: SyncService;
  private syncLock: Promise<any> | null = null;

  constructor(
    private db: IDatabaseAdapter,
    private storage?: IFileStorageAdapter
  ) {}

  async init(): Promise<void> {
    if (this.initialized) return;

    await this.db.init();

    // Wire up repositories
    this.animalRepo = new SQLiteAnimalRepository(this.db);
    this.milkRepo = new SQLiteMilkRepository(this.db);
    this.feedRepo = new SQLiteFeedRepository(this.db);
    this.inventoryRepo = new SQLiteInventoryRepository(this.db);
    this.healthRepo = new SQLiteHealthRepository(this.db);
    this.vaccineRepo = new SQLiteVaccinationRepository(this.db);
    this.breedingRepo = new SQLiteBreedingRepository(this.db);
    this.growthRepo = new SQLiteGrowthRepository(this.db);
    this.customerRepo = new SQLiteCustomerRepository(this.db);
    this.deliveryRepo = new SQLiteDeliveryRepository(this.db);
    this.paymentRepo = new SQLitePaymentRepository(this.db);
    this.workerRepo = new SQLiteWorkerRepository(this.db);
    this.expenseRepo = new SQLiteExpenseRepository(this.db);
    this.reminderRepo = new SQLiteReminderRepository(this.db);
    this.settingsRepo = new SQLiteSettingsRepository(this.db);
    this.auditRepo = new SQLiteAuditRepository(this.db);
    this.attachmentRepo = new SQLiteAttachmentRepository(this.db);

    // Wire up pure domain services
    this.animalService = new AnimalService(
      this.animalRepo,
      this.auditRepo,
      this.reminderRepo,
      this.healthRepo
    );
    this.milkService = new MilkCalculationService(
      this.milkRepo,
      this.animalRepo,
      this.healthRepo,
      this.reminderRepo,
      this.auditRepo
    );
    this.feedService = new FeedInventoryService(
      this.feedRepo,
      this.inventoryRepo,
      this.reminderRepo,
      this.auditRepo
    );
    this.healthBreedingService = new HealthBreedingService(
      this.healthRepo,
      this.vaccineRepo,
      this.breedingRepo,
      this.growthRepo,
      this.animalRepo,
      this.reminderRepo,
      this.auditRepo,
      this.inventoryRepo,
      this.expenseRepo
    );
    this.salesService = new SalesInvoiceService(
      this.deliveryRepo,
      this.paymentRepo,
      this.customerRepo,
      this.workerRepo,
      this.expenseRepo,
      this.reminderRepo,
      this.auditRepo
    );
    this.reminderService = new ReminderService(
      this.reminderRepo,
      this.milkRepo,
      this.inventoryRepo,
      this.deliveryRepo,
      this.vaccineRepo,
      this.breedingRepo,
      this.healthRepo,
      this.settingsRepo,
      this.animalRepo
    );
    this.reportService = new ReportService(
      this.milkRepo,
      this.feedRepo,
      this.deliveryRepo,
      this.paymentRepo,
      this.expenseRepo,
      this.animalRepo,
      this.workerRepo
    );
    this.auditBackupService = new AuditBackupService(
      this.animalRepo,
      this.milkRepo,
      this.feedRepo,
      this.inventoryRepo,
      this.healthRepo,
      this.vaccineRepo,
      this.breedingRepo,
      this.growthRepo,
      this.customerRepo,
      this.deliveryRepo,
      this.paymentRepo,
      this.workerRepo,
      this.expenseRepo,
      this.reminderRepo,
      this.settingsRepo,
      this.auditRepo
    );
    this.csvService = new CsvDataService(this.db);
    this.syncService = new SyncService(this.db, this.auditBackupService, this.reminderRepo);

    await this.reminderService.runStartupEvaluation();
    this.initialized = true;
  }

  private async ensureInit(): Promise<void> {
    if (!this.initialized) {
      await this.init();
    }
  }

  // --- ANIMALS ---
  async getAnimals(params?: { sex?: 'Female' | 'Male'; status?: string; group?: string }) {
    await this.ensureInit();
    return this.animalService.listAnimals(params);
  }

  async getAnimal(id: string) {
    await this.ensureInit();
    return this.animalService.getAnimal(id);
  }

  async createAnimal(data: any) {
    await this.ensureInit();
    return this.animalService.registerAnimal(data);
  }

  async updateAnimal(id: string, data: any) {
    await this.ensureInit();
    return this.animalService.updateAnimal(id, data, data.reason);
  }

  async deleteAnimal(id: string) {
    await this.ensureInit();
    await this.animalRepo.purgeAnimalCompletely(id);
    return { success: true, id };
  }

  async markSold(id: string, data: { saleDate: string; buyer: string; salePrice: number; notes?: string }) {
    await this.ensureInit();
    return this.animalService.markSold(id, data.saleDate, data.buyer, data.salePrice, data.notes);
  }

  async markDeceased(id: string, data: { deathDate: string; deathReason: string; notes?: string }) {
    await this.ensureInit();
    return this.animalService.markDeceased(id, data.deathDate, data.deathReason, data.notes);
  }

  async getTimeline(id: string) {
    await this.ensureInit();
    return this.animalService.getTimeline(id);
  }

  async deleteStatusHistory(histId: string) {
    await this.ensureInit();
    await this.animalRepo.deleteStatusHistory?.(histId);
    return { success: true };
  }

  async bulkUpdateGroup(animalIds: string[], newGroup: string, reason?: string) {
    await this.ensureInit();
    return this.animalService.bulkUpdateGroup(animalIds, newGroup, reason);
  }

  // --- MILK ---
  async getMilkShifts() {
    await this.ensureInit();
    return this.milkRepo.getShifts();
  }

  async saveMilkShift(shift: any) {
    await this.ensureInit();
    return this.milkRepo.saveShift(shift);
  }

  async deleteMilkShift(id: string) {
    await this.ensureInit();
    if (this.milkRepo.deleteShift) {
      return this.milkRepo.deleteShift(id);
    }
    return true;
  }

  // ─── Daily-Grain Milk API (Primary) ─────────────────────────────────────────

  async getMilkTotals(fromDate?: string, toDate?: string) {
    await this.ensureInit();
    // Returns daily-grain rows (one per day) — new primary milk table
    return this.milkRepo.listDailyTotals(fromDate, toDate);
  }

  async saveMilkTotal(data: any) {
    await this.ensureInit();
    return this.milkService.saveTotalMilk(data);
  }

  async updateDailyMilk(date: string, data: any) {
    await this.ensureInit();
    const existing = await this.milkRepo.findDailyTotal(date);
    const morning = Number(data.morningLitres ?? existing?.morningLitres ?? 0);
    const evening = Number(data.eveningLitres ?? existing?.eveningLitres ?? 0);
    const other = Number(data.otherLitres ?? existing?.otherLitres ?? 0);
    const total = Math.round((morning + evening + other) * 100) / 100;
    return this.milkRepo.upsertDailyTotal({
      date,
      totalLitres: total,
      morningLitres: morning,
      eveningLitres: evening,
      otherLitres: other,
      shiftBreakdown: { Morning: morning, Evening: evening, ...(other > 0 ? { Other: other } : {}) },
      avgFatPercent: data.avgFatPercent ?? existing?.avgFatPercent,
      avgLr: data.avgLr ?? existing?.avgLr,
      avgSnfPercent: data.avgSnfPercent ?? existing?.avgSnfPercent,
      calculatedRate: data.calculatedRate ?? existing?.calculatedRate,
      calculatedAmount: data.calculatedAmount ?? existing?.calculatedAmount,
      milkingCows: existing?.milkingCows ?? 0,
      mode: existing?.mode ?? 'total',
      notes: data.notes ?? existing?.notes,
      updatedAt: new Date().toISOString(),
    });
  }

  async deleteDailyMilk(date: string) {
    await this.ensureInit();
    await this.milkRepo.deleteDailyTotal?.(date);
    return { success: true };
  }

  async deleteIndividualDailyMilk(date: string, animalId: string) {
    await this.ensureInit();
    await this.milkRepo.deleteIndividualDaily?.(date, animalId);
    return { success: true };
  }

  async getMilkAllocations(fromDate?: string, toDate?: string) {
    await this.ensureInit();
    return (await this.milkRepo.listAllocations?.(fromDate, toDate)) || [];
  }

  async saveMilkAllocation(data: { date: string; calfLitres: number; farmUseLitres: number; notes?: string }) {
    await this.ensureInit();
    return this.milkRepo.saveAllocation?.({
      id: `ALLOC_${data.date}`,
      date: data.date,
      calfLitres: Number(data.calfLitres || 0),
      farmUseLitres: Number(data.farmUseLitres || 0),
      notes: data.notes,
      updatedAt: new Date().toISOString(),
    });
  }

  async deleteMilkAllocation(date: string) {
    await this.ensureInit();
    await this.milkRepo.deleteAllocation?.(date);
    return { success: true };
  }

  async updateIndividualDailyMilk(
    date: string,
    animalId: string,
    data: { morningLitres: number; eveningLitres: number; otherLitres: number }
  ) {
    await this.ensureInit();
    const morning = Number(data.morningLitres || 0);
    const evening = Number(data.eveningLitres || 0);
    const other = Number(data.otherLitres || 0);
    const total = Math.round((morning + evening + other) * 100) / 100;
    await this.milkRepo.upsertIndividualDailyBatch(date, [
      {
        date,
        animalId,
        totalLitres: total,
        morningLitres: morning,
        eveningLitres: evening,
        otherLitres: other,
        shiftBreakdown: { Morning: morning, Evening: evening, ...(other > 0 ? { Other: other } : {}) },
        updatedAt: new Date().toISOString(),
      },
    ]);
    return { success: true, date, animalId, totalLitres: total };
  }

  async getMilkDailyTotals(fromDate?: string, toDate?: string) {
    await this.ensureInit();
    return this.milkRepo.listDailyTotals(fromDate, toDate);
  }

  async getMilkIndividualDaily(date?: string, animalId?: string) {
    await this.ensureInit();
    return this.milkRepo.listIndividualDaily(date, animalId);
  }

  async getAnimalDailyMilkHistory(animalId: string, limit?: number) {
    await this.ensureInit();
    return this.milkRepo.listAnimalDailyHistory(animalId, limit);
  }

  async getDailyMilkAudit(date?: string, module?: string) {
    await this.ensureInit();
    return this.milkRepo.listDailyAudit(date, module);
  }

  async revertDailyMilkEntry(auditId: string) {
    await this.ensureInit();
    return this.milkService.revertDailyEntry(auditId);
  }

  // ─── Legacy compat (kept for backward compat) ───────────────────────────────

  async unlockMilkShift(_date: string, _shift: string, _reason: string) {
    // No-op in daily-grain architecture — no locked shifts
    return null;
  }

  async getMilkIndividual(date: string, _shift: string) {
    await this.ensureInit();
    // Return daily individual records (shift param ignored — all shifts are merged daily)
    return this.milkRepo.listIndividualDaily(date);
  }

  async saveMilkIndividual(
    date: string,
    shift: string,
    entries: any[],
    fatPercent?: number,
    snfPercent?: number,
    lr?: number,
    calculatedRate?: number,
    calculatedAmount?: number
  ) {
    await this.ensureInit();
    return this.milkService.saveIndividualShift({
      date,
      shift,
      entries,
      fatPercent,
      lr,
      snfPercent,
      calculatedRate,
      calculatedAmount,
    });
  }

  async getAnimalMilkHistory(animalId: string) {
    await this.ensureInit();
    return this.milkRepo.listAnimalDailyHistory(animalId);
  }

  // --- FEED & INVENTORY ---
  async getFeedTransactions(fromDate?: string, toDate?: string, group?: string) {
    await this.ensureInit();
    return this.feedRepo.listTransactions(fromDate, toDate, group);
  }

  async recordFeed(data: any) {
    await this.ensureInit();
    let cowCount = data.cowCount;
    if (data.group && cowCount == null) {
      const animals = await this.animalRepo.listAll({ status: 'Active', group: data.group });
      cowCount = animals.length;
    }
    return this.feedService.recordFeedConsumption({ ...data, cowCount });
  }

  async updateFeedTransaction(id: string, data: any) {
    await this.ensureInit();
    let cowCount = data.cowCount;
    if (data.group && cowCount == null) {
      const animals = await this.animalRepo.listAll({ status: 'Active', group: data.group });
      cowCount = animals.length;
    }
    return this.feedService.updateFeedConsumption(id, { ...data, cowCount });
  }

  async deleteFeedTransaction(id: string) {
    await this.ensureInit();
    return this.feedService.deleteFeedConsumption(id);
  }

  async getInventoryItems() {
    await this.ensureInit();
    return this.feedService.getInventoryStatus();
  }

  async saveInventoryItem(data: any) {
    await this.ensureInit();
    return this.inventoryRepo.saveItem(data);
  }

  async deleteInventoryItem(id: string) {
    await this.ensureInit();
    if (this.inventoryRepo.deleteItem) {
      return this.inventoryRepo.deleteItem(id);
    }
    return true;
  }

  async deleteInventoryCategory(category: string) {
    await this.ensureInit();
    if (this.inventoryRepo.deleteCategory) {
      return this.inventoryRepo.deleteCategory(category);
    }
    return true;
  }

  async recordStockMovement(data: any) {
    await this.ensureInit();
    return this.feedService.recordStockMovement(data);
  }

  async getInventoryTransactions(itemId?: string) {
    await this.ensureInit();
    return this.inventoryRepo.listTransactions(itemId);
  }

  // --- HEALTH & VACCINATION ---
  async getHealthCases(animalId?: string, status?: string) {
    await this.ensureInit();
    return this.healthRepo.listCases({ animalId, status });
  }

  async createHealthCase(data: any) {
    await this.ensureInit();
    return this.healthBreedingService.recordHealthCase(data);
  }

  async updateHealthCase(id: string, data: any) {
    await this.ensureInit();
    return this.healthBreedingService.updateHealthCase(id, data);
  }

  async deleteHealthCase(id: string) {
    await this.ensureInit();
    await this.healthRepo.deleteCase?.(id);
    return { success: true };
  }

  async getVaccinations(animalId?: string) {
    await this.ensureInit();
    return this.vaccineRepo.listRecords({ animalId });
  }

  async recordVaccination(data: any) {
    await this.ensureInit();
    return this.healthBreedingService.recordVaccination(data);
  }

  async updateVaccination(id: string, data: any) {
    await this.ensureInit();
    const existing = (await this.vaccineRepo.listRecords()).find(v => v.id === id);
    if (!existing) throw new Error('Vaccination record not found');
    return this.vaccineRepo.updateRecord({ ...existing, ...data, id });
  }

  async deleteVaccination(id: string) {
    await this.ensureInit();
    await this.vaccineRepo.deleteRecord?.(id);
    return { success: true };
  }

  // --- BREEDING & CALVING ---
  async getBreedingRecords(animalId?: string) {
    await this.ensureInit();
    return this.breedingRepo.listRecords(animalId);
  }

  async recordBreedingEvent(data: any) {
    await this.ensureInit();
    return this.healthBreedingService.recordBreedingEvent(data);
  }

  async updateBreedingRecord(id: string, data: any) {
    await this.ensureInit();
    const existing = (await this.breedingRepo.listRecords()).find(r => r.id === id);
    if (!existing) throw new Error('Record not found');
    return this.breedingRepo.updateRecord({ ...existing, ...data, id });
  }

  async deleteBreedingRecord(id: string) {
    await this.ensureInit();
    await this.breedingRepo.deleteRecord?.(id);
    return { success: true };
  }

  async recordCalving(data: any) {
    await this.ensureInit();
    return this.healthBreedingService.recordCalvingWorkflow(data);
  }

  async getGrowth(animalId: string) {
    await this.ensureInit();
    return this.growthRepo.listByAnimal(animalId);
  }

  async recordGrowth(animalId: string, data: any) {
    await this.ensureInit();
    return this.healthBreedingService.recordGrowthMeasurement({ animalId, ...data });
  }

  async updateGrowth(id: string, data: any) {
    await this.ensureInit();
    const existing = (await this.growthRepo.listByAnimal()).find(g => g.id === id);
    if (!existing) throw new Error('Growth record not found');
    return this.growthRepo.updateMeasurement?.({ ...existing, ...data, id });
  }

  async deleteGrowth(id: string) {
    await this.ensureInit();
    await this.growthRepo.deleteMeasurement?.(id);
    return { success: true };
  }

  // --- CUSTOMERS & INVOICES ---
  async getCustomers() {
    await this.ensureInit();
    return this.customerRepo.listAll();
  }

  async createCustomer(data: any) {
    await this.ensureInit();
    return this.customerRepo.save({
      id: data.id || `CUST_${Date.now()}`,
      name: data.name,
      phone: data.phone,
      address: data.address,
      defaultRatePerL: Number(data.defaultRatePerL || data.rate || 210),
      paymentTermsDays: Number(data.paymentTermsDays || data.terms || 7),
      notes: data.notes,
      status: data.status || 'Active',
      createdAt: new Date().toISOString(),
    });
  }

  async getDeliveries(fromDate?: string, toDate?: string, customerId?: string) {
    await this.ensureInit();
    return this.deliveryRepo.listInvoices({ fromDate, toDate, customerId });
  }

  async createDelivery(data: any) {
    await this.ensureInit();
    return this.salesService.createInvoice(data);
  }

  async recordPayment(deliveryId: string, data: any) {
    await this.ensureInit();
    return this.salesService.recordPayment({ invoiceId: deliveryId, ...data });
  }

  async settlePendingDeliveries(data: {
    date: string;
    method?: 'Cash' | 'Bank Transfer' | 'Cheque' | 'Other';
    items: Array<{ invoiceId: string; ratePerL: number }>;
    notes?: string;
  }) {
    await this.ensureInit();
    return this.salesService.settlePendingInvoices(data);
  }

  async getPayments() {
    await this.ensureInit();
    return this.paymentRepo.listAll();
  }

  async updateDelivery(id: string, data: any) {
    await this.ensureInit();
    const existing = await this.deliveryRepo.findById(id);
    if (!existing) throw new Error('Invoice not found');
    const litres = data.litres != null ? Number(data.litres) : existing.litres;
    const ratePerL = data.ratePerL != null ? Number(data.ratePerL) : existing.ratePerL;
    const totalAmount = data.totalAmount != null ? Number(data.totalAmount) : Math.round(litres * ratePerL * 100) / 100;
    const paidAmount = data.paidAmount != null ? Number(data.paidAmount) : existing.paidAmount;
    const remainingBalance = Math.max(0, Math.round((totalAmount - paidAmount) * 100) / 100);
    const status = remainingBalance <= 0 ? 'Paid' : paidAmount > 0 ? 'Partially Paid' : 'Pending';
    return this.deliveryRepo.saveInvoice({
      ...existing,
      ...data,
      id,
      litres,
      ratePerL,
      totalAmount,
      paidAmount,
      remainingBalance,
      status,
      updatedAt: new Date().toISOString(),
    });
  }

  async deleteDelivery(id: string) {
    await this.ensureInit();
    await this.deliveryRepo.deleteInvoice?.(id);
    return { success: true };
  }

  // --- WORKERS & EXPENSES ---
  async getWorkers() {
    await this.ensureInit();
    return this.workerRepo.listWorkers();
  }

  async createWorker(data: any) {
    await this.ensureInit();
    return this.workerRepo.saveWorker({
      id: data.id || `WKR_${Date.now()}`,
      name: data.name,
      phone: data.phone,
      role: data.role || 'Milker',
      joiningDate: data.joiningDate || new Date().toISOString().slice(0, 10),
      monthlySalary: Number(data.monthlySalary || 0),
      status: data.status || 'Active',
      notes: data.notes,
      createdAt: new Date().toISOString(),
    });
  }

  async getWorkerLedger(workerId: string) {
    await this.ensureInit();
    return this.salesService.getWorkerLedger(workerId);
  }

  async recordWorkerTx(workerId: string, data: any) {
    await this.ensureInit();
    return this.salesService.recordWorkerTransaction({ workerId, ...data });
  }

  async deleteWorker(workerId: string) {
    await this.ensureInit();
    return this.workerRepo.deleteWorker(workerId);
  }

  async getExpenses(fromDate?: string, toDate?: string, category?: string) {
    await this.ensureInit();
    return this.expenseRepo.listExpenses({ fromDate, toDate, category });
  }

  async recordExpense(data: any) {
    await this.ensureInit();
    return this.salesService.recordExpense(data);
  }

  async updateExpense(id: string, data: any) {
    await this.ensureInit();
    const existing = this.expenseRepo.findExpenseById ? await this.expenseRepo.findExpenseById(id) : null;
    if (!existing) throw new Error(`Expense ${id} not found.`);
    return this.expenseRepo.updateExpense({
      ...existing,
      ...data,
      id,
      amount: data.amount != null ? Number(data.amount) : existing.amount,
    });
  }

  async deleteExpense(id: string) {
    await this.ensureInit();
    if (this.expenseRepo.deleteExpense) {
      await this.expenseRepo.deleteExpense(id);
    }
    return { success: true };
  }

  // --- REMINDERS & NOTIFICATIONS ---
  async getTasks(status?: string) {
    await this.ensureInit();
    await this.reminderService.syncTaskStatuses();
    return this.reminderRepo.listTasks(status);
  }

  async createTask(data: any) {
    await this.ensureInit();
    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const localTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const dueDate = data.dueDate || localDate;
    const dueTime = data.dueTime || '09:00';
    let computedStatus = data.status;
    if (!computedStatus) {
      if (dueDate < localDate) computedStatus = 'Overdue';
      else if (dueDate === localDate && dueTime <= localTime) computedStatus = 'Due';
      else computedStatus = 'Scheduled';
    }
    return this.reminderRepo.saveTask({
      id: data.id || `TASK_${Date.now()}`,
      title: data.title,
      sourceModule: data.sourceModule || 'manual',
      dueDate,
      dueTime,
      status: computedStatus,
      notes: data.notes,
      createdAt: new Date().toISOString(),
    });
  }

  async completeTask(id: string) {
    await this.ensureInit();
    return this.reminderRepo.completeTask(id);
  }

  async deleteTask(id: string) {
    await this.ensureInit();
    return this.reminderRepo.deleteTask(id);
  }

  async getNotificationsSummary() {
    await this.ensureInit();
    return this.reminderService.getNotificationCenterSummary();
  }

  // --- REPORTS ---
  async getFinancialReport(fromDate?: string, toDate?: string) {
    await this.ensureInit();
    const today = new Date().toISOString().slice(0, 10);
    return this.reportService.generateFinancialReport(fromDate || '2000-01-01', toDate || today);
  }

  async getHerdStatistics() {
    await this.ensureInit();
    return this.reportService.getHerdStatistics();
  }

  // --- SETTINGS, AUDIT & BACKUP ---
  async getSettings() {
    await this.ensureInit();
    return this.settingsRepo.getSettings();
  }

  async saveSettings(data: any) {
    await this.ensureInit();
    return this.settingsRepo.saveSettings(data);
  }

  async getGroups() {
    await this.ensureInit();
    return this.settingsRepo.getGroups();
  }

  async saveGroups(groups: string[]) {
    await this.ensureInit();
    return this.settingsRepo.saveGroups(groups);
  }

  async getDatabaseHealth() {
    await this.ensureInit();
    return this.auditBackupService.getDatabaseHealth();
  }

  async cleanDatabase() {
    await this.ensureInit();
    return this.auditBackupService.cleanDatabase();
  }

  async getAuditLogs() {
    return [];
  }

  validateBackup(content: any) {
    return this.auditBackupService.validateBackupFile(content);
  }

  async generateBackup() {
    await this.ensureInit();
    return this.auditBackupService.generateFullBackup();
  }

  async restoreBackup(payload: any, mode: 'merge' | 'replace' = 'merge') {
    await this.ensureInit();
    return this.auditBackupService.restoreFromBackup(payload, { mode });
  }

  // --- SYNC ENGINE ---
  async getSyncInfo() {
    await this.ensureInit();
    return { ...this.syncService.ensureIdentity(), schemaVersion: 10, lanUrls: [] as string[] };
  }

  async updateSyncConfig(cfg: any) {
    await this.ensureInit();
    return this.syncService.updateConfig(cfg);
  }

  async getSyncConflicts(status?: 'pending' | 'resolved') {
    await this.ensureInit();
    return this.syncService.listConflicts(status);
  }

  async resolveSyncConflict(conflictId: string, choice: 'keep_local' | 'keep_remote') {
    await this.ensureInit();
    return this.syncService.resolveConflict(conflictId, choice);
  }

  async getSyncLogs() {
    await this.ensureInit();
    return this.syncService.listLogs(30);
  }

  async getSyncDevices() {
    await this.ensureInit();
    return this.syncService.listDevices();
  }

  async approveSyncDevice(deviceId: string, customName?: string, priority?: number) {
    await this.ensureInit();
    return this.syncService.approveDevice(deviceId, customName, priority);
  }

  async rejectSyncDevice(deviceId: string) {
    await this.ensureInit();
    return this.syncService.rejectDevice(deviceId);
  }

  async syncWithPeer(peerUrl: string, pin: string, fallbackUrls: string[] = [], onProgress?: (status: string) => void) {
    if (this.syncLock) {
      return this.syncLock;
    }
    const run = this.runSyncWithPeerInternal(peerUrl, pin, fallbackUrls, onProgress);
    this.syncLock = run;
    try {
      return await run;
    } finally {
      this.syncLock = null;
    }
  }

  private async runSyncWithPeerInternal(peerUrl: string, pin: string, fallbackUrls: string[] = [], onProgress?: (status: string) => void) {
    await this.ensureInit();
    onProgress?.('Connecting to Admin Laptop...');
    const candidates = [peerUrl, ...fallbackUrls]
      .flatMap(u => {
        const s = String(u || '').trim().replace(/\/+$/, '');
        if (!s) return [];
        const withProto = /^https?:\/\//i.test(s) ? s : `http://${s}`;
        // Local LAN / Hotspot IPs on :3001 use HTTP (no TLS); auto-convert https://LAN -> http://LAN
        if (/^https:\/\/(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|localhost)/i.test(withProto)) {
          return [withProto.replace(/^https:\/\//i, 'http://')];
        }
        if (/^https:\/\/.+:3001$/i.test(withProto)) {
          return [withProto.replace(/^https:\/\//i, 'http://'), withProto];
        }
        return [withProto];
      })
      .filter(Boolean);
    if (candidates.length === 0) throw new Error('Peer URL is required.');
    const identity = this.syncService.ensureIdentity();
    this.syncService.updateConfig({ peerUrl: candidates[0] });

    // Step 1: Fast handshake / pairing check (avoids uploading full payload before Laptop approves)
    let activeUrl: string | null = null;
    let lastErr: any = null;
    for (const url of candidates) {
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 8000);
        const pairRes = await fetch(`${url}/api/sync/request-pair`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pin: pin.trim(),
            deviceId: identity.deviceId,
            deviceName: identity.deviceName,
          }),
          signal: ctrl.signal,
        });
        clearTimeout(tid);
        const pairData = await pairRes.json().catch(() => ({}));
        if (!pairRes.ok) {
          throw new Error(pairData.error || `Pairing failed (HTTP ${pairRes.status})`);
        }
        if (pairData.status === 'rejected') {
          throw new Error('Connection request was rejected by Laptop admin.');
        }
        if (pairData.status !== 'approved') {
          return { pendingApproval: true, message: 'Connection request sent to Laptop! Please tap Accept on Laptop → Settings → Sync, then tap Sync again.' };
        }
        activeUrl = url;
        break;
      } catch (err: any) {
        if (err?.message?.includes('PIN') || err?.message?.includes('rejected')) {
          throw err;
        }
        lastErr = err;
      }
    }

    if (!activeUrl) {
      throw new Error(
        `Could not reach Laptop at ${candidates.join(' or ')}. Make sure both are on same Wi-Fi/Hotspot and Windows Firewall allows port 3001. (${lastErr?.message || 'Timeout'})`
      );
    }

    onProgress?.('Checking changes & syncing...');
    const since = this.syncService.getMeta('last_sync_at') || '';
    const localPayload = await this.auditBackupService.generateDeltaBackup(since || undefined);
    const exCtrl = new AbortController();
    const exTid = setTimeout(() => exCtrl.abort(), 15000);
    let res: Response;
    try {
      res = await fetch(`${activeUrl}/api/sync/exchange`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: pin.trim(),
          deviceId: identity.deviceId,
          peerName: identity.deviceName,
          peerUrl: activeUrl,
          payload: localPayload,
          since: since || undefined,
        }),
        signal: exCtrl.signal,
      });
    } finally {
      clearTimeout(exTid);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Sync failed (HTTP ${res.status})`);
    }
    const { summary, conflicts, authoritativeBackup, isIncremental, syncCursor } = data;
    if (authoritativeBackup?.data) {
      const actualHash = hashSyncObject(authoritativeBackup.data);
      if (summary?.checksum && actualHash !== summary.checksum) {
        throw new Error('Sync checksum verification failed. Local database was NOT modified.');
      }
      onProgress?.(`Saving ${summary?.pushedCount ?? ''} synced records to phone...`.replace(/\s+/g, ' ').trim());
      await new Promise(r => setTimeout(r, 20));
      await this.auditBackupService.restoreFromBackup(authoritativeBackup, {
        mode: isIncremental ? 'merge' : 'replace',
      });
      await (this.animalRepo as any).db?.flushSave?.();
    }
    this.syncService.setMeta('last_sync_at', syncCursor || summary?.syncedAt || new Date().toISOString());
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('ba_last_synced_write_at', localStorage.getItem('ba_local_write_at') || String(Date.now()));
      } catch {}
    }
    return { summary, conflicts, dataVersion: data.dataVersion, isIncremental };
  }

  // --- ATTACHMENTS ---
  async saveAttachment(meta: {
    entityType: 'ANIMAL' | 'HEALTH' | 'VACCINE' | 'EXPENSE' | 'INVOICE' | 'OTHER';
    entityId: string;
    fileName: string;
    mimeType: string;
    fileData: Uint8Array | string;
  }) {
    await this.ensureInit();
    let localPath = '';
    if (this.storage) {
      localPath = await this.storage.saveFile(meta.fileName, meta.fileData, meta.mimeType);
    }
    return this.attachmentRepo.saveMetadata({
      id: `ATT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      entityType: meta.entityType,
      entityId: meta.entityId,
      fileName: meta.fileName,
      mimeType: meta.mimeType,
      sizeBytes: typeof meta.fileData === 'string' ? meta.fileData.length : meta.fileData.byteLength,
      localPath,
      createdAt: new Date().toISOString(),
    });
  }

  async getAttachments(entityType: string, entityId: string) {
    await this.ensureInit();
    return this.attachmentRepo.getMetadata(entityType, entityId);
  }

  async deleteAttachment(id: string) {
    await this.ensureInit();
    return this.attachmentRepo.deleteMetadata(id);
  }

  // --- CSV IMPORT / EXPORT ---
  async previewCsv(module: 'ANIMALS' | 'MILK' | 'CUSTOMERS', text: string) {
    await this.ensureInit();
    if (module === 'ANIMALS') return this.csvService.previewAnimalsCsv(text);
    if (module === 'MILK') return this.csvService.previewMilkCsv(text);
    return this.csvService.previewCustomersCsv(text);
  }

  async executeCsvImport(preview: any, user: string = 'Operator') {
    await this.ensureInit();
    return this.csvService.executeImport(preview, user);
  }

  async exportAnimalsCsv() {
    await this.ensureInit();
    return this.csvService.exportAnimalsCsv();
  }

  async exportMilkCsv() {
    await this.ensureInit();
    return this.csvService.exportMilkCsv();
  }

  async resetAllData() {
    await this.ensureInit();
    const protectedTables = new Set([
      'schema_migrations',
      'farm_settings',
      'groups_list',
      'sqlite_sequence',
    ]);
    const rows = this.db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type='table'"
    );
    const tables = rows.map(r => r.name).filter(name => !protectedTables.has(name));

    this.db.run('PRAGMA foreign_keys = OFF;');
    for (const t of tables) {
      try {
        this.db.run(`DELETE FROM "${t}";`);
      } catch {
        // ignore missing tables
      }
    }
    this.db.run('PRAGMA foreign_keys = ON;');
    try {
      this.db.exec('VACUUM;');
    } catch {
      // ignore vacuum errors
    }
    this.db.save();
    return { success: true, clearedTables: tables };
  }
}
