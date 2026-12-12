import { IDatabaseAdapter } from '../platform/interfaces.ts';
import {
  Animal,
  AnimalIdentifier,
  StatusHistory,
  MilkTotalEntry,
  MilkIndividualEntry,
  MilkDailyTotal,
  MilkIndividualDaily,
  MilkAllocation,
  DailyEntryAudit,
  MilkShiftConfig,
  MilkCorrectionRecord,
  FeedTransaction,
  InventoryItem,
  InventoryTransaction,
  HealthCase,
  VaccinationRecord,
  BreedingRecord,
  GrowthMeasurement,
  Customer,
  DeliveryInvoice,
  PaymentRecord,
  Worker,
  WorkerTransaction,
  ExpenseRecord,
  FarmTaskReminder,
  FarmSettings,
  AuditLog,
  AttachmentMetadata,
} from '../../domain/types.ts';
import {
  IAnimalRepository,
  IMilkRepository,
  IFeedRepository,
  IInventoryRepository,
  IHealthRepository,
  IVaccinationRepository,
  IBreedingRepository,
  IGrowthRepository,
  ICustomerRepository,
  IDeliveryRepository,
  IPaymentRepository,
  IWorkerRepository,
  IExpenseRepository,
  IReminderRepository,
  ISettingsRepository,
  IAuditRepository,
  IAttachmentRepository,
} from '../../domain/repositories.ts';

function recordSyncDeletion(db: IDatabaseAdapter, entityType: string, entityId: string) {
  try {
    db.run(
      'INSERT OR REPLACE INTO sync_deletions (id, entity_type, entity_id, deleted_at) VALUES (?, ?, ?, ?)',
      [`${entityType}:${entityId}`, entityType, entityId, new Date().toISOString()]
    );
  } catch {
    // Safe if migration 12 hasn't run in unit tests
  }
}

