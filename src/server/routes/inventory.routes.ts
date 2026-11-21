import { Router, Request, Response } from 'express';
import { AppContainer } from '../container.ts';

export function createInventoryRoutes(container: AppContainer): Router {
  const router = Router();
  const { inventory: inventoryRepo } = container.repos;
  const { feedInventory: feedInventoryService } = container.services;

  router.get('/items', async (_req: Request, res: Response) => {
    try {
      const items = await feedInventoryService.getInventoryStatus();
      res.json(items);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/items', async (req: Request, res: Response) => {
    try {
      const saved = await inventoryRepo.saveItem(req.body);
      res.status(201).json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.put('/items/:id', async (req: Request, res: Response) => {
    try {
      const existing = await inventoryRepo.findItemById(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Item not found' });
      const updated = await inventoryRepo.saveItem({
        ...existing,
        ...req.body,
        id: req.params.id,
      });
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/items/:id', async (req: Request, res: Response) => {
    try {
      if (inventoryRepo.deleteItem) {
        await inventoryRepo.deleteItem(req.params.id);
      }
      res.json({ success: true, message: 'Item deleted successfully.' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/categories/:category', async (req: Request, res: Response) => {
    try {
      if (inventoryRepo.deleteCategory) {
        await inventoryRepo.deleteCategory(req.params.category);
      }
      res.json({ success: true, message: `Category ${req.params.category} deleted successfully.` });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/transactions', async (req: Request, res: Response) => {
    try {
      const saved = await feedInventoryService.recordStockMovement(req.body);
      res.status(201).json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/transactions', async (req: Request, res: Response) => {
    try {
      const itemId = req.query.itemId as string | undefined;
      const txs = await inventoryRepo.listTransactions(itemId);
      res.json(txs);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}

