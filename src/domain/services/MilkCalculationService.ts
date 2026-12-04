import {
  MilkTotalEntry,
  MilkIndividualEntry,
  MilkDailyTotal,
  MilkIndividualDaily,
  DailyEntryAudit,
} from '../types.ts';
import {
  IMilkRepository,
  IAnimalRepository,
  IHealthRepository,
  IReminderRepository,
  IAuditRepository,
} from '../repositories.ts';
import { calculateMilkWeighted, addDays } from '../calculations.ts';

function weightedAvg(
  existingVal: number | undefined,
  existingVol: number,
  newVal: number | undefined,
  newVol: number
): number | undefined {
  if (newVal == null && existingVal == null) return undefined;
  if (existingVal == null) return newVal;
  if (newVal == null) return existingVal;
  const totalVol = existingVol + newVol;
  if (totalVol <= 0) return newVal;
  return Math.round(((existingVal * existingVol + newVal * newVol) / totalVol) * 100) / 100;
}

function classifyShift(shift: string): 'morning' | 'evening' | 'other' {
  const s = (shift || '').trim().toLowerCase();
  if (s === 'morning') return 'morning';
  if (s === 'evening') return 'evening';
  return 'other';
}

function mergeBreakdown(
  existing: Record<string, number> | undefined,
  prevMorning: number,
  prevEvening: number,
  prevOther: number,
  shiftName: string,
  addedLitres: number
): Record<string, number> {
  const map: Record<string, number> = { ...(existing || {}) };
  if (!existing) {
    if (prevMorning > 0) map['Morning'] = prevMorning;
    if (prevEvening > 0) map['Evening'] = prevEvening;
    if (prevOther > 0) map['Other'] = prevOther;
  }
  const key = (shiftName || 'Other').trim();
  map[key] = Math.round(((map[key] || 0) + addedLitres) * 100) / 100;
  return map;
}

export class MilkCalculationService {
  constructor(
    private milkRepo: IMilkRepository,
    private animalRepo: IAnimalRepository,
    private healthRepo: IHealthRepository,
    private reminderRepo: IReminderRepository,
    private auditRepo: IAuditRepository
  ) {}

  async getDailyTotals(fromDate?: string, toDate?: string): Promise<MilkDailyTotal[]> {
    return this.milkRepo.listDailyTotals(fromDate, toDate);
  }

  async getIndividualDaily(date?: string, animalId?: string): Promise<MilkIndividualDaily[]> {
    return this.milkRepo.listIndividualDaily(date, animalId);
  }

  async getDailyAudit(date?: string, module?: string): Promise<DailyEntryAudit[]> {
    return this.milkRepo.listDailyAudit(date, module);
  }