function mapAnimalRow(r: any): Animal {
  return {
    id: r.id,
    name: r.name ?? undefined,
    cowNumber: r.cow_number,
    tag1: r.tag1,
    tag2: r.tag2,
    origin: r.origin ?? (r.purchase_price || r.purchase_date || r.supplier ? 'Purchased' : 'Farm Born'),
    sex: r.sex,
    dob: r.dob,
    breed: r.breed,
    group: r.group_name,
    stage: r.stage,
    reproStatus: r.repro_status,
    milkStatus: r.milk_status,
    status: r.status,
    lactationNumber: r.lactation_number != null ? Number(r.lactation_number) : undefined,
    purchaseDate: r.purchase_date,
    purchasePrice: r.purchase_price,
    supplier: r.supplier,
    notes: r.notes,
    photoUrl: r.photo_url,
    damId: r.dam_id,
    sireId: r.sire_id,
    semenName: r.semen_name ?? undefined,
    birthWeight: r.birth_weight,
    weaningDate: r.weaning_date,
    saleDate: r.sale_date,
    salePrice: r.sale_price,
    buyer: r.buyer,
    deathDate: r.death_date,
    deathReason: r.death_reason,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export class SQLiteAnimalRepository implements IAnimalRepository {
  constructor(private db: IDatabaseAdapter) {}

  async findById(id: string): Promise<Animal | null> {
    const row = this.db.get('SELECT * FROM animals WHERE id = ?', [id]);
    return row ? mapAnimalRow(row) : null;
  }

  async findByIdentifier(identifier: string): Promise<Animal | null> {
    const clean = (identifier || '').trim();
    if (!clean) return null;
    const row = this.db.get(
      `SELECT * FROM animals
       WHERE UPPER(id) = UPPER(?) OR UPPER(tag1) = UPPER(?) OR UPPER(cow_number) = UPPER(?) OR UPPER(tag2) = UPPER(?)
       LIMIT 1`,
      [clean, clean, clean, clean]
    );
    return row ? mapAnimalRow(row) : null;
  }

  async listAll(filters?: { sex?: 'Female' | 'Male'; status?: string; group?: string }): Promise<Animal[]> {
    let sql = 'SELECT * FROM animals WHERE 1=1';
    const params: any[] = [];
    if (filters?.sex) {
      sql += ' AND sex = ?';
      params.push(filters.sex);
    }
    if (filters?.status) {
      sql += ' AND status = ?';
      params.push(filters.status);
    }
    if (filters?.group) {
      sql += ' AND group_name = ?';
      params.push(filters.group);
    }
    sql += ' ORDER BY id ASC';
    const rows = this.db.all(sql, params);
    return rows.map(mapAnimalRow);
  }

  private assertUniqueTag(id: string, tag1?: string | null, cowNumber?: string | null, excludeId?: string): void {
    const candidates = [id, tag1, cowNumber]
      .map(v => (v || '').trim())
      .filter(Boolean);
    for (const tag of candidates) {
      const sql = excludeId
        ? `SELECT id, tag1 FROM animals
           WHERE UPPER(id) != UPPER(?)
             AND (UPPER(id) = UPPER(?) OR UPPER(tag1) = UPPER(?) OR UPPER(cow_number) = UPPER(?))
           LIMIT 1`
        : `SELECT id, tag1 FROM animals
           WHERE UPPER(id) = UPPER(?) OR UPPER(tag1) = UPPER(?) OR UPPER(cow_number) = UPPER(?)
           LIMIT 1`;
      const params = excludeId ? [excludeId, tag, tag, tag] : [tag, tag, tag];
      const dup = this.db.get<{ id: string; tag1?: string }>(sql, params);
      if (dup) {
        throw new Error(`Duplicate tag number "${tag}" is already assigned to animal "${dup.id}".`);
      }
    }
  }

  async create(a: Animal): Promise<Animal> {
    this.assertUniqueTag(a.id, a.tag1, a.cowNumber);
    const createdAt = a.createdAt || new Date().toISOString();
    const updatedAt = a.updatedAt || new Date().toISOString();
    const status = a.status || 'Active';
    if (a.group && a.group.trim()) {
      this.db.run('INSERT OR IGNORE INTO groups_list (name) VALUES (?)', [a.group.trim()]);
    }
    this.db.run(
      `INSERT INTO animals (
        id, name, cow_number, tag1, tag2, origin, sex, dob, breed, group_name, stage, repro_status,
        milk_status, status, lactation_number, purchase_date, purchase_price, supplier, notes, photo_url,
        dam_id, sire_id, semen_name, birth_weight, weaning_date, sale_date, sale_price, buyer,
        death_date, death_reason, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        a.id,
        a.name ?? null,
        a.cowNumber,
        a.tag1,
        a.tag2,
        a.origin ?? (a.purchasePrice || a.purchaseDate || a.supplier ? 'Purchased' : 'Farm Born'),
        a.sex,
        a.dob,
        a.breed,
        a.group,
        a.stage,
        a.reproStatus,
        a.milkStatus,
        status,
        a.lactationNumber ?? (a.sex === 'Female' ? (a.stage === 'Calf' || a.stage === 'Heifer' ? 0 : 1) : 0),
        a.purchaseDate,
        a.purchasePrice,
        a.supplier,
        a.notes,
        a.photoUrl,
        a.damId,
        a.sireId,
        a.semenName ?? null,
        a.birthWeight,
        a.weaningDate,
        a.saleDate,
        a.salePrice,
        a.buyer,
        a.deathDate,
        a.deathReason,
        createdAt,
        updatedAt,
      ]
    );
    return { ...a, status, createdAt, updatedAt };
  }

  async update(a: Animal): Promise<Animal> {
    this.assertUniqueTag(a.id, a.tag1, a.cowNumber, a.id);
    this.db.run(
      `UPDATE animals SET
        name = ?, cow_number = ?, tag1 = ?, tag2 = ?, origin = ?, sex = ?, dob = ?, breed = ?, group_name = ?,
        stage = ?, repro_status = ?, milk_status = ?, status = ?, lactation_number = ?, purchase_date = ?,
        purchase_price = ?, supplier = ?, notes = ?, photo_url = ?, dam_id = ?, sire_id = ?, semen_name = ?,
        birth_weight = ?, weaning_date = ?, sale_date = ?, sale_price = ?, buyer = ?,
        death_date = ?, death_reason = ?, updated_at = ?
       WHERE id = ?`,
      [
        a.name ?? null,
        a.cowNumber,
        a.tag1,
        a.tag2,
        a.origin ?? null,
        a.sex,
        a.dob,
        a.breed,
        a.group,
        a.stage,
        a.reproStatus,
        a.milkStatus,
        a.status,
        a.lactationNumber ?? null,
        a.purchaseDate,
        a.purchasePrice,
        a.supplier,
        a.notes,
        a.photoUrl,
        a.damId,
        a.sireId,
        a.semenName ?? null,
        a.birthWeight,
        a.weaningDate,
        a.saleDate,
        a.salePrice,
        a.buyer,
        a.deathDate,
        a.deathReason,
        a.updatedAt,
        a.id,
      ]
    );
    return a;
  }

  async addStatusHistory(_h: StatusHistory): Promise<void> {
    // Waste table removed
  }

  async getStatusHistory(_animalId?: string): Promise<StatusHistory[]> {
    return [];
  }

  async addIdentifier(_i: AnimalIdentifier): Promise<void> {
    // Waste table removed; identifiers live directly on animals table
  }

  async getIdentifiers(animalId: string): Promise<AnimalIdentifier[]> {
    const row = this.db.get<any>('SELECT id, tag1, tag2, cow_number FROM animals WHERE id = ?', [animalId]);
    if (!row) return [];
    const list: AnimalIdentifier[] = [{ id: `${row.id}_PRIMARY`, animalId: row.id, type: 'COW_NUMBER', value: row.id }];
    if (row.tag1) list.push({ id: `${row.id}_TAG1`, animalId: row.id, type: 'TAG_1', value: row.tag1 });
    if (row.tag2) list.push({ id: `${row.id}_TAG2`, animalId: row.id, type: 'TAG_2', value: row.tag2 });
    return list;
  }

  async purgeAnimalCompletely(id: string): Promise<void> {
    const runPurge = () => {
      // Remove all per-animal child records (farm-wide daily totals are untouched)
      const childDeletes: [string, any[]][] = [
        ['DELETE FROM milk_individual_daily WHERE animal_id = ?', [id]],
        ['DELETE FROM daily_entry_audit WHERE animal_id = ?', [id]],
        ['DELETE FROM health_cases WHERE animal_id = ?', [id]],
        ['DELETE FROM vaccination_records WHERE animal_id = ?', [id]],
        ['DELETE FROM breeding_records WHERE animal_id = ?', [id]],
        ['DELETE FROM growth_measurements WHERE animal_id = ?', [id]],
        ['DELETE FROM farm_tasks WHERE linked_record_id = ?', [id]],
        ['DELETE FROM attachment_metadata WHERE entity_id = ?', [id]],
      ];
      for (const [sql, params] of childDeletes) {
        try {
          this.db.run(sql, params);
        } catch {
          // Safe if optional table does not exist
        }
      }
      // Legacy shift table (if still present)
      try {
        this.db.run('DELETE FROM milk_individual_entries WHERE animal_id = ?', [id]);
      } catch {
        // Ignore if table removed
      }
      // Clear dam/sire references on any offspring
      this.db.run('UPDATE animals SET dam_id = NULL WHERE dam_id = ?', [id]);
      this.db.run('UPDATE animals SET sire_id = NULL WHERE sire_id = ?', [id]);
      // Finally delete the animal record itself
      this.db.run('DELETE FROM animals WHERE id = ?', [id]);
      recordSyncDeletion(this.db, 'animal', id);
    };

    try {
      this.db.transaction(runPurge);
    } catch (err: any) {
      if (/within a transaction/i.test(String(err?.message || err))) {
        runPurge();
      } else {
        throw err;
      }
    }
  }

  async deleteStatusHistory(id: string): Promise<void> {
    this.db.run('DELETE FROM status_history WHERE id = ?', [id]);
    recordSyncDeletion(this.db, 'statusHistory', id);
  }
}

export class SQLiteMilkRepository implements IMilkRepository {
  constructor(private db: IDatabaseAdapter) {}

  // ─── DAILY-GRAIN PRIMARY API ─────────────────────────────────────────────

  async findDailyTotal(date: string): Promise<MilkDailyTotal | null> {
    const row = this.db.get<any>('SELECT * FROM milk_daily_totals WHERE date = ?', [date]);
    if (!row) return null;
    return this._mapDailyTotalRow(row);
  }

  async listDailyTotals(fromDate?: string, toDate?: string): Promise<MilkDailyTotal[]> {
    let sql = 'SELECT * FROM milk_daily_totals WHERE 1=1';
    const params: any[] = [];
    if (fromDate) { sql += ' AND date >= ?'; params.push(fromDate); }
    if (toDate)   { sql += ' AND date <= ?'; params.push(toDate); }
    sql += ' ORDER BY date DESC';
    const rows = this.db.all<any>(sql, params);
    return rows.map(r => this._mapDailyTotalRow(r));
  }

  async upsertDailyTotal(daily: MilkDailyTotal): Promise<MilkDailyTotal> {
    const updatedAt = daily.updatedAt || new Date().toISOString();
    const breakdownJson = daily.shiftBreakdown ? JSON.stringify(daily.shiftBreakdown) : null;
    this.db.run(
      `INSERT INTO milk_daily_totals
         (date, total_litres, morning_litres, evening_litres, other_litres, shift_breakdown,
          avg_fat_percent, avg_lr, avg_snf_percent, calculated_rate, calculated_amount, milking_cows, mode, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET
         total_litres      = excluded.total_litres,
         morning_litres    = excluded.morning_litres,
         evening_litres    = excluded.evening_litres,
         other_litres      = excluded.other_litres,
         shift_breakdown   = excluded.shift_breakdown,
         avg_fat_percent   = excluded.avg_fat_percent,
         avg_lr            = excluded.avg_lr,
         avg_snf_percent   = excluded.avg_snf_percent,
         calculated_rate   = excluded.calculated_rate,
         calculated_amount = excluded.calculated_amount,
         milking_cows      = excluded.milking_cows,
         mode              = excluded.mode,
         notes             = excluded.notes,
         updated_at        = excluded.updated_at`,
      [
        daily.date,
        daily.totalLitres,
        daily.morningLitres,
        daily.eveningLitres,
        daily.otherLitres,
        breakdownJson,
        daily.avgFatPercent ?? null,
        daily.avgLr ?? null,
        daily.avgSnfPercent ?? null,
        daily.calculatedRate ?? null,
        daily.calculatedAmount ?? null,
        daily.milkingCows,
        daily.mode,
        daily.notes ?? null,
        updatedAt,
      ]
    );
    return { ...daily, updatedAt };
  }

  async listIndividualDaily(date?: string, animalId?: string): Promise<MilkIndividualDaily[]> {
    let sql = 'SELECT * FROM milk_individual_daily WHERE 1=1';
    const params: any[] = [];
    if (date)     { sql += ' AND date = ?';     params.push(date); }
    if (animalId) { sql += ' AND animal_id = ?'; params.push(animalId); }
    sql += ' ORDER BY date DESC, total_litres DESC';
    const rows = this.db.all<any>(sql, params);
    return rows.map(r => this._mapIndividualDailyRow(r));
  }

  async upsertIndividualDailyBatch(date: string, entries: MilkIndividualDaily[]): Promise<void> {
    for (const e of entries) {
      const updatedAt = e.updatedAt || new Date().toISOString();
      const breakdownJson = e.shiftBreakdown ? JSON.stringify(e.shiftBreakdown) : null;
      this.db.run(
        `INSERT INTO milk_individual_daily
           (date, animal_id, total_litres, morning_litres, evening_litres, other_litres, shift_breakdown,
            avg_fat_percent, avg_lr, avg_snf_percent, calculated_rate, calculated_amount, reason, notes, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(date, animal_id) DO UPDATE SET
           total_litres      = excluded.total_litres,
           morning_litres    = excluded.morning_litres,
           evening_litres    = excluded.evening_litres,
           other_litres      = excluded.other_litres,
           shift_breakdown   = excluded.shift_breakdown,
           avg_fat_percent   = excluded.avg_fat_percent,
           avg_lr            = excluded.avg_lr,
           avg_snf_percent   = excluded.avg_snf_percent,
           calculated_rate   = excluded.calculated_rate,
           calculated_amount = excluded.calculated_amount,
           reason            = excluded.reason,
           notes             = excluded.notes,
           updated_at        = excluded.updated_at`,
        [
          date,
          e.animalId,
          e.totalLitres,
          e.morningLitres,
          e.eveningLitres,
          e.otherLitres,
          breakdownJson,
          e.avgFatPercent ?? null,
          e.avgLr ?? null,
          e.avgSnfPercent ?? null,
          e.calculatedRate ?? null,
          e.calculatedAmount ?? null,
          e.reason ?? null,
          e.notes ?? null,
          updatedAt,
        ]
      );
    }
  }

  async listAnimalDailyHistory(animalId: string, limit: number = 30): Promise<MilkIndividualDaily[]> {
    const rows = this.db.all<any>(
      'SELECT * FROM milk_individual_daily WHERE animal_id = ? ORDER BY date DESC LIMIT ?',
      [animalId, limit]
    );
    return rows.map(r => this._mapIndividualDailyRow(r));
  }

  async logDailyAudit(entry: DailyEntryAudit): Promise<void> {
    this.db.run(
      `INSERT INTO daily_entry_audit (id, date, module, shift_label, animal_id, added_value, unit, entered_by, entered_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [entry.id, entry.date, entry.module, entry.shiftLabel ?? null, entry.animalId ?? null,
       entry.addedValue, entry.unit, entry.enteredBy, entry.enteredAt]
    );
  }

  async listDailyAudit(date?: string, module?: string): Promise<DailyEntryAudit[]> {
    let sql = 'SELECT * FROM daily_entry_audit WHERE 1=1';
    const params: any[] = [];
    if (date)   { sql += ' AND date = ?';   params.push(date); }
    if (module) { sql += ' AND module = ?'; params.push(module); }
    sql += ' ORDER BY entered_at DESC';
    const rows = this.db.all<any>(sql, params);
    return rows.map(r => ({
      id: r.id, date: r.date, module: r.module,
      shiftLabel: r.shift_label, animalId: r.animal_id,
      addedValue: r.added_value, unit: r.unit,
      enteredBy: r.entered_by, enteredAt: r.entered_at,
    }));
  }

  // ─── Helper mappers ──────────────────────────────────────────────────────

  private _parseBreakdown(raw: any): Record<string, number> | undefined {
    if (!raw) return undefined;
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return parsed && typeof parsed === 'object' ? parsed : undefined;
    } catch {
      return undefined;
    }
  }

  private _mapDailyTotalRow(r: any): MilkDailyTotal {
    return {
      date:             r.date,
      totalLitres:      r.total_litres,
      morningLitres:    r.morning_litres,
      eveningLitres:    r.evening_litres,
      otherLitres:      r.other_litres,
      shiftBreakdown:   this._parseBreakdown(r.shift_breakdown),
      avgFatPercent:    r.avg_fat_percent ?? undefined,
      avgLr:            r.avg_lr ?? undefined,
      avgSnfPercent:    r.avg_snf_percent ?? undefined,
      calculatedRate:   r.calculated_rate ?? undefined,
      calculatedAmount: r.calculated_amount ?? undefined,
      milkingCows:      r.milking_cows ?? 0,
      mode:             r.mode ?? 'total',
      notes:            r.notes ?? undefined,
      updatedAt:        r.updated_at,
    };
  }

  private _mapIndividualDailyRow(r: any): MilkIndividualDaily {
    return {
      date:             r.date,
      animalId:         r.animal_id,
      totalLitres:      r.total_litres,
      morningLitres:    r.morning_litres,
      eveningLitres:    r.evening_litres,
      otherLitres:      r.other_litres,
      shiftBreakdown:   this._parseBreakdown(r.shift_breakdown),
      avgFatPercent:    r.avg_fat_percent ?? undefined,
      avgLr:            r.avg_lr ?? undefined,
      avgSnfPercent:    r.avg_snf_percent ?? undefined,
      calculatedRate:   r.calculated_rate ?? undefined,
      calculatedAmount: r.calculated_amount ?? undefined,
      reason:           r.reason ?? undefined,
      notes:            r.notes ?? undefined,
      updatedAt:        r.updated_at,
    };
  }

  // ─── LEGACY SHIFT API (kept for backward compat + existing individual modal) ─

  async findTotalEntry(date: string, shift: string): Promise<MilkTotalEntry | null> {
    const row = this.db.get('SELECT * FROM milk_total_entries WHERE date = ? AND shift = ?', [date, shift]);
    if (!row) return null;
    return {
      id: row.id,
      date: row.date,
      shift: row.shift,
      totalLitres: row.total_litres,
      fatPercent: row.fat_percent,
      snfPercent: row.snf_percent,
      mode: row.mode,
      locked: Boolean(row.locked),
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async listTotalEntries(fromDate?: string, toDate?: string): Promise<MilkTotalEntry[]> {
    let sql = 'SELECT * FROM milk_total_entries WHERE 1=1';
    const params: any[] = [];
    if (fromDate) {
      sql += ' AND date >= ?';
      params.push(fromDate);
    }
    if (toDate) {
      sql += ' AND date <= ?';
      params.push(toDate);
    }
    sql += ' ORDER BY date DESC, shift DESC';
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      date: r.date,
      shift: r.shift,
      totalLitres: r.total_litres,
      fatPercent: r.fat_percent,
      snfPercent: r.snf_percent,
      mode: r.mode,
      locked: Boolean(r.locked),
      notes: r.notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async saveTotalEntry(entry: MilkTotalEntry): Promise<MilkTotalEntry> {
    const createdAt = entry.createdAt || `${entry.date}T08:00:00.000Z`;
    const updatedAt = entry.updatedAt || createdAt;
    this.db.run(
      `INSERT OR REPLACE INTO milk_total_entries (
        id, date, shift, total_litres, fat_percent, snf_percent, mode, locked, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.id,
        entry.date,
        entry.shift,
        entry.totalLitres,
        entry.fatPercent,
        entry.snfPercent,
        entry.mode,
        entry.locked ? 1 : 0,
        entry.notes,
        createdAt,
        updatedAt,
      ]
    );
    return { ...entry, createdAt, updatedAt };
  }

  async listIndividualEntries(date?: string, shift?: string): Promise<MilkIndividualEntry[]> {
    let sql = 'SELECT * FROM milk_individual_entries';
    const params: any[] = [];
    if (date && shift) {
      sql += ' WHERE date = ? AND shift = ?';
      params.push(date, shift);
    } else if (date) {
      sql += ' WHERE date = ?';
      params.push(date);
    }
    sql += ' ORDER BY date DESC, shift DESC, animal_id ASC';
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      date: r.date,
      shift: r.shift,
      animalId: r.animal_id,
      litres: r.litres,
      fatPercent: r.fat_percent,
      snfPercent: r.snf_percent,
      reason: r.reason,
      notes: r.notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async saveIndividualEntries(date: string, shift: string, entries: MilkIndividualEntry[]): Promise<void> {
    this.db.run('DELETE FROM milk_individual_entries WHERE date = ? AND shift = ?', [date, shift]);
    for (const e of entries) {
      const createdAt = e.createdAt || `${e.date || date}T08:00:00.000Z`;
      const updatedAt = e.updatedAt || createdAt;
      this.db.run(
        `INSERT OR REPLACE INTO milk_individual_entries (
          id, date, shift, animal_id, litres, fat_percent, snf_percent, reason, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          e.id,
          e.date,
          e.shift,
          e.animalId,
          e.litres,
          e.fatPercent,
          e.snfPercent,
          e.reason,
          e.notes,
          createdAt,
          updatedAt,
        ]
      );
    }
  }

  async listAnimalMilkHistory(animalId: string, limit: number = 30): Promise<MilkIndividualEntry[]> {
    const rows = this.db.all(
      'SELECT * FROM milk_individual_entries WHERE animal_id = ? ORDER BY date DESC, shift DESC LIMIT ?',
      [animalId, limit]
    );
    return rows.map(r => ({
      id: r.id,
      date: r.date,
      shift: r.shift,
      animalId: r.animal_id,
      litres: r.litres,
      fatPercent: r.fat_percent,
      snfPercent: r.snf_percent,
      reason: r.reason,
      notes: r.notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async getShifts(): Promise<MilkShiftConfig[]> {
    const rows = this.db.all('SELECT * FROM milk_shifts ORDER BY start_time ASC');
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      startTime: r.start_time,
      endTime: r.end_time,
      active: Boolean(r.active),
      reminderMinutes: r.reminder_minutes,
    }));
  }

  async saveShift(shift: MilkShiftConfig): Promise<MilkShiftConfig> {
    const shiftWithId: MilkShiftConfig = {
      ...shift,
      id: shift.id || `SHIFT_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      active: shift.active !== undefined ? shift.active : true,
      reminderMinutes: shift.reminderMinutes !== undefined ? shift.reminderMinutes : 30,
    };
    this.db.run(
      `INSERT OR REPLACE INTO milk_shifts (id, name, start_time, end_time, active, reminder_minutes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [shiftWithId.id, shiftWithId.name, shiftWithId.startTime, shiftWithId.endTime, shiftWithId.active ? 1 : 0, shiftWithId.reminderMinutes]
    );
    return shiftWithId;
  }

  async deleteShift(id: string): Promise<boolean> {
    this.db.run('DELETE FROM milk_shifts WHERE id = ?', [id]);
    return true;
  }

  async recordCorrection(_record: MilkCorrectionRecord): Promise<void> {
    // Waste table removed
  }

  async listCorrections(_date?: string, _shift?: string): Promise<MilkCorrectionRecord[]> {
    return [];
  }

  async deleteDailyTotal(date: string): Promise<void> {
    this.db.transaction(() => {
      this.db.run('DELETE FROM milk_individual_daily WHERE date = ?', [date]);
      this.db.run('DELETE FROM milk_individual_entries WHERE date = ?', [date]);
      this.db.run('DELETE FROM milk_total_entries WHERE date = ?', [date]);
      this.db.run('DELETE FROM milk_daily_totals WHERE date = ?', [date]);
      this.db.run('DELETE FROM daily_entry_audit WHERE date = ? AND module = ?', [date, 'MILK']);
      recordSyncDeletion(this.db, 'milkDailyTotal', date);
    });
  }

  async deleteIndividualDaily(date: string, animalId: string): Promise<void> {
    this.db.transaction(() => {
      this.db.run('DELETE FROM milk_individual_daily WHERE date = ? AND animal_id = ?', [date, animalId]);
      this.db.run('DELETE FROM milk_individual_entries WHERE date = ? AND animal_id = ?', [date, animalId]);
      recordSyncDeletion(this.db, 'milkIndividualDaily', `${date}__${animalId}`);
      const remaining = this.db.all<any>('SELECT * FROM milk_individual_daily WHERE date = ?', [date]);
      if (remaining.length === 0) {
        this.db.run('DELETE FROM milk_daily_totals WHERE date = ?', [date]);
        recordSyncDeletion(this.db, 'milkDailyTotal', date);
      } else {
        let morning = 0;
        let evening = 0;
        let other = 0;
        const map: Record<string, number> = {};
        for (const r of remaining) {
          morning += Number(r.morning_litres || 0);
          evening += Number(r.evening_litres || 0);
          other += Number(r.other_litres || 0);
          if (r.shift_breakdown) {
            try {
              const parsed = JSON.parse(r.shift_breakdown);
              for (const [k, v] of Object.entries(parsed)) {
                map[k] = Math.round(((map[k] || 0) + Number(v || 0)) * 100) / 100;
              }
            } catch {}
          }
        }
        const total = Math.round((morning + evening + other) * 100) / 100;
        this.db.run(
          `UPDATE milk_daily_totals
           SET total_litres = ?, morning_litres = ?, evening_litres = ?, other_litres = ?, shift_breakdown = ?, milking_cows = ?, updated_at = ?
           WHERE date = ?`,
          [total, morning, evening, other, Object.keys(map).length > 0 ? JSON.stringify(map) : null, remaining.length, new Date().toISOString(), date]
        );
      }
    });
  }

  async saveAllocation(a: MilkAllocation): Promise<MilkAllocation> {
    const id = a.id || `ALLOC_${a.date}`;
    const updatedAt = a.updatedAt || new Date().toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO milk_allocations (id, date, calf_litres, farm_use_litres, notes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, a.date, Number(a.calfLitres || 0), Number(a.farmUseLitres || 0), a.notes || null, updatedAt]
    );
    return { ...a, id, calfLitres: Number(a.calfLitres || 0), farmUseLitres: Number(a.farmUseLitres || 0), updatedAt };
  }

  async listAllocations(fromDate?: string, toDate?: string): Promise<MilkAllocation[]> {
    let sql = 'SELECT * FROM milk_allocations WHERE 1=1';
    const params: any[] = [];
    if (fromDate) {
      sql += ' AND date >= ?';
      params.push(fromDate);
    }
    if (toDate) {
      sql += ' AND date <= ?';
      params.push(toDate);
    }
    sql += ' ORDER BY date DESC';
    try {
      const rows = this.db.all<any>(sql, params);
      return rows.map(r => ({
        id: r.id,
        date: r.date,
        calfLitres: Number(r.calf_litres || 0),
        farmUseLitres: Number(r.farm_use_litres || 0),
        notes: r.notes || undefined,
        updatedAt: r.updated_at,
      }));
    } catch {
      return [];
    }
  }

  async deleteAllocation(date: string): Promise<void> {
    this.db.run('DELETE FROM milk_allocations WHERE date = ?', [date]);
    recordSyncDeletion(this.db, 'milkAllocation', date);
  }
}

export class SQLiteFeedRepository implements IFeedRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listTransactions(fromDate?: string, toDate?: string, group?: string): Promise<FeedTransaction[]> {
    let sql = 'SELECT * FROM feed_transactions WHERE 1=1';
    const params: any[] = [];
    if (fromDate) {
      sql += ' AND date >= ?';
      params.push(fromDate);
    }
    if (toDate) {
      sql += ' AND date <= ?';
      params.push(toDate);
    }
    if (group) {
      sql += ' AND group_name = ?';
      params.push(group);
    }
    sql += ' ORDER BY date DESC';
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      date: r.date,
      group: r.group_name,
      feedType: r.feed_type,
      maund: r.maund,
      kg: r.kg,
      pricePerKg: r.price_per_kg,
      totalCost: r.total_cost,
      supplier: r.supplier,
      notes: r.notes,
      cowCount: r.cow_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at || r.created_at,
    }));
  }

  async findTransactionById(id: string): Promise<FeedTransaction | null> {
    const r = this.db.get<any>('SELECT * FROM feed_transactions WHERE id = ?', [id]);
    if (!r) return null;
    return {
      id: r.id,
      date: r.date,
      group: r.group_name,
      feedType: r.feed_type,
      maund: r.maund,
      kg: r.kg,
      pricePerKg: r.price_per_kg,
      totalCost: r.total_cost,
      supplier: r.supplier,
      notes: r.notes,
      cowCount: r.cow_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at || r.created_at,
    } as any;
  }

  async createTransaction(tx: FeedTransaction): Promise<FeedTransaction> {
    const createdAt = tx.createdAt || `${tx.date}T08:00:00.000Z`;
    const updatedAt = (tx as any).updatedAt || new Date().toISOString();
    try {
      this.db.run(
        `INSERT OR REPLACE INTO feed_transactions (id, date, group_name, feed_type, maund, kg, price_per_kg, total_cost, supplier, notes, cow_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tx.id,
          tx.date,
          tx.group,
          tx.feedType,
          tx.maund,
          tx.kg,
          tx.pricePerKg,
          tx.totalCost,
          tx.supplier,
          tx.notes,
          tx.cowCount || 0,
          createdAt,
          updatedAt,
        ]
      );
    } catch {
      this.db.run(
        `INSERT OR REPLACE INTO feed_transactions (id, date, group_name, feed_type, maund, kg, price_per_kg, total_cost, supplier, notes, cow_count, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tx.id,
          tx.date,
          tx.group,
          tx.feedType,
          tx.maund,
          tx.kg,
          tx.pricePerKg,
          tx.totalCost,
          tx.supplier,
          tx.notes,
          tx.cowCount || 0,
          createdAt,
        ]
      );
    }
    return { ...tx, createdAt, updatedAt } as any;
  }

  async deleteTransaction(id: string): Promise<void> {
    this.db.run('DELETE FROM feed_transactions WHERE id = ?', [id]);
    try {
      this.db.run(
        `INSERT OR REPLACE INTO sync_deletions (id, entity_type, entity_id, deleted_at) VALUES (?, ?, ?, ?)`,
        [`DEL_FEED_${id}`, 'feedTransaction', id, new Date().toISOString()]
      );
    } catch {
      // ignore if sync_deletions not migrated
    }
  }
}

export class SQLiteInventoryRepository implements IInventoryRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listItems(): Promise<InventoryItem[]> {
    const rows = this.db.all('SELECT * FROM inventory_items ORDER BY name ASC');
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      category: r.category,
      currentStock: r.current_stock,
      unit: r.unit,
      minStockThreshold: r.min_stock_threshold,
      avgDailyConsumption: r.avg_daily_consumption,
      unitCost: r.unit_cost != null ? Number(r.unit_cost) : 0,
      totalValue: r.total_value != null ? Number(r.total_value) : Number((r.current_stock * (r.unit_cost || 0)).toFixed(2)),
      updatedAt: r.updated_at,
    }));
  }

  async findItemById(id: string): Promise<InventoryItem | null> {
    const r = this.db.get('SELECT * FROM inventory_items WHERE id = ?', [id]);
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      category: r.category,
      currentStock: r.current_stock,
      unit: r.unit,
      minStockThreshold: r.min_stock_threshold,
      avgDailyConsumption: r.avg_daily_consumption,
      unitCost: r.unit_cost != null ? Number(r.unit_cost) : 0,
      totalValue: r.total_value != null ? Number(r.total_value) : Number((r.current_stock * (r.unit_cost || 0)).toFixed(2)),
      updatedAt: r.updated_at,
    };
  }

  async findItemByName(name: string): Promise<InventoryItem | null> {
    const r = this.db.get('SELECT * FROM inventory_items WHERE lower(name) = lower(?)', [name]);
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      category: r.category,
      currentStock: r.current_stock,
      unit: r.unit,
      minStockThreshold: r.min_stock_threshold,
      avgDailyConsumption: r.avg_daily_consumption,
      unitCost: r.unit_cost != null ? Number(r.unit_cost) : 0,
      totalValue: r.total_value != null ? Number(r.total_value) : Number((r.current_stock * (r.unit_cost || 0)).toFixed(2)),
      updatedAt: r.updated_at,
    };
  }

  async saveItem(item: InventoryItem): Promise<InventoryItem> {
    const updatedAt = item.updatedAt || new Date().toISOString();
    const avgDailyConsumption = Number(item.avgDailyConsumption || 0);
    const currentStock = Number(item.currentStock != null ? item.currentStock : ((item as any).quantity ?? 0));
    const minStockThreshold = Number(item.minStockThreshold != null ? item.minStockThreshold : ((item as any).minThreshold ?? 0));
    const unitCost = Number(item.unitCost || 0);
    const totalValue = Number(item.totalValue != null ? item.totalValue : (currentStock * unitCost).toFixed(2));
    this.db.run(
      `INSERT OR REPLACE INTO inventory_items (
        id, name, category, current_stock, unit, min_stock_threshold, avg_daily_consumption, unit_cost, total_value, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        item.id,
        item.name,
        item.category,
        currentStock,
        item.unit,
        minStockThreshold,
        avgDailyConsumption,
        unitCost,
        totalValue,
        updatedAt,
      ]
    );
    return { ...item, updatedAt, avgDailyConsumption, currentStock, minStockThreshold, unitCost, totalValue };
  }

  async deleteItem(id: string): Promise<boolean> {
    this.db.run('DELETE FROM inventory_transactions WHERE item_id = ?', [id]);
    this.db.run('DELETE FROM inventory_items WHERE id = ?', [id]);
    return true;
  }

  async deleteCategory(category: string): Promise<boolean> {
    const items = this.db.all<{ id: string }>('SELECT id FROM inventory_items WHERE category = ?', [category]);
    for (const it of items) {
      this.db.run('DELETE FROM inventory_transactions WHERE item_id = ?', [it.id]);
    }
    this.db.run('DELETE FROM inventory_items WHERE category = ?', [category]);
    return true;
  }

  async recordTransaction(tx: InventoryTransaction): Promise<InventoryTransaction> {
    this.db.run(
      `INSERT INTO inventory_transactions (
        id, item_id, item_name, date, type, quantity, signed_quantity, unit, unit_cost, total_value, reference, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tx.id,
        tx.itemId,
        tx.itemName,
        tx.date,
        tx.type,
        tx.quantity,
        tx.signedQuantity,
        tx.unit,
        tx.unitCost,
        tx.totalValue,
        tx.reference,
        tx.notes,
        tx.createdAt,
      ]
    );
    return tx;
  }

  async listTransactions(itemId?: string, limit: number = 100): Promise<InventoryTransaction[]> {
    let sql = 'SELECT * FROM inventory_transactions WHERE 1=1';
    const params: any[] = [];
    if (itemId) {
      sql += ' AND item_id = ?';
      params.push(itemId);
    }
    sql += ' ORDER BY date DESC, created_at DESC LIMIT ?';
    params.push(limit);
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      itemId: r.item_id,
      itemName: r.item_name,
      date: r.date,
      type: r.type,
      quantity: r.quantity,
      signedQuantity: r.signed_quantity,
      unit: r.unit,
      unitCost: r.unit_cost,
      totalValue: r.total_value,
      reference: r.reference,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }
}

