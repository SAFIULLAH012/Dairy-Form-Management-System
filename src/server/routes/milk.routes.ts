import { Router, Request, Response } from 'express';
import { AppContainer } from '../container.ts';

export function createMilkRoutes(container: AppContainer): Router {
  const router = Router();
  const { milk: milkRepo } = container.repos;
  const { milk: milkService } = container.services;

  router.get('/shifts', async (_req: Request, res: Response) => {
    try {
      const shifts = await milkRepo.getShifts();
      res.json(shifts);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/shifts', async (req: Request, res: Response) => {
    try {
      const saved = await milkRepo.saveShift(req.body);
      res.json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/shifts/:id', async (req: Request, res: Response) => {
    try {
      if (milkRepo.deleteShift) {
        await milkRepo.deleteShift(req.params.id);
      }
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/total', async (req: Request, res: Response) => {
    try {
      const fromDate = req.query.fromDate as string | undefined;
      const toDate = req.query.toDate as string | undefined;
      const totals = await milkRepo.listDailyTotals(fromDate, toDate);
      res.json(totals);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/daily', async (req: Request, res: Response) => {
    try {
      const fromDate = req.query.fromDate as string | undefined;
      const toDate = req.query.toDate as string | undefined;
      const totals = await milkRepo.listDailyTotals(fromDate, toDate);
      res.json(totals);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/total', async (req: Request, res: Response) => {
    try {
      const saved = await milkService.saveTotalMilk(req.body);
      res.json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.put('/daily/:date', async (req: Request, res: Response) => {
    try {
      const date = req.params.date;
      const existing = await milkRepo.findDailyTotal(date);
      const morning = Number(req.body.morningLitres ?? existing?.morningLitres ?? 0);
      const evening = Number(req.body.eveningLitres ?? existing?.eveningLitres ?? 0);
      const other = Number(req.body.otherLitres ?? existing?.otherLitres ?? 0);
      const total = Math.round((morning + evening + other) * 100) / 100;
      const updated = await milkRepo.upsertDailyTotal({
        date,
        totalLitres: total,
        morningLitres: morning,
        eveningLitres: evening,
        otherLitres: other,
        shiftBreakdown: { Morning: morning, Evening: evening, ...(other > 0 ? { Other: other } : {}) },
        avgFatPercent: req.body.avgFatPercent ?? existing?.avgFatPercent,
        avgLr: req.body.avgLr ?? existing?.avgLr,
        avgSnfPercent: req.body.avgSnfPercent ?? existing?.avgSnfPercent,
        calculatedRate: req.body.calculatedRate ?? existing?.calculatedRate,
        calculatedAmount: req.body.calculatedAmount ?? existing?.calculatedAmount,
        milkingCows: existing?.milkingCows ?? 0,
        mode: existing?.mode ?? 'total',
        notes: req.body.notes ?? existing?.notes,
        updatedAt: new Date().toISOString(),
      });
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.put('/individual-daily', async (req: Request, res: Response) => {
    try {
      const { date, animalId, morningLitres, eveningLitres, otherLitres } = req.body;
      const morning = Number(morningLitres || 0);
      const evening = Number(eveningLitres || 0);
      const other = Number(otherLitres || 0);
      const total = Math.round((morning + evening + other) * 100) / 100;
      await milkRepo.upsertIndividualDailyBatch(date, [
        {
          date,
          animalId,
          totalLitres: total,
          morningLitres: morning,
          eveningLitres: evening,
          otherLitres: other,
          shiftBreakdown: { Morning: morning, Evening: evening, ...(other > 0 ? { Other: other } : {}) },
          updatedAt: new Date().toISOString(),
        },
      ]);
      res.json({ success: true, date, animalId, totalLitres: total });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/unlock', async (req: Request, res: Response) => {
    try {
      const { date, shift, reason } = req.body;
      const unlocked = await milkService.unlockShift(date, shift, reason);
      res.json(unlocked);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/individual', async (req: Request, res: Response) => {
    try {
      const date = req.query.date as string | undefined;
      const entries = await milkRepo.listIndividualDaily(date);
      res.json(entries);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/individual-daily', async (req: Request, res: Response) => {
    try {
      const date = req.query.date as string | undefined;
      const animalId = req.query.animalId as string | undefined;
      const entries = await milkRepo.listIndividualDaily(date, animalId);
      res.json(entries);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/individual', async (req: Request, res: Response) => {
    try {
      const { date, shift, entries, fatPercent, lr, snfPercent, calculatedRate, calculatedAmount } = req.body;
      const result = await milkService.saveIndividualShift({
        date,
        shift,
        entries,
        fatPercent,
        lr,
        snfPercent,
        calculatedRate,
        calculatedAmount,
      });
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/history/:animalId', async (req: Request, res: Response) => {
    try {
      const history = await milkRepo.listAnimalDailyHistory(req.params.animalId);
      res.json(history);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/animal-daily/:animalId', async (req: Request, res: Response) => {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 30;
      const history = await milkRepo.listAnimalDailyHistory(req.params.animalId, limit);
      res.json(history);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/revert', async (req: Request, res: Response) => {
    try {
      const result = await milkService.revertDailyEntry(req.body.auditId);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/corrections', async (req: Request, res: Response) => {
    try {
      await milkRepo.recordCorrection(req.body);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/daily/:date', async (req: Request, res: Response) => {
    try {
      await milkRepo.deleteDailyTotal?.(req.params.date);
      res.json({ success: true, date: req.params.date });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/individual-daily', async (req: Request, res: Response) => {
    try {
      const date = String(req.query.date || req.body?.date || '');
      const animalId = String(req.query.animalId || req.body?.animalId || '');
      if (!date || !animalId) return res.status(400).json({ error: 'date and animalId are required' });
      await milkRepo.deleteIndividualDaily?.(date, animalId);
      res.json({ success: true, date, animalId });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/allocations', async (req: Request, res: Response) => {
    try {
      const fromDate = req.query.fromDate as string | undefined;
      const toDate = req.query.toDate as string | undefined;
      const list = (await milkRepo.listAllocations?.(fromDate, toDate)) || [];
      res.json(list);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/allocations', async (req: Request, res: Response) => {
    try {
      const saved = await milkRepo.saveAllocation?.({
        id: req.body.id || `ALLOC_${req.body.date}`,
        date: req.body.date,
        calfLitres: Number(req.body.calfLitres || 0),
        farmUseLitres: Number(req.body.farmUseLitres || 0),
        notes: req.body.notes,
        updatedAt: new Date().toISOString(),
      });
      res.json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/allocations/:date', async (req: Request, res: Response) => {
    try {
      await milkRepo.deleteAllocation?.(req.params.date);
      res.json({ success: true, date: req.params.date });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/corrections', async (req: Request, res: Response) => {
    try {
      const date = req.query.date as string | undefined;
      const shift = req.query.shift as string | undefined;
      const records = await milkRepo.listCorrections(date, shift);
      res.json(records);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}

