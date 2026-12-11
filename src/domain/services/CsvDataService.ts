/**
 * Robust CSV Import & Export Service for Dairy Farm ERP
 * Features:
 * - Preview & row parsing
 * - Strict schema validation
 * - Duplicate detection
 * - Error reporting
 * - Transactional execution (never silently imports bad rows)
 */

import { IDatabaseAdapter } from '../../infrastructure/platform/interfaces.ts';

export interface CsvValidationIssue {
  row: number;
  field: string;
  value: any;
  message: string;
}

export interface CsvImportPreview<T = any> {
  module: 'ANIMALS' | 'MILK' | 'CUSTOMERS' | 'FEED' | 'EXPENSES';
  totalRows: number;
  validRows: T[];
  invalidRows: Array<{ row: number; data: any; issues: CsvValidationIssue[] }>;
  duplicates: Array<{ row: number; identifier: string }>;
  canImport: boolean;
}

export class CsvDataService {
  constructor(private db: IDatabaseAdapter) {}

  // Parse CSV string into array of object rows
  parseCsv(csvText: string): Array<Record<string, string>> {
    const cleanText = (csvText || '').replace(/^\uFEFF/, '');
    const lines = cleanText
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(l => l.length > 0);

    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
    const rows: Array<Record<string, string>> = [];

    for (let i = 1; i < lines.length; i++) {
      // Split preserving quoted commas
      const values: string[] = [];
      let inQuotes = false;
      let currentVal = '';

      for (let c = 0; c < lines[i].length; c++) {
        const char = lines[i][c];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          values.push(currentVal.trim().replace(/^["']|["']$/g, ''));
          currentVal = '';
        } else {
          currentVal += char;
        }
      }
      values.push(currentVal.trim().replace(/^["']|["']$/g, ''));

      const rowObj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rowObj[h] = values[idx] || '';
      });
      rows.push(rowObj);
    }

    return rows;
  }

  private normalizeDate(raw: string): string {
    const s = (raw || '').trim();
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmy) {
      const dd = dmy[1].padStart(2, '0');
      const mm = dmy[2].padStart(2, '0');
      return `${dmy[3]}-${mm}-${dd}`;
    }
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    return '';
  }

  getAnimalsSampleCsv(): string {
    const headers = [
      'tagNumber',
      'name',
      'breed',
      'category',
      'group',
      'stage',
      'lactation',
      'reproStatus',
      'dob',
      'origin',
      'purchaseDate',
      'purchaseRate',
      'motherTag',
      'semenName',
      'lastBreedingDate',
      'expectedDeliveryDate',
      'dryDate',
      'dailyMilkAvg',
      'notes',
    ].join(',');
    const rows = [
      'C-201,Noor,Friesian,Female,High,Adult,2,Milking,2022-03-15,Purchased,2024-06-01,285000,,Semex Friesian #402,,,,22.5,High yielding purchased cow',
      'C-202,Rani,Friesian Cross,Female,Dry,Adult,1,Pregnant,2023-01-20,Farm Born,,,C-101,ABS Holstein #112,2026-06-01,2027-03-11,2027-01-10,0,Confirmed pregnant farm-born cow',
      'C-203,Chanda,Sahiwal,Female,Calf,Calf,0,Nil,2026-09-10,Farm Born,,,C-201,Sahiwal Elite #7,,,,0,Heifer calf from Noor',
    ];
    return `${headers}\n${rows.join('\n')}`;
  }

  // --- ANIMAL CSV ---
  previewAnimalsCsv(csvText: string): CsvImportPreview {
    const rows = this.parseCsv(csvText);
    const validRows: any[] = [];
    const invalidRows: any[] = [];
    const duplicates: any[] = [];

    const existingIds = new Set(
      this.db.all<{ id: string }>('SELECT id FROM animals').map((r: { id: string }) => r.id.toLowerCase())
    );
    const existingGroups = this.db.all<{ name: string }>('SELECT name FROM groups_list').map(g => g.name);

    rows.forEach((r, idx) => {
      const rowNum = idx + 2;
      const issues: CsvValidationIssue[] = [];

      const tagNumber = (r.tagNumber || r.ID || r.id || r['Animal ID'] || r.cowNumber || '').trim();
      const id = tagNumber;
      const rawSex = (r.category || r.Category || r.Sex || r.sex || 'Female').trim();
      const sex = /^m(ale)?$/i.test(rawSex) || /bull/i.test(rawSex) ? 'Male' : 'Female';
      const dobRaw = (r.dob || r.DOB || r['Date of Birth'] || '').trim();
      const dob = this.normalizeDate(dobRaw);
      const breed = (r.breed || r.Breed || 'Friesian Cross').trim();
      const rawGroup = (r.group || r.Group || r['Group Name'] || 'High').trim();
      const matchedGroup = existingGroups.find(g => g.toLowerCase() === rawGroup.toLowerCase()) || rawGroup || 'High';

      if (!id) {
        issues.push({ row: rowNum, field: 'tagNumber', value: id, message: 'tagNumber / Animal ID is required' });
      } else if (existingIds.has(id.toLowerCase())) {
        duplicates.push({ row: rowNum, identifier: id });
        issues.push({ row: rowNum, field: 'tagNumber', value: id, message: `Animal '${id}' already exists` });
      }

      if (!dob) {
        issues.push({ row: rowNum, field: 'dob', value: dobRaw, message: 'Valid DOB (YYYY-MM-DD or DD-MM-YYYY) is required' });
      }

      if (issues.length > 0) {
        invalidRows.push({ row: rowNum, data: r, issues });
      } else {
        existingIds.add(id.toLowerCase());
        const stage = (r.stage || r.Stage || (sex === 'Female' ? 'Adult' : 'Male')).trim();
        const isYoungFemale = sex === 'Female' && (stage === 'Calf' || stage === 'Heifer');
        const reproStatus = (r.reproStatus || r['Repro Status'] || (sex === 'Female' ? (isYoungFemale ? 'Nil' : 'Milking') : 'N/A')).trim();
        const milkStatus = (
          r.milkStatus ||
          r['Milk Status'] ||
          (sex === 'Female' ? (isYoungFemale ? 'Not Milking' : reproStatus === 'Pregnant' || reproStatus === 'Dry' ? 'Dry' : 'Milking') : 'Not Milking')
        ).trim();
        const originRaw = (r.origin || r.Origin || 'Farm Born').trim();
        const origin = /purch/i.test(originRaw) ? 'Purchased' : 'Farm Born';
        const purchaseRate = parseFloat(r.purchaseRate || r.purchasePrice || r['Purchase Rate'] || '0') || 0;
        const purchaseDate = this.normalizeDate(r.purchaseDate || r['Purchase Date'] || '');
        const lactationRaw = parseInt(r.lactation || r.lactationNumber || r.Lactation || (isYoungFemale ? '0' : '1'), 10);
        const lactationNumber = isNaN(lactationRaw) ? (isYoungFemale ? 0 : 1) : Math.max(0, lactationRaw);
        const motherTag = (r.motherTag || r.damId || r['Mother Tag'] || '').trim() || undefined;
        const semenName = (r.semenName || r['Semen Name'] || r.sireId || '').trim() || undefined;
        const lastBreedingDate = this.normalizeDate(r.lastBreedingDate || '');
        const expectedDeliveryDate = this.normalizeDate(r.expectedDeliveryDate || '');
        const dryDate = this.normalizeDate(r.dryDate || '');
        const dailyMilkAvg = parseFloat(r.dailyMilkAvg || '0') || 0;

        validRows.push({
          id,
          name: (r.name || r.Name || '').trim() || undefined,
          cowNumber: tagNumber,
          tag1: tagNumber,
          tag2: (r['Tag 2'] || r.tag2 || '').trim() || undefined,
          origin,
          sex,
          dob,
          breed,
          group: matchedGroup,
          stage,
          reproStatus,
          milkStatus,
          status: 'Active',
          lactationNumber,
          purchaseDate: origin === 'Purchased' ? purchaseDate || new Date().toISOString().slice(0, 10) : undefined,
          purchasePrice: origin === 'Purchased' ? purchaseRate : 0,
          damId: motherTag,
          semenName,
          lastBreedingDate: lastBreedingDate || undefined,
          expectedDeliveryDate: expectedDeliveryDate || undefined,
          dryDate: dryDate || undefined,
          dailyMilkAvg: dailyMilkAvg > 0 ? dailyMilkAvg : undefined,
          notes: (r.notes || r.Notes || '').trim() || 'Imported via Bulk CSV',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    });

    return {
      module: 'ANIMALS',
      totalRows: rows.length,
      validRows,
      invalidRows,
      duplicates,
      canImport: validRows.length > 0 && invalidRows.length === 0,
    };
  }

  // --- MILK CSV ---
  previewMilkCsv(csvText: string): CsvImportPreview {
    const rows = this.parseCsv(csvText);
    const validRows: any[] = [];
    const invalidRows: any[] = [];
    const duplicates: any[] = [];

    const existingTotals = new Set(
      this.db
        .all<{ date: string; shift: string }>('SELECT date, shift FROM milk_total_entries')
        .map((r: { date: string; shift: string }) => `${r.date}_${r.shift.toLowerCase()}`)
    );

    rows.forEach((r, idx) => {
      const rowNum = idx + 2;
      const issues: CsvValidationIssue[] = [];

      const date = (r.Date || r.date || '').trim();
      const shift = (r.Shift || r.shift || 'Morning').trim();
      const litres = parseFloat(r.Litres || r.litres || r['Total Litres'] || '0');
      const fat = r.Fat || r.fat || r['Fat %'] ? parseFloat(r.Fat || r.fat || r['Fat %']) : undefined;
      const snf = r.SNF || r.snf || r['SNF %'] ? parseFloat(r.SNF || r.snf || r['SNF %']) : undefined;

      if (!date || isNaN(new Date(date).getTime())) {
        issues.push({ row: rowNum, field: 'date', value: date, message: 'Valid Date (YYYY-MM-DD) is required' });
      }

      if (!litres || litres <= 0) {
        issues.push({ row: rowNum, field: 'litres', value: litres, message: 'Litres must be greater than 0' });
      }

      const key = `${date}_${shift.toLowerCase()}`;
      if (existingTotals.has(key)) {
        duplicates.push({ row: rowNum, identifier: `${date} ${shift}` });
        issues.push({ row: rowNum, field: 'shift', value: shift, message: `Shift ${shift} on ${date} already exists` });
      }

      if (issues.length > 0) {
        invalidRows.push({ row: rowNum, data: r, issues });
      } else {
        existingTotals.add(key);
        validRows.push({
          id: `MILK_TOT_${Date.now()}_${idx}`,
          date,
          shift,
          totalLitres: litres,
          fatPercent: fat,
          snfPercent: snf,
          mode: 'total',
          locked: 0,
          notes: r.Notes || r.notes || 'Imported via CSV',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    });

    return {
      module: 'MILK',
      totalRows: rows.length,
      validRows,
      invalidRows,
      duplicates,
      canImport: validRows.length > 0 && invalidRows.length === 0,
    };
  }

  // --- CUSTOMER CSV ---
  previewCustomersCsv(csvText: string): CsvImportPreview {
    const rows = this.parseCsv(csvText);
    const validRows: any[] = [];
    const invalidRows: any[] = [];
    const duplicates: any[] = [];

    const existingNames = new Set(
      this.db.all<{ name: string }>('SELECT name FROM customers').map((r: { name: string }) => r.name.toLowerCase())
    );

    rows.forEach((r, idx) => {
      const rowNum = idx + 2;
      const issues: CsvValidationIssue[] = [];

      const name = (r.Name || r.name || r['Customer Name'] || '').trim();
      const rate = parseFloat(r['Rate per L'] || r.rate || r.defaultRatePerL || '210');
      const terms = parseInt(r['Payment Terms'] || r.terms || r.paymentTermsDays || '7', 10);

      if (!name) {
        issues.push({ row: rowNum, field: 'name', value: name, message: 'Customer name is required' });
      } else if (existingNames.has(name.toLowerCase())) {
        duplicates.push({ row: rowNum, identifier: name });
        issues.push({ row: rowNum, field: 'name', value: name, message: `Customer '${name}' already exists` });
      }

      if (issues.length > 0) {
        invalidRows.push({ row: rowNum, data: r, issues });
      } else {
        existingNames.add(name.toLowerCase());
        validRows.push({
          id: `CUST_${Date.now()}_${idx}`,
          name,
          company: r.Company || r.company || '',
          phone: r.Phone || r.phone || '',
          address: r.Address || r.address || '',
          defaultRatePerL: rate,
          paymentTermsDays: terms,
          status: 'Active',
          notes: r.Notes || r.notes || 'Imported via CSV',
          createdAt: new Date().toISOString(),
        });
      }
    });

    return {
      module: 'CUSTOMERS',
      totalRows: rows.length,
      validRows,
      invalidRows,
      duplicates,
      canImport: validRows.length > 0 && invalidRows.length === 0,
    };
  }

  // Transactionally execute import
  executeImport(preview: CsvImportPreview, user: string = 'Operator'): { success: boolean; count: number } {
    if (preview.validRows.length === 0) {
      throw new Error('No valid rows to import.');
    }

    return this.db.transaction(() => {
      const now = new Date().toISOString();

      if (preview.module === 'ANIMALS') {
        const createdGroups = new Set<string>();
        for (const a of preview.validRows) {
          if (a.group && !createdGroups.has(a.group)) {
            this.db.run(`INSERT OR IGNORE INTO groups_list (name) VALUES (?)`, [a.group]);
            createdGroups.add(a.group);
          }

          this.db.run(
            `INSERT OR REPLACE INTO animals (
              id, name, cow_number, tag1, tag2, origin, sex, dob, breed, group_name,
              stage, repro_status, milk_status, status, lactation_number,
              purchase_date, purchase_price, dam_id, semen_name,
              notes, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              a.id,
              a.name || null,
              a.cowNumber,
              a.tag1,
              a.tag2 || null,
              a.origin || 'Farm Born',
              a.sex,
              a.dob,
              a.breed,
              a.group,
              a.stage,
              a.reproStatus,
              a.milkStatus,
              a.status,
              a.lactationNumber ?? 0,
              a.purchaseDate || null,
              a.purchasePrice ?? 0,
              a.damId || null,
              a.semenName || null,
              a.notes,
              a.createdAt,
              a.updatedAt,
            ]
          );
        }
      } else if (preview.module === 'MILK') {
        for (const m of preview.validRows) {
          this.db.run(
            `INSERT OR REPLACE INTO milk_total_entries (
              id, date, shift, total_litres, fat_percent, snf_percent,
              mode, locked, notes, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              m.id,
              m.date,
              m.shift,
              m.totalLitres,
              m.fatPercent || null,
              m.snfPercent || null,
              m.mode,
              m.locked,
              m.notes,
              m.createdAt,
              m.updatedAt,
            ]
          );
        }
      } else if (preview.module === 'CUSTOMERS') {
        for (const c of preview.validRows) {
          this.db.run(
            `INSERT OR REPLACE INTO customers (
              id, name, company, phone, address, default_rate_per_l,
              payment_terms_days, status, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              c.id,
              c.name,
              c.company,
              c.phone,
              c.address,
              c.defaultRatePerL,
              c.paymentTermsDays,
              c.status,
              c.notes,
              c.createdAt,
            ]
          );
        }
      }

      // Log the CSV import in audit (safe if csv_import_logs table was removed in cleanup migration)
      try {
        this.db.run(
          `INSERT INTO csv_import_logs (id, module, filename, rows_imported, rows_skipped, imported_by, timestamp)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            `CSV_LOG_${Date.now()}`,
            preview.module,
            `${preview.module.toLowerCase()}_import.csv`,
            preview.validRows.length,
            preview.invalidRows.length,
            user,
            now,
          ]
        );
      } catch {
        // Optional log table may not exist
      }

      return { success: true, count: preview.validRows.length };
    });
  }

  // --- EXPORT TO CSV ---
  exportAnimalsCsv(): string {
    const rows = this.db.all('SELECT * FROM animals ORDER BY id ASC');
    const headers = ['ID', 'Cow Number', 'Tag 1', 'Tag 2', 'Sex', 'DOB', 'Breed', 'Group Name', 'Stage', 'Status'];
    const lines = [headers.join(',')];

    for (const r of rows) {
      lines.push(
        [
          `"${r.id}"`,
          `"${r.cow_number || ''}"`,
          `"${r.tag1 || ''}"`,
          `"${r.tag2 || ''}"`,
          `"${r.sex}"`,
          `"${r.dob}"`,
          `"${r.breed}"`,
          `"${r.group_name}"`,
          `"${r.stage}"`,
          `"${r.status}"`,
        ].join(',')
      );
    }
    return lines.join('\n');
  }

  exportMilkCsv(): string {
    const rows = this.db.all('SELECT * FROM milk_total_entries ORDER BY date DESC, shift DESC');
    const headers = ['Date', 'Shift', 'Total Litres', 'Fat %', 'SNF %', 'Locked', 'Notes'];
    const lines = [headers.join(',')];

    for (const r of rows) {
      lines.push(
        [
          `"${r.date}"`,
          `"${r.shift}"`,
          r.total_litres,
          r.fat_percent != null ? r.fat_percent : '',
          r.snf_percent != null ? r.snf_percent : '',
          r.locked ? 'Yes' : 'No',
          `"${(r.notes || '').replace(/"/g, '""')}"`,
        ].join(',')
      );
    }
    return lines.join('\n');
  }
}