export class SQLiteHealthRepository implements IHealthRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listCases(filters?: { animalId?: string; status?: string; fromDate?: string; toDate?: string }): Promise<HealthCase[]> {
    let sql = 'SELECT * FROM health_cases WHERE 1=1';
    const params: any[] = [];
    if (filters?.animalId) {
      sql += ' AND animal_id = ?';
      params.push(filters.animalId);
    }
    if (filters?.status) {
      sql += ' AND status = ?';
      params.push(filters.status);
    }
    if (filters?.fromDate) {
      sql += ' AND date >= ?';
      params.push(filters.fromDate);
    }
    if (filters?.toDate) {
      sql += ' AND date <= ?';
      params.push(filters.toDate);
    }
    sql += ' ORDER BY date DESC';
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      animalId: r.animal_id,
      date: r.date,
      problem: r.problem,
      symptoms: r.symptoms,
      diagnosis: r.diagnosis,
      medicine: r.medicine,
      dose: r.dose,
      injection: r.injection,
      provider: r.provider,
      cost: r.cost,
      status: r.status,
      followUpDate: r.follow_up_date,
      recoveryDate: r.recovery_date,
      notes: r.notes,
      source: r.source,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async findCaseById(id: string): Promise<HealthCase | null> {
    const r = this.db.get('SELECT * FROM health_cases WHERE id = ?', [id]);
    if (!r) return null;
    return {
      id: r.id,
      animalId: r.animal_id,
      date: r.date,
      problem: r.problem,
      symptoms: r.symptoms,
      diagnosis: r.diagnosis,
      medicine: r.medicine,
      dose: r.dose,
      injection: r.injection,
      provider: r.provider,
      cost: r.cost,
      status: r.status,
      followUpDate: r.follow_up_date,
      recoveryDate: r.recovery_date,
      notes: r.notes,
      source: r.source,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  async createCase(c: HealthCase): Promise<HealthCase> {
    const id = c.id || `HEALTH_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const status = c.status || 'Open';
    const createdAt = c.createdAt || new Date().toISOString();
    const updatedAt = c.updatedAt || new Date().toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO health_cases (
        id, animal_id, date, problem, symptoms, diagnosis, medicine, dose, injection,
        provider, cost, status, follow_up_date, recovery_date, notes, source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        c.animalId,
        c.date,
        c.problem,
        c.symptoms,
        c.diagnosis,
        c.medicine,
        c.dose,
        c.injection,
        c.provider,
        c.cost,
        status,
        c.followUpDate,
        c.recoveryDate,
        c.notes,
        c.source,
        createdAt,
        updatedAt,
      ]
    );
    return { ...c, id, status, createdAt, updatedAt };
  }

  async updateCase(c: HealthCase): Promise<HealthCase> {
    this.db.run(
      `UPDATE health_cases SET
        problem = ?, symptoms = ?, diagnosis = ?, medicine = ?, dose = ?, injection = ?,
        provider = ?, cost = ?, status = ?, follow_up_date = ?, recovery_date = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        c.problem,
        c.symptoms,
        c.diagnosis,
        c.medicine,
        c.dose,
        c.injection,
        c.provider,
        c.cost,
        c.status,
        c.followUpDate,
        c.recoveryDate,
        c.notes,
        c.updatedAt,
        c.id,
      ]
    );
    return c;
  }

