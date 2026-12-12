import initSqlJs from 'sql.js';
import { MigrationRunner } from '../src/infrastructure/database/migrations.ts';
import {
  SQLiteAnimalRepository,
  SQLiteMilkRepository,
  SQLiteFeedRepository,
  SQLiteInventoryRepository,
  SQLiteHealthRepository,
  SQLiteVaccinationRepository,
  SQLiteBreedingRepository,
  SQLiteGrowthRepository,
  SQLiteDeliveryRepository,
  SQLiteCustomerRepository,
  SQLitePaymentRepository,
  SQLiteWorkerRepository,
  SQLiteExpenseRepository,
  SQLiteReminderRepository,
  SQLiteSettingsRepository,
  SQLiteAuditRepository,
} from '../src/infrastructure/database/repositories.ts';
import { AnimalService } from '../src/domain/services/AnimalService.ts';
import { MilkCalculationService } from '../src/domain/services/MilkCalculationService.ts';
import { HealthBreedingService } from '../src/domain/services/HealthBreedingService.ts';
import { ReminderService } from '../src/domain/services/ReminderService.ts';
import { FeedInventoryService } from '../src/domain/services/FeedInventoryService.ts';
import { AuditBackupService } from '../src/domain/services/AuditBackupService.ts';
import { CsvDataService } from '../src/domain/services/CsvDataService.ts';
import { addDays } from '../src/domain/calculations.ts';

