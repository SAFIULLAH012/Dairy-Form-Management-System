import { FarmTaskReminder, TaskStatus } from '../types.ts';
import { addDays } from '../calculations.ts';
import {
  IReminderRepository,
  IMilkRepository,
  IInventoryRepository,
  IDeliveryRepository,
  IVaccinationRepository,
  IBreedingRepository,
  IHealthRepository,
  ISettingsRepository,
  IAnimalRepository,
} from '../repositories.ts';

export class ReminderService {
  constructor(
    private reminderRepo: IReminderRepository,
    private milkRepo: IMilkRepository,
    private inventoryRepo: IInventoryRepository,
    private deliveryRepo: IDeliveryRepository,
    private vaccineRepo: IVaccinationRepository,
    private breedingRepo: IBreedingRepository,
    private healthRepo: IHealthRepository,
    private settingsRepo: ISettingsRepository,
    private animalRepo?: IAnimalRepository
  ) {}

  /**
   * Safe evaluation on application startup.
   * Evaluates due/overdue status of tasks and checks for operational gaps
   * (e.g. missing daily milk, low inventory, overdue invoices).
   * Does NOT alter historical facts.
   */
  private getLocalDateStr(d: Date = new Date()): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private getLocalTimeStr(d: Date = new Date()): string {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  async syncTaskStatuses(currentDate?: string, currentTime?: string): Promise<void> {
    const now = new Date();
    const localDate = currentDate || this.getLocalDateStr(now);
    const localTime = currentTime || this.getLocalTimeStr(now);
    const tasks = await this.reminderRepo.listTasks();
    for (const t of tasks) {
      if (t.status === 'Completed' || t.status === 'Cancelled') continue;
      const dueTime = t.dueTime || '09:00';
      let newStatus: TaskStatus = t.status;
      if (t.dueDate < localDate) {
        newStatus = 'Overdue';
      } else if (t.dueDate === localDate) {
        newStatus = dueTime <= localTime ? 'Due' : 'Scheduled';
      } else {
        newStatus = 'Scheduled';
      }
      if (newStatus !== t.status) {
        await this.reminderRepo.saveTask({ ...t, status: newStatus });
      }
    }
  }

  async runStartupEvaluation(currentDate: string = this.getLocalDateStr()) {
    const tasks = await this.reminderRepo.listTasks();
    const currentTime = this.getLocalTimeStr();

    // Clean up any legacy Health & Vaccination reminder tasks (Health & Vet notifications disabled)
    for (const t of tasks) {
      if (
        t.sourceModule === 'health' ||
        t.sourceModule === 'vaccination' ||
        t.id.startsWith('TASK_HEALTH_') ||
        t.id.startsWith('TASK_VAC_')
      ) {
        await this.reminderRepo.deleteTask?.(t.id).catch(() => {});
      }
    }

    // 1. Auto-promote Female animals through life stages based on DOB (Calf -> Heifer -> Adult)
    if (this.animalRepo) {
      const activeAnimals = await this.animalRepo.listAll({ status: 'Active' });
      const curDateObj = new Date(currentDate + 'T00:00:00Z');
      const nowIso = new Date().toISOString();
      for (const a of activeAnimals) {
        if (a.sex !== 'Female' || !a.dob) continue;
        const dobDate = new Date(a.dob + 'T00:00:00Z');
        if (isNaN(dobDate.getTime())) continue;
        const ageMonths =
          (curDateObj.getUTCFullYear() - dobDate.getUTCFullYear()) * 12 +
          (curDateObj.getUTCMonth() - dobDate.getUTCMonth()) -
          (curDateObj.getUTCDate() < dobDate.getUTCDate() ? 1 : 0);

        if (a.stage === 'Calf' && ageMonths >= 12 && ageMonths < 24) {
          const nextGroup = a.group === 'Calf' || a.group === 'Calves' ? 'Heifer' : a.group;
          await this.animalRepo.update({
            ...a,
            stage: 'Heifer',
            group: nextGroup,
            updatedAt: nowIso,
          });
          await this.animalRepo.addStatusHistory({
            id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            animalId: a.id,
            changeType: 'STAGE',
            oldValue: 'Calf',
            newValue: 'Heifer',
            date: currentDate,
            reason: `Auto-promoted at ${ageMonths} months of age`,
            user: 'System',
            createdAt: nowIso,
          }).catch(() => {});

          const autoKey = `STAGE_HEIFER_${a.id}`;
          const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
          if (!existing) {
            const label = a.cowNumber || a.tag1 || a.id;
            await this.reminderRepo.saveTask({
              id: `TASK_STAGE_${a.id}_${Date.now()}`,
              title: `Stage Updated: ${label} (Calf → Heifer)`,
              sourceModule: 'breeding',
              dueDate: currentDate,
              dueTime: '09:00',
              status: 'Due',
              linkedRecordId: a.id,
              autoKey,
              notes: `${label} reached ${ageMonths} months (DOB: ${a.dob}) and automatically moved from Calf to Heifer.`,
              createdAt: nowIso,
            });
          }
        } else if ((a.stage === 'Calf' || a.stage === 'Heifer') && ageMonths >= 24) {
          const oldStage = a.stage;
          const isJuvenileGroup = ['Calf', 'Calves', 'Heifer', 'Heifers'].includes(a.group);
          const nextGroup = isJuvenileGroup ? (a.milkStatus === 'Milking' ? 'High' : 'Dry') : a.group;
          const nextRepro = a.reproStatus === 'Pending' ? 'Open' : a.reproStatus;
          await this.animalRepo.update({
            ...a,
            stage: 'Adult',
            group: nextGroup,
            reproStatus: nextRepro,
            updatedAt: nowIso,
          });
          await this.animalRepo.addStatusHistory({
            id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            animalId: a.id,
            changeType: 'STAGE',
            oldValue: oldStage,
            newValue: 'Adult',
            date: currentDate,
            reason: `Auto-promoted to Adult at ${ageMonths} months of age`,
            user: 'System',
            createdAt: nowIso,
          }).catch(() => {});

          const autoKey = `STAGE_ADULT_${a.id}`;
          const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
          if (!existing) {
            const label = a.cowNumber || a.tag1 || a.id;
            await this.reminderRepo.saveTask({
              id: `TASK_STAGE_ADULT_${a.id}_${Date.now()}`,
              title: `Stage Updated: ${label} (${oldStage} → Adult)`,
              sourceModule: 'breeding',
              dueDate: currentDate,
              dueTime: '09:00',
              status: 'Due',
              linkedRecordId: a.id,
              autoKey,
              notes: `${label} reached ${ageMonths} months (DOB: ${a.dob}) and automatically moved from ${oldStage} to Adult.`,
              createdAt: nowIso,
            });
          }
        }
      }
    }

    // 1b. Sync upcoming Expected Pregnancy Check, Expected Calving, Dry-off & Heat Check tasks (1 day prior)
    try {
      const breedRecs = await this.breedingRepo.listRecords();
      for (const b of breedRecs) {
        if (b.expectedCheckDate && b.status !== 'Confirmed Pregnant' && b.status !== 'Completed') {
          const remindDate = addDays(b.expectedCheckDate, -1);
          if (remindDate && remindDate >= currentDate) {
            const autoKey = `BREED_CHECK_${b.id}`;
            const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
            if (!existing) {
              await this.reminderRepo.saveTask({
                id: `TASK_CHECK_${b.id}`,
                title: `Pregnancy Check Tomorrow: Cow ${b.animalId}`,
                sourceModule: 'breeding',
                dueDate: remindDate,
                dueTime: '09:00',
                status: remindDate === currentDate && currentTime >= '09:00' ? 'Due' : 'Scheduled',
                linkedRecordId: b.id,
                autoKey,
                notes: `60-day pregnancy check due on ${b.expectedCheckDate}`,
                createdAt: new Date().toISOString(),
              });
            }
          }
        }
        if (b.expectedCalvingDate && b.expectedCalvingDate >= currentDate && b.status !== 'Completed') {
          const remindDate = addDays(b.expectedCalvingDate, -3);
          const autoKey = `BREED_CALV_${b.id}`;
          const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
          if (!existing && remindDate) {
            await this.reminderRepo.saveTask({
              id: `TASK_CALV_${b.id}`,
              title: `Delivery in 3 Days: Cow ${b.animalId}`,
              sourceModule: 'breeding',
              dueDate: remindDate,
              dueTime: '09:00',
              status: remindDate < currentDate || (remindDate === currentDate && currentTime >= '09:00') ? 'Due' : 'Scheduled',
              linkedRecordId: b.id,
              autoKey,
              notes: `Expected delivery/calving date: ${b.expectedCalvingDate}`,
              createdAt: new Date().toISOString(),
            });
          }
        }
        if (b.recommendedDryOffDate && b.recommendedDryOffDate >= currentDate && b.status !== 'Completed') {
          const remindDate = addDays(b.recommendedDryOffDate, -1);
          const autoKey = `BREED_DRY_${b.id}`;
          const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
          if (!existing && remindDate) {
            await this.reminderRepo.saveTask({
              id: `TASK_DRY_${b.id}`,
              title: `Dry-Off Tomorrow: Cow ${b.animalId}`,
              sourceModule: 'breeding',
              dueDate: remindDate,
              dueTime: '09:00',
              status: remindDate < currentDate || (remindDate === currentDate && currentTime >= '09:00') ? 'Due' : 'Scheduled',
              linkedRecordId: b.id,
              autoKey,
              notes: `Recommended dry-off date: ${b.recommendedDryOffDate}`,
              createdAt: new Date().toISOString(),
            });
          }
        }
        if (b.expectedNextHeatDate && b.expectedNextHeatDate >= currentDate) {
          const remindDate = b.date ? addDays(b.date, 19) : addDays(b.expectedNextHeatDate, -1);
          const autoKey = `BREED_HEAT_${b.id}`;
          const existing = await this.reminderRepo.findTaskByAutoKey(autoKey);
          if (!existing && remindDate) {
            await this.reminderRepo.saveTask({
              id: `TASK_HEAT_${b.id}`,
              title: `Heat Check Tomorrow (Day 20): Cow ${b.animalId}`,
              sourceModule: 'breeding',
              dueDate: remindDate,
              dueTime: '09:00',
              status: remindDate < currentDate || (remindDate === currentDate && currentTime >= '09:00') ? 'Due' : 'Scheduled',
              linkedRecordId: b.id,
              autoKey,
              notes: `20-day heat check due on ${addDays(remindDate, 1)}`,
              createdAt: new Date().toISOString(),
            });
          }
        }
      }
    } catch {}

    // 2. Update task statuses accurately using local date and dueTime
    await this.syncTaskStatuses(currentDate, currentTime);

    // Daily milking shift notifications are disabled per user request; clean up any legacy DAILY_MILK_ tasks
    for (const t of tasks) {
      if (t.autoKey?.startsWith('DAILY_MILK_') || (t.sourceModule === 'milk' && t.title?.includes('Milking Shift'))) {
        await this.reminderRepo.deleteTask(t.id).catch(() => {});
      }
    }

    // 3. Low stock inventory scan
    const invItems = await this.inventoryRepo.listItems();
    for (const item of invItems) {
      if (item.currentStock <= item.minStockThreshold) {
        const autoKey = `LOW_STOCK_${item.id}`;
        const existingTask = await this.reminderRepo.findTaskByAutoKey(autoKey);
        if (!existingTask) {
          await this.reminderRepo.saveTask({
            id: `TASK_STOCK_${item.id}`,
            title: `Low Stock: ${item.name} (${item.currentStock} ${item.unit} left)`,
            sourceModule: 'inventory',
            dueDate: currentDate,
            dueTime: '08:00',
            status: 'Due',
            autoKey,
            linkedRecordId: item.id,
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    // 4. Overdue invoice scan
    const invoices = await this.deliveryRepo.listInvoices();
    for (const inv of invoices) {
      if (inv.remainingBalance > 0 && inv.dueDate < currentDate) {
        const autoKey = `OVERDUE_INV_${inv.id}`;
        const existingTask = await this.reminderRepo.findTaskByAutoKey(autoKey);
        if (!existingTask) {
          await this.reminderRepo.saveTask({
            id: `TASK_INV_${inv.id}`,
            title: `Payment Overdue: ${inv.customerName} (${inv.remainingBalance})`,
            sourceModule: 'deliveries',
            dueDate: inv.dueDate,
            dueTime: '10:00',
            status: 'Overdue',
            autoKey,
            linkedRecordId: inv.id,
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    // 5. Vaccination notifications disabled per user preference.
  }

  async getNotificationCenterSummary(currentDate: string = new Date().toISOString().slice(0, 10)) {
    const tasks = await this.reminderRepo.listTasks();
    const activeTasks = tasks.filter(t => t.status !== 'Completed' && t.status !== 'Cancelled');

    const overdue = activeTasks.filter(t => t.status === 'Overdue');
    const dueToday = activeTasks.filter(t => t.dueDate === currentDate && t.status !== 'Overdue');
    const dueSoon = activeTasks.filter(t => t.dueDate > currentDate);

    return {
      totalPending: activeTasks.length,
      overdue,
      dueToday,
      dueSoon,
      byModule: {
        milk: activeTasks.filter(t => t.sourceModule === 'milk'),
        feed: activeTasks.filter(t => t.sourceModule === 'feed'),
        inventory: activeTasks.filter(t => t.sourceModule === 'inventory'),
        health: activeTasks.filter(t => t.sourceModule === 'health'),
        vaccination: activeTasks.filter(t => t.sourceModule === 'vaccination'),
        breeding: activeTasks.filter(t => t.sourceModule === 'breeding'),
        deliveries: activeTasks.filter(t => t.sourceModule === 'deliveries'),
        workers: activeTasks.filter(t => t.sourceModule === 'workers'),
      },
    };
  }
}
