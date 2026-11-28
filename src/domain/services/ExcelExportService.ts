import * as XLSX from 'xlsx';
import type { BackupPayload } from './AuditBackupService.ts';

function autoFitColumns(rows: Record<string, any>[], headers: string[]): { wch: number }[] {
  return headers.map(h => {
    let maxLen = h.length;
    for (const row of rows) {
      const val = row[h];
      const len = val == null ? 0 : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 10), 42) };
  });
}

function buildSheet(rows: Record<string, any>[], emptyHeaders: string[]): XLSX.WorkSheet {
  const headers = rows.length > 0 ? Object.keys(rows[0]) : emptyHeaders;
  const ws =
    rows.length > 0
      ? XLSX.utils.json_to_sheet(rows, { header: headers })
      : XLSX.utils.aoa_to_sheet([headers]);
  ws['!cols'] = autoFitColumns(rows, headers);
  return ws;
}

export class ExcelExportService {
  static exportFullBackupToExcel(
    farmName: string,
    data: BackupPayload['data']
  ): string {
    const wb = XLSX.utils.book_new();
    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10);
    const currency = data.settings?.currency || 'PKR';

    const animals = data.animals || [];
    const milkTotals = (data as any).milkDailyTotals || data.milkTotals || [];
    const milkIndividuals = (data as any).milkIndividualDaily || data.milkIndividuals || [];
    const breeding = data.breedingRecords || [];
    const healthCases = data.healthCases || [];
    const vaccinations = data.vaccinations || [];
    const feedTransactions = data.feedTransactions || [];
    const inventoryItems = data.inventoryItems || [];
    const workers = data.workers || [];
    const workerTransactions = data.workerTransactions || [];
    const expenses = data.expenses || [];
    const customers = data.customers || [];
    const invoices = data.invoices || [];
    const payments = data.payments || [];

    const workerMap = new Map<string, string>(
      workers.map((w: any) => [w.id, w.name || w.id])
    );
    const customerMap = new Map<string, string>(
      customers.map((c: any) => [c.id, c.name || c.id])
    );

    // 1. Overview Sheet
    const totalMilkLitres = milkTotals.reduce((s: number, m: any) => s + (Number(m.totalLitres) || 0), 0);
    const totalExpenses = expenses.reduce((s: number, e: any) => s + (Number(e.amount) || 0), 0);
    const totalInvoiced = invoices.reduce((s: number, i: any) => s + (Number(i.totalAmount) || 0), 0);

    const overviewRows = [
      { Section: 'Farm Name', Value: farmName || data.settings?.farmName || 'Dairy Farm' },
      { Section: 'Export Date', Value: now.toLocaleString() },
      { Section: 'Currency', Value: currency },
      { Section: 'Total Animals', Value: animals.length },
      { Section: 'Active Herd', Value: animals.filter((a: any) => a.status === 'Active').length },
      { Section: 'Milk Shift Entries', Value: milkTotals.length },
      { Section: 'Total Milk Recorded (L)', Value: Number(totalMilkLitres.toFixed(1)) },
      { Section: 'Per-Cow Milk Entries', Value: milkIndividuals.length },
      { Section: 'Breeding Records', Value: breeding.length },
      { Section: 'Health Cases', Value: healthCases.length },
      { Section: 'Vaccinations', Value: vaccinations.length },
      { Section: 'Feed Transactions', Value: feedTransactions.length },
      { Section: 'Inventory Items', Value: inventoryItems.length },
      { Section: 'Workers', Value: workers.length },
      { Section: 'Worker Payroll Entries', Value: workerTransactions.length },
      { Section: 'Customers', Value: customers.length },
      { Section: 'Delivery Invoices', Value: invoices.length },
      { Section: `Total Invoiced (${currency})`, Value: Number(totalInvoiced.toFixed(0)) },
      { Section: `Total Expenses (${currency})`, Value: Number(totalExpenses.toFixed(0)) },
    ];
    XLSX.utils.book_append_sheet(wb, buildSheet(overviewRows, ['Section', 'Value']), 'Overview');

