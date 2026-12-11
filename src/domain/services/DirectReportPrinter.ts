/**
 * DirectReportPrinter.ts
 * Directly generates and triggers native window.print() via a hidden iframe
 * with ZERO screen preview or page navigation.
 */
import { api } from '../../api/api.ts';
import { calculateAge, addDays } from '../calculations.ts';
import { Capacitor } from '@capacitor/core';
import { jsPDF } from 'jspdf';
import { Share } from '@capacitor/share';

function fmt(n: number, dec = 0) {
  return n?.toLocaleString('en-PK', { minimumFractionDigits: dec, maximumFractionDigits: dec }) ?? '0';
}
function fmtRs(n: number) {
  return 'Rs. ' + fmt(n, 0);
}

function generatePdfFromHtml(html: string): jsPDF {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(html, 'text/html');
  const title = parsed.querySelector('title')?.textContent?.trim() || 'BA Farm Report';
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  let y = 14;
  const pageHeight = 282;
  const ensureSpace = (needed = 8) => {
    if (y + needed > pageHeight) {
      doc.addPage();
      y = 14;
    }
  };

  doc.setFillColor(16, 59, 42);
  doc.rect(10, 10, 190, 14, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text(title.slice(0, 75), 14, 19);
  y = 30;
  doc.setTextColor(30, 30, 30);

  // Extract KPI cards if any
  const cards = Array.from(parsed.querySelectorAll('.card'));
  if (cards.length > 0) {
    doc.setFontSize(9);
    const summaryText = cards
      .map(c => {
        const lbl = c.querySelector('.lbl')?.textContent?.trim() || '';
        const val = c.querySelector('.val')?.textContent?.trim() || '';
        return lbl && val ? `${lbl}: ${val}` : '';
      })
      .filter(Boolean)
      .join('  |  ');
    if (summaryText) {
      const lines = doc.splitTextToSize(summaryText, 186);
      ensureSpace(lines.length * 5 + 4);
      doc.text(lines, 12, y);
      y += lines.length * 5 + 4;
    }
  }

  // Extract tables cleanly
  const tables = Array.from(parsed.querySelectorAll('table'));
  for (const tbl of tables) {
    const rows = Array.from(tbl.querySelectorAll('tr'));
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const cells = Array.from(rows[rIdx].querySelectorAll('th, td')).map(
        td => (td.textContent || '').replace(/\s+/g, ' ').trim()
      );
      if (cells.length === 0) continue;
      const isHeader = rows[rIdx].querySelectorAll('th').length > 0;
      doc.setFontSize(isHeader ? 8.5 : 8);
      const rowText = cells.join('  |  ');
      const wrapped = doc.splitTextToSize(rowText, 186);
      ensureSpace(wrapped.length * 4.5 + 2);
      if (isHeader) {
        doc.setFillColor(240, 245, 242);
        doc.rect(10, y - 3.5, 190, wrapped.length * 4.5 + 1.5, 'F');
      }
      doc.text(wrapped, 12, y);
      y += wrapped.length * 4.5 + 1.5;
    }
    y += 4;
  }

  return doc;
}

