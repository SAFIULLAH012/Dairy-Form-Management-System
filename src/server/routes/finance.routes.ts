import { Router, Request, Response } from 'express';
import { AppContainer } from '../container.ts';

export function createFinanceRoutes(container: AppContainer): Router {
  const router = Router();
  const { expense: expenseRepo } = container.repos;
  const { salesInvoice: salesInvoiceService } = container.services;

  router.get('/expenses', async (req: Request, res: Response) => {
    try {
      const fromDate = req.query.fromDate as string | undefined;
      const toDate = req.query.toDate as string | undefined;
      const category = req.query.category as string | undefined;
      const list = await expenseRepo.listExpenses({ fromDate, toDate, category });
      res.json(list);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/expenses', async (req: Request, res: Response) => {
    try {
      const saved = await salesInvoiceService.recordExpense(req.body);
      res.status(201).json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.put('/expenses/:id', async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const existing = expenseRepo.findExpenseById ? await expenseRepo.findExpenseById(id) : null;
      if (!existing) return res.status(404).json({ error: 'Expense not found' });
      const updated = await expenseRepo.updateExpense({
        ...existing,
        ...req.body,
        id,
        amount: req.body.amount != null ? Number(req.body.amount) : existing.amount,
      });
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/expenses/:id', async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      if (expenseRepo.deleteExpense) {
        await expenseRepo.deleteExpense(id);
      }
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  return router;
}