    // 2. Animals
    const animalRows = animals.map((a: any) => ({
      'Tag / ID': a.tag1 || a.id || '',
      Breed: a.breed || '',
      Sex: a.sex || '',
      DOB: a.dob || '',
      Group: a.group || '',
      Stage: a.stage || '',
      'Repro Status': a.reproStatus || '',
      'Milk Status': a.milkStatus || '',
      'Lactation #': a.lactationNumber ?? (a.sex === 'Female' ? 1 : ''),
      Status: a.status || 'Active',
      'Purchase Date': a.purchaseDate || '',
      'Purchase Price': a.purchasePrice ?? '',
      Notes: a.notes || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(animalRows, ['Tag / ID', 'Breed', 'Sex', 'DOB', 'Group', 'Stage', 'Repro Status', 'Milk Status', 'Lactation #', 'Status']),
      'Animals'
    );

    // 3. Milk Daily Totals (one row per day — daily-grain architecture)
    const milkDailyData = (data as any).milkDailyTotals || milkTotals;
    const milkTotalRows = milkDailyData.map((m: any) => ({
      Date: m.date || '',
      'Total Litres': Number(m.totalLitres ?? 0),
      'Morning (L)': Number(m.morningLitres ?? 0),
      'Evening (L)': Number(m.eveningLitres ?? 0),
      'Other (L)': Number(m.otherLitres ?? 0),
      'Avg Fat %': m.avgFatPercent != null ? Number(m.avgFatPercent).toFixed(2) : '',
      'Avg SNF %': m.avgSnfPercent != null ? Number(m.avgSnfPercent).toFixed(2) : '',
      'Milking Cows': m.milkingCows ?? '',
      Mode: m.mode || '',
      Notes: m.notes || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(milkTotalRows, ['Date', 'Total Litres', 'Morning (L)', 'Evening (L)', 'Other (L)', 'Avg Fat %', 'Avg SNF %', 'Milking Cows', 'Mode', 'Notes']),
      'Milk Daily Totals'
    );

    // 4. Milk Per Cow (daily-grain — one row per date+animal)
    const milkIndDaily = (data as any).milkIndividualDaily || milkIndividuals;
    const milkIndRows = milkIndDaily.map((m: any) => ({
      Date: m.date || '',
      'Animal Tag': m.animalId || '',
      'Total Litres': Number(m.totalLitres ?? m.litres ?? 0),
      'Morning (L)': Number(m.morningLitres ?? 0),
      'Evening (L)': Number(m.eveningLitres ?? 0),
      'Avg Fat %': m.avgFatPercent != null ? Number(m.avgFatPercent).toFixed(2) : '',
      'Avg SNF %': m.avgSnfPercent != null ? Number(m.avgSnfPercent).toFixed(2) : '',
      Status: m.reason || '',
      Notes: m.notes || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(milkIndRows, ['Date', 'Animal Tag', 'Total Litres', 'Morning (L)', 'Evening (L)', 'Avg Fat %', 'Avg SNF %', 'Status', 'Notes']),
      'Milk Per Cow'
    );

    // 5. Breeding
    const breedingRows = breeding.map((b: any) => ({
      'Animal Tag': b.animalId || '',
      Date: b.date || '',
      Event: b.event || '',
      Method: b.breedingMethod || '',
      'Semen ID': b.semenId || '',
      'Semen Name / Bull': b.semenName || b.sireId || '',
      'Doctor / Inseminator': b.inseminatorName || '',
      'Expected Calving': b.expectedCalvingDate || '',
      Status: b.status || '',
      Notes: b.notes || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(breedingRows, ['Animal Tag', 'Date', 'Event', 'Method', 'Semen ID', 'Semen Name / Bull', 'Doctor / Inseminator', 'Expected Calving', 'Status']),
      'Breeding'
    );

    // 6. Health Cases
    const healthRows = healthCases.map((h: any) => ({
      'Animal Tag': h.animalId || '',
      Date: h.date || '',
      Diagnosis: h.diagnosis || h.issue || '',
      Treatment: h.treatment || '',
      'Vet / Doctor': h.vetName || '',
      Cost: h.cost ?? 0,
      Status: h.status || '',
      Notes: h.notes || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(healthRows, ['Animal Tag', 'Date', 'Diagnosis', 'Treatment', 'Vet / Doctor', 'Cost', 'Status']),
      'Health Cases'
    );

    // 7. Vaccinations
    const vaccRows = vaccinations.map((v: any) => ({
      'Animal Tag': v.animalId || '',
      Vaccine: v.vaccineName || '',
      Date: v.date || '',
      'Next Due Date': v.nextDueDate || '',
      Status: v.status || '',
      Notes: v.notes || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(vaccRows, ['Animal Tag', 'Vaccine', 'Date', 'Next Due Date', 'Status']),
      'Vaccinations'
    );

    // 8. Feed Logs
    const feedRows = feedTransactions.map((f: any) => ({
      Date: f.date || '',
      Group: f.group || '',
      'Feed Item': f.feedName || f.itemName || '',
      Quantity: f.quantity ?? 0,
      Unit: f.unit || '',
      'Total Cost': f.totalCost ?? f.cost ?? 0,
      Notes: f.notes || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(feedRows, ['Date', 'Group', 'Feed Item', 'Quantity', 'Unit', 'Total Cost']),
      'Feed Logs'
    );

    // 9. Inventory
    const invRows = inventoryItems.map((item: any) => ({
      'Item Name': item.name || '',
      Category: item.category || '',
      'Current Stock': item.currentStock ?? 0,
      Unit: item.unit || '',
      'Min Stock Level': item.minStockLevel ?? 0,
      'Unit Cost': item.unitCost ?? 0,
      'Total Value': item.totalValue ?? 0,
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(invRows, ['Item Name', 'Category', 'Current Stock', 'Unit', 'Min Stock Level', 'Unit Cost', 'Total Value']),
      'Inventory'
    );

    // 10. Workers
    const workerRows = workers.map((w: any) => ({
      Name: w.name || '',
      Role: w.role || '',
      Phone: w.phone || '',
      'Joining Date': w.joiningDate || '',
      'Monthly Salary': w.monthlySalary ?? 0,
      Status: w.status || 'Active',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(workerRows, ['Name', 'Role', 'Phone', 'Joining Date', 'Monthly Salary', 'Status']),
      'Workers'
    );

    // 11. Worker Payroll & Advances
    const workerTxRows = workerTransactions.map((tx: any) => ({
      'Worker Name': workerMap.get(tx.workerId) || tx.workerId || '',
      Date: tx.date || '',
      Type: tx.type || '',
      Amount: tx.amount ?? 0,
      Notes: tx.notes || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(workerTxRows, ['Worker Name', 'Date', 'Type', 'Amount', 'Notes']),
      'Worker Payroll'
    );

    // 12. Expenses
    const expenseRows = expenses.map((e: any) => ({
      Date: e.date || '',
      Category: e.category || '',
      Amount: e.amount ?? 0,
      Description: e.description || e.notes || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(expenseRows, ['Date', 'Category', 'Amount', 'Description']),
      'Expenses'
    );

    // 13. Customers
    const customerRows = customers.map((c: any) => ({
      Name: c.name || '',
      Phone: c.phone || '',
      Address: c.address || '',
      'Rate / Litre': c.ratePerLitre ?? '',
      Status: c.status || 'Active',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(customerRows, ['Name', 'Phone', 'Address', 'Rate / Litre', 'Status']),
      'Customers'
    );

    // 14. Invoices
    const invoiceRows = invoices.map((inv: any) => ({
      'Invoice #': inv.id || '',
      Customer: customerMap.get(inv.customerId) || inv.customerId || '',
      Date: inv.date || '',
      'Quantity (L)': inv.quantityLitres ?? inv.quantity ?? 0,
      'Total Amount': inv.totalAmount ?? 0,
      'Paid Amount': inv.paidAmount ?? 0,
      Balance: (Number(inv.totalAmount) || 0) - (Number(inv.paidAmount) || 0),
      Status: inv.status || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(invoiceRows, ['Invoice #', 'Customer', 'Date', 'Quantity (L)', 'Total Amount', 'Paid Amount', 'Balance', 'Status']),
      'Invoices'
    );

    // 15. Payments
    const paymentRows = payments.map((p: any) => ({
      Date: p.date || '',
      Customer: customerMap.get(p.customerId) || p.customerId || '',
      'Invoice #': p.invoiceId || '',
      Amount: p.amount ?? 0,
      Method: p.method || '',
      Notes: p.notes || '',
    }));
    XLSX.utils.book_append_sheet(
      wb,
      buildSheet(paymentRows, ['Date', 'Customer', 'Invoice #', 'Amount', 'Method', 'Notes']),
      'Payments'
    );

    const safeFarm = (farmName || 'BA_Dairy_Farm').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `${safeFarm}_Backup_${dateStamp}.xlsx`;
    XLSX.writeFile(wb, filename);
    return filename;
  }
}
