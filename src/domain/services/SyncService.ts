import { IDatabaseAdapter } from '../../infrastructure/platform/interfaces.ts';
import { AuditBackupService } from './AuditBackupService.ts';
import { IReminderRepository } from '../repositories.ts';

export type SyncPriorityMode = 'laptop_wins' | 'mobile_wins' | 'latest_wins';

export interface SyncConflictRecord {
  id: string;
  entityType: string;
  entityId: string;
  fieldSummary: string;
  localValue: any;
  remoteValue: any;
  winner: 'local' | 'remote';
  status: 'pending' | 'resolved';
  reminderId?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface SyncLogRecord {
  id: string;
  peerName: string;
  peerUrl: string;
  direction: string;
  pushedCount: number;
  pulledCount: number;
  conflictsCount: number;
  checksum: string;
  status: string;
  errorMessage?: string;
  createdAt: string;
}

/** Deterministic FNV-1a hash for payload & record verification (browser + Node safe). */
export function hashSyncObject(obj: any): string {
  const str = typeof obj === 'string' ? obj : JSON.stringify(obj ?? {});
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function stripTimestamps(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  const copy: Record<string, any> = {};
  for (const k of Object.keys(obj).sort()) {
    if (k === 'updatedAt' || k === 'createdAt') continue;
    copy[k] = obj[k];
  }
  return copy;
}

export class SyncService {
  private exchangeLock: Promise<any> | null = null;

  constructor(
    private db: IDatabaseAdapter,
    private backupService: AuditBackupService,
    private reminderRepo: IReminderRepository
  ) {}

  getMeta(key: string): string | null {
    try {
      const row = this.db.get<{ value: string }>('SELECT value FROM sync_meta WHERE key = ?', [key]);
      return row?.value ?? null;
    } catch {
      return null;
    }
  }

  setMeta(key: string, value: string): void {
    this.db.run('INSERT OR REPLACE INTO sync_meta (key, value) VALUES (?, ?)', [key, String(value)]);
  }

  ensureIdentity() {
    const hwId =
      typeof window !== 'undefined'
        ? ((window as any).AndroidPrint?.getDeviceId?.() || (() => { try { return localStorage.getItem('ba_device_id'); } catch { return ''; } })())
        : '';
    let deviceId = hwId || this.getMeta('device_id');
    if (!deviceId) {
      deviceId = `DEV_${Date.now().toString(36).toUpperCase()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    }
    if (this.getMeta('device_id') !== deviceId) {
      this.setMeta('device_id', deviceId);
    }
    if (typeof window !== 'undefined') {
      try { localStorage.setItem('ba_device_id', deviceId); } catch {}
    }

    const hwName = typeof window !== 'undefined' ? String((window as any).AndroidPrint?.getDeviceName?.() || '') : '';
    let deviceName = this.getMeta('device_name');
    if (!deviceName || (hwName && deviceName === 'Mobile Device')) {
      const resolvedName = hwName || (typeof window === 'undefined' ? 'Farm Laptop (Hub)' : 'Mobile Device');
      deviceName = resolvedName;
      this.setMeta('device_name', resolvedName);
    }
    let syncPin = this.getMeta('sync_pin');
    if (!syncPin) {
      syncPin = String(Math.floor(100000 + Math.random() * 900000));
      this.setMeta('sync_pin', syncPin);
    }
    const priorityMode = (this.getMeta('priority_mode') as SyncPriorityMode) || 'laptop_wins';
    const peerUrl = this.getMeta('peer_url') || '';
    const remoteUrl = this.getMeta('remote_url') || '';
    const lastSyncAt = this.getMeta('last_sync_at') || '';
    return { deviceId, deviceName, syncPin, priorityMode, peerUrl, remoteUrl, lastSyncAt };
  }

  updateConfig(cfg: { deviceName?: string; syncPin?: string; priorityMode?: SyncPriorityMode; peerUrl?: string; remoteUrl?: string }) {
    this.ensureIdentity();
    if (cfg.deviceName !== undefined) this.setMeta('device_name', cfg.deviceName.trim() || 'Farm Device');
    if (cfg.syncPin !== undefined && cfg.syncPin.trim()) this.setMeta('sync_pin', cfg.syncPin.trim());
    if (cfg.priorityMode) this.setMeta('priority_mode', cfg.priorityMode);
    if (cfg.peerUrl !== undefined) this.setMeta('peer_url', cfg.peerUrl.trim());
    if (cfg.remoteUrl !== undefined) this.setMeta('remote_url', cfg.remoteUrl.trim());
    return this.ensureIdentity();
  }

  listConflicts(status?: 'pending' | 'resolved'): SyncConflictRecord[] {
    let sql = 'SELECT * FROM sync_conflicts';
    const params: any[] = [];
    if (status) {
      sql += ' WHERE status = ?';
      params.push(status);
    }
    sql += ' ORDER BY created_at DESC LIMIT 100';
    const rows = this.db.all<any>(sql, params);
    return rows.map(r => ({
      id: r.id,
      entityType: r.entity_type,
      entityId: r.entity_id,
      fieldSummary: r.field_summary,
      localValue: JSON.parse(r.local_value_json),
      remoteValue: JSON.parse(r.remote_value_json),
      winner: r.winner,
      status: r.status,
      reminderId: r.reminder_id ?? undefined,
      createdAt: r.created_at,
      resolvedAt: r.resolved_at ?? undefined,
    }));
  }

  listLogs(limit = 20): SyncLogRecord[] {
    const rows = this.db.all<any>('SELECT * FROM sync_logs ORDER BY created_at DESC LIMIT ?', [limit]);
    return rows.map(r => ({
      id: r.id,
      peerName: r.peer_name,
      peerUrl: r.peer_url,
      direction: r.direction,
      pushedCount: r.pushed_count,
      pulledCount: r.pulled_count,
      conflictsCount: r.conflicts_count,
      checksum: r.checksum,
      status: r.status,
      errorMessage: r.error_message ?? undefined,
      createdAt: r.created_at,
    }));
  }

  private ensureSyncDevicesTable() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sync_devices (
        device_id TEXT PRIMARY KEY,
        custom_name TEXT NOT NULL,
        reported_name TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        priority INTEGER NOT NULL DEFAULT 3,
        requested_at TEXT NOT NULL,
        approved_at TEXT
      );
    `);
    try {
      this.db.exec('ALTER TABLE sync_devices ADD COLUMN priority INTEGER NOT NULL DEFAULT 3;');
    } catch {
      // Column already exists
    }
  }

  listDevices(): Array<{
    deviceId: string;
    customName: string;
    reportedName: string;
    status: 'pending' | 'approved' | 'rejected';
    priority: number;
    requestedAt: string;
    approvedAt?: string;
  }> {
    this.ensureSyncDevicesTable();
    const rows = this.db.all<any>('SELECT * FROM sync_devices ORDER BY priority ASC, requested_at DESC');
    return rows.map(r => ({
      deviceId: r.device_id,
      customName: r.custom_name,
      reportedName: r.reported_name || r.custom_name,
      status: r.status,
      priority: Number(r.priority ?? 3),
      requestedAt: r.requested_at,
      approvedAt: r.approved_at ?? undefined,
    }));
  }

  requestPair(params: { deviceId: string; deviceName?: string; pin: string }) {
    const identity = this.ensureIdentity();
    if (identity.syncPin && params.pin !== identity.syncPin) {
      throw new Error('Invalid Pairing PIN. Please check the PIN shown on the Laptop.');
    }
    this.ensureSyncDevicesTable();
    const existing = this.db.get<any>('SELECT * FROM sync_devices WHERE device_id = ?', [params.deviceId]);
    if (existing) {
      return {
        deviceId: existing.device_id,
        customName: existing.custom_name,
        status: existing.status,
        priority: Number(existing.priority ?? 3),
      };
    }
    const now = new Date().toISOString();
    const name = (params.deviceName || 'Mobile Device').trim();
    this.db.run(
      `INSERT INTO sync_devices (device_id, custom_name, reported_name, status, priority, requested_at)
       VALUES (?, ?, ?, 'pending', 3, ?)`,
      [params.deviceId, name, name, now]
    );
    return { deviceId: params.deviceId, customName: name, status: 'pending', priority: 3 };
  }

  approveDevice(deviceId: string, customName?: string, priority?: number) {
    this.ensureSyncDevicesTable();
    const existing = this.db.get<any>('SELECT * FROM sync_devices WHERE device_id = ?', [deviceId]);
    if (!existing) throw new Error('Device request not found.');
    const finalName = (customName || existing.custom_name || 'Paired Device').trim();
    const finalPriority = Math.min(5, Math.max(1, Number(priority ?? existing.priority ?? 3)));
    const now = new Date().toISOString();
    this.db.run(
      `UPDATE sync_devices SET status = 'approved', custom_name = ?, priority = ?, approved_at = ? WHERE device_id = ?`,
      [finalName, finalPriority, now, deviceId]
    );
    return { deviceId, customName: finalName, priority: finalPriority, status: 'approved' };
  }

  rejectDevice(deviceId: string) {
    this.ensureSyncDevicesTable();
    this.db.run(`UPDATE sync_devices SET status = 'rejected' WHERE device_id = ?`, [deviceId]);
    return { deviceId, status: 'rejected' };
  }

  deleteDevice(deviceId: string) {
    this.ensureSyncDevicesTable();
    this.db.run(`DELETE FROM sync_devices WHERE device_id = ?`, [deviceId]);
    return { deviceId, deleted: true };
  }

  clearAllConflicts() {
    this.db.run(`DELETE FROM sync_conflicts`);
    this.db.run(`DELETE FROM farm_tasks WHERE auto_key LIKE 'SYNC_CONFLICT_%'`);
    return { cleared: true };
  }

  /**
   * Executes an atomic two-way merge on the Hub (Laptop) side:
   * - Validates PIN & backup schema
   * - Compares key-indexed entities (animals, milkDailyTotals, breedingRecords, healthCases, settings)
   * - Applies priorityMode on conflicts & logs conflicts + creates Reminders
   * - Returns merged authoritativeBackup + checksum + conflict list
   */
  async exchange(params: {
    pin: string;
    deviceId?: string;
    peerName?: string;
    peerUrl?: string;
    payload: any;
    since?: string;
  }) {
    const prev = this.exchangeLock || Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>(res => {
      release = res;
    });
    this.exchangeLock = prev.then(() => next).catch(() => next);
    try {
      await prev;
      return await this.runExchangeInternal(params);
    } finally {
      release();
    }
  }

  private async runExchangeInternal(params: {
    pin: string;
    deviceId?: string;
    peerName?: string;
    peerUrl?: string;
    payload: any;
    since?: string;
  }) {
    const identity = this.ensureIdentity();
    if (identity.syncPin && params.pin !== identity.syncPin) {
      throw new Error('Invalid Pairing PIN. Please check the PIN shown on the Laptop.');
    }

    // Require explicit Admin approval on Laptop before allowing sync
    let assignedPeerName = params.peerName || 'Mobile Device';
    let assignedDevicePriority = 3;
    if (params.deviceId) {
      const pairState = this.requestPair({
        deviceId: params.deviceId,
        deviceName: params.peerName,
        pin: params.pin,
      });
      if (pairState.status !== 'approved') {
        throw new Error(
          pairState.status === 'rejected'
            ? 'Connection request was rejected by Laptop admin.'
            : 'Device approval pending: Please accept this request on the Laptop (Settings → Sync & Devices).'
        );
      }
      assignedPeerName = pairState.customName || assignedPeerName;
      assignedDevicePriority = Number(pairState.priority ?? 3);
    }

    const validation = this.backupService.validateBackupFile(params.payload);
    if (!validation.isValid) {
      throw new Error(`Invalid sync payload: ${validation.errors.join('; ')}`);
    }

    const localBackup = await this.backupService.generateFullBackup();
    const remoteData = params.payload.data || {};
    const localData = localBackup.data || ({} as any);

    const priorityMode = identity.priorityMode;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const since = params.since ? String(params.since) : '';
    const isIncremental = Boolean(since);

    let pulledCount = 0;
    let pushedCount = 0;
    const detectedConflicts: SyncConflictRecord[] = [];
    const pulledByKey: Record<string, any[]> = {};

    const mergeArrayByKey = async (
      entityType: string,
      localArr: any[],
      remoteArr: any[],
      keyFn: (item: any) => string,
      summaryFn: (item: any) => string,
      outKey?: string
    ): Promise<any[]> => {
      const localMap = new Map<string, any>();
      for (const item of localArr || []) {
        const k = keyFn(item);
        if (k) localMap.set(k, item);
      }
      const remoteMap = new Map<string, any>();
      for (const item of remoteArr || []) {
        const k = keyFn(item);
        if (k) remoteMap.set(k, item);
      }

      const merged: any[] = [];
      const pulledItems: any[] = [];
      const allKeys = new Set([...localMap.keys(), ...remoteMap.keys()]);

      for (const k of allKeys) {
        const l = localMap.get(k);
        const r = remoteMap.get(k);
        if (l && !r) {
          merged.push(l);
          const lTime = String(l.updatedAt || l.createdAt || '');
          if (!isIncremental || lTime > since) pushedCount++;
        } else if (!l && r) {
          merged.push(r);
          pulledItems.push(r);
          pulledCount++;
        } else if (l && r) {
          const lHash = hashSyncObject(stripTimestamps(l));
          const rHash = hashSyncObject(stripTimestamps(r));
          if (lHash === rHash) {
            merged.push(l);
          } else {
            const lMs = Date.parse(String(l.updatedAt || l.createdAt || '')) || 0;
            const rMs = Date.parse(String(r.updatedAt || r.createdAt || '')) || 0;

            if (rMs > lMs) {
              // Latest write wins (Mobile edited more recently) — zero conflict
              merged.push(r);
              pulledItems.push(r);
              pulledCount++;
              continue;
            }
            if (lMs > rMs) {
              // Latest write wins (Laptop edited more recently) — zero conflict
              merged.push(l);
              pushedCount++;
              continue;
            }

            // Same exact timestamp (or both missing timestamps) -> resolve by device priority & log conflict
            let winner: 'local' | 'remote' = 'local';
            if (assignedDevicePriority <= 1 || priorityMode === 'mobile_wins') {
              winner = 'remote';
            } else {
              winner = 'local';
            }

            const chosen = winner === 'local' ? l : r;
            merged.push(chosen);
            if (winner === 'remote') {
              pulledItems.push(r);
              pulledCount++;
            } else {
              pushedCount++;
            }

            const conflictId = `CONF_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            const reminderId = `REM_SYNC_${conflictId}`;
            const summary = summaryFn(l);
            const conflict: SyncConflictRecord = {
              id: conflictId,
              entityType,
              entityId: k,
              fieldSummary: summary,
              localValue: l,
              remoteValue: r,
              winner,
              status: 'pending',
              reminderId,
              createdAt: now,
            };
            detectedConflicts.push(conflict);
          }
        }
      }
      if (outKey) pulledByKey[outKey] = pulledItems;
      return merged;
    };

    const mergedData: any = {
      ...localData,
      animals: await mergeArrayByKey(
        'animal',
        localData.animals,
        remoteData.animals,
        a => a.id,
        a => `Cow ${a.cowNumber || a.tag1 || a.id}${a.name ? ` (${a.name})` : ''}`
      ),
      milkDailyTotals: await mergeArrayByKey(
        'milk_daily',
        localData.milkDailyTotals,
        remoteData.milkDailyTotals,
        m => m.date,
        m => `Daily Milk (${m.date})`
      ),
      milkIndividualDaily: await mergeArrayByKey(
        'milk_individual_daily',
        localData.milkIndividualDaily,
        remoteData.milkIndividualDaily,
        m => `${m.date}__${m.animalId}`,
        m => `Cow ${m.animalId} Milk (${m.date})`
      ),
      milkAllocations: await mergeArrayByKey(
        'milk_allocation',
        localData.milkAllocations || [],
        remoteData.milkAllocations || [],
        a => a.date,
        a => `Milk Allocation (${a.date})`
      ),
      breedingRecords: await mergeArrayByKey(
        'breeding',
        localData.breedingRecords,
        remoteData.breedingRecords,
        b => b.id,
        b => `Breeding ${b.animalId} (${b.event || b.date})`
      ),
      healthCases: await mergeArrayByKey(
        'health',
        localData.healthCases,
        remoteData.healthCases,
        h => h.id,
        h => `Health ${h.animalId} (${h.diagnosis || h.date})`
      ),
      vaccinations: await mergeArrayByKey(
        'vaccination',
        localData.vaccinations,
        remoteData.vaccinations,
        v => v.id,
        v => `Vaccine ${v.animalId}`
      ),
      feedTransactions: await mergeArrayByKey(
        'feed',
        localData.feedTransactions,
        remoteData.feedTransactions,
        f => f.id,
        f => `Feed ${f.date}`
      ),
      inventoryItems: await mergeArrayByKey(
        'inventory',
        localData.inventoryItems,
        remoteData.inventoryItems,
        i => i.id,
        i => `Inventory ${i.name || i.id}`
      ),
      customers: await mergeArrayByKey(
        'customer',
        localData.customers,
        remoteData.customers,
        c => c.id,
        c => `Customer ${c.name || c.id}`
      ),
      invoices: await mergeArrayByKey(
        'invoice',
        localData.invoices,
        remoteData.invoices,
        i => i.id,
        i => `Invoice ${i.id}`
      ),
      payments: await mergeArrayByKey(
        'payment',
        localData.payments,
        remoteData.payments,
        p => p.id,
        p => `Payment ${p.id}`
      ),
      workers: await mergeArrayByKey(
        'worker',
        localData.workers,
        remoteData.workers,
        w => w.id,
        w => `Worker ${w.name || w.id}`
      ),
      expenses: await mergeArrayByKey(
        'expense',
        localData.expenses,
        remoteData.expenses,
        e => e.id,
        e => `Expense ${e.category} (${e.date})`
      ),
      inventoryTransactions: await mergeArrayByKey(
        'inventory_tx',
        localData.inventoryTransactions || [],
        remoteData.inventoryTransactions || [],
        t => t.id,
        t => `Inventory Tx ${t.id}`
      ),
      growthMeasurements: await mergeArrayByKey(
        'growth',
        localData.growthMeasurements || [],
        remoteData.growthMeasurements || [],
        g => g.id,
        g => `Growth ${g.animalId}`
      ),
      workerTransactions: await mergeArrayByKey(
        'worker_tx',
        localData.workerTransactions || [],
        remoteData.workerTransactions || [],
        w => w.id,
        w => `Worker Tx ${w.id}`
      ),
      reminders: await mergeArrayByKey(
        'reminder',
        localData.reminders || [],
        remoteData.reminders || [],
        r => r.id,
        r => `Task ${r.title || r.id}`
      ),
      milkTotals: await mergeArrayByKey(
        'milk_total',
        localData.milkTotals || [],
        remoteData.milkTotals || [],
        m => m.id,
        m => `Milk Total ${m.date}`
      ),
      milkIndividuals: await mergeArrayByKey(
        'milk_individual',
        localData.milkIndividuals || [],
        remoteData.milkIndividuals || [],
        m => m.id,
        m => `Milk Ind ${m.animalId}`
      ),
      groups: Array.from(new Set([...(localData.groups || []), ...(remoteData.groups || [])])),
    };

    const mergedPayload = {
      formatVersion: '1.0' as const,
      schemaVersion: 10,
      exportedAt: now,
      appVersion: '1.0.0',
      data: mergedData,
    };

    // Build delta payload for incremental sync (2-minute overlap protects against mobile/laptop clock skew)
    const sinceMs = since ? Date.parse(since) : NaN;
    const effectiveSince = !isNaN(sinceMs) ? new Date(sinceMs - 120_000).toISOString() : since;
    const isAfterSince = (item: any) => !effectiveSince || String(item?.updatedAt || item?.createdAt || '') > effectiveSince;
    let localDeletions: any[] = [];
    try {
      localDeletions = this.db.all(
        'SELECT entity_type AS entityType, entity_id AS entityId, deleted_at AS deletedAt FROM sync_deletions WHERE deleted_at > ?',
        [effectiveSince || '']
      );
    } catch {}
    const remoteDeletions = Array.isArray(remoteData.deletions) ? remoteData.deletions : [];
    const mergedDeletionsMap = new Map<string, any>();
    for (const d of [...localDeletions, ...remoteDeletions]) {
      mergedDeletionsMap.set(`${d.entityType}:${d.entityId}`, d);
    }
    const mergedDeletions = Array.from(mergedDeletionsMap.values());

    // Purge deleted entities from mergedData so tombstones are never resurrected
    if (mergedDeletions.length > 0) {
      const delSet = new Set(mergedDeletions.map((d: any) => `${d.entityType}:${d.entityId}`));
      mergedData.animals = (mergedData.animals || []).filter((a: any) => !delSet.has(`animal:${a.id}`));
      mergedData.milkDailyTotals = (mergedData.milkDailyTotals || []).filter((m: any) => !delSet.has(`milkDailyTotal:${m.date}`));
      mergedData.milkIndividualDaily = (mergedData.milkIndividualDaily || []).filter(
        (m: any) => !delSet.has(`milkIndividualDaily:${m.date}__${m.animalId}`)
      );
      mergedData.milkAllocations = (mergedData.milkAllocations || []).filter((a: any) => !delSet.has(`milkAllocation:${a.date}`));
      mergedData.breedingRecords = (mergedData.breedingRecords || []).filter((b: any) => !delSet.has(`breedingRecord:${b.id}`));
      mergedData.healthCases = (mergedData.healthCases || []).filter((h: any) => !delSet.has(`healthCase:${h.id}`));
      mergedData.vaccinations = (mergedData.vaccinations || []).filter((v: any) => !delSet.has(`vaccination:${v.id}`));
      mergedData.growthMeasurements = (mergedData.growthMeasurements || []).filter((g: any) => !delSet.has(`growthMeasurement:${g.id}`));
      mergedData.invoices = (mergedData.invoices || []).filter((i: any) => !delSet.has(`invoice:${i.id}`));
      mergedData.feedTransactions = (mergedData.feedTransactions || []).filter((f: any) => !delSet.has(`feedTransaction:${f.id}`));
      mergedData.expenses = (mergedData.expenses || []).filter((e: any) => !delSet.has(`expense:${e.id}`));
      mergedData.reminders = (mergedData.reminders || []).filter((r: any) => !delSet.has(`reminder:${r.id}`));
    }

    const responsePayload = isIncremental
      ? {
          formatVersion: '1.0' as const,
          schemaVersion: 10,
          exportedAt: now,
          appVersion: '1.0.0',
          data: {
            animals: (mergedData.animals || []).filter(isAfterSince),
            groups: mergedData.groups || [],
            shifts: mergedData.shifts || [],
            milkDailyTotals: (mergedData.milkDailyTotals || []).filter(isAfterSince),
            milkIndividualDaily: (mergedData.milkIndividualDaily || []).filter(isAfterSince),
            milkAllocations: (mergedData.milkAllocations || []).filter(isAfterSince),
            milkTotals: (mergedData.milkTotals || []).filter(isAfterSince),
            milkIndividuals: (mergedData.milkIndividuals || []).filter(isAfterSince),
            feedTransactions: (mergedData.feedTransactions || []).filter(isAfterSince),
            inventoryItems: (mergedData.inventoryItems || []).filter(isAfterSince),
            inventoryTransactions: (mergedData.inventoryTransactions || []).filter(isAfterSince),
            healthCases: (mergedData.healthCases || []).filter(isAfterSince),
            vaccinations: (mergedData.vaccinations || []).filter(isAfterSince),
            breedingRecords: (mergedData.breedingRecords || []).filter(isAfterSince),
            growthMeasurements: (mergedData.growthMeasurements || []).filter(isAfterSince),
            customers: (mergedData.customers || []).filter(isAfterSince),
            invoices: (mergedData.invoices || []).filter(isAfterSince),
            payments: (mergedData.payments || []).filter(isAfterSince),
            workers: (mergedData.workers || []).filter(isAfterSince),
            workerTransactions: (mergedData.workerTransactions || []).filter(isAfterSince),
            expenses: (mergedData.expenses || []).filter(isAfterSince),
            reminders: (mergedData.reminders || []).filter(isAfterSince),
            settings: mergedData.settings,
            deletions: mergedDeletions,
          },
        }
      : {
          ...mergedPayload,
          data: {
            ...mergedPayload.data,
            deletions: mergedDeletions,
          },
        };

    // Apply merged state atomically on Hub (on incremental sync, only apply changed records!)
    await this.backupService.restoreFromBackup(
      isIncremental
        ? {
            ...responsePayload,
            data: {
              ...responsePayload.data,
              animals: (remoteData.animals || []).filter((r: any) =>
                mergedData.animals.some((m: any) => m.id === r.id && m.updatedAt === r.updatedAt)
              ),
            },
          }
        : mergedPayload,
      { mode: 'merge' }
    );

    // Record conflicts & create Reminders for human review
    for (const c of detectedConflicts) {
      this.db.run(
        `INSERT INTO sync_conflicts
           (id, entity_type, entity_id, field_summary, local_value_json, remote_value_json, winner, status, reminder_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        [
          c.id,
          c.entityType,
          c.entityId,
          c.fieldSummary,
          JSON.stringify(c.localValue),
          JSON.stringify(c.remoteValue),
          c.winner,
          c.reminderId ?? null,
          c.createdAt,
        ]
      );

      if (c.reminderId) {
        await this.reminderRepo.saveTask({
          id: c.reminderId,
          title: `⚠️ Sync Conflict: ${c.fieldSummary}`,
          sourceModule: 'tasks',
          dueDate: today,
          dueTime: now.slice(11, 16),
          status: 'Due',
          linkedRecordId: c.id,
          autoKey: `SYNC_CONFLICT_${c.id}`,
          notes: `Kept ${c.winner === 'local' ? 'Laptop' : 'Mobile'} version automatically (${priorityMode}). Review in Settings → Sync & Devices.`,
          createdAt: now,
        });
      }
    }

    const checksum = hashSyncObject(responsePayload.data);
    this.setMeta('last_sync_at', now);
    this.db.run(
      `INSERT INTO sync_logs
         (id, peer_name, peer_url, direction, pushed_count, pulled_count, conflicts_count, checksum, status, created_at)
       VALUES (?, ?, ?, 'two-way', ?, ?, ?, ?, 'SUCCESS', ?)`,
      [
        `SLOG_${Date.now().toString(36)}`,
        assignedPeerName,
        params.peerUrl || 'LAN',
        pushedCount,
        pulledCount,
        detectedConflicts.length,
        checksum,
        now,
      ]
    );

    return {
      success: true,
      isIncremental,
      syncCursor: now,
      summary: {
        pushedCount,
        pulledCount,
        conflictsCount: detectedConflicts.length,
        checksum,
        syncedAt: now,
      },
      conflicts: detectedConflicts,
      authoritativeBackup: responsePayload,
    };
  }

  async resolveConflict(conflictId: string, choice: 'keep_local' | 'keep_remote') {
    const row = this.db.get<any>('SELECT * FROM sync_conflicts WHERE id = ?', [conflictId]);
    if (!row) throw new Error('Conflict record not found.');

    const chosen = JSON.parse(choice === 'keep_local' ? row.local_value_json : row.remote_value_json);
    const current = await this.backupService.generateFullBackup();
    const d: any = current.data;

    const mapKey: Record<string, { arrKey: string; match: (x: any) => boolean }> = {
      animal: { arrKey: 'animals', match: x => x.id === row.entity_id },
      milk_daily: { arrKey: 'milkDailyTotals', match: x => x.date === row.entity_id },
      milk_individual_daily: {
        arrKey: 'milkIndividualDaily',
        match: x => `${x.date}__${x.animalId}` === row.entity_id,
      },
      breeding: { arrKey: 'breedingRecords', match: x => x.id === row.entity_id },
      health: { arrKey: 'healthCases', match: x => x.id === row.entity_id },
      vaccination: { arrKey: 'vaccinations', match: x => x.id === row.entity_id },
      feed: { arrKey: 'feedTransactions', match: x => x.id === row.entity_id },
      inventory: { arrKey: 'inventoryItems', match: x => x.id === row.entity_id },
      customer: { arrKey: 'customers', match: x => x.id === row.entity_id },
      invoice: { arrKey: 'invoices', match: x => x.id === row.entity_id },
      payment: { arrKey: 'payments', match: x => x.id === row.entity_id },
      worker: { arrKey: 'workers', match: x => x.id === row.entity_id },
      expense: { arrKey: 'expenses', match: x => x.id === row.entity_id },
    };

    const target = mapKey[row.entity_type];
    if (target && Array.isArray(d[target.arrKey])) {
      d[target.arrKey] = [chosen, ...d[target.arrKey].filter((x: any) => !target.match(x))];
      await this.backupService.restoreFromBackup(current, { mode: 'merge' });
    }

    const now = new Date().toISOString();
    this.db.run("UPDATE sync_conflicts SET status = 'resolved', resolved_at = ? WHERE id = ?", [now, conflictId]);
    if (row.reminder_id) {
      await this.reminderRepo.completeTask(row.reminder_id).catch(() => {});
    }
    return { success: true, conflictId, choice };
  }
}