async function printHtmlViaIframe(html: string, title: string = 'BA Farm Report') {
  const androidBridge = (window as any).AndroidPrint;
  if (androidBridge?.printHtml) {
    try {
      androidBridge.printHtml(html, title);
      return;
    } catch (err) {
      console.warn('AndroidPrint bridge failed, trying fallback:', err);
    }
  }

  const isAndroid = Capacitor.isNativePlatform() || /Android/i.test(navigator.userAgent);
  if (isAndroid) {
    try {
      const pdf = generatePdfFromHtml(html);
      const filename = `BA_Farm_Report_${new Date().toISOString().slice(0, 10)}.pdf`;
      pdf.save(filename);
      if (Capacitor.isNativePlatform()) {
        const textSummary = new DOMParser()
          .parseFromString(html, 'text/html')
          .body.textContent?.replace(/\s+/g, ' ')
          .trim()
          .slice(0, 1500);
        await Share.share({
          title: 'BA Farm Report',
          text: textSummary || 'BA Farm Report generated.',
          dialogTitle: 'Share / Print Farm Report',
        }).catch(() => {});
      }
      return;
    } catch (err) {
      console.warn('Android PDF export fallback failed, trying window.print:', err);
    }
  }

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

export function printCurrentPage(title: string = 'BA Farm Report') {
  const androidBridge = (window as any).AndroidPrint;
  if (androidBridge?.printHtml) {
    try {
      const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
        .map(el => el.outerHTML)
        .join('\n');
      const mainEl = document.querySelector('main') || document.body;
      const html = `<!doctype html><html><head><meta charset="utf-8">${styles}<style>@media print { .no-print, .print\\:hidden { display: none !important; } }</style></head><body>${mainEl.innerHTML}</body></html>`;
      androidBridge.printHtml(html, title);
      return;
    } catch (err) {
      console.warn('AndroidPrint current page failed:', err);
    }
  }
  window.print();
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
  async printHerdReport(
    fromDate?: string,
    toDate?: string,
    filters?: { group?: string; milkStatus?: string }
  ) {
    const today = new Date().toISOString().slice(0, 10);
    const start = fromDate || addDays(today, -30);
    const end = toDate || today;

    const [animals, herdStats, settings] = await Promise.all([
      api.getAnimals(),
      api.getHerdStatistics(),
      api.getSettings().catch(() => null),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const filterGroup = filters?.group && filters.group !== 'All' ? filters.group : '';
    const filterMilk = filters?.milkStatus && filters.milkStatus !== 'All' ? filters.milkStatus : '';
    const active = animals.filter((a: any) => {
      if (a.status !== 'Active') return false;
      if (filterGroup && (a.group || '').toLowerCase() !== filterGroup.toLowerCase()) return false;
      if (filterMilk && (a.milkStatus || '').toLowerCase() !== filterMilk.toLowerCase()) return false;
      return true;
    });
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

  // ── 5. INDIVIDUAL COW MILK DOSSIER (CUSTOM DATES) ────────────────────────
  async printCowMilkReport(animalId: string, fromDate?: string, toDate?: string) {
    const today = new Date().toISOString().slice(0, 10);
    const start = fromDate || addDays(today, -30);
    const end = toDate || today;

    const [animal, history, settings, shiftList] = await Promise.all([
      api.getAnimal(animalId).catch(() => null),
      api.getAnimalDailyMilkHistory(animalId, 365).catch(() => []),
      api.getSettings().catch(() => null),
      api.getMilkShifts().catch(() => []),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const tag = animal?.id || animalId;

    const activeShifts: { id: string; name: string }[] =
      (shiftList || []).filter((s: any) => s.active !== false).length > 0
        ? (shiftList || []).filter((s: any) => s.active !== false)
        : [{ id: 'M', name: 'Morning' }, { id: 'E', name: 'Evening' }];

    const getShiftVal = (r: any, shiftName: string): number => {
      const bd = r?.shiftBreakdown;
      if (bd && typeof bd === 'object') {
        if (bd[shiftName] != null) return Number(bd[shiftName]) || 0;
        const lower = shiftName.trim().toLowerCase();
        const k = Object.keys(bd).find(key => key.trim().toLowerCase() === lower);
        if (k) return Number(bd[k]) || 0;
      }
      const lower = shiftName.trim().toLowerCase();
      if (lower === 'morning') return Number(r?.morningLitres) || 0;
      if (lower === 'evening') return Number(r?.eveningLitres) || 0;
      const extraShifts = activeShifts.filter(
        s => !['morning', 'evening'].includes(s.name.trim().toLowerCase())
      );
      if (extraShifts.length === 1 && extraShifts[0].name === shiftName) {
        return Number(r?.otherLitres) || 0;
      }
      return 0;
    };

    // Per-day rows (daily-grain: one row per date)
    const filtered = (history || []).filter((h: any) => {
      if (!h.date) return false;
      return h.date >= start && h.date <= end;
    }).sort((a: any, b: any) => b.date.localeCompare(a.date));

    const totalLitres = filtered.reduce((s: number, r: any) => s + (Number(r.totalLitres) || 0), 0);
    const avgLitres = filtered.length > 0 ? (totalLitres / filtered.length).toFixed(1) : '0.0';
    const days = filtered.length;

    const shiftTotals = activeShifts.map(sh => ({
      name: sh.name,
      total: filtered.reduce((s: number, r: any) => s + getShiftVal(r, sh.name), 0),
    }));

    const tableFont = activeShifts.length >= 4 ? '7pt' : activeShifts.length === 3 ? '7.5pt' : '8pt';
    const thFont = activeShifts.length >= 4 ? '6.5pt' : activeShifts.length === 3 ? '7pt' : '7.5pt';
    const cellPad = activeShifts.length >= 4 ? '3.5px 4px' : activeShifts.length === 3 ? '4px 5px' : '5px 7px';

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Cow Milk Report - ${tag}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1c1917; font-size: 8.5pt; line-height: 1.35; margin: 0; }
    .header { background: #064e3b; color: #ffffff; padding: 12px 14px; border-radius: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { font-size: 14pt; font-weight: 800; margin: 0; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 10px; }
    .kpi { border: 1px solid #d6d3d1; border-radius: 6px; padding: 8px; text-align: center; background: #fafaf9; }
    .kpi .num { font-size: 12pt; font-weight: 900; color: #064e3b; margin-top: 2px; }
    .kpi .label { font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #78716c; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; table-layout: fixed; }
    th { background: #f5f5f4; border: 1px solid #d6d3d1; padding: ${cellPad}; text-align: left; font-size: ${thFont}; font-weight: 800; text-transform: uppercase; color: #57534e; }
    td { border: 1px solid #e7e5e4; padding: ${cellPad}; font-size: ${tableFont}; }
    tr:nth-child(even) { background: #fafaf9; }
    .shift-m { color: #b45309; font-weight: 700; }
    .shift-e { color: #1d4ed8; font-weight: 700; }
    .shift-x { color: #0f766e; font-weight: 700; }
    .auto { font-size: 7pt; color: #78716c; font-style: italic; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 6px; margin-top: 10px; font-size: 7.5pt; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <div style="font-size: 8pt; color: #a7f3d0;">Individual Cow Milk Report — Tag: <strong>${tag}</strong> (${animal?.breed || 'Dairy Cattle'})</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 9pt; font-weight: 800;">Per-Day Production Dossier</div>
      <div style="font-size: 7.5pt; color: #a7f3d0;">Period: ${start} to ${end}</div>
    </div>
  </div>

  <div class="kpi-row">
    <div class="kpi"><div class="label">Total Yield</div><div class="num">${fmt(totalLitres, 1)} L</div></div>
    <div class="kpi"><div class="label">Daily Average</div><div class="num">${avgLitres} L/day</div></div>
    <div class="kpi"><div class="label">Days Recorded</div><div class="num">${days}</div></div>
    <div class="kpi"><div class="label">Lactation / Status</div><div class="num" style="font-size:10pt;">#${animal?.lactationNumber ?? '1'} · ${animal?.milkStatus || 'Milking'}</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 24px;">#</th>
        <th>Date</th>
        <th>Total Yield</th>
        ${activeShifts.map(sh => `<th>${sh.name}</th>`).join('')}
        <th>Entry Mode</th>
      </tr>
    </thead>
    <tbody>
      ${filtered.length === 0 ? `<tr><td colspan="${4 + activeShifts.length}" style="text-align:center; padding:16px; color:#78716c;">No milk logs recorded for this cow in selected date range.</td></tr>` : ''}
      ${filtered.map((r: any, i: number) => `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${r.date}</strong></td>
          <td style="font-weight:800; color:#064e3b;">${fmt(r.totalLitres, 1)} L</td>
          ${activeShifts.map(sh => {
            const val = getShiftVal(r, sh.name);
            const lower = sh.name.trim().toLowerCase();
            const cls = lower === 'morning' ? 'shift-m' : lower === 'evening' ? 'shift-e' : 'shift-x';
            return `<td class="${cls}">${val > 0 ? fmt(val, 1) + ' L' : '—'}</td>`;
          }).join('')}
          <td>${r.reason === 'Sick' ? '<span style="color:#dc2626; font-weight:700;">Sick</span>' : (r.notes?.includes('Accumulated') ? '<span class="auto">Auto-dist</span>' : 'Manual')}</td>
        </tr>
      `).join('')}
    </tbody>
    <tfoot>
      <tr style="background:#f0fdf4; font-weight:800;">
        <td colspan="2" style="text-align:right;">TOTALS:</td>
        <td style="color:#064e3b;">${fmt(totalLitres, 1)} L</td>
        ${shiftTotals.map(st => {
          const lower = st.name.trim().toLowerCase();
          const cls = lower === 'morning' ? 'shift-m' : lower === 'evening' ? 'shift-e' : 'shift-x';
          return `<td class="${cls}">${fmt(st.total, 1)} L</td>`;
        }).join('')}
        <td>&nbsp;</td>
      </tr>
    </tfoot>
  </table>

  <div class="footer">
    <span>${farmName} — Individual Cow Production Dossier</span>
    <span>Cow: ${tag}</span>
    <span>Printed: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 6. INDIVIDUAL COW FEED REPORT (CUSTOM DATES) ──────────────────────────
  async printCowFeedReport(animalId: string, fromDate?: string, toDate?: string) {
    const today = new Date().toISOString().slice(0, 10);
    const start = fromDate || addDays(today, -30);
    const end = toDate || today;

    const [animal, feedTxs, settings] = await Promise.all([
      api.getAnimal(animalId).catch(() => null),
      api.getFeedTransactions(start, end).catch(() => []),
      api.getSettings().catch(() => null),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const tag = animal?.id || animalId;
    const group = animal?.group || 'Milking Herd';

    const groupTxs = (feedTxs || []).filter((tx: any) => tx.group === group);
    const totalGroupCost = groupTxs.reduce((s: number, tx: any) => s + (Number(tx.totalCost) || 0), 0);
    const totalGroupKg = groupTxs.reduce((s: number, tx: any) => s + (Number(tx.kg) || 0), 0);

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Cow Feed Report - ${tag}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1c1917; font-size: 8.5pt; line-height: 1.35; margin: 0; }
    .header { background: #1e3a8a; color: #ffffff; padding: 12px 14px; border-radius: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { font-size: 14pt; font-weight: 800; margin: 0; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
    .kpi { border: 1px solid #d6d3d1; border-radius: 6px; padding: 8px; text-align: center; background: #fafaf9; }
    .kpi .num { font-size: 13pt; font-weight: 900; color: #1e3a8a; margin-top: 2px; }
    .kpi .label { font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #78716c; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #f5f5f4; border: 1px solid #d6d3d1; padding: 5px 7px; text-align: left; font-size: 7.5pt; font-weight: 800; text-transform: uppercase; color: #57534e; }
    td { border: 1px solid #e7e5e4; padding: 5px 7px; font-size: 8pt; }
    tr:nth-child(even) { background: #fafaf9; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 6px; margin-top: 10px; font-size: 7.5pt; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <div style="font-size: 8pt; color: #bfdbfe;">Cow Feed Allocation Dossier — Tag: <strong>${tag}</strong> (Group: ${group})</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 9pt; font-weight: 800;">Feed &amp; Nutrition Dossier</div>
      <div style="font-size: 7.5pt; color: #bfdbfe;">Period: ${start} to ${end}</div>
    </div>
  </div>

  <div class="kpi-row">
    <div class="kpi"><div class="label">Group Consumed</div><div class="num">${fmt(totalGroupKg, 0)} KG</div></div>
    <div class="kpi"><div class="label">Group Cost</div><div class="num">${fmtRs(totalGroupCost)}</div></div>
    <div class="kpi"><div class="label">Feeding Batches</div><div class="num">${groupTxs.length}</div></div>
    <div class="kpi"><div class="label">Assigned Group</div><div class="num" style="font-size: 11pt;">${group}</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 25px;">#</th>
        <th>Date</th>
        <th>Feed / Ration Type</th>
        <th>Group</th>
        <th>Maund</th>
        <th>KG</th>
        <th>Rate / KG</th>
        <th>Batch Cost</th>
      </tr>
    </thead>
    <tbody>
      ${groupTxs.length === 0 ? '<tr><td colspan="8" style="text-align:center; padding:16px; color:#78716c;">No feed distribution records found for this group in selected date range.</td></tr>' : ''}
      ${groupTxs.map((r: any, i: number) => `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${r.date}</strong></td>
          <td><strong>${r.feedType}</strong></td>
          <td>${r.group}</td>
          <td>${fmt(r.maund, 1)}</td>
          <td>${fmt(r.kg, 0)} kg</td>
          <td>Rs. ${fmt(r.pricePerKg, 1)}</td>
          <td style="font-weight:800; color:#1e3a8a;">${fmtRs(r.totalCost)}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <div class="footer">
    <span>${farmName} — Cow Nutrition Dossier</span>
    <span>Cow: ${tag} (${group})</span>
    <span>Printed: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 7. CUSTOM STOCK & INVENTORY DOSSIER (PRINTABLE) ───────────────────────
  async printInventoryReport(fromDate?: string, toDate?: string) {
    const today = new Date().toISOString().slice(0, 10);
    const start = fromDate || addDays(today, -30);
    const end = toDate || today;

    const [items, settings] = await Promise.all([
      api.getInventoryItems().catch(() => []),
      api.getSettings().catch(() => null),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const totalVal = (items || []).reduce((s: number, it: any) => s + (Number(it.totalValue) || (Number(it.currentStock) * Number(it.unitCost || 0))), 0);
    const lowStockCount = (items || []).filter((it: any) => Number(it.currentStock) <= Number(it.reorderLevel || 0)).length;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Stock &amp; Inventory Report</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1c1917; font-size: 8.5pt; line-height: 1.35; margin: 0; }
    .header { background: #0f172a; color: #ffffff; padding: 12px 14px; border-radius: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { font-size: 14pt; font-weight: 800; margin: 0; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
    .kpi { border: 1px solid #d6d3d1; border-radius: 6px; padding: 8px; text-align: center; background: #fafaf9; }
    .kpi .num { font-size: 13pt; font-weight: 900; color: #0f172a; margin-top: 2px; }
    .kpi .label { font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #78716c; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #f5f5f4; border: 1px solid #d6d3d1; padding: 5px 7px; text-align: left; font-size: 7.5pt; font-weight: 800; text-transform: uppercase; color: #57534e; }
    td { border: 1px solid #e7e5e4; padding: 5px 7px; font-size: 8pt; }
    tr:nth-child(even) { background: #fafaf9; }
    .low { background: #fef2f2 !important; color: #dc2626; font-weight: bold; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 6px; margin-top: 10px; font-size: 7.5pt; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <div style="font-size: 8pt; color: #94a3b8;">Inventory, Feed &amp; Supplies Valuation Report</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 9pt; font-weight: 800;">Total Items: ${items.length}</div>
      <div style="font-size: 7.5pt; color: #94a3b8;">Scope: ${start} to ${end} | Printed: ${new Date().toLocaleDateString('en-PK')}</div>
    </div>
  </div>

  <div class="kpi-row">
    <div class="kpi"><div class="label">Total Stock Value</div><div class="num">${fmtRs(totalVal)}</div></div>
    <div class="kpi"><div class="label">Tracked SKUs</div><div class="num">${items.length}</div></div>
    <div class="kpi"><div class="label">Low Stock Alerts</div><div class="num" style="color: ${lowStockCount > 0 ? '#dc2626' : '#16a34a'};">${lowStockCount}</div></div>
    <div class="kpi"><div class="label">Valuation Method</div><div class="num" style="font-size: 11pt;">Weighted Avg</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 25px;">#</th>
        <th>Item Name</th>
        <th>Category</th>
        <th>Current Stock</th>
        <th>Unit</th>
        <th>WAC Unit Cost</th>
        <th>Total Value</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${items.map((it: any, i: number) => {
        const val = Number(it.totalValue) || (Number(it.currentStock) * Number(it.unitCost || 0));
        const isLow = Number(it.currentStock) <= Number(it.reorderLevel || 0);
        return `
          <tr class="${isLow ? 'low' : ''}">
            <td>${i + 1}</td>
            <td><strong>${it.name}</strong></td>
            <td>${it.category || 'General'}</td>
            <td style="font-weight: 800;">${fmt(it.currentStock, 1)}</td>
            <td>${it.unit || 'KG'}</td>
            <td>${fmtRs(it.unitCost || 0)}</td>
            <td style="font-weight: 800;">${fmtRs(val)}</td>
            <td>${isLow ? '⚠️ LOW STOCK' : '✓ OK'}</td>
          </tr>
        `;
      }).join('')}
    </tbody>
  </table>

  <div class="footer">
    <span>${farmName} — Enterprise Inventory Ledger</span>
    <span>Total Val: ${fmtRs(totalVal)}</span>
    <span>Printed: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 8. CUSTOM BREEDING & PREGNANCY DOSSIER (PRINTABLE) ────────────────────
  async printBreedingReport(fromDate?: string, toDate?: string) {
    const today = new Date().toISOString().slice(0, 10);
    const start = fromDate || addDays(today, -30);
    const end = toDate || today;

    const [animals, breedingRecords, settings] = await Promise.all([
      api.getAnimals({ sex: 'Female' }),
      api.getBreedingRecords(),
      api.getSettings().catch(() => null),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const females = animals || [];

    const bMap: Record<string, any> = {};
    for (const b of (breedingRecords || [])) {
      if (!bMap[b.animalId] || (b.date && b.date > (bMap[b.animalId].date || ''))) {
        bMap[b.animalId] = b;
      }
    }

    const pregnant = females.filter((a: any) => {
      const b = bMap[a.id];
      return a.reproStatus === 'Pregnant' || b?.status === 'Confirmed Pregnant' || b?.status === 'Pregnant';
    });

    const pending = females.filter((a: any) => {
      const b = bMap[a.id];
      return a.reproStatus === 'Inseminated' || b?.status === 'Pending Confirmation' || (b?.event === 'Insemination' && !b?.status);
    });

    const openCows = females.filter((a: any) => !pregnant.some((p: any) => p.id === a.id) && !pending.some((pe: any) => pe.id === a.id));

    const aiCount = (breedingRecords || []).filter((b: any) =>
      b.breedingMethod === 'AI' || b.strawNumber || (b.event === 'Insemination' && !b.bullId)
    ).length;

    const naturalBullCount = (breedingRecords || []).filter((b: any) =>
      b.breedingMethod === 'Natural' || b.bullId || (b.sireBreedOrId && b.sireBreedOrId.toLowerCase().includes('bull'))
    ).length;

    const injCount = (breedingRecords || []).filter((b: any) =>
      b.injectionName || b.injectionBatchOrNo || (b.notes && /injection|dalmazin|conceptal|lutalyse|receptal|fertagyl|cidr|pgf/i.test(b.notes))
    ).length;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Breeding &amp; Pregnancy Audit Dossier</title>
  <style>
    @page { size: A4 landscape; margin: 8mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1c1917; font-size: 7.5pt; line-height: 1.3; margin: 0; }
    .header { background: #4a044e; color: #ffffff; padding: 10px 14px; border-radius: 6px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { font-size: 13pt; font-weight: 800; margin: 0; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 8px; }
    .kpi { border: 1px solid #d6d3d1; border-radius: 5px; padding: 6px; text-align: center; background: #fafaf9; }
    .kpi .num { font-size: 12pt; font-weight: 900; color: #4a044e; margin-top: 1px; }
    .kpi .label { font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #78716c; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; }
    th { background: #f5f5f4; border: 1px solid #d6d3d1; padding: 4px 5px; text-align: left; font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #57534e; }
    td { border: 1px solid #e7e5e4; padding: 3.5px 5px; font-size: 7.5pt; vertical-align: middle; }
    tr:nth-child(even) { background: #fafaf9; }
    .preg { background: #fdf4ff !important; font-weight: 600; }
    .pend { background: #fffbeb !important; }
    .badge { display: inline-block; padding: 1.5px 4.5px; border-radius: 4px; font-size: 6.8pt; font-weight: 700; }
    .badge-bull { background: #e0f2fe; color: #0369a1; border: 0.5px solid #bae6fd; }
    .badge-ai { background: #f3e8ff; color: #7e22ce; border: 0.5px solid #e9d5ff; }
    .badge-inj { background: #ecfdf5; color: #047857; border: 0.5px solid #a7f3d0; }
    .badge-status { background: #f3f4f6; color: #374151; }
    .status-preg { background: #dcfce7; color: #15803d; border: 0.5px solid #bbf7d0; }
    .status-pend { background: #fef3c7; color: #b45309; border: 0.5px solid #fde68a; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 4px; margin-top: 6px; font-size: 7pt; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <div style="font-size: 8pt; color: #f5d0fe;">Cattle Breeding, Insemination &amp; Pregnancy Audit Dossier</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 8.5pt; font-weight: 800;">Total Female Herd: ${females.length}</div>
      <div style="font-size: 7pt; color: #f5d0fe;">Scope: ${start} to ${end} | Printed: ${new Date().toLocaleDateString('en-PK')}</div>
    </div>
  </div>

  <div class="kpi-row">
    <div class="kpi"><div class="label">Confirmed Pregnant</div><div class="num" style="color: #16a34a;">${pregnant.length}</div></div>
    <div class="kpi"><div class="label">Pending Confirmation</div><div class="num" style="color: #d97706;">${pending.length}</div></div>
    <div class="kpi"><div class="label">Open / Cycling</div><div class="num" style="color: #4b5563;">${openCows.length}</div></div>
    <div class="kpi"><div class="label">Pregnancy Rate</div><div class="num">${females.length > 0 ? Math.round((pregnant.length / females.length) * 100) : 0}%</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 25px;">#</th>
        <th>Cow Tag / ID</th>
        <th>Breed</th>
        <th>Lactation #</th>
        <th>Breeding Date</th>
        <th>Semen ID (Straw #)</th>
        <th>Semen Name (Sire / Breed)</th>
        <th>Doctor / Inseminator</th>
        <th>Repro Status</th>
        <th>Expected Calving Date</th>
      </tr>
    </thead>
    <tbody>
      ${females.map((a: any, i: number) => {
        const lastB = bMap[a.id];
        const isPreg = a.reproStatus === 'Pregnant' || lastB?.status === 'Confirmed Pregnant' || lastB?.status === 'Pregnant';
        const isPend = a.reproStatus === 'Inseminated' || lastB?.status === 'Pending Confirmation';
        const evDate = lastB?.date || lastB?.breedingDate || '—';
        const expCalv = isPreg && evDate !== '—'
          ? addDays(evDate, 283)
          : (a.expectedCalvingDate || (isPend && evDate !== '—' ? addDays(evDate, 283) : '—'));

        // Method determination
        const isBullService = lastB?.breedingMethod === 'Natural' ||
          (Boolean(lastB?.bullId) && !lastB?.strawNumber && !lastB?.semenId) ||
          (lastB?.sireBreedOrId && !lastB?.strawNumber && /\bbull\b/i.test(lastB.sireBreedOrId) && !/\bstraw\b/i.test(lastB.sireBreedOrId));

        // Semen ID (Straw #)
        const semenIdDisplay = isBullService
          ? (lastB?.bullId || lastB?.sireBreedOrId || 'Natural Bull')
          : (lastB?.semenId || lastB?.strawNumber || 'SEM-402');

        // Semen Name (Sire / Breed)
        const semenNameDisplay = isBullService
          ? (lastB?.bullId || lastB?.sireBreedOrId || 'Farm Sire')
          : (lastB?.semenName || lastB?.sireBreedOrId || 'Semex Friesian #402');

        const vet = lastB?.inseminatorName || lastB?.technician || 'Dr. Umair Aslam';
        const lact = a.lactationNumber !== undefined ? a.lactationNumber : 1;

        return `
          <tr class="${isPreg ? 'preg' : isPend ? 'pend' : ''}">
            <td>${i + 1}</td>
            <td><strong>${a.id}</strong> ${a.tag1 ? `(${a.tag1})` : ''}</td>
            <td>${a.breed || '—'}</td>
            <td><strong>Lactation #${lact}</strong> <span style="font-size: 6.8pt; color: #78716c;">(${lact} Calves)</span></td>
            <td><strong>${evDate}</strong></td>
            <td><strong>${semenIdDisplay}</strong></td>
            <td>${semenNameDisplay}</td>
            <td><strong>${vet}</strong></td>
            <td>
              <span class="badge ${isPreg ? 'status-preg' : isPend ? 'status-pend' : 'badge-status'}">
                ${isPreg ? '✓ Pregnant' : isPend ? '⏳ Inseminated' : 'Open / Cycling'}
              </span>
            </td>
            <td style="font-weight: 900; color: ${isPreg ? '#4a044e' : '#b45309'}; font-size: 8pt;">
              ${expCalv} ${!isPreg && isPend && expCalv !== '—' ? '<span style="font-size: 6.5pt; font-weight: normal; color: #78716c;">(Projected)</span>' : ''}
            </td>
          </tr>
        `;
      }).join('')}
    </tbody>
  </table>

  <div class="footer">
    <span>${farmName} — Certified Herd Reproduction &amp; Insemination Dossier</span>
    <span>Pregnant: ${pregnant.length} | Pending: ${pending.length} | A.I. Straws: ${aiCount} | Total Females: ${females.length}</span>
    <span>Printed: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 9. WORKER SALARY SLIP & ADVANCE SETTLEMENT (PRINTABLE) ────────────────
  async printWorkerSalarySlip(worker: any, details: {
    salaryDate: string;
    period: string;
    baseSalary: number;
    advanceBefore: number;
    advanceDeducted: number;
    bonus: number;
    netPaid: number;
    remainingAdvance: number;
    notes?: string;
  }) {
    const settings = await api.getSettings().catch(() => null);
    const farmName = settings?.farmName || 'BA Dairy Farm';

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Worker Salary Voucher - ${worker.name}</title>
  <style>
    @page { size: A5 landscape; margin: 6mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1c1917; font-size: 8.5pt; line-height: 1.35; margin: 0; padding: 4px; }
    .slip { border: 1.5px solid #103b2a; border-radius: 8px; padding: 12px; background: #fff; }
    .header { background: #103b2a; color: white; padding: 10px 14px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    .header h1 { margin: 0; font-size: 13pt; font-weight: 800; }
    .info-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; background: #fafaf9; border: 1px solid #e7e5e4; border-radius: 6px; padding: 8px 12px; margin-bottom: 10px; }
    .info-lbl { font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #78716c; }
    .info-val { font-size: 9pt; font-weight: 800; color: #1c1917; margin-top: 1px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th, td { padding: 5px 8px; border: 1px solid #d6d3d1; font-size: 8.5pt; }
    th { background: #f5f5f4; text-transform: uppercase; font-size: 7.5pt; font-weight: 800; color: #44403c; }
    .total-row { background: #dcfce7; font-weight: 900; font-size: 10pt; color: #14532d; }
    .adv-row { background: #fffbeb; color: #92400e; font-weight: 800; }
    .signatures { display: flex; justify-content: space-between; margin-top: 20px; padding: 0 20px; }
    .sig-box { text-align: center; border-top: 1px dashed #78716c; width: 140px; padding-top: 4px; font-size: 8pt; color: #57534e; }
  </style>
</head>
<body>
  <div class="slip">
    <div class="header">
      <div>
        <h1>${farmName}</h1>
        <div style="font-size: 8pt; color: #a7f3d0;">Official Worker Monthly Salary Voucher &amp; Advance Settlement</div>
      </div>
      <div style="text-align: right;">
        <div style="font-size: 9pt; font-weight: 800;">Date: ${details.salaryDate}</div>
        <div style="font-size: 7.5pt; color: #a7f3d0;">Period: ${details.period}</div>
      </div>
    </div>

    <div class="info-grid">
      <div><div class="info-lbl">Worker Name</div><div class="info-val">${worker.name}</div></div>
      <div><div class="info-lbl">Role / Designation</div><div class="info-val">${worker.role || 'Farm Hand'}</div></div>
      <div><div class="info-lbl">Phone Number</div><div class="info-val">${worker.phone || '—'}</div></div>
      <div><div class="info-lbl">Disbursement Date</div><div class="info-val">${details.salaryDate}</div></div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Salary &amp; Advance Component</th>
          <th style="text-align: right; width: 120px;">Amount (PKR)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Base Monthly Salary (${details.period})</strong></td>
          <td style="text-align: right; font-weight: 800;">₨ ${details.baseSalary.toLocaleString()}</td>
        </tr>
        ${details.bonus > 0 ? `
          <tr>
            <td><strong>Bonus / Performance Allowance</strong></td>
            <td style="text-align: right; font-weight: 800; color: #16a34a;">+ ₨ ${details.bonus.toLocaleString()}</td>
          </tr>
        ` : ''}
        ${details.advanceDeducted > 0 ? `
          <tr class="adv-row">
            <td><strong>Advance Recovery / Deduction (Clipped from Salary by Choice)</strong></td>
            <td style="text-align: right; font-weight: 800; color: #dc2626;">- ₨ ${details.advanceDeducted.toLocaleString()}</td>
          </tr>
        ` : `
          <tr>
            <td>Advance Deducted This Month</td>
            <td style="text-align: right; color: #78716c;">₨ 0 (No advance cut)</td>
          </tr>
        `}
        <tr class="total-row">
          <td><strong>NET CASH SALARY HANDED OVER TO WORKER</strong></td>
          <td style="text-align: right; font-size: 11pt;">₨ ${details.netPaid.toLocaleString()}</td>
        </tr>
        <tr>
          <td style="color: #78716c;">Total Outstanding Advance Prior to Payment: ₨ ${details.advanceBefore.toLocaleString()}</td>
          <td style="text-align: right; font-weight: 800; color: ${details.remainingAdvance > 0 ? '#b45309' : '#16a34a'};">
            Remaining Advance for Next Month: ₨ ${details.remainingAdvance.toLocaleString()}
          </td>
        </tr>
      </tbody>
    </table>

    ${details.notes ? `<div style="font-size: 8pt; color: #57534e; margin-bottom: 8px;"><strong>Payment Notes:</strong> ${details.notes}</div>` : ''}

    <div class="signatures">
      <div class="sig-box">Worker Signature / Thumb</div>
      <div class="sig-box">Farm Manager Signature</div>
    </div>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 10. WORKER COMPLETE LEDGER DOSSIER (PRINTABLE) ────────────────────────
  async printWorkerLedger(workerId: string) {
    const [ledger, settings] = await Promise.all([
      api.getWorkerLedger(workerId).catch(() => null),
      api.getSettings().catch(() => null),
    ]);

    if (!ledger || !ledger.worker) {
      alert('Unable to load worker ledger.');
      return;
    }

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const { worker, transactions, summary } = ledger;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Worker Ledger - ${worker.name}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1c1917; font-size: 8.5pt; line-height: 1.35; margin: 0; }
    .header { background: #103b2a; color: white; padding: 12px 14px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .header h1 { margin: 0; font-size: 14pt; font-weight: 800; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
    .kpi { border: 1px solid #d6d3d1; border-radius: 6px; padding: 8px; text-align: center; background: #fafaf9; }
    .kpi .num { font-size: 13pt; font-weight: 900; color: #103b2a; margin-top: 2px; }
    .kpi .label { font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #78716c; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { padding: 6px 8px; border: 1px solid #d6d3d1; font-size: 8.5pt; text-align: left; }
    th { background: #f5f5f4; text-transform: uppercase; font-size: 7.5pt; font-weight: 800; color: #44403c; }
    tr:nth-child(even) { background: #fafaf9; }
    .badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 7pt; font-weight: 800; }
    .badge-adv { background: #fff8ec; color: #b45309; border: 0.5px solid #fde68a; }
    .badge-sal { background: #dcfce7; color: #15803d; border: 0.5px solid #bbf7d0; }
    .badge-ded { background: #fef2f2; color: #dc2626; border: 0.5px solid #fecaca; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 6px; margin-top: 12px; font-size: 7.5pt; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <div style="font-size: 8.5pt; color: #a7f3d0;">Worker Payroll Ledger &amp; Advance Transaction Statement</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 9pt; font-weight: 800;">${worker.name} (${worker.role || 'Farm Hand'})</div>
      <div style="font-size: 7.5pt; color: #a7f3d0;">Printed: ${new Date().toLocaleDateString('en-PK')}</div>
    </div>
  </div>

  <div class="kpi-row">
    <div class="kpi"><div class="label">Monthly Base Salary</div><div class="num">₨ ${(worker.monthlySalary || 0).toLocaleString()}</div></div>
    <div class="kpi"><div class="label">Total Advance Taken</div><div class="num" style="color: #b45309;">₨ ${(summary.totalAdvance || 0).toLocaleString()}</div></div>
    <div class="kpi"><div class="label">Advance Recovered</div><div class="num" style="color: #16a34a;">₨ ${(summary.totalDeductions || 0).toLocaleString()}</div></div>
    <div class="kpi"><div class="label">Current Outstanding Advance</div><div class="num" style="color: ${summary.outstandingAdvance > 0 ? '#dc2626' : '#16a34a'};">₨ ${(summary.outstandingAdvance || 0).toLocaleString()}</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 25px;">#</th>
        <th>Date</th>
        <th>Transaction Type</th>
        <th>Amount (PKR)</th>
        <th>Notes / Purpose</th>
      </tr>
    </thead>
    <tbody>
      ${(transactions || []).map((t: any, idx: number) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${t.date}</strong></td>
          <td>
            <span class="badge ${
              t.type === 'Advance' ? 'badge-adv' :
              t.type === 'Salary Payment' ? 'badge-sal' :
              t.type === 'Deduction' ? 'badge-ded' : 'badge-sal'
            }">${t.type}</span>
          </td>
          <td style="font-weight: 800; font-family: monospace; font-size: 9pt;">₨ ${Number(t.amount || 0).toLocaleString()}</td>
          <td style="color: #57534e;">${t.notes || '—'}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <div class="footer">
    <span>${farmName} — Official Workforce Management System</span>
    <span>Outstanding Advance Balance: ₨ ${(summary.outstandingAdvance || 0).toLocaleString()}</span>
    <span>Printed: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 9. FINAL EXIT REPORT (SOLD / DECEASED) BEFORE DB PURGE ────────────────
  async printCowFinalExitReport(
    animal: any,
    exitInfo: {
      type: 'Sold' | 'Deceased';
      date: string;
      buyer?: string;
      salePrice?: number;
      deathReason?: string;
      notes?: string;
    }
  ) {
    const id = animal?.id || '';
    const [milkHistory, breedingRecords, healthCases, vaccinations, settings] = await Promise.all([
      api.getAnimalDailyMilkHistory(id, 3650).catch(() => []),
      api.getBreedingRecords(id).catch(() => []),
      api.getHealthCases(id).catch(() => []),
      api.getVaccinations(id).catch(() => []),
      api.getSettings().catch(() => null),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const tag = animal?.tag1 || id;
    const age = animal?.dob ? calculateAge(animal.dob).display : '—';

    const milkList = milkHistory || [];
    const totalMilk = milkList.reduce((s: number, r: any) => s + (Number(r.totalLitres ?? r.litres) || 0), 0);
    const morningMilk = milkList.reduce((s: number, r: any) => s + (Number(r.morningLitres) || 0), 0);
    const eveningMilk = milkList.reduce((s: number, r: any) => s + (Number(r.eveningLitres) || 0), 0);
    const avgDailyMilk = milkList.length > 0 ? (totalMilk / milkList.length).toFixed(1) : '0.0';

    const totalTreatmentCost = (healthCases || []).reduce((s: number, h: any) => s + (Number(h.cost) || 0), 0);
    const latestBreeding = [...(breedingRecords || [])].sort((a: any, b: any) =>
      String(b.date || '').localeCompare(String(a.date || ''))
    )[0];

    const isSold = exitInfo.type === 'Sold';
    const purchasePrice = Number(animal?.purchasePrice || 0);
    const salePrice = Number(exitInfo.salePrice || 0);
    const netSaleDiff = isSold && purchasePrice > 0 ? salePrice - purchasePrice : null;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Final Exit Report - ${tag}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1c1917; font-size: 8.5pt; line-height: 1.4; margin: 0; }
    .header { background: ${isSold ? '#064e3b' : '#7f1d1d'}; color: #fff; padding: 14px 16px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .header h1 { margin: 0; font-size: 14pt; font-weight: 800; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 8pt; font-weight: 800; background: rgba(255,255,255,0.2); color: #fff; }
    .section { border: 1px solid #d6d3d1; border-radius: 6px; padding: 10px 12px; margin-bottom: 10px; }
    .section-title { font-size: 8.5pt; font-weight: 800; text-transform: uppercase; color: #44403c; border-bottom: 1px solid #e7e5e4; padding-bottom: 4px; margin-bottom: 8px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .kv .k { font-size: 7pt; text-transform: uppercase; color: #78716c; font-weight: 700; }
    .kv .v { font-size: 9.5pt; font-weight: 800; color: #1c1917; margin-top: 1px; }
    .kpi { border: 1px solid #e7e5e4; border-radius: 6px; padding: 8px; text-align: center; background: #fafaf9; }
    .kpi .num { font-size: 12pt; font-weight: 900; color: #064e3b; }
    .kpi .lbl { font-size: 7pt; font-weight: 700; text-transform: uppercase; color: #78716c; }
    .purge-note { background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 8px 10px; font-size: 7.5pt; color: #92400e; margin-top: 8px; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 6px; margin-top: 12px; font-size: 7.5pt; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <div style="font-size: 8.5pt; opacity: 0.9;">Final Animal Exit &amp; Lifetime Summary Report</div>
    </div>
    <div style="text-align: right;">
      <span class="badge">${isSold ? 'SOLD / DISPATCHED' : 'DECEASED / MORTALITY'}</span>
      <div style="font-size: 8pt; margin-top: 4px;">Tag: <strong>${tag}</strong> &nbsp;|&nbsp; Exit Date: <strong>${exitInfo.date}</strong></div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">1. Animal Profile &amp; Exit Details</div>
    <div class="grid-4">
      <div class="kv"><div class="k">Tag / ID</div><div class="v">${tag}</div></div>
      <div class="kv"><div class="k">Breed / Sex</div><div class="v">${animal?.breed || '—'} (${animal?.sex || 'Female'})</div></div>
      <div class="kv"><div class="k">Age / Stage</div><div class="v">${age} (${animal?.stage || 'Adult'})</div></div>
      <div class="kv"><div class="k">Lactation #</div><div class="v">${animal?.sex === 'Female' ? (animal?.lactationNumber ?? 1) : 'N/A'}</div></div>
      ${isSold ? `
        <div class="kv"><div class="k">Buyer Name</div><div class="v">${exitInfo.buyer || '—'}</div></div>
        <div class="kv"><div class="k">Sale Price</div><div class="v" style="color:#064e3b;">${fmtRs(salePrice)}</div></div>
        <div class="kv"><div class="k">Purchase Price</div><div class="v">${purchasePrice > 0 ? fmtRs(purchasePrice) : '—'}</div></div>
        <div class="kv"><div class="k">Net Margin</div><div class="v">${netSaleDiff !== null ? fmtRs(netSaleDiff) : '—'}</div></div>
      ` : `
        <div class="kv"><div class="k">Death Date</div><div class="v">${exitInfo.date}</div></div>
        <div class="kv"><div class="k">Cause of Death</div><div class="v" style="color:#991b1b;">${exitInfo.deathReason || '—'}</div></div>
        <div class="kv"><div class="k">Purchase Price</div><div class="v">${purchasePrice > 0 ? fmtRs(purchasePrice) : '—'}</div></div>
        <div class="kv"><div class="k">Group</div><div class="v">${animal?.group || '—'}</div></div>
      `}
    </div>
    ${exitInfo.notes ? `<div style="margin-top:8px; font-size:8pt; color:#57534e;"><strong>Notes:</strong> ${exitInfo.notes}</div>` : ''}
  </div>

  <div class="section">
    <div class="section-title">2. Lifetime Milk Production Summary</div>
    <div class="grid-4">
      <div class="kpi"><div class="lbl">Total Milk Produced</div><div class="num">${fmt(totalMilk, 1)} L</div></div>
      <div class="kpi"><div class="lbl">Days Recorded</div><div class="num">${milkList.length}</div></div>
      <div class="kpi"><div class="lbl">Daily Average</div><div class="num">${avgDailyMilk} L/day</div></div>
      <div class="kpi"><div class="lbl">Morning / Evening</div><div class="num" style="font-size:9.5pt;">${fmt(morningMilk, 0)} / ${fmt(eveningMilk, 0)} L</div></div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">3. Breeding &amp; Health Summary</div>
    <div class="grid-4">
      <div class="kv"><div class="k">Breeding Events</div><div class="v">${(breedingRecords || []).length}</div></div>
      <div class="kv"><div class="k">Last Breeding Date</div><div class="v">${latestBreeding?.date || '—'}</div></div>
      <div class="kv"><div class="k">Health Cases</div><div class="v">${(healthCases || []).length} (${fmtRs(totalTreatmentCost)})</div></div>
      <div class="kv"><div class="k">Vaccinations</div><div class="v">${(vaccinations || []).length}</div></div>
    </div>
  </div>

  <div class="purge-note">
    <strong>Database Cleanup Notice:</strong> Upon completion of this exit, animal <strong>${tag}</strong> and all her per-animal records (milk, breeding, health, vaccinations, reminders) have been permanently deleted from the active database to keep the system fast and lightweight.
  </div>

  <div class="footer">
    <span>${farmName} — Final Exit Dossier</span>
    <span>Animal: ${tag}</span>
    <span>Generated: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 10. MILK SALES & 7-DAY SETTLEMENT / CLEARANCE REPORT ──────────────────
  printMilkSettlementReport(params: {
    farmName: string;
    customerName: string;
    settlementDate: string;
    invoices: any[];
  }) {
    const sorted = [...(params.invoices || [])].sort((a, b) =>
      String(a.date || '').localeCompare(String(b.date || ''))
    );
    const totalLitres = sorted.reduce((s, i) => s + (Number(i.litres) || 0), 0);
    const totalAmount = sorted.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0);

    const fatRows = sorted.filter(i => i.fatPercent != null && Number(i.fatPercent) > 0 && Number(i.litres) > 0);
    const avgFat = fatRows.length > 0
      ? (fatRows.reduce((s, i) => s + Number(i.fatPercent) * Number(i.litres), 0) /
         fatRows.reduce((s, i) => s + Number(i.litres), 0)).toFixed(2)
      : '—';

    const snfRows = sorted.filter(i => i.snfPercent != null && Number(i.snfPercent) > 0 && Number(i.litres) > 0);
    const avgSnf = snfRows.length > 0
      ? (snfRows.reduce((s, i) => s + Number(i.snfPercent) * Number(i.litres), 0) /
         snfRows.reduce((s, i) => s + Number(i.litres), 0)).toFixed(2)
      : '—';

    const fromDate = sorted[0]?.date || params.settlementDate;
    const toDate = sorted[sorted.length - 1]?.date || params.settlementDate;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Milk Settlement Report - ${params.customerName}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1c1917; font-size: 8.5pt; line-height: 1.4; margin: 0; }
    .header { background: #064e3b; color: #fff; padding: 14px 16px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .header h1 { margin: 0; font-size: 14pt; font-weight: 800; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 7.5pt; font-weight: 800; background: #10b981; color: #fff; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
    .kpi { border: 1px solid #d6d3d1; border-radius: 6px; padding: 8px; text-align: center; background: #fafaf9; }
    .kpi .num { font-size: 12.5pt; font-weight: 900; color: #064e3b; margin-top: 2px; }
    .kpi .lbl { font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #78716c; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #f5f5f4; border: 1px solid #d6d3d1; padding: 6px 8px; text-align: left; font-size: 7.5pt; font-weight: 800; text-transform: uppercase; color: #44403c; }
    td { border: 1px solid #e7e5e4; padding: 6px 8px; font-size: 8.5pt; }
    tr:nth-child(even) { background: #fafaf9; }
    tfoot td { background: #f0fdf4; font-weight: 900; border-top: 2px solid #064e3b; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 8px; margin-top: 14px; font-size: 7.5pt; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${params.farmName}</h1>
      <div style="font-size: 8.5pt; color: #a7f3d0;">Milk Sales &amp; Payment Settlement Statement</div>
    </div>
    <div style="text-align: right;">
      <span class="badge">COMPLETED / CASH SETTLED</span>
      <div style="font-size: 8pt; margin-top: 4px;">Buyer: <strong>${params.customerName}</strong></div>
      <div style="font-size: 7.5pt; color: #a7f3d0;">Period: ${fromDate} to ${toDate} (${sorted.length} Days)</div>
    </div>
  </div>

  <div class="kpi-row">
    <div class="kpi"><div class="lbl">Total Milk</div><div class="num">${fmt(totalLitres, 1)} L</div></div>
    <div class="kpi"><div class="lbl">Avg Fat %</div><div class="num">${avgFat === '—' ? '—' : avgFat + '%'}</div></div>
    <div class="kpi"><div class="lbl">Avg SNF %</div><div class="num">${avgSnf === '—' ? '—' : avgSnf + '%'}</div></div>
    <div class="kpi"><div class="lbl">Total Cash Settled</div><div class="num">${fmtRs(totalAmount)}</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 26px;">#</th>
        <th>Date</th>
        <th>Buyer</th>
        <th>Total Milk (L)</th>
        <th>Fat %</th>
        <th>SNF %</th>
        <th>Rate / L</th>
        <th>Daily Payment</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${sorted.map((inv, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${inv.date}</strong></td>
          <td>${inv.customerName}</td>
          <td style="font-weight:800; color:#064e3b;">${fmt(Number(inv.litres || 0), 1)} L</td>
          <td>${inv.fatPercent != null ? Number(inv.fatPercent).toFixed(2) + '%' : '—'}</td>
          <td>${inv.snfPercent != null ? Number(inv.snfPercent).toFixed(2) + '%' : '—'}</td>
          <td>Rs. ${Number(inv.ratePerL || 0).toFixed(2)}</td>
          <td style="font-weight:800;">${fmtRs(Number(inv.totalAmount || 0))}</td>
          <td style="color:#15803d; font-weight:800;">Completed</td>
        </tr>
      `).join('')}
    </tbody>
    <tfoot>
      <tr>
        <td colspan="3" style="text-align:right;">GRAND TOTAL (${sorted.length} Days):</td>
        <td style="color:#064e3b;">${fmt(totalLitres, 1)} L</td>
        <td>${avgFat === '—' ? '—' : avgFat + '%'}</td>
        <td>${avgSnf === '—' ? '—' : avgSnf + '%'}</td>
        <td>—</td>
        <td style="color:#064e3b; font-size:10pt;">${fmtRs(totalAmount)}</td>
        <td style="color:#15803d;">PAID</td>
      </tr>
    </tfoot>
  </table>

  <div class="footer">
    <span>${params.farmName} — Official Milk Settlement Ledger</span>
    <span>Settlement Date: ${params.settlementDate}</span>
    <span>Printed: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 11. FARM DAILY MILK PRODUCTION REPORT (30 DAYS / CUSTOM RANGE) ────────
  async printFarmMilkReport(fromDate: string, toDate: string) {
    const [totals, settings, shiftList] = await Promise.all([
      api.getMilkTotals(fromDate, toDate).catch(() => []),
      api.getSettings().catch(() => null),
      api.getMilkShifts().catch(() => []),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';
    const activeShifts: { id: string; name: string }[] =
      (shiftList || []).filter((s: any) => s.active !== false).length > 0
        ? (shiftList || []).filter((s: any) => s.active !== false)
        : [{ id: 'M', name: 'Morning' }, { id: 'E', name: 'Evening' }];

    const getShiftVal = (r: any, shiftName: string): number => {
      const bd = r?.shiftBreakdown;
      if (bd && typeof bd === 'object') {
        if (bd[shiftName] != null) return Number(bd[shiftName]) || 0;
        const lower = shiftName.trim().toLowerCase();
        const k = Object.keys(bd).find(key => key.trim().toLowerCase() === lower);
        if (k) return Number(bd[k]) || 0;
      }
      const lower = shiftName.trim().toLowerCase();
      if (lower === 'morning') return Number(r?.morningLitres) || 0;
      if (lower === 'evening') return Number(r?.eveningLitres) || 0;
      const extraShifts = activeShifts.filter(
        s => !['morning', 'evening'].includes(s.name.trim().toLowerCase())
      );
      if (extraShifts.length === 1 && extraShifts[0].name === shiftName) {
        return Number(r?.otherLitres) || 0;
      }
      return 0;
    };

    const sorted = [...(totals || [])].sort((a: any, b: any) =>
      String(b.date || '').localeCompare(String(a.date || ''))
    );
    const totalLitres = sorted.reduce((s: number, r: any) => s + (Number(r.totalLitres) || 0), 0);
    const avgDaily = sorted.length > 0 ? (totalLitres / sorted.length).toFixed(1) : '0.0';
    const shiftTotals = activeShifts.map(sh => ({
      name: sh.name,
      total: sorted.reduce((s: number, r: any) => s + getShiftVal(r, sh.name), 0),
    }));

    const tableFont = activeShifts.length >= 4 ? '7pt' : activeShifts.length === 3 ? '7.5pt' : '8pt';
    const cellPad = activeShifts.length >= 4 ? '3.5px 4px' : activeShifts.length === 3 ? '4px 5px' : '5px 7px';

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Farm Milk Report (${fromDate} to ${toDate})</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1c1917; font-size: 8.5pt; line-height: 1.35; margin: 0; }
    .header { background: #064e3b; color: #fff; padding: 12px 14px; border-radius: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { font-size: 14pt; font-weight: 800; margin: 0; }
    .kpi-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 10px; }
    .kpi { border: 1px solid #d6d3d1; border-radius: 6px; padding: 8px; text-align: center; background: #fafaf9; }
    .kpi .num { font-size: 12.5pt; font-weight: 900; color: #064e3b; margin-top: 2px; }
    .kpi .lbl { font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #78716c; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; table-layout: fixed; }
    th { background: #f5f5f4; border: 1px solid #d6d3d1; padding: ${cellPad}; text-align: left; font-size: ${tableFont}; font-weight: 800; text-transform: uppercase; color: #57534e; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    td { border: 1px solid #e7e5e4; padding: ${cellPad}; font-size: ${tableFont}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    tr:nth-child(even) { background: #fafaf9; }
    tfoot td { background: #f0fdf4; font-weight: 900; border-top: 2px solid #064e3b; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 6px; margin-top: 10px; font-size: 7.5pt; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <div style="font-size: 8pt; color: #a7f3d0;">Daily Milk Production Report (All Herd)</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 9pt; font-weight: 800;">Period Milk Statement</div>
      <div style="font-size: 7.5pt; color: #a7f3d0;">${fromDate} to ${toDate}</div>
    </div>
  </div>

  <div class="kpi-row">
    <div class="kpi"><div class="lbl">Total Milk Produced</div><div class="num">${fmt(totalLitres, 1)} L</div></div>
    <div class="kpi"><div class="lbl">Daily Average</div><div class="num">${avgDaily} L / day</div></div>
    <div class="kpi"><div class="lbl">Days Recorded</div><div class="num">${sorted.length} Days</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 24px;">#</th>
        <th>Date</th>
        <th>Total (L)</th>
        ${activeShifts.map(sh => `<th>${sh.name}</th>`).join('')}
        <th>Cows</th>
        <th>Mode</th>
      </tr>
    </thead>
    <tbody>
      ${sorted.length === 0 ? `<tr><td colspan="${5 + activeShifts.length}" style="text-align:center; padding:16px; color:#78716c;">No milk records found in selected date range.</td></tr>` : ''}
      ${sorted.map((r: any, i: number) => `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${r.date}</strong></td>
          <td style="font-weight:800; color:#064e3b;">${fmt(Number(r.totalLitres || 0), 1)} L</td>
          ${activeShifts.map(sh => {
            const val = getShiftVal(r, sh.name);
            return `<td>${val > 0 ? fmt(val, 1) + ' L' : '—'}</td>`;
          }).join('')}
          <td>${r.milkingCows > 0 ? r.milkingCows : '—'}</td>
          <td>${r.mode === 'individual' ? 'Cow Grid' : 'Quick Batch'}</td>
        </tr>
      `).join('')}
    </tbody>
    <tfoot>
      <tr>
        <td colspan="2" style="text-align:right;">TOTALS:</td>
        <td style="color:#064e3b;">${fmt(totalLitres, 1)} L</td>
        ${shiftTotals.map(st => `<td>${fmt(st.total, 1)} L</td>`).join('')}
        <td colspan="2">&nbsp;</td>
      </tr>
    </tfoot>
  </table>

  <div class="footer">
    <span>${farmName} — Daily-Grain Milk Ledger</span>
    <span>Range: ${fromDate} to ${toDate}</span>
    <span>Printed: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },

  // ── 12. FARM DAILY FEED CONSUMPTION REPORT (30 DAYS / CUSTOM RANGE) ───────
  async printFarmFeedReport(fromDate: string, toDate: string, groupFilter?: string) {
    const [logs, settings] = await Promise.all([
      api.getFeedTransactions(fromDate, toDate, groupFilter || undefined).catch(() => []),
      api.getSettings().catch(() => null),
    ]);

    const farmName = settings?.farmName || 'BA Dairy Farm';

    // Discover all unique feed categories dynamically (ordered by total usage desc)
    const catTotalsMap: Record<string, number> = {};
    for (const l of logs || []) {
      const cat = String(l.feedType || 'Other').trim() || 'Other';
      catTotalsMap[cat] = (catTotalsMap[cat] || 0) + (Number(l.maund) || 0);
    }
    const categories = Object.keys(catTotalsMap).sort((a, b) => catTotalsMap[b] - catTotalsMap[a]);

    // Group transactions by date
    const byDate: Record<string, { cats: Record<string, number>; totalMaund: number; totalKg: number; totalCost: number }> = {};
    for (const l of logs || []) {
      const d = String(l.date || '');
      if (!d) continue;
      if (!byDate[d]) {
        byDate[d] = { cats: {}, totalMaund: 0, totalKg: 0, totalCost: 0 };
      }
      const cat = String(l.feedType || 'Other').trim() || 'Other';
      const m = Number(l.maund) || 0;
      const kg = Number(l.kg) || m * 40;
      const cost = Number(l.totalCost) || 0;
      byDate[d].cats[cat] = (byDate[d].cats[cat] || 0) + m;
      byDate[d].totalMaund += m;
      byDate[d].totalKg += kg;
      byDate[d].totalCost += cost;
    }

    const sortedDates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));
    const grandMaund = sortedDates.reduce((s, d) => s + byDate[d].totalMaund, 0);
    const grandKg = sortedDates.reduce((s, d) => s + byDate[d].totalKg, 0);
    const grandCost = sortedDates.reduce((s, d) => s + byDate[d].totalCost, 0);
    const avgDailyMaund = sortedDates.length > 0 ? (grandMaund / sortedDates.length).toFixed(1) : '0.0';

    const colCount = categories.length;
    const tableFont = colCount >= 5 ? '6.8pt' : colCount === 4 ? '7.2pt' : '8pt';
    const cellPad = colCount >= 5 ? '3px 3.5px' : colCount === 4 ? '3.5px 4.5px' : '5px 6px';

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Farm Feed Report (${fromDate} to ${toDate})</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1c1917; font-size: 8.5pt; line-height: 1.35; margin: 0; }
    .header { background: #064e3b; color: #fff; padding: 12px 14px; border-radius: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { font-size: 14pt; font-weight: 800; margin: 0; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 10px; }
    .kpi { border: 1px solid #d6d3d1; border-radius: 6px; padding: 8px; text-align: center; background: #fafaf9; }
    .kpi .num { font-size: 11.5pt; font-weight: 900; color: #064e3b; margin-top: 2px; }
    .kpi .lbl { font-size: 6.8pt; font-weight: 800; text-transform: uppercase; color: #78716c; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; table-layout: fixed; }
    th { background: #f5f5f4; border: 1px solid #d6d3d1; padding: ${cellPad}; text-align: left; font-size: ${tableFont}; font-weight: 800; text-transform: uppercase; color: #57534e; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    td { border: 1px solid #e7e5e4; padding: ${cellPad}; font-size: ${tableFont}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    tr:nth-child(even) { background: #fafaf9; }
    tfoot td { background: #f0fdf4; font-weight: 900; border-top: 2px solid #064e3b; }
    .sub { font-size: 6.5pt; color: #78716c; font-weight: 600; display: block; }
    .footer { border-top: 1px solid #d6d3d1; padding-top: 6px; margin-top: 10px; font-size: 7.5pt; color: #78716c; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${farmName}</h1>
      <div style="font-size: 8pt; color: #a7f3d0;">Daily Feed Consumption Report${groupFilter ? ` — ${groupFilter} Group` : ' (All Herd)'}</div>
    </div>
    <div style="text-align: right;">
      <div style="font-size: 9pt; font-weight: 800;">Period Feed Statement</div>
      <div style="font-size: 7.5pt; color: #a7f3d0;">${fromDate} to ${toDate}</div>
    </div>
  </div>

  <div class="kpi-row">
    <div class="kpi"><div class="lbl">Total Feed (Maund)</div><div class="num">${fmt(grandMaund, 1)} M</div></div>
    <div class="kpi"><div class="lbl">Total Weight (KG)</div><div class="num">${fmt(grandKg, 0)} KG</div></div>
    <div class="kpi"><div class="lbl">Daily Average</div><div class="num">${avgDailyMaund} M / day</div></div>
    <div class="kpi"><div class="lbl">Total Expenditure</div><div class="num">₨ ${fmt(grandCost, 0)}</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 24px;">#</th>
        <th style="width: 68px;">Feed Day</th>
        ${categories.map(cat => `<th>${cat}</th>`).join('')}
        <th>Day Total</th>
        <th style="width: 72px;">Cost (₨)</th>
      </tr>
    </thead>
    <tbody>
      ${sortedDates.length === 0 ? `<tr><td colspan="${4 + categories.length}" style="text-align:center; padding:16px; color:#78716c;">No feed records found in selected date range.</td></tr>` : ''}
      ${sortedDates.map((d, i) => {
        const row = byDate[d];
        return `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${d}</strong></td>
          ${categories.map(cat => {
            const val = row.cats[cat] || 0;
            return val > 0
              ? `<td><strong>${fmt(val, 2)} M</strong><span class="sub">${fmt(val * 40, 0)} kg</span></td>`
              : `<td style="color:#a8a29e;">—</td>`;
          }).join('')}
          <td style="font-weight:800; color:#064e3b;">${fmt(row.totalMaund, 2)} M<span class="sub">${fmt(row.totalKg, 0)} kg</span></td>
          <td style="font-weight:700;">₨ ${fmt(row.totalCost, 0)}</td>
        </tr>`;
      }).join('')}
    </tbody>
    <tfoot>
      <tr>
        <td colspan="2" style="text-align:right;">GRAND TOTAL (${sortedDates.length} Days):</td>
        ${categories.map(cat => {
          const t = catTotalsMap[cat] || 0;
          return `<td>${fmt(t, 2)} M<span class="sub">${fmt(t * 40, 0)} kg</span></td>`;
        }).join('')}
        <td style="color:#064e3b;">${fmt(grandMaund, 2)} M<span class="sub">${fmt(grandKg, 0)} kg</span></td>
        <td style="color:#064e3b;">₨ ${fmt(grandCost, 0)}</td>
      </tr>
    </tfoot>
  </table>

  <div class="footer">
    <span>${farmName} — Daily Feed Ledger (1 Maund = 40 KG)</span>
    <span>Range: ${fromDate} to ${toDate}</span>
    <span>Printed: ${new Date().toLocaleString('en-PK')}</span>
  </div>
</body>
</html>`;
    printHtmlViaIframe(html);
  },
};
