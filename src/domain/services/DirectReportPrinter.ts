/**
 * DirectReportPrinter.ts
 * Directly generates and triggers native window.print() via a hidden iframe
 * with ZERO screen preview or page navigation.
 */
import { api } from '../../api/api.ts';
import { calculateAge, addDays } from '../calculations.ts';

function fmt(n: number, dec = 0) {
  return n?.toLocaleString('en-PK', { minimumFractionDigits: dec, maximumFractionDigits: dec }) ?? '0';
}
function fmtRs(n: number) {
  return 'Rs. ' + fmt(n, 0);
}

function printHtmlViaIframe(html: string) {
  let frame = document.getElementById('direct-print-frame') as HTMLIFrameElement | null;
  if (!frame) {
    frame = document.createElement('iframe');
    frame.id = 'direct-print-frame';
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    frame.style.visibility = 'hidden';
    document.body.appendChild(frame);
  }

  const doc = frame.contentWindow?.document;
  if (!doc) {
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  // Allow styles to settle then invoke print
  setTimeout(() => {
    try {
      frame?.contentWindow?.focus();
      frame?.contentWindow?.print();
    } catch {
      window.print();
    }
  }, 250);
}

export const DirectReportPrinter = {
  // ── 1. FINANCIAL REPORT ───────────────────────────────────────────────────
  async printFinancialReport(fromDate?: string, toDate?: string) {
    const today = new Date().toISOString().slice(0, 10);
    const start = fromDate || addDays(today, -30);
    const end = toDate || today;
    const [fin, settings] = await Promise.all([
      api.getFinancialReport(start, end),
      api.getSettings().catch(() => null),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const kpis = fin?.kpis || {};
    const produced = kpis.totalMilkLitres || 0;
    const sold = kpis.totalMilkDeliveredLitres || 0;
    const milkSales = kpis.totalMilkSales || 0;
    const feedCost = kpis.totalFeedCost || 0;
    const expenses = kpis.totalOtherExpenses || 0;
    const totalCost = kpis.totalCosts || (feedCost + expenses);
    const netProfit = kpis.netProfitOrLoss != null ? kpis.netProfitOrLoss : (milkSales - totalCost);
    const marginPerL = produced > 0 ? (netProfit / produced) : 0;
    const costPerL = produced > 0 ? (totalCost / produced) : 0;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Financial Report - ${farmName}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; padding: 0; color: #1c1917; font-size: 11px; line-height: 1.35; }
    .header { background: #103b2a; color: white; padding: 14px 18px; border-radius: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { margin: 0; font-size: 18px; font-weight: 900; }
    .header p { margin: 2px 0 0; font-size: 10px; color: #a7f3d0; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
    .card { background: #f5f5f4; border: 1px solid #e7e5e4; border-radius: 6px; padding: 10px; text-align: center; }
    .card .val { font-size: 16px; font-weight: 900; color: #0c0a09; }
    .card .lbl { font-size: 9px; color: #78716c; text-transform: uppercase; font-weight: 700; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th, td { padding: 6px 8px; border: 1px solid #e7e5e4; text-align: left; }
    th { background: #f5f5f4; font-size: 10px; text-transform: uppercase; font-weight: 800; color: #44403c; }
    .profit { color: #15803d; font-weight: 800; }
    .loss { color: #b91c1c; font-weight: 800; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 8px; font-size: 9px; color: #78716c; display: flex; justify-content: space-between; }
    .stamp-row { display: flex; justify-content: space-around; margin-top: 35px; margin-bottom: 10px; }
    .stamp-box { border-top: 1px solid #a8a29e; width: 180px; text-align: center; padding-top: 4px; font-size: 9px; font-weight: 700; color: #44403c; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <p>Executive Financial &amp; Milk Production Statement</p>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 10px; font-weight: 700;">Period: ${start} to ${end}</div>
      <div style="font-size: 9px; color: #a7f3d0;">Printed: ${new Date().toLocaleDateString('en-PK')}</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="val">${fmt(produced, 1)} L</div>
      <div class="lbl">Total Milk Produced</div>
    </div>
    <div class="card">
      <div class="val">${fmtRs(milkSales)}</div>
      <div class="lbl">Milk Revenue</div>
    </div>
    <div class="card">
      <div class="val">${fmtRs(totalCost)}</div>
      <div class="lbl">Total Operating Cost</div>
    </div>
    <div class="card">
      <div class="val ${netProfit >= 0 ? 'profit' : 'loss'}">${fmtRs(netProfit)}</div>
      <div class="lbl">Net Farm Margin</div>
    </div>
  </div>

  <table style="margin-top: 8px;">
    <thead>
      <tr>
        <th>Operational Metric</th>
        <th style="text-align: right;">Quantity / Value</th>
        <th style="text-align: right;">Unit Economics (Per Litre)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Total Milk Produced</strong></td>
        <td style="text-align: right;">${fmt(produced, 1)} Litres</td>
        <td style="text-align: right;">100.0%</td>
      </tr>
      <tr>
        <td><strong>Total Milk Sold &amp; Dispatched</strong></td>
        <td style="text-align: right;">${fmt(sold, 1)} Litres</td>
        <td style="text-align: right;">${produced > 0 ? ((sold / produced) * 100).toFixed(1) : '0'}% sold</td>
      </tr>
      <tr>
        <td><strong>Milk Sales Revenue (Cash)</strong></td>
        <td style="text-align: right;" class="profit">${fmtRs(milkSales)}</td>
        <td style="text-align: right;">${produced > 0 ? ('Rs. ' + (milkSales / produced).toFixed(2) + '/L') : '—'}</td>
      </tr>
      <tr>
        <td><strong>Feed Consumption Cost</strong></td>
        <td style="text-align: right;">${fmtRs(feedCost)}</td>
        <td style="text-align: right;">${produced > 0 ? ('Rs. ' + (feedCost / produced).toFixed(2) + '/L') : '—'}</td>
      </tr>
      <tr>
        <td><strong>Veterinary, Labor & General Expenses</strong></td>
        <td style="text-align: right;">${fmtRs(expenses)}</td>
        <td style="text-align: right;">${produced > 0 ? ('Rs. ' + (expenses / produced).toFixed(2) + '/L') : '—'}</td>
      </tr>
      <tr style="background: #fafaf9;">
        <td><strong>Total Production Cost</strong></td>
        <td style="text-align: right;">${fmtRs(totalCost)}</td>
        <td style="text-align: right;">Rs. ${costPerL.toFixed(2)}/L</td>
      </tr>
      <tr style="background: #f0fdf4;">
        <td><strong style="color: #15803d; font-size: 12px;">NET OPERATING PROFIT / (LOSS)</strong></td>
        <td style="text-align: right; font-size: 13px;" class="${netProfit >= 0 ? 'profit' : 'loss'}">${fmtRs(netProfit)}</td>
        <td style="text-align: right; font-weight: 800; font-size: 11px;">Rs. ${marginPerL.toFixed(2)}/L Margin</td>
      </tr>
    </tbody>
  </table>

  <div class="stamp-row">
    <div class="stamp-box">Prepared By (Farm Accountant)</div>
    <div class="stamp-box">Verified By (Managing Director)</div>
  </div>

  <div class="footer">
    <span>${farmName} — Confidential Executive Report</span>
    <span>Generated: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 2. HERD REPORT ────────────────────────────────────────────────────────
  async printHerdReport(fromDate?: string, toDate?: string) {
    const today = new Date().toISOString().slice(0, 10);
    const start = fromDate || addDays(today, -30);
    const end = toDate || today;

    const [animals, herdStats, settings] = await Promise.all([
      api.getAnimals(),
      api.getHerdStatistics(),
      api.getSettings().catch(() => null),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const active = animals.filter((a: any) => a.status === 'Active');
    const milking = active.filter((a: any) => a.reproStatus === 'Milking' || a.milkStatus === 'Milking');
    const pregnant = active.filter((a: any) => a.reproStatus === 'Pregnant');
    const dry = active.filter((a: any) => a.reproStatus === 'Dry' || a.milkStatus === 'Dry');
    const sold = animals.filter((a: any) => a.status === 'Sold');
    const deceased = animals.filter((a: any) => a.status === 'Deceased');

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Herd Census Report - ${farmName}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; padding: 0; color: #1c1917; font-size: 10px; line-height: 1.35; }
    .header { background: #103b2a; color: white; padding: 12px 16px; border-radius: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { margin: 0; font-size: 18px; font-weight: 900; }
    .grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-bottom: 12px; }
    .card { background: #f5f5f4; border: 1px solid #e7e5e4; border-radius: 6px; padding: 8px; text-align: center; }
    .card .val { font-size: 16px; font-weight: 900; color: #0c0a09; }
    .card .lbl { font-size: 8px; color: #78716c; text-transform: uppercase; font-weight: 700; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 9.5px; }
    th, td { padding: 4px 6px; border: 1px solid #e7e5e4; text-align: left; }
    th { background: #f5f5f4; font-size: 9px; text-transform: uppercase; font-weight: 800; color: #44403c; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 6px; font-size: 8.5px; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <div style="font-size: 10px; color: #a7f3d0; margin-top: 2px;">Herd Census &amp; Livestock Demographics</div>
    </div>
    <div style="text-align: right; font-size: 9.5px;">
      <div>Active Herd: <strong>${active.length} Head</strong></div>
      <div style="color: #a7f3d0;">Period: ${start} to ${end}</div>
      <div style="font-size: 8.5px; color: #d1fae5;">Printed: ${new Date().toLocaleDateString('en-PK')}</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="val">${active.length}</div>
      <div class="lbl">Total Active</div>
    </div>
    <div class="card">
      <div class="val" style="color: #15803d;">${milking.length}</div>
      <div class="lbl">Milking</div>
    </div>
    <div class="card">
      <div class="val" style="color: #b45309;">${pregnant.length}</div>
      <div class="lbl">Pregnant</div>
    </div>
    <div class="card">
      <div class="val" style="color: #1d4ed8;">${dry.length}</div>
      <div class="lbl">Dry</div>
    </div>
    <div class="card">
      <div class="val">${sold.length}</div>
      <div class="lbl">Sold</div>
    </div>
    <div class="card">
      <div class="val" style="color: #b91c1c;">${deceased.length}</div>
      <div class="lbl">Deceased</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 25px;">#</th>
        <th>Tag / ID</th>
        <th>Sex</th>
        <th>Breed</th>
        <th>Age</th>
        <th>Stage</th>
        <th>Repro Status</th>
        <th>Group</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${active.slice(0, 45).map((a: any, idx: number) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${a.id}</strong> ${a.tag1 ? `(${a.tag1})` : ''}</td>
          <td>${a.sex}</td>
          <td>${a.breed || '—'}</td>
          <td>${a.dob ? calculateAge(a.dob).display : '—'}</td>
          <td>${a.stage || '—'}</td>
          <td><span style="font-weight: 700;">${a.reproStatus || '—'}</span></td>
          <td>${a.group || '—'}</td>
          <td><span style="color: #15803d; font-weight: 700;">${a.status}</span></td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <div class="footer">
    <span>${farmName} — Official Herd Census</span>
    <span>Showing ${Math.min(active.length, 45)} of ${active.length} active animals</span>
    <span>Generated: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 3. FARM AUDIT REPORT ──────────────────────────────────────────────────
  async printFarmAuditReport(fromDate?: string, toDate?: string) {
    const today = new Date().toISOString().slice(0, 10);
    const startDate = fromDate || addDays(today, -30);
    const endDate = toDate || today;

    const [allAnimals, milkTotals, deliveries, healthCases, vaccinations, breedingRecords, expenses, settings, feedTransactions] = await Promise.all([
      api.getAnimals(),
      api.getMilkTotals(startDate, endDate),
      api.getDeliveries(startDate, endDate),
      api.getHealthCases(),
      api.getVaccinations(),
      api.getBreedingRecords(),
      api.getExpenses(startDate, endDate),
      api.getSettings().catch(() => null),
      api.getFeedTransactions(startDate, endDate),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const inRange = (d: string) => d >= startDate && d <= endDate;

    const activeFemales = allAnimals.filter((a: any) => a.sex === 'Female' && a.status === 'Active');
    const activeMales = allAnimals.filter((a: any) => a.sex === 'Male' && a.status === 'Active');
    const births = allAnimals.filter((a: any) => a.dob && inRange(a.dob)).length;
    const sales = allAnimals.filter((a: any) => a.status === 'Sold' && a.saleDate && inRange(a.saleDate)).length;
    const deaths = allAnimals.filter((a: any) => a.status === 'Deceased' && a.deathDate && inRange(a.deathDate)).length;

    const totalMilk = milkTotals.reduce((s: number, m: any) => s + (m.totalLitres || m.litres || 0), 0);
    const milkDays = milkTotals.length || 1;
    const dailyAvg = totalMilk / milkDays;
    const milkSold = deliveries.reduce((s: number, d: any) => s + (d.quantityLitres || d.quantity || 0), 0);
    const milkConsumed = Math.max(0, totalMilk - milkSold);

    const milkRevenue = deliveries.reduce((s: number, d: any) => s + (d.totalAmount || d.amount || 0), 0);
    const feedExpense = feedTransactions.reduce((s: number, f: any) => s + (f.totalCost || f.cost || 0), 0);
    const otherExpense = expenses.reduce((s: number, e: any) => s + (e.amount || 0), 0);
    const totalExpenses = feedExpense + otherExpense;
    const netProfit = milkRevenue - totalExpenses;

    const treatments = healthCases.filter((h: any) => h.date && inRange(h.date)).length;
    const vacs = vaccinations.filter((v: any) => v.date && inRange(v.date)).length;
    const inseminations = breedingRecords.filter((b: any) => (b.event === 'Insemination' || b.method === 'A.I.') && b.date && inRange(b.date)).length;
    const calvings = breedingRecords.filter((b: any) => b.event === 'Calving' && b.date && inRange(b.date)).length;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Farm Audit Report - ${farmName}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; padding: 0; color: #1c1917; font-size: 10px; line-height: 1.35; }
    .header { background: #103b2a; color: white; padding: 12px 16px; border-radius: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { margin: 0; font-size: 18px; font-weight: 900; }
    .section-title { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #103b2a; border-bottom: 1.5px solid #103b2a; padding-bottom: 3px; margin: 10px 0 6px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .card { background: #f5f5f4; border: 1px solid #e7e5e4; border-radius: 6px; padding: 8px 10px; }
    .card-val { font-size: 15px; font-weight: 900; color: #0c0a09; }
    .card-lbl { font-size: 8.5px; color: #78716c; text-transform: uppercase; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { padding: 5px 8px; border: 1px solid #e7e5e4; text-align: left; }
    th { background: #f5f5f4; font-size: 9px; font-weight: 800; }
    .profit { color: #15803d; font-weight: 900; font-size: 15px; }
    .loss { color: #b91c1c; font-weight: 900; font-size: 15px; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 6px; margin-top: 12px; font-size: 8.5px; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <div style="font-size: 10px; color: #a7f3d0;">Official Certified Farm Audit Report</div>
    </div>
    <div style="text-align: right; font-size: 9px;">
      <div>Period: <strong>${startDate}</strong> to <strong>${endDate}</strong></div>
      <div style="color: #a7f3d0;">Generated: ${new Date().toLocaleDateString('en-PK')}</div>
    </div>
  </div>

  <div class="section-title">1. Herd Overview &amp; Census</div>
  <div class="grid-4">
    <div class="card"><div class="card-val">${activeFemales.length + activeMales.length}</div><div class="card-lbl">Total Herd Size</div></div>
    <div class="card"><div class="card-val">${births}</div><div class="card-lbl">New Births</div></div>
    <div class="card"><div class="card-val">${sales}</div><div class="card-lbl">Cattle Sold</div></div>
    <div class="card"><div class="card-val" style="color: #b91c1c;">${deaths}</div><div class="card-lbl">Deaths</div></div>
  </div>

  <div class="section-title">2. Milk Production &amp; Dispatches</div>
  <div class="grid-4">
    <div class="card"><div class="card-val">${fmt(totalMilk, 1)} L</div><div class="card-lbl">Total Produced</div></div>
    <div class="card"><div class="card-val">${fmt(dailyAvg, 1)} L/d</div><div class="card-lbl">Daily Average</div></div>
    <div class="card"><div class="card-val">${fmt(milkSold, 1)} L</div><div class="card-lbl">Milk Dispatched</div></div>
    <div class="card"><div class="card-val">${fmt(milkConsumed, 1)} L</div><div class="card-lbl">Farm Consumed</div></div>
  </div>

  <div class="section-title">3. Financial Audit &amp; Operating Margin</div>
  <div class="grid-3">
    <div class="card">
      <div class="card-val" style="color: #15803d;">${fmtRs(milkRevenue)}</div>
      <div class="card-lbl">Gross Milk Revenue</div>
    </div>
    <div class="card">
      <div class="card-val" style="color: #b91c1c;">${fmtRs(totalExpenses)}</div>
      <div class="card-lbl">Feed &amp; Outlays</div>
    </div>
    <div class="card">
      <div class="card-val ${netProfit >= 0 ? 'profit' : 'loss'}">${fmtRs(netProfit)}</div>
      <div class="card-lbl">Net Cash Profit / Loss</div>
    </div>
  </div>

  <div class="section-title">4. Health, Clinical &amp; Breeding Events</div>
  <div class="grid-4">
    <div class="card"><div class="card-val">${treatments}</div><div class="card-lbl">Medical Cases</div></div>
    <div class="card"><div class="card-val">${vacs}</div><div class="card-lbl">Vaccinations</div></div>
    <div class="card"><div class="card-val">${inseminations}</div><div class="card-lbl">Inseminations</div></div>
    <div class="card"><div class="card-val">${calvings}</div><div class="card-lbl">Calvings Recorded</div></div>
  </div>

  <div class="footer">
    <span>${farmName} — Strictly 1-Page Certified Audit Document</span>
    <span>Printed: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 4. ALL COWS MASTER REPORT (LANDSCAPE) ──────────────────────────────────
  async printAllCowsReport(fromDate?: string, toDate?: string) {
    const today = new Date().toISOString().slice(0, 10);
    const start = fromDate || addDays(today, -30);
    const end = toDate || today;

    const [animals, breeding, health, vacs, settings] = await Promise.all([
      api.getAnimals({ sex: 'Female' }),
      api.getBreedingRecords(),
      api.getHealthCases(),
      api.getVaccinations(),
      api.getSettings().catch(() => null),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const active = animals.filter((a: any) => a.status === 'Active');

    const bMap: Record<string, any> = {};
    breeding.forEach((b: any) => {
      const aid = b.animalId;
      if (!bMap[aid] || (b.date || '') > (bMap[aid].date || '')) bMap[aid] = b;
    });

    const hMap: Record<string, string> = {};
    health.forEach((h: any) => {
      if (h.status === 'Under Treatment') hMap[h.animalId] = h.diagnosis || h.disease || 'Under Treatment';
    });
    vacs.forEach((v: any) => {
      if (v.nextDueDate && v.nextDueDate <= new Date().toISOString().slice(0, 10)) {
        hMap[v.animalId] = (hMap[v.animalId] ? hMap[v.animalId] + '; ' : '') + `Vac due ${v.nextDueDate}`;
      }
    });

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>All Cows Master Report - ${farmName}</title>
  <style>
    @page { size: A4 landscape; margin: 8mm; }
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; padding: 0; color: #1c1917; font-size: 8pt; line-height: 1.25; }
    .header { background: #103b2a; color: white; padding: 8px 12px; border-radius: 4px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { margin: 0; font-size: 14pt; font-weight: 900; }
    table { width: 100%; border-collapse: collapse; font-size: 8pt; }
    th, td { padding: 3px 5px; border: 0.5px solid #d6d3d1; text-align: left; }
    th { background: #f5f5f4; font-size: 7.5pt; text-transform: uppercase; font-weight: 800; color: #44403c; }
    tr:nth-child(even) { background: #fafaf9; }
    .pregnant { background: #fef3c7 !important; font-weight: 700; color: #92400e; }
    .milking { color: #0284c7; font-weight: 700; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 4px; margin-top: 6px; font-size: 7.5pt; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <div style="font-size: 8pt; color: #a7f3d0;">All Cows Master Report — Active Female Cattle</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 9pt; font-weight: 800;">Total: ${active.length} Cows</div>
      <div style="font-size: 7.5pt; color: #a7f3d0;">Scope: ${start} to ${end} | Printed: ${new Date().toLocaleDateString('en-PK')}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 20px;">#</th>
        <th>Tag / ID</th>
        <th>Breed</th>
        <th>Age</th>
        <th>Status</th>
        <th>Repro Status</th>
        <th>Milk Status</th>
        <th>Last Calving</th>
        <th>Expected Calving</th>
        <th>Group</th>
        <th>Health &amp; Vaccine Notes</th>
      </tr>
    </thead>
    <tbody>
      ${active.map((a: any, idx: number) => {
        const lastB = bMap[a.id];
        const lastCalving = lastB?.event === 'Calving' ? (lastB.date || '—') : (a.lastCalvingDate || '—');
        const expCalv = (lastB?.status === 'Confirmed Pregnant' || lastB?.status === 'Pregnant') && (lastB.date || lastB.breedingDate)
          ? addDays(lastB.date || lastB.breedingDate, 283)
          : '—';
        const isPreg = a.reproStatus === 'Pregnant' || expCalv !== '—';

        return `
          <tr class="${isPreg ? 'pregnant' : ''}">
            <td>${idx + 1}</td>
            <td><strong>${a.id}</strong> ${a.tag1 ? `(${a.tag1})` : ''}</td>
            <td>${a.breed || '—'}</td>
            <td>${a.dob ? calculateAge(a.dob).display : '—'}</td>
            <td>${a.status}</td>
            <td>${a.reproStatus || '—'}</td>
            <td class="${a.milkStatus === 'Milking' ? 'milking' : ''}">${a.milkStatus || '—'}</td>
            <td>${lastCalving}</td>
            <td><strong>${expCalv}</strong></td>
            <td>${a.group || '—'}</td>
            <td style="color: #64748b;">${hMap[a.id] || '✓ Normal'}</td>
          </tr>
        `;
      }).join('')}
    </tbody>
  </table>

  <div class="footer">
    <span>${farmName} — High Density All Cows Dossier</span>
    <span>Total Female Animals: ${active.length}</span>
    <span>Printed: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },
};