  async deleteCase(id: string): Promise<void> {
    this.db.transaction(() => {
      this.db.run('DELETE FROM health_cases WHERE id = ?', [id]);
      this.db.run('DELETE FROM farm_tasks WHERE linked_record_id = ?', [id]);
      recordSyncDeletion(this.db, 'healthCase', id);
    });
  }
}

export class SQLiteVaccinationRepository implements IVaccinationRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listRecords(filters?: { animalId?: string; status?: string; type?: string }): Promise<VaccinationRecord[]> {
    let sql = 'SELECT * FROM vaccination_records WHERE 1=1';
    const params: any[] = [];
    if (filters?.animalId) {
      sql += ' AND animal_id = ?';
      params.push(filters.animalId);
    }
    if (filters?.status) {
      sql += ' AND status = ?';
      params.push(filters.status);
    }
    if (filters?.type) {
      sql += ' AND vaccine_type = ?';
      params.push(filters.type);
    }
    sql += ' ORDER BY next_due_date ASC';
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      animalId: r.animal_id,
      vaccineType: r.vaccine_type,
      lastDate: r.last_date,
      nextDueDate: r.next_due_date,
      product: r.product,
      dose: r.dose,
      provider: r.provider,
      cost: r.cost,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }

  async createRecord(v: VaccinationRecord): Promise<VaccinationRecord> {
    const id = v.id || `VAC_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const status = v.status || 'Completed';
    const createdAt = v.createdAt || new Date().toISOString();
    const lastDate = v.lastDate || new Date().toISOString().slice(0, 10);
    const nextDueDate = v.nextDueDate || lastDate;
    this.db.run(
      `INSERT OR REPLACE INTO vaccination_records (
        id, animal_id, vaccine_type, last_date, next_due_date, product, dose, provider, cost, status, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        v.animalId,
        v.vaccineType,
        lastDate,
        nextDueDate,
        v.product,
        v.dose,
        v.provider,
        v.cost,
        status,
        v.notes,
        createdAt,
      ]
    );
    return { ...v, id, status, createdAt, lastDate, nextDueDate };
  }

  async updateRecord(v: VaccinationRecord): Promise<VaccinationRecord> {
    this.db.run(
      `UPDATE vaccination_records SET
        last_date = ?, next_due_date = ?, product = ?, dose = ?, provider = ?, cost = ?, status = ?, notes = ?
       WHERE id = ?`,
      [v.lastDate, v.nextDueDate, v.product, v.dose, v.provider, v.cost, v.status, v.notes, v.id]
    );
    return v;
  }

  async deleteRecord(id: string): Promise<void> {
    this.db.transaction(() => {
      this.db.run('DELETE FROM vaccination_records WHERE id = ?', [id]);
      this.db.run('DELETE FROM farm_tasks WHERE linked_record_id = ?', [id]);
      recordSyncDeletion(this.db, 'vaccination', id);
    });
  }
}

