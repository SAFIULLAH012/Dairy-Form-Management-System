import { Router, Request, Response } from 'express';
import { AppContainer } from '../container.ts';

export function createBreedingRoutes(container: AppContainer): Router {
  const router = Router();
  const { breeding: breedingRepo, growth: growthRepo } = container.repos;
  const { healthBreeding: healthBreedingService } = container.services;

  // Breeding & Calving
  router.get('/breeding/records', async (req: Request, res: Response) => {
    try {
      const rawId = req.query.animalId as string | undefined;
      const animalId = rawId && rawId !== 'undefined' && rawId !== 'null' ? rawId : undefined;
      const records = await breedingRepo.listRecords(animalId);
      res.json(records);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/breeding/records', async (req: Request, res: Response) => {
    try {
      const saved = await healthBreedingService.recordBreedingEvent(req.body);
      res.status(201).json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.put('/breeding/records/:id', async (req: Request, res: Response) => {
    try {
      const existing = (await breedingRepo.listRecords()).find(r => r.id === req.params.id);
      if (!existing) return res.status(404).json({ error: 'Record not found' });
      const updated = await breedingRepo.updateRecord({
        ...existing,
        ...req.body,
        id: req.params.id,
      });
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/breeding/records/:id', async (req: Request, res: Response) => {
    try {
      await breedingRepo.deleteRecord?.(req.params.id);
      res.json({ success: true, id: req.params.id });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/breeding/calving', async (req: Request, res: Response) => {
    try {
      await healthBreedingService.recordCalvingWorkflow(req.body);
      res.status(201).json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Growth Measurements
  router.get('/growth/:animalId', async (req: Request, res: Response) => {
    try {
      const records = await growthRepo.listByAnimal(req.params.animalId);
      res.json(records);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/growth/:animalId', async (req: Request, res: Response) => {
    try {
      const saved = await healthBreedingService.recordGrowthMeasurement({
        animalId: req.params.animalId,
        date: req.body.date,
        weightKg: req.body.weightKg,
        notes: req.body.notes,
      });
      res.status(201).json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.put('/growth/:id', async (req: Request, res: Response) => {
    try {
      const existing = (await growthRepo.listByAnimal()).find(g => g.id === req.params.id);
      if (!existing) return res.status(404).json({ error: 'Growth record not found' });
      const updated = await growthRepo.updateMeasurement?.({ ...existing, ...req.body, id: req.params.id });
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/growth/:id', async (req: Request, res: Response) => {
    try {
      await growthRepo.deleteMeasurement?.(req.params.id);
      res.json({ success: true, id: req.params.id });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  return router;
}

