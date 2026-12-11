import { Router, Request, Response } from 'express';
import { AppContainer } from '../container.ts';

export function createSalesRoutes(container: AppContainer): Router {
  const router = Router();
  const { customer: customerRepo, delivery: deliveryRepo, payment: paymentRepo } = container.repos;
  const { salesInvoice: salesInvoiceService } = container.services;

  // Customers
  router.get('/customers', async (_req: Request, res: Response) => {
    try {
      const list = await customerRepo.listAll();
      res.json(list);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/customers', async (req: Request, res: Response) => {
    try {
      const customer = {
        ...req.body,
        id: req.body.id || `CUST_${Date.now()}`,
        createdAt: req.body.createdAt || new Date().toISOString(),
      };
      const saved = await customerRepo.save(customer);
      res.status(201).json(saved);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Deliveries & Invoices
  router.get('/deliveries', async (req: Request, res: Response) => {
    try {
      const rawFrom = req.query.fromDate as string | undefined;
      const rawTo = req.query.toDate as string | undefined;
      const rawCustomer = req.query.customerId as string | undefined;

      const fromDate = rawFrom && rawFrom !== 'undefined' && rawFrom !== 'null' ? rawFrom : undefined;
      const toDate = rawTo && rawTo !== 'undefined' && rawTo !== 'null' ? rawTo : undefined;
      const customerId = rawCustomer && rawCustomer !== 'undefined' && rawCustomer !== 'null' ? rawCustomer : undefined;

      const list = await deliveryRepo.listInvoices({ fromDate, toDate, customerId });
      res.json(list);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/deliveries', async (req: Request, res: Response) => {
    try {
      const invoice = await salesInvoiceService.createInvoice(req.body);
      res.status(201).json(invoice);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.put('/deliveries/:id', async (req: Request, res: Response) => {
    try {
      const existing = await deliveryRepo.findById(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Invoice not found' });
      const litres = req.body.litres != null ? Number(req.body.litres) : existing.litres;
      const ratePerL = req.body.ratePerL != null ? Number(req.body.ratePerL) : existing.ratePerL;
      const totalAmount = req.body.totalAmount != null ? Number(req.body.totalAmount) : Math.round(litres * ratePerL * 100) / 100;
      const paidAmount = req.body.paidAmount != null ? Number(req.body.paidAmount) : existing.paidAmount;
      const remainingBalance = Math.max(0, Math.round((totalAmount - paidAmount) * 100) / 100);
      const status = remainingBalance <= 0 ? 'Paid' : paidAmount > 0 ? 'Partially Paid' : 'Pending';
      const updated = await deliveryRepo.saveInvoice({
        ...existing,
        ...req.body,
        id: req.params.id,
        litres,
        ratePerL,
        totalAmount,
        paidAmount,
        remainingBalance,
        status,
        updatedAt: new Date().toISOString(),
      });
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/deliveries/:id', async (req: Request, res: Response) => {
    try {
      await deliveryRepo.deleteInvoice?.(req.params.id);
      res.json({ success: true, id: req.params.id });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/deliveries/:id/pay', async (req: Request, res: Response) => {
    try {
      const payment = await salesInvoiceService.recordPayment({
        invoiceId: req.params.id,
        ...req.body,
      });
      res.status(201).json(payment);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/deliveries/settle-batch', async (req: Request, res: Response) => {
    try {
      const settled = await salesInvoiceService.settlePendingInvoices(req.body);
      res.json(settled);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Payments
  router.get('/payments', async (_req: Request, res: Response) => {
    try {
      const list = await paymentRepo.listAll();
      res.json(list);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}