export class SQLiteBreedingRepository implements IBreedingRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listRecords(animalId?: string): Promise<BreedingRecord[]> {
    let sql = 'SELECT * FROM breeding_records WHERE 1=1';
    const params: any[] = [];
    if (animalId) {
      sql += ' AND animal_id = ?';
      params.push(animalId);
    }
    sql += ' ORDER BY date DESC';
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      animalId: r.animal_id,
      date: r.date,
      event: r.event,
      companyName: r.company_name,
      sireBreedOrId: r.sire_breed_or_id,
      inseminatorName: r.inseminator_name,
      expectedCalvingDate: r.expected_calving_date,
      recommendedDryOffDate: r.recommended_dry_off_date,
      expectedNextHeatDate: r.expected_next_heat_date,
      expectedCheckDate: r.expected_check_date,
      repeatCount: r.repeat_count != null ? Number(r.repeat_count) : 0,
      actualCalvingDate: r.actual_calving_date,
      followUpDate: r.follow_up_date,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }

  async createRecord(b: BreedingRecord): Promise<BreedingRecord> {
    const id = b.id || `BREED_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const status = b.status || (b.event === 'Insemination' ? 'Pending Check' : b.event === 'Pregnant' ? 'Confirmed Pregnant' : 'Completed');
    const createdAt = b.createdAt || new Date().toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO breeding_records (
        id, animal_id, date, event, company_name, sire_breed_or_id, inseminator_name,
        expected_calving_date, recommended_dry_off_date, expected_next_heat_date,
        expected_check_date, repeat_count, actual_calving_date, follow_up_date, status, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        b.animalId,
        b.date,
        b.event,
        b.companyName || null,
        b.sireBreedOrId,
        b.inseminatorName,
        b.expectedCalvingDate || (b as any).calvingDate || null,
        b.recommendedDryOffDate || null,
        b.expectedNextHeatDate || null,
        b.expectedCheckDate || null,
        b.repeatCount ?? 0,
        b.actualCalvingDate || null,
        b.followUpDate || null,
        status,
        b.notes || null,
        createdAt,
      ]
    );
    return { ...b, id, status, createdAt };
  }

  async updateRecord(b: BreedingRecord): Promise<BreedingRecord> {
    this.db.run(
      `UPDATE breeding_records SET
        date = ?, event = ?, company_name = ?, sire_breed_or_id = ?, inseminator_name = ?,
        expected_calving_date = ?, recommended_dry_off_date = ?, expected_next_heat_date = ?,
        expected_check_date = ?, repeat_count = ?, actual_calving_date = ?, follow_up_date = ?, status = ?, notes = ?
       WHERE id = ?`,
      [
        b.date,
        b.event,
        b.companyName || null,
        b.sireBreedOrId,
        b.inseminatorName,
        b.expectedCalvingDate,
        b.recommendedDryOffDate,
        b.expectedNextHeatDate,
        b.expectedCheckDate || null,
        b.repeatCount ?? 0,
        b.actualCalvingDate,
        b.followUpDate,
        b.status,
        b.notes,
        b.id,
      ]
    );
    return b;
  }

  async deleteRecord(id: string): Promise<void> {
    this.db.transaction(() => {
      this.db.run('DELETE FROM breeding_records WHERE id = ?', [id]);
      this.db.run('DELETE FROM farm_tasks WHERE linked_record_id = ?', [id]);
      recordSyncDeletion(this.db, 'breedingRecord', id);
    });
  }
}

export class SQLiteGrowthRepository implements IGrowthRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listByAnimal(animalId?: string): Promise<GrowthMeasurement[]> {
    const sql = animalId
      ? 'SELECT * FROM growth_measurements WHERE animal_id = ? ORDER BY date ASC'
      : 'SELECT * FROM growth_measurements ORDER BY date ASC';
    const params = animalId ? [animalId] : [];
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      animalId: r.animal_id,
      date: r.date,
      weightKg: r.weight_kg,
      ageDaysAtWeighing: r.age_days_at_weighing,
      averageDailyGain: r.average_daily_gain,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }

  async createMeasurement(g: GrowthMeasurement): Promise<GrowthMeasurement> {
    const id = g.id || `GROWTH_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const ageDays = Number(g.ageDaysAtWeighing || 0);
    const weight = Number(g.weightKg || 0);
    const createdAt = g.createdAt || new Date().toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO growth_measurements (id, animal_id, date, weight_kg, age_days_at_weighing, average_daily_gain, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, g.animalId, g.date, weight, ageDays, g.averageDailyGain || null, g.notes || null, createdAt]
    );
    return { ...g, id, ageDaysAtWeighing: ageDays, weightKg: weight, createdAt };
  }

  async updateMeasurement(g: GrowthMeasurement): Promise<GrowthMeasurement> {
    this.db.run(
      `UPDATE growth_measurements SET date = ?, weight_kg = ?, age_days_at_weighing = ?, average_daily_gain = ?, notes = ? WHERE id = ?`,
      [g.date, Number(g.weightKg || 0), Number(g.ageDaysAtWeighing || 0), g.averageDailyGain ?? null, g.notes ?? null, g.id]
    );
    return g;
  }

  async deleteMeasurement(id: string): Promise<void> {
    this.db.run('DELETE FROM growth_measurements WHERE id = ?', [id]);
    recordSyncDeletion(this.db, 'growthMeasurement', id);
  }
}

