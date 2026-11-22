// Generator script for 100 Cows + 120 Days Full Farm History Backup
import fs from 'fs';
import path from 'path';

function addDays(dateStr, days) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min, max, decimals = 1) {
  const f = Math.random() * (max - min) + min;
  return Number(f.toFixed(decimals));
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

const today = new Date();
const dates = [];
for (let i = 119; i >= 0; i--) {
  const d = new Date(today.getTime() - i * 86400000);
  dates.push(d.toISOString().slice(0, 10));
}

console.log(`Generating backup dataset spanning 120 days: ${dates[0]} to ${dates[dates.length - 1]}`);

// 1. Settings & Groups
const groups = ['High', 'Medium', 'Low', 'Dry'];
const settings = {
  farmName: 'BA Farm',
  ownerName: 'BA Livestock Group',
  contactNumber: '+92 300 1234567',
  address: 'Green Farm Road, Okara, Punjab, Pakistan',
  primaryMilkUnit: 'Litre',
  primaryFeedUnit: 'Maund',
  currency: 'PKR',
};

// 2. Milking Shifts
const shifts = [
  { id: 'SHIFT_MOR', name: 'Morning', startTime: '05:30', endTime: '08:30', active: true, reminderMinutes: 30 },
  { id: 'SHIFT_EVE', name: 'Evening', startTime: '17:30', endTime: '20:30', active: true, reminderMinutes: 30 }
];

// 3. 100 Cows (TAG-101 to TAG-200)
const breeds = ['Sahiwal', 'Cholistani', 'Holstein Friesian', 'Jersey', 'Cross'];
const animals = [];
const statusHistory = [];

for (let i = 1; i <= 100; i++) {
  const tagNum = 100 + i;
  const tag = `TAG-${tagNum}`;
  const isMale = i > 95; // 5 breeding bulls
  const sex = isMale ? 'Male' : 'Female';
  const breed = pick(breeds);

  // Group distribution: High (35), Medium (30), Low (20), Dry (15)
  let group = 'High';
  let reproStatus = 'Milking';
  let milkStatus = 'Milking';
  let stage = 'Adult';

  if (isMale) {
    group = 'Dry';
    reproStatus = 'Active Sire';
    milkStatus = 'Not Milking';
  } else if (i <= 35) {
    group = 'High';
    reproStatus = i % 4 === 0 ? 'Pregnant' : 'Milking';
    milkStatus = 'Milking';
  } else if (i <= 65) {
    group = 'Medium';
    reproStatus = i % 3 === 0 ? 'Pregnant' : 'Milking';
    milkStatus = 'Milking';
  } else if (i <= 85) {
    group = 'Low';
    reproStatus = i % 2 === 0 ? 'Pregnant' : 'Milking';
    milkStatus = 'Milking';
  } else {
    group = 'Dry';
    reproStatus = 'Pregnant';
    milkStatus = 'Dry';
  }

  const birthYear = 2020 + (i % 4);
  const birthMonth = String((i % 12) + 1).padStart(2, '0');
  const dob = `${birthYear}-${birthMonth}-15`;
  const isPurchased = i % 3 === 0;

  animals.push({
    id: tag,
    cowNumber: tag,
    tag1: tag,
    sex,
    breed,
    dob,
    group,
    stage,
    reproStatus,
    milkStatus,
    status: 'Active',
    originType: isPurchased ? 'Purchased' : 'Farm Born',
    purchasePrice: isPurchased ? 260000 + (i * 1500) : 0,
    supplier: isPurchased ? 'Sahiwal Dairy Cattle Market' : '',
    purchaseDate: isPurchased ? '2023-04-10' : undefined,
    notes: `Pure pedigree ${breed} cattle registered at BA Farm.`,
    createdAt: `${dates[0]}T08:00:00.000Z`,
    updatedAt: `${dates[dates.length - 1]}T08:00:00.000Z`
  });

  statusHistory.push({
    id: `SH_${tag}_INIT`,
    animalId: tag,
    date: dates[0],
    oldStatus: 'New',
    newStatus: 'Active',
    reason: 'Initial Herd Registration'
  });
}

// 4. Inventory Items
const inventoryItems = [
  { id: 'INV_SILAGE', name: 'Corn Silage (Makai Achar)', category: 'FEED', unit: 'Mann', quantity: 850, minThreshold: 100, unitCost: 32, location: 'Pit #1' },
  { id: 'INV_VANDA', name: 'High Yield Concentrate Vanda 20%', category: 'FEED', unit: 'KG', quantity: 12000, minThreshold: 2000, unitCost: 110, location: 'Feed Shed' },
  { id: 'INV_TOORI', name: 'Wheat Straw (Gandum Toori)', category: 'FEED', unit: 'Mann', quantity: 420, minThreshold: 80, unitCost: 24, location: 'Dry Barn' },
  { id: 'INV_RHODES', name: 'Rhodes Grass Hay', category: 'FEED', unit: 'Mann', quantity: 310, minThreshold: 50, unitCost: 28, location: 'Hay Shed' },
  { id: 'INV_FMD_VAC', name: 'Aftovaxpur FMD Vaccine', category: 'MEDICINE', unit: 'Vial', quantity: 15, minThreshold: 5, unitCost: 4500, location: 'Cold Storage Fridge' },
  { id: 'INV_SEMEN_HF', name: 'Alta Genetics HF Semen Straws', category: 'SEMEN', unit: 'Vial', quantity: 45, minThreshold: 10, unitCost: 3500, location: 'Nitrogen Tank #1' },
  { id: 'INV_TEATDIP', name: 'Chlorhexidine Teat Dip Sanitizer', category: 'CONSUMABLE', unit: 'Litre', quantity: 60, minThreshold: 15, unitCost: 450, location: 'Milking Parlor' }
];

// 5. 120 Days of Feed Transactions (High, Medium, Low, Dry)
const feedTransactions = [];
const groupCounts = { High: 35, Medium: 30, Low: 20, Dry: 15 };

dates.forEach((date, dayIdx) => {
  // High Group: 35 cows get 35 Maunds Corn Silage (1 Maund = 40 KG per cow)
  feedTransactions.push({
    id: `FEED_${date}_HIGH`,
    date,
    group: 'High',
    feedType: 'Corn Silage (Makai Achar)',
    maund: 35,
    kg: 1400,
    pricePerKg: 32,
    totalCost: 1400 * 32, // Rs. 44,800
    cowCount: 35,
    supplier: 'Farm Pit Reserve',
    notes: 'Morning & evening silage distribution: 1 Mann (40 KG) per cow'
  });

  // Medium Group: 30 cows get 24 Maunds Silage + Rhodes Grass (0.8 Mann / 32 KG per cow)
  feedTransactions.push({
    id: `FEED_${date}_MED`,
    date,
    group: 'Medium',
    feedType: 'Corn Silage + Green Fodder',
    maund: 24,
    kg: 960,
    pricePerKg: 30,
    totalCost: 960 * 30, // Rs. 28,800
    cowCount: 30,
    supplier: 'Farm Pit Reserve',
    notes: 'Standard ration for Medium production cows'
  });

  // Low Group: 20 cows get 13 Maunds (0.65 Mann / 26 KG per cow)
  feedTransactions.push({
    id: `FEED_${date}_LOW`,
    date,
    group: 'Low',
    feedType: 'Rhodes Grass Hay & Straw',
    maund: 13,
    kg: 520,
    pricePerKg: 26,
    totalCost: 520 * 26, // Rs. 13,520
    cowCount: 20,
    supplier: 'Hay Barn',
    notes: 'Maintenance feed ration'
  });

  // Dry Group: 15 cows get 9 Maunds (0.6 Mann / 24 KG per cow)
  feedTransactions.push({
    id: `FEED_${date}_DRY`,
    date,
    group: 'Dry',
    feedType: 'Wheat Straw Toori & Mineral Mix',
    maund: 9,
    kg: 360,
    pricePerKg: 24,
    totalCost: 360 * 24, // Rs. 8,640
    cowCount: 15,
    supplier: 'Dry Barn',
    notes: 'Pre-calving dry cow maintenance ration'
  });
});

// 6. 120 Days of Milk Production (Totals and Individuals)
const milkTotals = [];
const milkIndividuals = [];
const milkingCows = animals.filter(a => a.milkStatus === 'Milking'); // 85 milking cows

dates.forEach((date, dayIdx) => {
  let morningSum = 0;
  let eveningSum = 0;

  milkingCows.forEach(cow => {
    // High cows yield 10-14L morning, 8-12L evening
    // Medium cows yield 7-10L morning, 6-8L evening
    // Low cows yield 4-6L morning, 3-5L evening
    let mYield = 5;
    let eYield = 4;
    if (cow.group === 'High') {
      mYield = randFloat(9.5, 13.5, 1);
      eYield = randFloat(8.0, 11.5, 1);
    } else if (cow.group === 'Medium') {
      mYield = randFloat(6.5, 9.0, 1);
      eYield = randFloat(5.5, 7.5, 1);
    } else {
      mYield = randFloat(4.0, 6.0, 1);
      eYield = randFloat(3.0, 5.0, 1);
    }

    morningSum += mYield;
    eveningSum += eYield;

    // Save individual entry (every day or key sampling)
    milkIndividuals.push({
      id: `MI_${date}_MOR_${cow.id}`,
      animalId: cow.id,
      date,
      shift: 'Morning',
      litres: mYield,
      fatPercent: randFloat(3.9, 4.4, 2),
      snfPercent: randFloat(8.4, 8.8, 2),
      reason: 'Normal'
    });

    milkIndividuals.push({
      id: `MI_${date}_EVE_${cow.id}`,
      animalId: cow.id,
      date,
      shift: 'Evening',
      litres: eYield,
      fatPercent: randFloat(4.0, 4.5, 2),
      snfPercent: randFloat(8.4, 8.8, 2),
      reason: 'Normal'
    });
  });

  morningSum = Number(morningSum.toFixed(1));
  eveningSum = Number(eveningSum.toFixed(1));

  milkTotals.push({
    id: `MT_${date}_MOR`,
    date,
    shift: 'Morning',
    totalLitres: morningSum,
    fatPercent: 4.15,
    snfPercent: 8.58,
    mode: 'individual',
    locked: true
  });

  milkTotals.push({
    id: `MT_${date}_EVE`,
    date,
    shift: 'Evening',
    totalLitres: eveningSum,
    fatPercent: 4.22,
    snfPercent: 8.60,
    mode: 'individual',
    locked: true
  });
});

// 7. Customers, 120 Days of Instant Cash Invoices & Cash Payments
const customers = [
  { id: 'CUST_GOURMET', name: 'Gourmet Dairy Division', company: 'Gourmet Foods Lahore', phone: '+92 300 9876543', defaultRatePerL: 215, paymentTermsDays: 0, status: 'Active' },
  { id: 'CUST_NESTLE', name: 'Nestlé Milk Collection Center', company: 'Nestlé Pakistan', phone: '+92 321 8765432', defaultRatePerL: 220, paymentTermsDays: 0, status: 'Active' },
  { id: 'CUST_ALNOOR', name: 'Al-Noor Pure Milk Center', company: 'Al-Noor Dairy', phone: '+92 333 7654321', defaultRatePerL: 210, paymentTermsDays: 0, status: 'Active' },
  { id: 'CUST_WALKIN', name: 'Walk-in Cash Customers', company: 'Direct Gate Cash Sales', phone: '', defaultRatePerL: 220, paymentTermsDays: 0, status: 'Active' }
];

const invoices = [];
const payments = [];

dates.forEach((date, dayIdx) => {
  const cust = customers[dayIdx % customers.length];
  const rate = cust.defaultRatePerL || 215;
  const litres = rand(880, 1150);
  const total = Number((litres * rate).toFixed(2));
  const invId = `INV_${date}_${cust.id}`;
  const invNum = `INV-${date.replace(/-/g, '')}-${1000 + dayIdx}`;

  invoices.push({
    id: invId,
    invoiceNumber: invNum,
    customerId: cust.id,
    customerName: cust.name,
    receiverName: 'Ahmed (Dispatcher)',
    date,
    time: '09:00',
    litres,
    fatPercent: 4.18,
    snfPercent: 8.59,
    ratePerL: rate,
    totalAmount: total,
    paidAmount: total, // 100% Instant Cash Paid
    remainingBalance: 0,
    status: 'Paid',
    paymentTerms: 'Instant Cash',
    dueDate: date,
    notes: '100% Cash Settle at gate upon milk dispatch.'
  });

  payments.push({
    id: `PAY_${date}_${cust.id}`,
    invoiceId: invId,
    customerId: cust.id,
    date,
    amount: total,
    method: 'Cash',
    notes: 'Full instant cash payment received upon loading',
    createdAt: `${date}T09:15:00.000Z`
  });
});

// 8. Health & Clinical Cases (Mastitis, Fever, Off-feed, Foot rot)
const healthCases = [];
const healthIssues = [
  { prob: 'Sub-clinical Mastitis in Right Rear Quarter', med: 'Mastilex Intramammary + Flunixin', cost: 2200 },
  { prob: 'Ephemeral Fever (Three Day Sickness)', med: 'Ketoprofen + Multivitamin Injection', cost: 1800 },
  { prob: 'Interdigital Dermatitis (Foot Rot)', med: 'Oxytetracycline 20% LA + Copper Spray', cost: 1500 },
  { prob: 'Mild Bloat & Off-feed Indigestion', med: 'Bloat-Guard liquid + Rumen stimulant bolus', cost: 1200 },
  { prob: 'Post-Calving Hypocalcemia (Milk Fever)', med: 'Calcium Borogluconate 450ml IV', cost: 3500 }
];

for (let j = 0; j < 35; j++) {
  const date = dates[j * 3 + 2] || dates[dates.length - 1];
  const cow = pick(animals);
  const issue = pick(healthIssues);
  healthCases.push({
    id: `HC_${date}_${cow.id}_${j}`,
    animalId: cow.id,
    date,
    problem: issue.prob,
    symptoms: 'Fever, reduced milk yield, localized tenderness',
    diagnosis: issue.prob,
    medicine: issue.med,
    dose: 'Standard vet clinical regimen',
    injection: 'Intramuscular / Topical',
    provider: j % 2 === 0 ? 'Dr. Tariq (Staff Vet)' : 'Dr. Aslam (Govt Hospital)',
    cost: issue.cost,
    status: 'Recovered',
    followUpDate: addDays(date, 3),
    recoveryDate: addDays(date, 5),
    notes: 'Animal responded well to therapy; milk returned to normal quality.',
    source: 'MANUAL',
    createdAt: `${date}T10:00:00.000Z`
  });
}

// 9. Vaccinations & Deworming
const vaccinations = [];
const vaccineTypes = [
  { type: 'FMD', prod: 'Aftovaxpur 4-Valency', dose: '2ml SC', cost: 350 },
  { type: 'HS', prod: 'Govt HS Vaccine', dose: '5ml SC', cost: 150 },
  { type: 'BQ', prod: 'Black Quarter Vaccine', dose: '5ml SC', cost: 150 },
  { type: 'Anthrax', prod: 'Spore Anthrax Vaccine', dose: '1ml SC', cost: 100 },
  { type: 'Deworming', prod: 'Albendazole 10% Drench', dose: '60ml Oral', cost: 250 }
];

animals.forEach((cow, idx) => {
  const vacDate = dates[Math.floor(idx * 1.1) % dates.length];
  const nextDueDate = addDays(vacDate, 180);
  const vac = vaccineTypes[idx % vaccineTypes.length];

  vaccinations.push({
    id: `VAC_${cow.id}_${vac.type}`,
    animalId: cow.id,
    vaccineType: vac.type,
    product: vac.prod,
    dose: vac.dose,
    lastDate: vacDate,
    administeredDate: vacDate,
    nextDueDate,
    provider: 'Punjab Livestock Vaccination Wing',
    cost: vac.cost,
    notes: 'Herd health immunization verified.'
  });
});

// 10. Breeding & Artificial Inseminations
const breedingRecords = [];
const sires = ['AltaZAZZLE-HF', 'Semex-SUPERSTAR', 'Sahiwal-Sire-JANG-99', 'Cholistani-BULL-BA7'];

animals.filter(a => a.sex === 'Female').slice(0, 45).forEach((cow, idx) => {
  const aiDate = dates[idx * 2 + 5];
  const isPreg = cow.reproStatus === 'Pregnant';
  breedingRecords.push({
    id: `BREED_${cow.id}_${idx}`,
    animalId: cow.id,
    date: aiDate,
    breedingDate: aiDate,
    event: 'Insemination',
    method: 'A.I.',
    sireBreedOrId: pick(sires),
    inseminatorName: 'Dr. Tariq (Certified AI Tech)',
    cost: 3500,
    status: isPreg ? 'Confirmed Pregnant' : 'Open',
    calvingDate: isPreg ? addDays(aiDate, 283) : undefined,
    notes: isPreg ? 'Confirmed pregnant by rectal palpation at 60 days.' : 'Follow-up check recorded.'
  });
});

// 11. Workers & Monthly Salary Transactions
const workers = [
  { id: 'WRK_1', name: 'Muhammad Arshad', role: 'Herd Manager & Inseminator', phone: '+92 301 2345678', salary: 65000, status: 'Active', hireDate: '2023-01-01' },
  { id: 'WRK_2', name: 'Bashir Ahmed', role: 'Head Milker & Parlor Lead', phone: '+92 302 3456789', salary: 45000, status: 'Active', hireDate: '2023-03-15' },
  { id: 'WRK_3', name: 'Tariq Mehmood', role: 'Tractor Driver & Silage Feeder', phone: '+92 303 4567890', salary: 40000, status: 'Active', hireDate: '2023-06-01' },
  { id: 'WRK_4', name: 'Asif Ali', role: 'Assistant Milker', phone: '+92 304 5678901', salary: 35000, status: 'Active', hireDate: '2024-02-01' },
  { id: 'WRK_5', name: 'Imran Khan', role: 'Yard Sanitation & Cattle Handler', phone: '+92 305 6789012', salary: 32000, status: 'Active', hireDate: '2024-05-10' }
];

const workerTransactions = [];
const payMonths = ['2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01'];

workers.forEach(w => {
  payMonths.forEach(m => {
    workerTransactions.push({
      id: `WTX_${w.id}_${m}`,
      workerId: w.id,
      date: m,
      type: 'Salary',
      amount: w.salary,
      notes: `Monthly payroll salary disbursement for ${m.slice(0, 7)}`
    });
  });
});

// 12. Farm Expenses
const expenses = [];
const expenseItems = [
  { cat: 'Feed', desc: 'Silage pit preservation molasses & inoculant', amt: 25000 },
  { cat: 'Utilities', desc: 'Tubewell & cooling fan electricity bill', amt: 68000 },
  { cat: 'Fuel', desc: 'Diesel fuel for John Deere tractor & feed mixer', amt: 45000 },
  { cat: 'Vet', desc: 'Bulk veterinary antibiotic & mineral replenishment', amt: 35000 },
  { cat: 'Maintenance', desc: 'Milking machine liner replacements & oiling', amt: 18000 },
  { cat: 'Supplies', desc: 'River sand bedding for cow cubicles (4 dumpers)', amt: 32000 }
];

dates.filter((_, idx) => idx % 7 === 0).forEach((d, idx) => {
  const item = expenseItems[idx % expenseItems.length];
  expenses.push({
    id: `EXP_${d}_${idx}`,
    date: d,
    category: item.cat,
    amount: item.amt,
    method: 'Cash',
    paidTo: 'Local Farm Suppliers & Services',
    reference: `EXP-VOUCHER-${idx + 101}`,
    notes: item.desc
  });
});

// 13. Assemble the Master Backup File
const backupPayload = {
  formatVersion: '1.0',
  exportedAt: new Date().toISOString(),
  appVersion: '1.0.0',
  data: {
    animals,
    statusHistory,
    groups,
    shifts,
    milkTotals,
    milkIndividuals,
    feedTransactions,
    inventoryItems,
    inventoryTransactions: [],
    healthCases,
    vaccinations,
    breedingRecords,
    growthMeasurements: [],
    customers,
    invoices,
    payments,
    workers,
    workerTransactions,
    expenses,
    reminders: [],
    settings,
    auditLogs: []
  }
};

const outputFilename = 'BA_FARM_100_COWS_120_DAYS_BACKUP.json';
const outputPath = path.resolve(process.cwd(), outputFilename);
fs.writeFileSync(outputPath, JSON.stringify(backupPayload, null, 2), 'utf-8');

console.log(`✅ Successfully generated master backup file: ${outputPath}`);
console.log(`Summary of generated data:`);
console.log(`- Animals: ${animals.length} (100 Cows)`);
console.log(`- 120 Days Date Range: ${dates[0]} to ${dates[dates.length - 1]}`);
console.log(`- Milk Totals: ${milkTotals.length}`);
console.log(`- Individual Milk Logs: ${milkIndividuals.length}`);
console.log(`- Feed Distribution Logs: ${feedTransactions.length}`);
console.log(`- Cash Invoices (100% Paid): ${invoices.length}`);
console.log(`- Health Cases: ${healthCases.length}`);
console.log(`- Vaccinations: ${vaccinations.length}`);
console.log(`- Breeding Records: ${breedingRecords.length}`);
console.log(`- Expenses: ${expenses.length}`);
console.log(`- Workers & Salaries: ${workers.length} workers, ${workerTransactions.length} payroll entries`);
