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

function createDbAdapter(sqlDb: any) {
  return {
    exec(sql: string) {
      sqlDb.run(sql);
    },
    run(sql: string, params: any[] = []) {
      sqlDb.run(sql, params.map(p => (p === undefined ? null : p)));
      return { changes: sqlDb.getRowsModified() };
    },
    get<T = any>(sql: string, params: any[] = []): T | undefined {
      const stmt = sqlDb.prepare(sql);
      stmt.bind(params.map(p => (p === undefined ? null : p)));
      let row: any;
      if (stmt.step()) row = stmt.getAsObject();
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
    transaction<T>(fn: () => T): T {
      sqlDb.run('BEGIN TRANSACTION');
      try {
        const res = fn();
        sqlDb.run('COMMIT');
        return res;
      } catch (e) {
        sqlDb.run('ROLLBACK');
        throw e;
      }
    },
  };
}

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`BURDEN TEST FAILED: ${msg}`);
}

async function runStressTest() {
  const t0 = Date.now();
  const SQL = await initSqlJs();
  const sqlDb = new SQL.Database();
  const db = createDbAdapter(sqlDb);
  MigrationRunner.runMigrations(db as any);

  const animalRepo = new SQLiteAnimalRepository(db as any);
  const milkRepo = new SQLiteMilkRepository(db as any);
  const feedRepo = new SQLiteFeedRepository(db as any);
  const invRepo = new SQLiteInventoryRepository(db as any);
  const healthRepo = new SQLiteHealthRepository(db as any);
  const vaccineRepo = new SQLiteVaccinationRepository(db as any);
  const breedingRepo = new SQLiteBreedingRepository(db as any);
  const growthRepo = new SQLiteGrowthRepository(db as any);
  const deliveryRepo = new SQLiteDeliveryRepository(db as any);
  const customerRepo = new SQLiteCustomerRepository(db as any);
  const paymentRepo = new SQLitePaymentRepository(db as any);
  const workerRepo = new SQLiteWorkerRepository(db as any);
  const expenseRepo = new SQLiteExpenseRepository(db as any);
  const reminderRepo = new SQLiteReminderRepository(db as any);
  const settingsRepo = new SQLiteSettingsRepository(db as any);
  const auditRepo = new SQLiteAuditRepository(db as any);

  const animalSvc = new AnimalService(animalRepo, auditRepo, reminderRepo, healthRepo);
  const milkSvc = new MilkCalculationService(milkRepo, animalRepo, healthRepo, reminderRepo, auditRepo);
  const hbSvc = new HealthBreedingService(
    healthRepo,
    vaccineRepo,
    breedingRepo,
    growthRepo,
    animalRepo,
    reminderRepo,
    auditRepo,
    invRepo,
    expenseRepo
  );
  const feedSvc = new FeedInventoryService(feedRepo, invRepo, reminderRepo, auditRepo);
  const remSvc = new ReminderService(
    reminderRepo,
    milkRepo,
    invRepo,
    deliveryRepo,
    vaccineRepo,
    breedingRepo,
    healthRepo,
    settingsRepo,
    animalRepo
  );
  const backupSvc = new AuditBackupService(
    animalRepo,
    milkRepo,
    feedRepo,
    invRepo,
    healthRepo,
    vaccineRepo,
    breedingRepo,
    growthRepo,
    customerRepo,
    deliveryRepo,
    paymentRepo,
    workerRepo,
    expenseRepo,
    reminderRepo,
    settingsRepo,
    auditRepo
  );
  const csvSvc = new CsvDataService(db as any);

  console.log('--- STARTING HEAVY BURDEN & STRESS TEST ---');

  // 1. Register 250 animals across stages & groups
  const tAnimals = Date.now();
  for (let i = 1; i <= 250; i++) {
    const isCalf = i > 200;
    await animalSvc.registerAnimal({
      id: `BURDEN-${i}`,
      cowNumber: `B-${1000 + i}`,
      tag1: `B-${1000 + i}`,
      name: `Cow ${i}`,
      sex: 'Female',
      dob: isCalf ? '2026-08-01' : '2022-05-15',
      breed: i % 2 === 0 ? 'Friesian' : 'Sahiwal',
      group: isCalf ? 'Calf' : i % 3 === 0 ? 'Dry' : 'High',
      stage: isCalf ? 'Calf' : 'Adult',
      reproStatus: isCalf ? 'Nil' : 'Milking',
      milkStatus: isCalf ? 'Not Milking' : 'Milking',
      status: 'Active',
      origin: i % 2 === 0 ? 'Purchased' : 'Farm Born',
      lactationNumber: isCalf ? 0 : (i % 4) + 1,
      semenName: `Semex #${(i % 10) + 1}`,
    });
  }
  const allAnimals = await animalSvc.listAnimals();
  assert(allAnimals.length === 250, `Expected 250 animals, got ${allAnimals.length}`);
  console.log(`✓ 250 Animals registered in ${Date.now() - tAnimals}ms`);

  // 2. Bulk milk entries (200 individual cows across 1 shift + 30 daily totals)
  const tMilk = Date.now();
  const entries = Array.from({ length: 200 }, (_, idx) => ({
    animalId: `BURDEN-${idx + 1}`,
    litres: 10 + ((idx + 1) % 12),
    reason: 'Normal' as const,
  }));
  await milkSvc.saveIndividualShift({
    date: '2026-12-01',
    shift: 'Morning',
    entries,
    fatPercent: 4.1,
    snfPercent: 8.5,
    lr: 28,
  });
  for (let d = 1; d <= 30; d++) {
    const day = `2026-11-${String(d).padStart(2, '0')}`;
    await milkSvc.saveTotalMilk({
      date: day,
      shift: 'Morning',
      totalLitres: 1800 + d * 10,
      fatPercent: 4.2,
      snfPercent: 8.6,
      locked: false,
    });
  }
  const milkRows = await milkSvc.getDailyTotals('2026-11-01', '2026-12-01');
  assert(milkRows.length >= 30, `Expected >=30 daily milk rows, got ${milkRows.length}`);
  console.log(`✓ 200 Individual + 30 Daily Milk records processed in ${Date.now() - tMilk}ms`);

  // 3. Breeding, Health, Vaccinations & Feed burden
  const tOps = Date.now();
  for (let i = 1; i <= 80; i++) {
    await hbSvc.recordBreedingEvent({
      animalId: `BURDEN-${i}`,
      date: '2026-11-15',
      event: 'Natural Heat',
      breedingMethod: 'AI',
      companyName: 'Semex',
      semenName: `Semex #${(i % 5) + 1}`,
      status: i % 2 === 0 ? 'Confirmed Pregnant' : 'Pending / Unconfirmed',
    });
  }
  for (let i = 1; i <= 50; i++) {
    await hbSvc.recordHealthCase({
      animalId: `BURDEN-${i}`,
      date: '2026-12-01',
      problem: `Checkup #${i}`,
      medicine: 'Penicillin',
      dose: '10ml',
      status: 'Open',
      followUpDate: '2026-12-10',
      source: 'MANUAL',
    });
    await hbSvc.recordVaccination({
      animalId: `BURDEN-${i}`,
      vaccineType: 'FMD',
      lastDate: '2026-12-01',
      nextDueDate: '2027-06-01',
      product: 'Aftovaxpur',
      dose: '2ml SC',
    });
  }
  for (let d = 1; d <= 30; d++) {
    const day = `2026-11-${String(d).padStart(2, '0')}`;
    await feedSvc.recordFeedConsumption({
      date: day,
      group: 'High',
      feedType: 'Silage',
      maund: 25,
      pricePerKg: 14,
    });
  }
  console.log(`✓ 80 Breeding + 50 Health + 50 Vaccinations + 30 Feed entries in ${Date.now() - tOps}ms`);

  // 4. Reminder evaluation under burden + Health/Vet notification suppression check
  const tRem = Date.now();
  await remSvc.runStartupEvaluation('2026-12-04');
  const tasks = await reminderRepo.listTasks();
  assert(!tasks.some(t => t.sourceModule === 'health' || t.sourceModule === 'vaccination'), 'Zero health/vaccination tasks allowed');
  assert(!tasks.some(t => t.id.startsWith('DAILY_MILK_')), 'Zero milking shift tasks allowed');
  assert(tasks.some(t => t.id.startsWith('TASK_HEAT_') && t.dueTime === '09:00'), 'Breeding heat check tasks must be generated at 09:00');
  console.log(`✓ Reminder engine evaluated ${tasks.length} tasks under load in ${Date.now() - tRem}ms`);

  // 5. 150-row Bulk CSV Preview & Execute Import under burden
  const tCsv = Date.now();
  const csvLines = [
    'tagNumber,name,breed,category,group,stage,lactation,reproStatus,dob,origin,purchaseDate,purchaseRate,motherTag,semenName,lastBreedingDate,expectedDeliveryDate,dryDate,dailyMilkAvg,notes',
  ];
  for (let i = 1; i <= 150; i++) {
    csvLines.push(`CSV-${i},BulkCow${i},Friesian,Female,High,Adult,2,Milking,2022-04-10,Purchased,2024-05-01,250000,,Semex #1,,,,18,Bulk test ${i}`);
  }
  const preview = csvSvc.previewAnimalsCsv(csvLines.join('\n'));
  assert(preview.validRows.length === 150 && preview.invalidRows.length === 0, `Expected 150 valid CSV rows, got ${preview.validRows.length}`);
  const imp = csvSvc.executeImport(preview, 'StressTester');
  assert(imp.success && imp.count === 150, '150-row transactional CSV import must succeed');
  console.log(`✓ 150-Row Bulk CSV Preview & Transactional Import in ${Date.now() - tCsv}ms`);

  // 6. Full & Delta Backup under 400 animals
  const tBkp = Date.now();
  const delta = await backupSvc.generateDeltaBackup('2020-01-01T00:00:00.000Z');
  assert(delta.data.animals.length === 400, `Expected 400 animals in delta backup, got ${delta.data.animals.length}`);
  console.log(`✓ Full/Delta Sync Payload (400 cows + 200 milk + 80 breeding + 100 health/vac) generated in ${Date.now() - tBkp}ms`);

  console.log(`\n✅ HEAVY STRESS & BURDEN TEST PASSED IN ${Date.now() - t0}ms TOTAL!`);
}

runStressTest().catch(err => {
  console.error(err);
  process.exit(1);
});