export class SQLiteCustomerRepository implements ICustomerRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listAll(): Promise<Customer[]> {
    const rows = this.db.all('SELECT * FROM customers ORDER BY name ASC');
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      company: r.company,
      phone: r.phone,
      address: r.address,
      defaultRatePerL: r.default_rate_per_l,
      paymentTermsDays: r.payment_terms_days,
      notes: r.notes,
      status: r.status,
      createdAt: r.created_at,
    }));
  }

  async findById(id: string): Promise<Customer | null> {
    const r = this.db.get('SELECT * FROM customers WHERE id = ?', [id]);
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      company: r.company,
      phone: r.phone,
      address: r.address,
      defaultRatePerL: r.default_rate_per_l,
      paymentTermsDays: r.payment_terms_days,
      notes: r.notes,
      status: r.status,
      createdAt: r.created_at,
    };
  }

  async save(c: Customer): Promise<Customer> {
    const id = c.id || `CUST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const status = c.status || 'Active';
    const defaultRate = Number(c.defaultRatePerL || 0);
    const paymentTerms = Number(c.paymentTermsDays || 0);
    const createdAt = c.createdAt || new Date().toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO customers (id, name, company, phone, address, default_rate_per_l, payment_terms_days, notes, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, c.name, c.company || null, c.phone || null, c.address || null, defaultRate, paymentTerms, c.notes || null, status, createdAt]
    );
    return { ...c, id, status, defaultRatePerL: defaultRate, paymentTermsDays: paymentTerms, createdAt };
  }
}

export class SQLiteDeliveryRepository implements IDeliveryRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listInvoices(filters?: { customerId?: string; fromDate?: string; toDate?: string; status?: string }): Promise<DeliveryInvoice[]> {
    let sql = 'SELECT * FROM delivery_invoices WHERE 1=1';
    const params: any[] = [];
    if (filters?.customerId) {
      sql += ' AND customer_id = ?';
      params.push(filters.customerId);
    }
    if (filters?.fromDate) {
      sql += ' AND date >= ?';
      params.push(filters.fromDate);
    }
    if (filters?.toDate) {
      sql += ' AND date <= ?';
      params.push(filters.toDate);
    }
    if (filters?.status) {
      sql += ' AND status = ?';
      params.push(filters.status);
    }
    sql += ' ORDER BY date DESC, time DESC';
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      invoiceNumber: r.invoice_number,
      customerId: r.customer_id,
      customerName: r.customer_name,
      receiverName: r.receiver_name,
      date: r.date,
      time: r.time,
      litres: r.litres,
      fatPercent: r.fat_percent,
      snfPercent: r.snf_percent,
      ratePerL: r.rate_per_l,
      totalAmount: r.total_amount,
      paymentTerms: r.payment_terms,
      dueDate: r.due_date,
      paidAmount: r.paid_amount,
      remainingBalance: r.remaining_balance,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async findById(id: string): Promise<DeliveryInvoice | null> {
    const r = this.db.get('SELECT * FROM delivery_invoices WHERE id = ?', [id]);
    if (!r) return null;
    return {
      id: r.id,
      invoiceNumber: r.invoice_number,
      customerId: r.customer_id,
      customerName: r.customer_name,
      receiverName: r.receiver_name,
      date: r.date,
      time: r.time,
      litres: r.litres,
      fatPercent: r.fat_percent,
      snfPercent: r.snf_percent,
      ratePerL: r.rate_per_l,
      totalAmount: r.total_amount,
      paymentTerms: r.payment_terms,
      dueDate: r.due_date,
      paidAmount: r.paid_amount,
      remainingBalance: r.remaining_balance,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  async saveInvoice(inv: DeliveryInvoice): Promise<DeliveryInvoice> {
    const createdAt = inv.createdAt || `${inv.date}T${inv.time || '09:00'}:00.000Z`;
    const updatedAt = inv.updatedAt || createdAt;
    this.db.run(
      `INSERT OR REPLACE INTO delivery_invoices (
        id, invoice_number, customer_id, customer_name, receiver_name, date, time, litres,
        fat_percent, snf_percent, rate_per_l, total_amount, payment_terms, due_date,
        paid_amount, remaining_balance, status, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        inv.id,
        inv.invoiceNumber,
        inv.customerId,
        inv.customerName,
        inv.receiverName,
        inv.date,
        inv.time,
        inv.litres,
        inv.fatPercent,
        inv.snfPercent,
        inv.ratePerL,
        inv.totalAmount,
        inv.paymentTerms,
        inv.dueDate,
        inv.paidAmount,
        inv.remainingBalance,
        inv.status,
        inv.notes,
        createdAt,
        updatedAt,
      ]
    );
    return { ...inv, createdAt, updatedAt };
  }

  async deleteInvoice(id: string): Promise<void> {
    this.db.transaction(() => {
      this.db.run('DELETE FROM payments WHERE invoice_id = ?', [id]);
      this.db.run('DELETE FROM delivery_invoices WHERE id = ?', [id]);
      this.db.run('DELETE FROM farm_tasks WHERE linked_record_id = ?', [id]);
      recordSyncDeletion(this.db, 'invoice', id);
    });
  }
}