  async saveTotalMilk(
    entry: Omit<MilkTotalEntry, 'id' | 'createdAt' | 'updatedAt' | 'mode'>,
    user: string = 'Operator'
  ): Promise<MilkDailyTotal> {
    const now = new Date().toISOString();
    const addedLitres = Number(entry.totalLitres || 0);
    if (addedLitres <= 0) {
      throw new Error('Milk litres must be greater than 0.');
    }

    const newFat = entry.fatPercent != null ? Number(entry.fatPercent) : undefined;
    const newLr = entry.lr != null ? Number(entry.lr) : undefined;
    const newSnf = entry.snfPercent != null ? Number(entry.snfPercent) : undefined;
    const newRate = entry.calculatedRate != null ? Number(entry.calculatedRate) : undefined;
    const newAmount = entry.calculatedAmount != null ? Number(entry.calculatedAmount) : undefined;
    const bucket = classifyShift(entry.shift);

    const existing = await this.milkRepo.findDailyTotal(entry.date);

    // Active milking cows ONLY — strictly exclude Dry, Calves, Heifers, Males
    const activeFemales = await this.animalRepo.listAll({ sex: 'Female', status: 'Active' });
    const milkingCows = activeFemales.filter(a =>
      a.milkStatus === 'Milking' &&          // must be explicitly Milking (excludes Dry / Not Milking)
      a.stage === 'Adult'                    // exclude Calf / Heifer stages
    );

    const prevTotal = existing ? existing.totalLitres : 0;
    const updatedDaily: MilkDailyTotal = {
      date: entry.date,
      totalLitres: Math.round((prevTotal + addedLitres) * 100) / 100,
      morningLitres:
        Math.round(((existing?.morningLitres || 0) + (bucket === 'morning' ? addedLitres : 0)) * 100) / 100,
      eveningLitres:
        Math.round(((existing?.eveningLitres || 0) + (bucket === 'evening' ? addedLitres : 0)) * 100) / 100,
      otherLitres:
        Math.round(((existing?.otherLitres || 0) + (bucket === 'other' ? addedLitres : 0)) * 100) / 100,
      shiftBreakdown: mergeBreakdown(
        existing?.shiftBreakdown,
        existing?.morningLitres || 0,
        existing?.eveningLitres || 0,
        existing?.otherLitres || 0,
        entry.shift,
        addedLitres
      ),
      avgFatPercent: weightedAvg(existing?.avgFatPercent, prevTotal, newFat, addedLitres),
      avgLr: weightedAvg(existing?.avgLr, prevTotal, newLr, addedLitres),
      avgSnfPercent: weightedAvg(existing?.avgSnfPercent, prevTotal, newSnf, addedLitres),
      calculatedRate: weightedAvg(existing?.calculatedRate, prevTotal, newRate, addedLitres),
      calculatedAmount:
        newAmount != null || existing?.calculatedAmount != null
          ? Math.round(((existing?.calculatedAmount || 0) + (newAmount || 0)) * 100) / 100
          : undefined,
      milkingCows: milkingCows.length || existing?.milkingCows || 0,
      mode: existing?.mode === 'individual' ? 'individual' : 'total',
      notes: entry.notes
        ? existing?.notes
          ? `${existing.notes}; ${entry.shift}: ${entry.notes}`
          : `${entry.shift}: ${entry.notes}`
        : existing?.notes,
      updatedAt: now,
    };

    const saved = await this.milkRepo.upsertDailyTotal(updatedDaily);

    // Auto-distribute newly added litres across active milking cows & accumulate into daily per-cow rows
    try {
      if (milkingCows.length > 0 && addedLitres > 0) {
        const existingIndList = await this.milkRepo.listIndividualDaily(entry.date);
        const existingIndMap = new Map(existingIndList.map(r => [r.animalId, r]));

        const cowWeights: { animalId: string; avgLitres: number }[] = [];
        for (const cow of milkingCows) {
          try {
            const hist = await this.milkRepo.listAnimalDailyHistory(cow.id, 7);
            const totalHistL = hist.reduce((sum, h) => sum + (h.totalLitres || 0), 0);
            const avgL = hist.length > 0 ? totalHistL / hist.length : 10;
            cowWeights.push({ animalId: cow.id, avgLitres: Math.max(1, avgL) });
          } catch {
            cowWeights.push({ animalId: cow.id, avgLitres: 10 });
          }
        }

        const sumWeights = cowWeights.reduce((s, w) => s + w.avgLitres, 0);
        const upserts: MilkIndividualDaily[] = cowWeights.map(w => {
          const share = sumWeights > 0 ? w.avgLitres / sumWeights : 1 / milkingCows.length;
          const cowAdded = Math.round(addedLitres * share * 10) / 10;
          const prevCow = existingIndMap.get(w.animalId);
          const prevCowTotal = prevCow ? prevCow.totalLitres : 0;

          return {
            date: entry.date,
            animalId: w.animalId,
            totalLitres: Math.round((prevCowTotal + cowAdded) * 100) / 100,
            morningLitres:
              Math.round(((prevCow?.morningLitres || 0) + (bucket === 'morning' ? cowAdded : 0)) * 100) / 100,
            eveningLitres:
              Math.round(((prevCow?.eveningLitres || 0) + (bucket === 'evening' ? cowAdded : 0)) * 100) / 100,
            otherLitres:
              Math.round(((prevCow?.otherLitres || 0) + (bucket === 'other' ? cowAdded : 0)) * 100) / 100,
            shiftBreakdown: mergeBreakdown(
              prevCow?.shiftBreakdown,
              prevCow?.morningLitres || 0,
              prevCow?.eveningLitres || 0,
              prevCow?.otherLitres || 0,
              entry.shift,
              cowAdded
            ),
            avgFatPercent: weightedAvg(prevCow?.avgFatPercent, prevCowTotal, newFat, cowAdded),
            avgSnfPercent: weightedAvg(prevCow?.avgSnfPercent, prevCowTotal, newSnf, cowAdded),
            reason: prevCow?.reason || 'Normal',
            notes: `Accumulated ${entry.shift} (${cowAdded} L)`,
            updatedAt: now,
          };
        });

        await this.milkRepo.upsertIndividualDailyBatch(entry.date, upserts);
      }
    } catch (distErr) {
      console.warn('Milk auto-distribution error:', distErr);
    }

    // Minimal background audit log for accidental double-entry revert
    await this.milkRepo.logDailyAudit({
      id: `DAUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      date: entry.date,
      module: 'MILK',
      shiftLabel: entry.shift,
      addedValue: addedLitres,
      unit: 'L',
      enteredBy: user,
      enteredAt: now,
    });

    // Mark daily milk task as completed
    const taskKey = `DAILY_MILK_${entry.date}_${entry.shift}`;
    const task = await this.reminderRepo.findTaskByAutoKey(taskKey);
    if (task) {
      await this.reminderRepo.completeTask(task.id);
    }

    return saved;
  }

  async saveIndividualShift(params: {
    date: string;
    shift: string;
    entries: Array<{
      animalId: string;
      litres: number;
      fatPercent?: number;
      lr?: number;
      snfPercent?: number;
      calculatedRate?: number;
      calculatedAmount?: number;
      reason: MilkIndividualEntry['reason'];
      notes?: string;
    }>;
    fatPercent?: number;
    lr?: number;
    snfPercent?: number;
    calculatedRate?: number;
    calculatedAmount?: number;
    user?: string;
  }) {
    const user = params.user || 'Operator';
    const now = new Date().toISOString();
    const bucket = classifyShift(params.shift);

    const activeFemales = await this.animalRepo.listAll({ sex: 'Female', status: 'Active' });
    // Individual grid: only Adult Milking cows — strictly exclude Dry, Calf, Heifer, Not Milking
    const requiredCows = activeFemales.filter(a =>
      a.milkStatus === 'Milking' &&
      a.stage === 'Adult'
    );
    const accountedIds = new Set(params.entries.map(e => e.animalId));
    const missingCows = requiredCows.filter(a => !accountedIds.has(a.id));

    if (missingCows.length > 0) {
      throw new Error(
        `Cannot complete entry: ${missingCows.length} milking cows are still unaccounted for (${missingCows
          .slice(0, 5)
          .map(c => c.id)
          .join(', ')}${missingCows.length > 5 ? '...' : ''}). Every milking cow must have litres or a designated reason.`
      );
    }

    const metrics = calculateMilkWeighted(params.entries, requiredCows.length);

    // Fetch existing daily individual records to accumulate onto
    const existingIndList = await this.milkRepo.listIndividualDaily(params.date);
    const existingIndMap = new Map(existingIndList.map(r => [r.animalId, r]));

    const indRecords: MilkIndividualDaily[] = params.entries.map(e => {
      const cowAdded = Number(e.litres || 0);
      const cowFat = e.fatPercent != null ? Number(e.fatPercent) : undefined;
      const cowSnf = e.snfPercent != null ? Number(e.snfPercent) : undefined;
      const prev = existingIndMap.get(e.animalId);
      const prevTotal = prev ? prev.totalLitres : 0;

      return {
        date: params.date,
        animalId: e.animalId,
        totalLitres: Math.round((prevTotal + cowAdded) * 100) / 100,
        morningLitres:
          Math.round(((prev?.morningLitres || 0) + (bucket === 'morning' ? cowAdded : 0)) * 100) / 100,
        eveningLitres:
          Math.round(((prev?.eveningLitres || 0) + (bucket === 'evening' ? cowAdded : 0)) * 100) / 100,
        otherLitres:
          Math.round(((prev?.otherLitres || 0) + (bucket === 'other' ? cowAdded : 0)) * 100) / 100,
        shiftBreakdown: mergeBreakdown(
          prev?.shiftBreakdown,
          prev?.morningLitres || 0,
          prev?.eveningLitres || 0,
          prev?.otherLitres || 0,
          params.shift,
          cowAdded
        ),
        avgFatPercent: weightedAvg(prev?.avgFatPercent, prevTotal, cowFat, cowAdded),
        avgSnfPercent: weightedAvg(prev?.avgSnfPercent, prevTotal, cowSnf, cowAdded),
        reason: e.reason,
        notes: e.notes || prev?.notes,
        updatedAt: now,
      };
    });

    await this.milkRepo.upsertIndividualDailyBatch(params.date, indRecords);

    // Accumulate onto milk_daily_totals
    const existingTotal = await this.milkRepo.findDailyTotal(params.date);
    const prevTotal = existingTotal ? existingTotal.totalLitres : 0;
    const addedLitres = metrics.totalLitres;

    const totalRecord: MilkDailyTotal = {
      date: params.date,
      totalLitres: Math.round((prevTotal + addedLitres) * 100) / 100,
      morningLitres:
        Math.round(((existingTotal?.morningLitres || 0) + (bucket === 'morning' ? addedLitres : 0)) * 100) / 100,
      eveningLitres:
        Math.round(((existingTotal?.eveningLitres || 0) + (bucket === 'evening' ? addedLitres : 0)) * 100) / 100,
      otherLitres:
        Math.round(((existingTotal?.otherLitres || 0) + (bucket === 'other' ? addedLitres : 0)) * 100) / 100,
      shiftBreakdown: mergeBreakdown(
        existingTotal?.shiftBreakdown,
        existingTotal?.morningLitres || 0,
        existingTotal?.eveningLitres || 0,
        existingTotal?.otherLitres || 0,
        params.shift,
        addedLitres
      ),
      avgFatPercent: weightedAvg(
        existingTotal?.avgFatPercent,
        prevTotal,
        params.fatPercent ?? metrics.weightedFat ?? undefined,
        addedLitres
      ),
      avgLr: weightedAvg(
        existingTotal?.avgLr,
        prevTotal,
        params.lr,
        addedLitres
      ),
      avgSnfPercent: weightedAvg(
        existingTotal?.avgSnfPercent,
        prevTotal,
        params.snfPercent ?? metrics.weightedSnf ?? undefined,
        addedLitres
      ),
      calculatedRate: weightedAvg(
        existingTotal?.calculatedRate,
        prevTotal,
        params.calculatedRate,
        addedLitres
      ),
      calculatedAmount:
        params.calculatedAmount != null || existingTotal?.calculatedAmount != null
          ? Math.round(((existingTotal?.calculatedAmount || 0) + (params.calculatedAmount || 0)) * 100) / 100
          : undefined,
      milkingCows: requiredCows.length,
      mode: 'individual',
      notes: `Individual grid (${params.shift}): ${params.entries.length} cows (${metrics.sickCount} sick)`,
      updatedAt: now,
    };

    const savedTotal = await this.milkRepo.upsertDailyTotal(totalRecord);

    // Automate sick cow health cases without duplicate spamming
    for (const e of params.entries) {
      if (e.reason === 'Sick') {
        const existingCases = await this.healthRepo.listCases({
          animalId: e.animalId,
          fromDate: params.date,
          toDate: params.date,
        });

        const alreadyReported = existingCases.some(c => c.source === 'MILK_ENTRY');
        if (!alreadyReported) {
          const followUpDate = addDays(params.date, 1);
          await this.healthRepo.createCase({
            id: `HEALTH_AUTO_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            animalId: e.animalId,
            date: params.date,
            problem: e.notes || 'Reported sick during milk collection',
            symptoms: 'Identified during milking',
            status: 'Open',
            followUpDate,
            source: 'MILK_ENTRY',
            notes: `Auto-generated from ${params.shift} milk entry on ${params.date}`,
            createdAt: now,
            updatedAt: now,
          });

          await this.reminderRepo.saveTask({
            id: `TASK_HEALTH_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            title: `Health follow-up: Sick Cow ${e.animalId}`,
            sourceModule: 'health',
            dueDate: followUpDate,
            dueTime: '09:00',
            status: 'Due',
            linkedRecordId: e.animalId,
            createdAt: now,
          });
        }
      }
    }

    await this.milkRepo.logDailyAudit({
      id: `DAUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      date: params.date,
      module: 'MILK',
      shiftLabel: params.shift,
      addedValue: addedLitres,
      unit: 'L',
      enteredBy: user,
      enteredAt: now,
    });

    void this.auditRepo;
    return { total: savedTotal, metrics };
  }