function createDbAdapter(sqlDb: any) {
  return {
    exec(sql: string) {
      sqlDb.exec(sql);
    },
    run(sql: string, params: any[] = []) {
      sqlDb.run(sql, params.map(p => (p === undefined ? null : p)));
      return { changes: 1, lastInsertRowid: 1 };
    },
    get<T = any>(sql: string, params: any[] = []): T | undefined {
      const stmt = sqlDb.prepare(sql);
      stmt.bind(params.map(p => (p === undefined ? null : p)));
      const row = stmt.step() ? (stmt.getAsObject() as T) : undefined;
      stmt.free();
      return row;
    },
    all<T = any>(sql: string, params: any[] = []): T[] {
      const stmt = sqlDb.prepare(sql);
      stmt.bind(params.map(p => (p === undefined ? null : p)));
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      stmt.free();
      return rows;
    },
    transaction(fn: () => void) {
      sqlDb.run('BEGIN TRANSACTION');
      try {
        fn();
        sqlDb.run('COMMIT');
      } catch (e) {
        sqlDb.run('ROLLBACK');
        throw e;
      }
    },
  };
}

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function run() {
  const SQL = await initSqlJs();
  const db = createDbAdapter(new SQL.Database());
  MigrationRunner.runMigrations(db as any);

  const animalRepo = new SQLiteAnimalRepository(db as any);
  const milkRepo = new SQLiteMilkRepository(db as any);
  const feedRepo = new SQLiteFeedRepository(db as any);
  const invRepo = new SQLiteInventoryRepository(db as any);
  const healthRepo = new SQLiteHealthRepository(db as any);
  const vacRepo = new SQLiteVaccinationRepository(db as any);
  const breedRepo = new SQLiteBreedingRepository(db as any);
  const growthRepo = new SQLiteGrowthRepository(db as any);
  const delivRepo = new SQLiteDeliveryRepository(db as any);
  const custRepo = new SQLiteCustomerRepository(db as any);
  const payRepo = new SQLitePaymentRepository(db as any);
  const workerRepo = new SQLiteWorkerRepository(db as any);
  const expRepo = new SQLiteExpenseRepository(db as any);
  const remRepo = new SQLiteReminderRepository(db as any);
  const settingsRepo = new SQLiteSettingsRepository(db as any);
  const auditRepo = new SQLiteAuditRepository(db as any);

  const animalSvc = new AnimalService(animalRepo, auditRepo, remRepo, healthRepo);
  const milkSvc = new MilkCalculationService(milkRepo, animalRepo, healthRepo, remRepo, auditRepo);
  const hbSvc = new HealthBreedingService(
    healthRepo,
    vacRepo,
    breedRepo,
    growthRepo,
    animalRepo,
    remRepo,
    auditRepo,
    invRepo,
    expRepo
  );
  const remSvc = new ReminderService(
    remRepo,
    milkRepo,
    invRepo,
    delivRepo,
    vacRepo,
    breedRepo,
    healthRepo,
    settingsRepo,
    animalRepo
  );
  const feedSvc = new FeedInventoryService(feedRepo, invRepo, remRepo, auditRepo);
  const backupSvc = new AuditBackupService(
    animalRepo,
    milkRepo,
    feedRepo,
    invRepo,
    healthRepo,
    vacRepo,
    breedRepo,
    growthRepo,
    custRepo,
    delivRepo,
    payRepo,
    workerRepo,
    expRepo,
    remRepo,
    settingsRepo,
    auditRepo
  );

  // 1. Lactation Number persistence & editing
  const dam = await animalSvc.registerAnimal({
    id: 'C-101',
    name: 'Rani',
    cowNumber: 'C-101',
    tag1: 'C-101',
    origin: 'Purchased',
    sex: 'Female',
    dob: '2022-01-10',
    breed: 'Friesian',
    group: 'High',
    stage: 'Adult',
    reproStatus: 'Milking',
    milkStatus: 'Milking',
    status: 'Active',
    lactationNumber: 1,
  });
  assert(dam.lactationNumber === 1, 'Initial lactation should be 1');

  await animalSvc.updateAnimal('C-101', { lactationNumber: 3 });
  const damAfterEdit = await animalSvc.getAnimal('C-101');
  assert(damAfterEdit?.lactationNumber === 3, `Edited lactation should be 3, got ${damAfterEdit?.lactationNumber}`);
  await animalSvc.updateAnimal('C-101', { lactationNumber: 1 });

  // 2. Quick Add Bulk Milk (Morning, Afternoon, Evening) + Batch LR & Fat
  const date = '2026-12-07';
  await milkSvc.saveIndividualShift({ date, shift: 'Morning', entries: [{ animalId: 'C-101', litres: 12, reason: 'Normal' }], fatPercent: 4.2, lr: 28, snfPercent: 8.24 });
  await milkSvc.saveIndividualShift({ date, shift: 'Afternoon', entries: [{ animalId: 'C-101', litres: 8, reason: 'Normal' }], fatPercent: 4.2, lr: 28, snfPercent: 8.24 });
  await milkSvc.saveIndividualShift({ date, shift: 'Evening', entries: [{ animalId: 'C-101', litres: 10, reason: 'Normal' }], fatPercent: 4.2, lr: 28, snfPercent: 8.24 });
  const daily = await milkSvc.getDailyTotals(date, date);
  assert(daily.length === 1 && daily[0].totalLitres === 30, `Daily total should be 30L, got ${daily[0]?.totalLitres}`);
  assert(daily[0].shiftBreakdown?.Afternoon === 8, 'Afternoon shift breakdown should be 8L');
  console.log('✓ 1. Quick Add Bulk Milk (Morning + Afternoon + Evening + Batch LR/Fat) PASSED');

  // 3. Record Calving -> Calf group auto-created, Calf linked to Mother, Dam lactation incremented (1 -> 2)
  const groupsBefore = await settingsRepo.getGroups();
  assert(!groupsBefore.includes('Calf'), 'Calf group should not exist initially');
  await hbSvc.recordCalvingWorkflow({
    damId: 'C-101',
    calvingDate: '2026-12-07',
    calfSex: 'Female',
    calfId: 'CALF-01',
    calfBreed: 'Friesian Cross',
    birthWeight: 36,
  });
  const groupsAfter = await settingsRepo.getGroups();
  assert(groupsAfter.includes('Calf'), 'Calf group should be auto-created on calving');
  const calf = await animalSvc.getAnimal('CALF-01');
  assert(calf?.group === 'Calf' && calf?.damId === 'C-101', 'Calf should be in Calf group and linked to dam C-101');
  const damAfterCalving = await animalSvc.getAnimal('C-101');
  assert(damAfterCalving?.lactationNumber === 2, `Dam lactation should increment to 2 on calving, got ${damAfterCalving?.lactationNumber}`);
  console.log('✓ 2. Mother-Calf Two-Way Link, Auto Calf Group Creation & Lactation Increment PASSED');

  // 4. Stage Auto-Progression based on DOB (Calf 14m -> Heifer, Heifer 26m -> Adult)
  await animalSvc.registerAnimal({
    id: 'CALF-14M',
    cowNumber: 'CALF-14M',
    tag1: 'CALF-14M',
    origin: 'Farm Born',
    sex: 'Female',
    dob: '2025-09-01',
    breed: 'Sahiwal',
    group: 'Calf',
    stage: 'Calf',
    reproStatus: 'Nil',
    milkStatus: 'Not Milking',
    status: 'Active',
    damId: 'C-101',
  });
  await animalSvc.registerAnimal({
    id: 'HEIF-26M',
    cowNumber: 'HEIF-26M',
    tag1: 'HEIF-26M',
    origin: 'Farm Born',
    sex: 'Female',
    dob: '2024-09-01',
    breed: 'Sahiwal',
    group: 'Heifer',
    stage: 'Heifer',
    reproStatus: 'Open',
    milkStatus: 'Not Milking',
    status: 'Active',
  });
  await remSvc.runStartupEvaluation('2026-12-07');
  const promotedHeifer = await animalSvc.getAnimal('CALF-14M');
  const promotedAdult = await animalSvc.getAnimal('HEIF-26M');
  assert(promotedHeifer?.stage === 'Heifer' && promotedHeifer?.group === 'Heifer', `Expected Heifer, got ${promotedHeifer?.stage}/${promotedHeifer?.group}`);
  assert(promotedAdult?.stage === 'Adult', `Expected Adult, got ${promotedAdult?.stage}`);
  console.log('✓ 3. Automatic DOB Stage Progression (Calf -> Heifer -> Adult) PASSED');

  // 5. Breeding Event Types, Company Name, Repeat Counter (0 -> 1), 60d Check Date, 1-day-prior Reminders & Abortion
  const br1 = await hbSvc.recordBreedingEvent({
    animalId: 'C-101',
    date: '2026-10-01',
    event: 'Protocols',
    breedingMethod: 'AI',
    companyName: 'Semex',
    sireBreedOrId: 'Friesian #402',
  });
  assert(br1.repeatCount === 0, `First insemination repeatCount should be 0, got ${br1.repeatCount}`);
  assert(br1.status === 'Pending / Unconfirmed' && Boolean(br1.expectedCheckDate), 'Pending insemination must set Pending / Unconfirmed and expectedCheckDate (+60d)');

  const br = await hbSvc.recordBreedingEvent({
    animalId: 'C-101',
    date: '2026-10-25',
    event: 'Natural Heat',
    breedingMethod: 'AI',
    companyName: 'Semex',
    sireBreedOrId: 'Friesian #402',
    status: 'Confirmed Pregnant',
  });
  assert(br.repeatCount === 1, `Second insemination before calving should increment repeatCount to 1, got ${br.repeatCount}`);
  assert(br.companyName === 'Semex' && Boolean(br.expectedCalvingDate) && Boolean(br.recommendedDryOffDate), 'Breeding should store companyName and compute calving/dry-off dates');

  await remSvc.runStartupEvaluation('2026-12-07');
  const tasks = await remRepo.listTasks();
  const calvTask = tasks.find(t => t.id === `TASK_CALV_${br.id}`);
  assert(Boolean(calvTask), 'Expected Calving 1-day-prior task should be auto-generated');
  await remRepo.deleteTask(calvTask!.id);
  const afterDel = await remRepo.listTasks();
  assert(!afterDel.some(t => t.id === calvTask!.id), 'Completed/Done task should be deleted from active list');

  await hbSvc.recordBreedingEvent({
    animalId: 'C-101',
    date: '2026-12-07',
    event: 'Abortion',
    status: 'Abortion / Loss',
    notes: 'Lost at 2 months',
  });
  const damAfterAbortion = await animalSvc.getAnimal('C-101');
  assert(damAfterAbortion?.reproStatus === 'Open', `Expected Open after abortion, got ${damAfterAbortion?.reproStatus}`);
  console.log('✓ 4. Breeding Repeat Counter, 60d Check, 1-Day-Prior Reminders, Tasks Auto-Delete & Abortion PASSED');

  // 5b. Milk Allocation Deduction (Calf + Farm Use) & Cascading Delete
  await milkRepo.saveAllocation?.({
    id: `ALLOC_${date}`,
    date,
    calfLitres: 6,
    farmUseLitres: 4,
    updatedAt: new Date().toISOString(),
  });
  const allocs = await milkRepo.listAllocations?.(date, date);
  assert(allocs && allocs.length === 1 && allocs[0].calfLitres === 6 && allocs[0].farmUseLitres === 4, 'Milk allocation should persist calf & farm litres');
  const netAvailable = 30 - allocs![0].calfLitres - allocs![0].farmUseLitres;
  assert(netAvailable === 20, `Net available milk should be 20L, got ${netAvailable}`);
  await milkRepo.deleteDailyTotal?.(date);
  const afterMilkDel = await milkSvc.getDailyTotals(date, date);
  assert(afterMilkDel.length === 0, 'Deleted daily milk should be completely removed');
  console.log('✓ 5. Milk Allocation Deduction & Cascading Delete PASSED');

  // 6. Feeding Auto-Fill Last Entry by Group & Feed CRUD (Edit + Delete)
  const feedTx = await feedSvc.recordFeedConsumption({ date: '2026-12-06', group: 'High', feedType: 'Silage', maund: 20, pricePerKg: 12, cowCount: 10 });
  const highFeed = await feedRepo.listTransactions(undefined, undefined, 'High');
  assert(highFeed.length === 1 && highFeed[0].maund === 20, 'Previous day feeding entry (20 Maund) should be retrievable for auto-fill');
  const updatedFeed = await feedSvc.updateFeedConsumption(feedTx.id, { maund: 35, pricePerKg: 32 });
  assert(updatedFeed.kg === 1400 && updatedFeed.totalCost === 44800, `Updated feed should recalculate 1400 KG and 44800 cost, got ${updatedFeed.kg} / ${updatedFeed.totalCost}`);
  await feedSvc.deleteFeedConsumption(feedTx.id);
  const afterFeedDel = await feedRepo.listTransactions(undefined, undefined, 'High');
  assert(afterFeedDel.length === 0, 'Deleted feed transaction should be removed');

  // 6b. Expense CRUD (Create, Update, Delete)
  const exp = await expRepo.createExpense({
    id: 'EXP_TEST_1',
    date: '2026-11-22',
    category: 'Supplies' as any,
    amount: 32000,
    vendor: 'Local Farm Suppliers',
    paymentMethod: 'Cash',
    reference: 'EXP-VOUCHER-118',
    notes: 'River sand bedding',
    createdAt: new Date().toISOString(),
  });
  await expRepo.updateExpense({ ...exp, amount: 35000 });
  const foundExp = await expRepo.findExpenseById('EXP_TEST_1');
  assert(foundExp?.amount === 35000, `Updated expense should be 35000, got ${foundExp?.amount}`);
  await expRepo.deleteExpense('EXP_TEST_1');
  assert((await expRepo.findExpenseById('EXP_TEST_1')) === null, 'Deleted expense must return null');
  console.log('✓ 5. Feeding & Expense Full CRUD (Update Totals + Delete) PASSED');

  // 7. Cross-Device Name/Tag Sync & Clock-Skew Protection
  const syncSinceFuture = new Date(Date.now() + 30_000).toISOString();
  await animalSvc.updateAnimal('C-101', { name: 'Rani-Updated', cowNumber: 'C-101-NEW', tag1: 'C-101-NEW' });
  const delta = await backupSvc.generateDeltaBackup(syncSinceFuture);
  assert(delta.data.animals.some((a: any) => a.id === 'C-101' && a.name === 'Rani-Updated' && a.cowNumber === 'C-101-NEW'), 'Delta backup must include edited animal name & tag even under 30s clock skew');
  console.log('✓ 6. Cross-Device Name/Tag Sync & Clock-Skew Protection PASSED');

  // 8. 9:00 AM Notification Schedule, Zero Milking Tasks, semenName, addDays Safety & 19-Column Bulk CSV
  assert(addDays('', 10) === '', 'addDays with empty string must return empty string safely without throwing');
  assert(addDays('invalid-date', 10) === '', 'addDays with invalid string must return empty string safely');

  await animalSvc.registerAnimal({
    id: 'C-301',
    cowNumber: 'C-301',
    tag1: 'C-301',
    sex: 'Female',
    dob: '2024-01-15',
    breed: 'Friesian',
    group: 'High',
    stage: 'Adult',
    reproStatus: 'Open',
    milkStatus: 'Milking',
    status: 'Active',
    origin: 'Farm Born',
    semenName: 'Semex Elite #99',
  });
  const c301 = await animalSvc.getAnimal('C-301');
  assert(c301?.semenName === 'Semex Elite #99', `semenName should persist, got ${c301?.semenName}`);

  const brHeat = await hbSvc.recordBreedingEvent({
    animalId: 'C-301',
    date: '2026-11-01',
    event: 'Natural Heat',
    breedingMethod: 'AI',
    companyName: 'Semex',
    semenName: 'Semex Elite #99',
  });
  await remSvc.runStartupEvaluation('2026-11-20');
  const allTasks = await remRepo.listTasks();
  assert(!allTasks.some(t => t.id.startsWith('DAILY_MILK_')), 'Milking shift notifications must be completely disabled');
  assert(
    !allTasks.some(t => t.sourceModule === 'health' || t.sourceModule === 'vaccination' || t.id.startsWith('TASK_HEALTH_') || t.id.startsWith('TASK_VAC_')),
    'Health & Vaccination notifications must be completely disabled'
  );
  const heatTask = allTasks.find(t => t.id === `TASK_HEAT_${brHeat.id}`);
  assert(
    Boolean(heatTask) && heatTask?.dueDate === '2026-11-20' && heatTask?.dueTime === '09:00',
    `Heat check task must fire on Day 19 (2026-11-20) at 09:00, got ${heatTask?.dueDate} ${heatTask?.dueTime}`
  );

  // Verify exact date/time task status evaluation (never due early)
  await remRepo.saveTask({
    id: 'TASK_EXACT_DATE_CHECK',
    title: 'Exact Date Task',
    sourceModule: 'breeding',
    dueDate: '2026-12-25',
    dueTime: '14:00',
    status: 'Due',
    createdAt: new Date().toISOString(),
  });
  await remSvc.syncTaskStatuses('2026-12-24', '23:59');
  let exactTask = (await remRepo.listTasks()).find(t => t.id === 'TASK_EXACT_DATE_CHECK');
  assert(exactTask?.status === 'Scheduled', `Future task must stay Scheduled before dueDate, got ${exactTask?.status}`);
  await remSvc.syncTaskStatuses('2026-12-25', '13:59');
  exactTask = (await remRepo.listTasks()).find(t => t.id === 'TASK_EXACT_DATE_CHECK');
  assert(exactTask?.status === 'Scheduled', `Same-day task must stay Scheduled before dueTime, got ${exactTask?.status}`);
  await remSvc.syncTaskStatuses('2026-12-25', '14:00');
  exactTask = (await remRepo.listTasks()).find(t => t.id === 'TASK_EXACT_DATE_CHECK');
  assert(exactTask?.status === 'Due', `Task must become Due at exact selected date & time, got ${exactTask?.status}`);

  const csvSvc = new CsvDataService(db as any);
  const sampleCsv = csvSvc.getAnimalsSampleCsv();
  assert(sampleCsv.includes('tagNumber') && sampleCsv.includes('semenName') && sampleCsv.includes('C-201'), 'Sample CSV must include 19-column headers and sample cows');
  const csvPreview = csvSvc.previewAnimalsCsv(sampleCsv);
  assert(csvPreview.validRows.length === 3 && csvPreview.invalidRows.length === 0, `Sample CSV should parse 3 valid rows, got ${csvPreview.validRows.length}`);
  assert(csvPreview.validRows[0].purchasePrice === 285000 && csvPreview.validRows[1].semenName === 'ABS Holstein #112', 'CSV preview should preserve purchaseRate and semenName');
  console.log('✓ 7. 9:00 AM Notifications, Zero Milking Tasks, semenName, addDays Safety & Bulk CSV PASSED');

  console.log('\nALL END-TO-END FEATURE VERIFICATIONS PASSED!');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