export class SQLitePaymentRepository implements IPaymentRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listByInvoice(invoiceId: string): Promise<PaymentRecord[]> {
    const rows = this.db.all('SELECT * FROM payments WHERE invoice_id = ? ORDER BY date DESC', [invoiceId]);
    return rows.map(r => ({
      id: r.id,
      invoiceId: r.invoice_id,
      customerId: r.customer_id,
      date: r.date,
      amount: r.amount,
      method: r.method,
      reference: r.reference,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }

  async listByCustomer(customerId: string): Promise<PaymentRecord[]> {
    const rows = this.db.all('SELECT * FROM payments WHERE customer_id = ? ORDER BY date DESC', [customerId]);
    return rows.map(r => ({
      id: r.id,
      invoiceId: r.invoice_id,
      customerId: r.customer_id,
      date: r.date,
      amount: r.amount,
      method: r.method,
      reference: r.reference,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }

  async listAll(fromDate?: string, toDate?: string): Promise<PaymentRecord[]> {
    let sql = 'SELECT * FROM payments WHERE 1=1';
    const params: any[] = [];
    if (fromDate) {
      sql += ' AND date >= ?';
      params.push(fromDate);
    }
    if (toDate) {
      sql += ' AND date <= ?';
      params.push(toDate);
    }
    sql += ' ORDER BY date DESC';
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      invoiceId: r.invoice_id,
      customerId: r.customer_id,
      date: r.date,
      amount: r.amount,
      method: r.method,
      reference: r.reference,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }

  async createPayment(p: PaymentRecord): Promise<PaymentRecord> {
    this.db.run(
      'INSERT OR REPLACE INTO payments (id, invoice_id, customer_id, date, amount, method, reference, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [p.id, p.invoiceId, p.customerId, p.date, p.amount, p.method, p.reference, p.notes, p.createdAt]
    );
    return p;
  }
}

export class SQLiteWorkerRepository implements IWorkerRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listWorkers(): Promise<Worker[]> {
    const rows = this.db.all('SELECT * FROM workers ORDER BY name ASC');
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      role: r.role,
      joiningDate: r.joining_date,
      monthlySalary: r.monthly_salary,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }

  async findWorkerById(id: string): Promise<Worker | null> {
    const r = this.db.get('SELECT * FROM workers WHERE id = ?', [id]);
    if (!r) return null;
    return {
      id: r.id,
      name: r.name,
      phone: r.phone,
      role: r.role,
      joiningDate: r.joining_date,
      monthlySalary: r.monthly_salary,
      status: r.status,
      notes: r.notes,
      createdAt: r.created_at,
    };
  }

  async saveWorker(w: Worker): Promise<Worker> {
    const joiningDate = w.joiningDate || (w as any).hireDate || new Date().toISOString().slice(0, 10);
    const monthlySalary = w.monthlySalary != null ? w.monthlySalary : ((w as any).salary || 0);
    const createdAt = w.createdAt || new Date().toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO workers (id, name, phone, role, joining_date, monthly_salary, status, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [w.id, w.name, w.phone, w.role, joiningDate, monthlySalary, w.status, w.notes || null, createdAt]
    );
    return w;
  }

  async listTransactions(workerId?: string): Promise<WorkerTransaction[]> {
    let sql = 'SELECT * FROM worker_transactions WHERE 1=1';
    const params: any[] = [];
    if (workerId) {
      sql += ' AND worker_id = ?';
      params.push(workerId);
    }
    sql += ' ORDER BY date DESC, created_at DESC';
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      workerId: r.worker_id,
      workerName: r.worker_name,
      date: r.date,
      type: r.type,
      amount: r.amount,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }

  async createTransaction(tx: WorkerTransaction): Promise<WorkerTransaction> {
    const workerName = tx.workerName || '';
    const createdAt = tx.createdAt || new Date().toISOString();
    this.db.run(
      'INSERT OR REPLACE INTO worker_transactions (id, worker_id, worker_name, date, type, amount, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [tx.id, tx.workerId, workerName, tx.date, tx.type, tx.amount, tx.notes || null, createdAt]
    );
    return tx;
  }

  async deleteWorker(id: string): Promise<void> {
    this.db.transaction(() => {
      this.db.run('DELETE FROM worker_transactions WHERE worker_id = ?', [id]);
      this.db.run('DELETE FROM workers WHERE id = ?', [id]);
    });
  }
}

export class SQLiteExpenseRepository implements IExpenseRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listExpenses(filters?: { category?: string; fromDate?: string; toDate?: string }): Promise<ExpenseRecord[]> {
    let sql = 'SELECT * FROM expenses WHERE 1=1';
    const params: any[] = [];
    if (filters?.category) {
      sql += ' AND category = ?';
      params.push(filters.category);
    }
    if (filters?.fromDate) {
      sql += ' AND date >= ?';
      params.push(filters.fromDate);
    }
    if (filters?.toDate) {
      sql += ' AND date <= ?';
      params.push(filters.toDate);
    }
    sql += ' ORDER BY date DESC';
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      date: r.date,
      category: r.category,
      amount: r.amount,
      vendor: r.vendor,
      paymentMethod: r.payment_method,
      reference: r.reference,
      notes: r.notes,
      attachmentId: r.attachment_id,
      createdAt: r.created_at,
      updatedAt: r.updated_at || r.created_at,
    }));
  }

  async findExpenseById(id: string): Promise<ExpenseRecord | null> {
    const r = this.db.get<any>('SELECT * FROM expenses WHERE id = ?', [id]);
    if (!r) return null;
    return {
      id: r.id,
      date: r.date,
      category: r.category,
      amount: r.amount,
      vendor: r.vendor,
      paymentMethod: r.payment_method,
      reference: r.reference,
      notes: r.notes,
      attachmentId: r.attachment_id,
      createdAt: r.created_at,
      updatedAt: r.updated_at || r.created_at,
    } as any;
  }