  async revertDailyEntry(auditId: string): Promise<MilkDailyTotal | null> {
    const logs = await this.milkRepo.listDailyAudit(undefined, 'MILK');
    const target = logs.find(l => l.id === auditId);
    if (!target) {
      throw new Error('Audit entry not found.');
    }

    const daily = await this.milkRepo.findDailyTotal(target.date);
    if (!daily) return null;

    const bucket = classifyShift(target.shiftLabel || '');
    const sub = Number(target.addedValue || 0);

    const updated: MilkDailyTotal = {
      ...daily,
      totalLitres: Math.max(0, Math.round((daily.totalLitres - sub) * 100) / 100),
      morningLitres:
        bucket === 'morning' ? Math.max(0, Math.round((daily.morningLitres - sub) * 100) / 100) : daily.morningLitres,
      eveningLitres:
        bucket === 'evening' ? Math.max(0, Math.round((daily.eveningLitres - sub) * 100) / 100) : daily.eveningLitres,
      otherLitres:
        bucket === 'other' ? Math.max(0, Math.round((daily.otherLitres - sub) * 100) / 100) : daily.otherLitres,
      updatedAt: new Date().toISOString(),
    };

    return this.milkRepo.upsertDailyTotal(updated);
  }

  async unlockShift(_date: string, _shift: string, _reason: string, _user: string = 'Supervisor') {
    return null;
  }
}
