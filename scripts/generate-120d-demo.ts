import fs from 'fs';
import path from 'path';
import { AppContainer } from '../src/server/container.ts';

function addDays(base: string, days: number): string {
  const d = new Date(base + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function main() {
  const dbPath = path.resolve(process.cwd(), 'dairy_farm.sqlite');
  const container = new AppContainer();
  await container.init(dbPath);
  const db = container.db;

  // 1. Clean all data tables dynamically
  const protectedTables = new Set(['schema_migrations', 'farm_settings', 'groups_list', 'sqlite_sequence']);
  const tableRows = db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table'");
  db.run('PRAGMA foreign_keys = OFF;');
  for (const r of tableRows) {
    if (!protectedTables.has(r.name)) {
      db.run(`DELETE FROM "${r.name}";`);
    }
  }
  db.run('PRAGMA foreign_keys = ON;');

  db.beginBatch();

  try {
    // 2. Settings & 3 Shifts (Morning, Afternoon, Evening)
    await container.repos.settings.saveSettings({
      id: 'DEFAULT',
      farmName: 'BA Dairy Farm',
      farmAddress: 'Sargodha Road, Punjab, Pakistan',
      phone: '0300-1234567',
      email: 'info@badairyfarm.pk',
      currency: 'PKR',
      dateFormat: 'YYYY-MM-DD',
      timeFormat: '24h',
      weightUnit: 'kg',
      milkUnit: 'litres',
      feedUnit: 'kg',
      timezone: 'Asia/Karachi',
      defaultPaymentTermsDays: 7,
      defaultMilkShifts: ['Morning', 'Afternoon', 'Evening'],
      reminderMinutes: 30,
      lowStockHorizonDays: 7,
      updatedAt: new Date().toISOString(),
    });
    await container.repos.settings.saveGroups(['High', 'Medium', 'Low', 'Dry', 'Heifers', 'Calves']);

    const shifts = [
      { id: 'SHIFT_MOR', name: 'Morning', startTime: '05:30', endTime: '08:00', active: true, reminderMinutes: 30 },
      { id: 'SHIFT_AFT', name: 'Afternoon', startTime: '13:30', endTime: '15:30', active: true, reminderMinutes: 30 },
      { id: 'SHIFT_EVE', name: 'Evening', startTime: '18:30', endTime: '21:00', active: true, reminderMinutes: 30 },
    ];
    for (const s of shifts) await container.repos.milk.saveShift(s);

    // 3. Herd: 65 Animals (Australian, Friesian, Friesian Cross, Jersey Cross, Sahiwal Cross)
    const today = '2026-11-28';
    const start120 = addDays(today, -119);
    const breeds = ['Australian', 'Friesian', 'Friesian Cross', 'Jersey Cross', 'Sahiwal Cross'];
    const milkingIds: string[] = [];

    // 45 Adult Milking Cows (12 of them Pregnant + Milking)
    for (let i = 1; i <= 45; i++) {
      const id = `AUS-${100 + i}`;
      const breed = breeds[(i - 1) % breeds.length];
      const isPregnant = i <= 12;
      const group = i <= 20 ? 'High' : i <= 35 ? 'Medium' : 'Low';
      await container.services.animal.registerAnimal({
        id,
        tag1: id,
        sex: 'Female',
        dob: addDays(today, -(900 + i * 25)),
        breed,
        group,
        stage: 'Adult',
        reproStatus: isPregnant ? 'Pregnant' : 'Milking',
        milkStatus: 'Milking',
        status: 'Active',
        lactationNumber: ((i - 1) % 4) + 1,
        purchaseDate: addDays(today, -400),
        purchasePrice: 380000 + (i % 5) * 25000,
      });
      milkingIds.push(id);
    }

    // 6 Dry Cows
    for (let i = 1; i <= 6; i++) {
      const id = `DRY-${200 + i}`;
      await container.services.animal.registerAnimal({
        id,
        tag1: id,
        sex: 'Female',
        dob: addDays(today, -(1200 + i * 30)),
        breed: breeds[i % 3],
        group: 'Dry',
        stage: 'Adult',
        reproStatus: 'Pregnant',
        milkStatus: 'Dry',
        status: 'Active',
        lactationNumber: 3,
      });
    }

    // 6 Heifers
    for (let i = 1; i <= 6; i++) {
      const id = `HEF-${300 + i}`;
      await container.services.animal.registerAnimal({
        id,
        tag1: id,
        sex: 'Female',
        dob: addDays(today, -(450 + i * 20)),
        breed: breeds[i % 4],
        group: 'Heifers',
        stage: 'Heifer',
        reproStatus: 'Open',
        milkStatus: 'Not Milking',
        status: 'Active',
        lactationNumber: 0,
      });
    }

    // 6 Calves
    for (let i = 1; i <= 6; i++) {
      const id = `CLF-${400 + i}`;
      await container.services.animal.registerAnimal({
        id,
        tag1: id,
        sex: 'Female',
        dob: addDays(today, -(60 + i * 15)),
        breed: breeds[i % 3],
        group: 'Calves',
        stage: 'Calf',
        reproStatus: 'Nil',
        milkStatus: 'Not Milking',
        status: 'Active',
        lactationNumber: 0,
      });
    }

    // 2 Bulls
    for (let i = 1; i <= 2; i++) {
      const id = `BULL-${500 + i}`;
      await container.services.animal.registerAnimal({
        id,
        tag1: id,
        sex: 'Male',
        dob: addDays(today, -1100),
        breed: i === 1 ? 'Australian' : 'Friesian',
        group: 'High',
        stage: 'Male',
        reproStatus: 'N/A',
        milkStatus: 'N/A',
        status: 'Active',
      });
    }

    // 4. 120 Days of 3-Shift Daily-Grain Milk (Morning + Afternoon + Evening)
    // Using upsertDailyTotal + upsertIndividualDailyBatch directly for fast, exact 120-day generation
    for (let d = 0; d < 120; d++) {
      const date = addDays(start120, d);
      const indRows: any[] = [];
      let sumMor = 0, sumAft = 0, sumEve = 0;

      for (let c = 0; c < milkingIds.length; c++) {
        const animalId = milkingIds[c];
        const base = 22 + (c % 8) * 1.1 + Math.sin((d + c) / 10) * 1.2;
        const mor = Math.round(base * 0.42 * 10) / 10;
        const aft = Math.round(base * 0.25 * 10) / 10;
        const eve = Math.round(base * 0.33 * 10) / 10;
        const tot = Math.round((mor + aft + eve) * 10) / 10;
        sumMor += mor;
        sumAft += aft;
        sumEve += eve;

        indRows.push({
          date,
          animalId,
          totalLitres: tot,
          morningLitres: mor,
          eveningLitres: eve,
          otherLitres: aft,
          shiftBreakdown: { Morning: mor, Afternoon: aft, Evening: eve },
          avgFatPercent: 4.15,
          avgSnfPercent: 8.55,
          reason: 'Normal',
          updatedAt: `${date}T19:00:00.000Z`,
        });
      }

      await container.repos.milk.upsertIndividualDailyBatch(date, indRows);
      const dayTotal = Math.round((sumMor + sumAft + sumEve) * 10) / 10;
      await container.repos.milk.upsertDailyTotal({
        date,
        totalLitres: dayTotal,
        morningLitres: Math.round(sumMor * 10) / 10,
        eveningLitres: Math.round(sumEve * 10) / 10,
        otherLitres: Math.round(sumAft * 10) / 10,
        shiftBreakdown: {
          Morning: Math.round(sumMor * 10) / 10,
          Afternoon: Math.round(sumAft * 10) / 10,
          Evening: Math.round(sumEve * 10) / 10,
        },
        avgFatPercent: 4.18,
        avgSnfPercent: 8.58,
        milkingCows: milkingIds.length,
        mode: 'individual',
        updatedAt: `${date}T19:00:00.000Z`,
      });
    }

    // 5. Breeding Records with Semen ID / Semen Name / Dr. Umair Aslam
    const semens = [
      { id: 'SEM-AUS-401', name: 'Australian HF Elite' },
      { id: 'SEM-FR-882', name: 'Dutch Friesian Pro' },
      { id: 'SEM-JER-119', name: 'Jersey Gold Sire' },
    ];
    for (let i = 0; i < 18; i++) {
      const animalId = milkingIds[i];
      const sem = semens[i % semens.length];
      const bDate = addDays(today, -(30 + i * 10));
      const isPreg = i < 12;
      await container.services.healthBreeding.recordBreedingEvent({
        animalId,
        date: bDate,
        event: 'Insemination',
        breedingMethod: 'AI',
        semenId: sem.id,
        semenName: sem.name,
        sireId: sem.name,
        inseminatorName: 'Dr. Umair Aslam',
        status: isPreg ? 'Confirmed Pregnant' : 'Inseminated',
        notes: `AI with ${sem.name} (${sem.id})`,
      });
    }

    // 6. Inventory (KG & MAUND) + 120 Days Feed Transactions
    const invItems = [
      { id: 'INV_SILAGE', name: 'Corn Silage', category: 'FEED' as const, unit: 'KG' as const, currentStock: 25000, minStockThreshold: 2000, unitCost: 14, totalValue: 350000, updatedAt: new Date().toISOString() },
      { id: 'INV_WANDA', name: 'Dairy Wanda Special', category: 'FEED' as const, unit: 'MAUND' as const, currentStock: 180, minStockThreshold: 25, unitCost: 4200, totalValue: 756000, updatedAt: new Date().toISOString() },
      { id: 'INV_FODDER', name: 'Green Fodder', category: 'FEED' as const, unit: 'KG' as const, currentStock: 15000, minStockThreshold: 1500, unitCost: 8, totalValue: 120000, updatedAt: new Date().toISOString() },
    ];
    for (const item of invItems) await container.repos.inventory.saveItem(item);

    for (let d = 0; d < 120; d++) {
      const date = addDays(start120, d);
      await container.repos.feed.createTransaction({
        id: `FEED_SIL_${d}`,
        date,
        group: 'High',
        feedType: 'Corn Silage',
        maund: 20,
        kg: 800,
        pricePerKg: 14,
        totalCost: 11200,
        cowCount: 20,
        createdAt: `${date}T08:00:00.000Z`,
      });
      await container.repos.feed.createTransaction({
        id: `FEED_WAN_${d}`,
        date,
        group: 'High',
        feedType: 'Dairy Wanda Special',
        maund: 4,
        kg: 160,
        pricePerKg: 105,
        totalCost: 16800,
        cowCount: 20,
        createdAt: `${date}T08:00:00.000Z`,
      });
    }

    // 7. Customers & Milk Sales (16 weeks Completed 7-Day Batches + Last 7 Days Pending)
    await container.repos.customer.save({
      id: 'CUST_NESTLE',
      name: 'Nestle Chiller Point',
      company: 'Nestle Pakistan',
      phone: '0321-7654321',
      defaultRatePerL: 215,
      paymentTermsDays: 7,
      status: 'Active',
      createdAt: start120,
    });

    for (let w = 0; w < 16; w++) {
      const settleDate = addDays(start120, w * 7 + 6);
      const batchTag = `SETTLED_${1700000000 + w}_${settleDate}`;
      for (let dayOff = 0; dayOff < 7; dayOff++) {
        const dIdx = w * 7 + dayOff;
        if (dIdx >= 113) break;
        const date = addDays(start120, dIdx);
        const litres = 980 + (dIdx % 5) * 12;
        const rate = 210 + (w >= 8 ? 5 : 0);
        const amt = litres * rate;
        await container.repos.delivery.saveInvoice({
          id: `INV_${dIdx}`,
          invoiceNumber: `INV-2026-${1000 + dIdx}`,
          customerId: 'CUST_NESTLE',
          customerName: 'Nestle Chiller Point',
          receiverName: 'Raza Driver',
          date,
          time: '19:00',
          litres,
          fatPercent: 4.18,
          snfPercent: 8.58,
          ratePerL: rate,
          totalAmount: amt,
          paymentTerms: '7 days',
          dueDate: settleDate,
          paidAmount: amt,
          remainingBalance: 0,
          status: 'Paid',
          notes: batchTag,
          createdAt: `${date}T19:00:00.000Z`,
          updatedAt: `${settleDate}T12:00:00.000Z`,
        });
      }
    }

    // Last 7 days PENDING (awaiting 7-day clearance!)
    for (let dIdx = 113; dIdx < 120; dIdx++) {
      const date = addDays(start120, dIdx);
      const litres = 1010 + (dIdx % 4) * 15;
      const rate = dIdx < 117 ? 215 : 0; // last 3 days unpriced (to demo setting rate at clearance!)
      const amt = litres * rate;
      await container.repos.delivery.saveInvoice({
        id: `INV_${dIdx}`,
        invoiceNumber: `INV-2026-${1000 + dIdx}`,
        customerId: 'CUST_NESTLE',
        customerName: 'Nestle Chiller Point',
        receiverName: 'Raza Driver',
        date,
        time: '19:00',
        litres,
        fatPercent: 4.22,
        snfPercent: 8.60,
        ratePerL: rate,
        totalAmount: amt,
        paymentTerms: '7 days',
        dueDate: addDays(date, 7),
        paidAmount: 0,
        remainingBalance: amt,
        status: 'Unpaid',
        createdAt: `${date}T19:00:00.000Z`,
        updatedAt: `${date}T19:00:00.000Z`,
      });
    }

    // 8. Workers + Salaries/Advances + Health + Vaccinations + Expenses
    const workers = [
      { id: 'WRK_1', name: 'Muhammad Akram', role: 'Head Milker', phone: '0301-1112233', joiningDate: '2025-01-01', monthlySalary: 38000, status: 'Active' as const, createdAt: start120 },
      { id: 'WRK_2', name: 'Aslam Khan', role: 'Feeder & Herd Care', phone: '0302-2223344', joiningDate: '2025-03-15', monthlySalary: 32000, status: 'Active' as const, createdAt: start120 },
      { id: 'WRK_3', name: 'Bilal Ahmed', role: 'Parlour Operator', phone: '0303-3334455', joiningDate: '2025-06-01', monthlySalary: 35000, status: 'Active' as const, createdAt: start120 },
    ];
    for (const w of workers) await container.repos.worker.saveWorker(w);
    await container.services.salesInvoice.recordWorkerTransaction({
      workerId: 'WRK_1',
      workerName: 'Muhammad Akram',
      date: addDays(today, -15),
      type: 'Advance',
      amount: 10000,
      notes: 'Family medical advance',
    });

    await container.services.healthBreeding.recordHealthCase({
      animalId: milkingIds[3],
      date: addDays(today, -10),
      problem: 'Mild Mastitis',
      symptoms: 'Quarter swelling',
      treatment: 'Intramammary antibiotic + anti-inflammatory',
      vetName: 'Dr. Umair Aslam',
      cost: 3500,
      status: 'Recovered',
    });
    await container.services.healthBreeding.recordVaccination({
      animalId: milkingIds[0],
      vaccineType: 'FMD (Foot & Mouth)',
      date: addDays(today, -45),
      nextDueDate: addDays(today, 135),
      dose: '2 ml',
      vetName: 'Dr. Umair Aslam',
    });
    await container.services.salesInvoice.recordExpense({
      date: addDays(today, -5),
      category: 'Electricity & Diesel',
      amount: 42000,
      vendor: 'WAPDA / Fuel Station',
      paymentMethod: 'Cash',
      notes: 'Monthly tube-well & generator bill',
    });
  } finally {
    db.endBatch();
  }

  // 9. Generate JSON Backup File
  const backup = await container.services.auditBackup.generateFullBackup();
  const backupPath = path.resolve(process.cwd(), 'BA_FARM_120_DAYS_3_SHIFTS_BACKUP.json');
  fs.writeFileSync(backupPath, JSON.stringify(backup, null, 2), 'utf-8');

  console.log('✅ 120-DAY DEMO DATA + BACKUP GENERATED:');
  console.log('   Animals:', backup.data.animals.length);
  console.log('   Shifts:', backup.data.shifts.map((s: any) => s.name).join(', '));
  console.log('   Milk Daily Totals (days):', backup.data.milkDailyTotals.length);
  console.log('   Milk Per-Cow Daily rows:', backup.data.milkIndividualDaily.length);
  console.log('   Breeding records:', backup.data.breedingRecords.length);
  console.log('   Invoices:', backup.data.invoices.length);
  console.log('   Backup JSON:', backupPath, `(${(fs.statSync(backupPath).size / 1024 / 1024).toFixed(2)} MB)`);
  console.log('   SQLite DB:', dbPath, `(${(fs.statSync(dbPath).size / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch(err => {
  console.error('❌ Demo generation failed:', err);
  process.exit(1);
});