  async createExpense(e: ExpenseRecord): Promise<ExpenseRecord> {
    const createdAt = e.createdAt || `${e.date}T10:00:00.000Z`;
    const updatedAt = (e as any).updatedAt || new Date().toISOString();
    const vendor = e.vendor || (e as any).paidTo || 'General Supplier';
    const paymentMethod = e.paymentMethod || (e as any).method || 'Cash';
    try {
      this.db.run(
        `INSERT OR REPLACE INTO expenses (id, date, category, amount, vendor, payment_method, reference, notes, attachment_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [e.id, e.date, e.category, e.amount, vendor, paymentMethod, e.reference || null, e.notes || null, e.attachmentId || null, createdAt, updatedAt]
      );
    } catch {
      this.db.run(
        `INSERT OR REPLACE INTO expenses (id, date, category, amount, vendor, payment_method, reference, notes, attachment_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [e.id, e.date, e.category, e.amount, vendor, paymentMethod, e.reference || null, e.notes || null, e.attachmentId || null, createdAt]
      );
    }
    return { ...e, vendor, paymentMethod, createdAt, updatedAt } as any;
  }

  async updateExpense(e: ExpenseRecord): Promise<ExpenseRecord> {
    const updatedAt = new Date().toISOString();
    try {
      this.db.run(
        `UPDATE expenses SET date = ?, category = ?, amount = ?, vendor = ?, payment_method = ?, reference = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
        [e.date, e.category, e.amount, e.vendor, e.paymentMethod, e.reference, e.notes, updatedAt, e.id]
      );
    } catch {
      this.db.run(
        `UPDATE expenses SET date = ?, category = ?, amount = ?, vendor = ?, payment_method = ?, reference = ?, notes = ?
         WHERE id = ?`,
        [e.date, e.category, e.amount, e.vendor, e.paymentMethod, e.reference, e.notes, e.id]
      );
    }
    return { ...e, updatedAt } as any;
  }

  async deleteExpense(id: string): Promise<void> {
    this.db.run('DELETE FROM expenses WHERE id = ?', [id]);
    try {
      this.db.run(
        `INSERT OR REPLACE INTO sync_deletions (id, entity_type, entity_id, deleted_at) VALUES (?, ?, ?, ?)`,
        [`DEL_EXP_${id}`, 'expense', id, new Date().toISOString()]
      );
    } catch {
      // ignore if sync_deletions not migrated
    }
  }
}

export class SQLiteReminderRepository implements IReminderRepository {
  constructor(private db: IDatabaseAdapter) {}

  async listTasks(status?: string): Promise<FarmTaskReminder[]> {
    let sql = 'SELECT * FROM farm_tasks WHERE 1=1';
    const params: any[] = [];
    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }
    sql += ' ORDER BY due_date ASC, due_time ASC';
    const rows = this.db.all(sql, params);
    return rows.map(r => ({
      id: r.id,
      title: r.title,
      sourceModule: r.source_module,
      dueDate: r.due_date,
      dueTime: r.due_time,
      status: r.status,
      linkedRecordId: r.linked_record_id,
      autoKey: r.auto_key,
      notes: r.notes,
      completedAt: r.completed_at,
      createdAt: r.created_at,
    }));
  }

  async findTaskByAutoKey(autoKey: string): Promise<FarmTaskReminder | null> {
    const r = this.db.get('SELECT * FROM farm_tasks WHERE auto_key = ?', [autoKey]);
    if (!r) return null;
    return {
      id: r.id,
      title: r.title,
      sourceModule: r.source_module,
      dueDate: r.due_date,
      dueTime: r.due_time,
      status: r.status,
      linkedRecordId: r.linked_record_id,
      autoKey: r.auto_key,
      notes: r.notes,
      completedAt: r.completed_at,
      createdAt: r.created_at,
    };
  }

  async saveTask(t: FarmTaskReminder): Promise<FarmTaskReminder> {
    this.db.run(
      `INSERT OR REPLACE INTO farm_tasks (
        id, title, source_module, due_date, due_time, status, linked_record_id, auto_key, notes, completed_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        t.id,
        t.title,
        t.sourceModule,
        t.dueDate,
        t.dueTime,
        t.status,
        t.linkedRecordId,
        t.autoKey,
        t.notes,
        t.completedAt,
        t.createdAt,
      ]
    );
    return t;
  }

  async completeTask(id: string): Promise<void> {
    const now = new Date().toISOString();
    this.db.run('UPDATE farm_tasks SET status = ?, completed_at = ? WHERE id = ?', ['Completed', now, id]);
  }

  async deleteTask(id: string): Promise<void> {
    this.db.run('DELETE FROM farm_tasks WHERE id = ?', [id]);
  }
}

export class SQLiteSettingsRepository implements ISettingsRepository {
  constructor(private db: IDatabaseAdapter) {}

  async getSettings(): Promise<FarmSettings> {
    const r = this.db.get('SELECT * FROM farm_settings LIMIT 1');
    if (!r) {
      throw new Error('Farm settings not initialized');
    }
    let formulas: Record<string, any> = {};
    if (r.milk_formulas_json) {
      try {
        formulas = JSON.parse(r.milk_formulas_json) || {};
      } catch {
        formulas = {};
      }
    }
    return {
      id: r.id,
      farmName: r.farm_name,
      farmAddress: r.farm_address,
      phone: r.phone,
      email: r.email,
      logoUrl: r.logo_url,
      currency: r.currency,
      dateFormat: r.date_format,
      timeFormat: r.time_format,
      weightUnit: r.weight_unit,
      milkUnit: r.milk_unit,
      feedUnit: r.feed_unit,
      timezone: r.timezone,
      defaultPaymentTermsDays: r.default_payment_terms_days,
      defaultMilkShifts: JSON.parse(r.default_milk_shifts || '[]'),
      reminderMinutes: r.reminder_minutes,
      lowStockHorizonDays: r.low_stock_horizon_days,
      snfLrDivisor: formulas.snfLrDivisor ?? 4,
      snfFatMultiplier: formulas.snfFatMultiplier ?? 0.21,
      snfConstant: formulas.snfConstant ?? 0.36,
      milkPriceFormulaType: formulas.milkPriceFormulaType ?? 'base_only',
      milkPriceBaseRate: formulas.milkPriceBaseRate ?? 150,
      milkPriceFatMultiplier: formulas.milkPriceFatMultiplier ?? 0,
      milkPriceSnfMultiplier: formulas.milkPriceSnfMultiplier ?? 0,
      milkPriceTsRate: formulas.milkPriceTsRate ?? 0,
      milkPriceCustomExpression: formulas.milkPriceCustomExpression ?? '{base_rate} * {liters}',
      updatedAt: r.updated_at,
    };
  }

  async saveSettings(s: FarmSettings): Promise<FarmSettings> {
    const formulasJson = JSON.stringify({
      snfLrDivisor: s.snfLrDivisor ?? 4,
      snfFatMultiplier: s.snfFatMultiplier ?? 0.21,
      snfConstant: s.snfConstant ?? 0.36,
      milkPriceFormulaType: s.milkPriceFormulaType ?? 'base_only',
      milkPriceBaseRate: s.milkPriceBaseRate ?? 150,
      milkPriceFatMultiplier: s.milkPriceFatMultiplier ?? 0,
      milkPriceSnfMultiplier: s.milkPriceSnfMultiplier ?? 0,
      milkPriceTsRate: s.milkPriceTsRate ?? 0,
      milkPriceCustomExpression: s.milkPriceCustomExpression ?? '{base_rate} * {liters}',
    });
    this.db.run(
      `INSERT OR REPLACE INTO farm_settings (
        id, farm_name, farm_address, phone, email, logo_url, currency, date_format, time_format,
        weight_unit, milk_unit, feed_unit, timezone, default_payment_terms_days,
        default_milk_shifts, reminder_minutes, low_stock_horizon_days, milk_formulas_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        s.id || 'default',
        s.farmName || 'BA Dairy Farm',
        s.farmAddress || 'Main Farm Complex',
        s.phone || '',
        s.email || '',
        s.logoUrl || null,
        s.currency || 'PKR',
        s.dateFormat || 'YYYY-MM-DD',
        s.timeFormat || '24h',
        s.weightUnit || 'KG',
        s.milkUnit || 'Litre',
        s.feedUnit || 'Mann',
        s.timezone || 'Asia/Karachi',
        s.defaultPaymentTermsDays ?? 0,
        JSON.stringify(s.defaultMilkShifts || ['Morning', 'Evening']),
        s.reminderMinutes ?? 15,
        s.lowStockHorizonDays ?? 7,
        formulasJson,
        s.updatedAt || new Date().toISOString(),
      ]
    );
    return s;
  }

  async getGroups(): Promise<string[]> {
    const rows = this.db.all('SELECT name FROM groups_list ORDER BY name ASC');
    return rows.map(r => r.name);
  }

  async saveGroups(groups: string[]): Promise<void> {
    for (const g of groups) {
      this.db.run('INSERT OR IGNORE INTO groups_list (name) VALUES (?)', [g]);
    }
  }
}

export class SQLiteAuditRepository implements IAuditRepository {
  constructor(private db: IDatabaseAdapter) {
    void this.db;
  }

  async log(_audit: AuditLog): Promise<void> {
    // Waste table removed
  }

  async listLogs(_limit: number = 100): Promise<AuditLog[]> {
    return [];
  }
}

export class SQLiteAttachmentRepository implements IAttachmentRepository {
  constructor(private db: IDatabaseAdapter) {}

  async saveMetadata(m: AttachmentMetadata): Promise<AttachmentMetadata> {
    this.db.run(
      `INSERT OR REPLACE INTO attachment_metadata (
        id, entity_type, entity_id, file_name, mime_type, size_bytes, local_path, checksum, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [m.id, m.entityType, m.entityId, m.fileName, m.mimeType, m.sizeBytes, m.localPath, m.checksum, m.createdAt]
    );
    return m;
  }

  async getMetadata(entityType: string, entityId: string): Promise<AttachmentMetadata[]> {
    const rows = this.db.all(
      'SELECT * FROM attachment_metadata WHERE entity_type = ? AND entity_id = ? ORDER BY created_at DESC',
      [entityType, entityId]
    );
    return rows.map(r => ({
      id: r.id,
      entityType: r.entity_type,
      entityId: r.entity_id,
      fileName: r.file_name,
      mimeType: r.mime_type,
      sizeBytes: r.size_bytes,
      localPath: r.local_path,
      checksum: r.checksum,
      createdAt: r.created_at,
    }));
  }

  async deleteMetadata(id: string): Promise<void> {
    this.db.run('DELETE FROM attachment_metadata WHERE id = ?', [id]);
  }
}
