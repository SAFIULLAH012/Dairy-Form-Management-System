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
      const { date, shift, entries, fatPercent, snfPercent } = req.body;
      const result = await milkService.saveIndividualShift({ date, shift, entries, fatPercent, snfPercent });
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

