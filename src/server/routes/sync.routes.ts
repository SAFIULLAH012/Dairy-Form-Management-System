import { Router, Request, Response } from 'express';
import os from 'os';
import { AppContainer } from '../container.ts';
import { getLastLocalDbMutationAt } from '../../infrastructure/database/sqliteDb.ts';

function getLanUrls(port: number): string[] {
  const preferred: string[] = [];
  const others: string[] = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    const lower = name.toLowerCase();
    const isVirtual =
      lower.includes('vethernet') ||
      lower.includes('virtualbox') ||
      lower.includes('vmware') ||
      lower.includes('wsl') ||
      lower.includes('tailscale') ||
      lower.includes('zerotier') ||
      lower.includes('hamachi') ||
      lower.includes('docker') ||
      lower.includes('bluetooth');
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        const url = `http://${net.address}:${port}`;
        if (!isVirtual && (lower.includes('wi-fi') || lower.includes('wlan') || lower.includes('wireless'))) {
          preferred.unshift(url);
        } else if (!isVirtual) {
          preferred.push(url);
        } else {
          others.push(url);
        }
      }
    }
  }
  return [...preferred, ...others];
}

export function createSyncRoutes(container: AppContainer): Router {
  const router = Router();
  const { sync: syncService } = container.services;

  router.get('/info', (_req: Request, res: Response) => {
    try {
      const port = Number(process.env.PORT) || 3001;
      const identity = syncService.ensureIdentity();
      res.json({
        ...identity,
        schemaVersion: 10,
        dataVersion: getLastLocalDbMutationAt(),
        lanUrls: getLanUrls(port),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Real-Time Server-Sent Events (SSE) stream for 2-second live sync across Wi-Fi peers
  router.get('/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    let lastVersion = getLastLocalDbMutationAt();
    res.write(`data: ${JSON.stringify({ dataVersion: lastVersion })}\n\n`);
    const timer = setInterval(() => {
      const currentVersion = getLastLocalDbMutationAt();
      if (currentVersion !== lastVersion) {
        lastVersion = currentVersion;
        res.write(`data: ${JSON.stringify({ dataVersion: currentVersion })}\n\n`);
      }
    }, 1500);
    req.on('close', () => {
      clearInterval(timer);
    });
  });

  router.put('/config', (req: Request, res: Response) => {
    try {
      const updated = syncService.updateConfig(req.body || {});
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/conflicts', (req: Request, res: Response) => {
    try {
      const status = req.query.status as 'pending' | 'resolved' | undefined;
      res.json(syncService.listConflicts(status));
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/conflicts/:id/resolve', async (req: Request, res: Response) => {
    try {
      const choice = req.body?.choice === 'keep_remote' ? 'keep_remote' : 'keep_local';
      const result = await syncService.resolveConflict(req.params.id, choice);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/logs', (_req: Request, res: Response) => {
    try {
      res.json(syncService.listLogs(30));
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/devices', (_req: Request, res: Response) => {
    try {
      res.json(syncService.listDevices());
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/request-pair', (req: Request, res: Response) => {
    try {
      const { deviceId, deviceName, pin } = req.body || {};
      if (!deviceId) return res.status(400).json({ error: 'deviceId is required' });
      const result = syncService.requestPair({ deviceId, deviceName, pin });
      res.json(result);
    } catch (err: any) {
      const statusCode = err.message?.includes('PIN') ? 401 : 400;
      res.status(statusCode).json({ error: err.message });
    }
  });

  router.post('/devices/:id/approve', (req: Request, res: Response) => {
    try {
      const { customName, priority } = req.body || {};
      res.json(syncService.approveDevice(req.params.id, customName, priority));
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/devices/:id/reject', (req: Request, res: Response) => {
    try {
      res.json(syncService.rejectDevice(req.params.id));
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/devices/:id', (req: Request, res: Response) => {
    try {
      res.json(syncService.deleteDevice(req.params.id));
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/conflicts', (_req: Request, res: Response) => {
    try {
      res.json(syncService.clearAllConflicts());
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  let lastPreSyncAt = 0;

  router.post('/exchange', async (req: Request, res: Response) => {
    try {
      const { pin, deviceId, peerName, peerUrl, payload, since } = req.body || {};
      const d = payload?.data || {};
      const hasIncomingRecords = [
        'animals', 'milkDailyTotals', 'milkIndividualDaily', 'milkTotals', 'milkIndividuals',
        'feedTransactions', 'inventoryItems', 'inventoryTransactions', 'healthCases',
        'vaccinations', 'breedingRecords', 'growthMeasurements', 'customers', 'invoices',
        'payments', 'workers', 'workerTransactions', 'expenses', 'reminders',
      ].some(k => Array.isArray(d[k]) && d[k].length > 0);

      // Create pre-sync backup snapshot only when incoming records exist (max once per 60s)
      if (hasIncomingRecords && Date.now() - lastPreSyncAt > 60_000) {
        lastPreSyncAt = Date.now();
        try {
          (container.backupManager as any).createBackup?.('pre_sync') ??
            (container.backupManager as any).createSnapshot?.('pre_sync');
        } catch {
          // Non-fatal if snapshot directory unavailable
        }
      }
      const result = await syncService.exchange({ pin, deviceId, peerName, peerUrl, payload, since });
      res.json({ ...result, dataVersion: getLastLocalDbMutationAt() });
    } catch (err: any) {
      const statusCode = err.message?.includes('PIN')
        ? 401
        : err.message?.includes('approval') || err.message?.includes('rejected')
          ? 403
          : 400;
      res.status(statusCode).json({ error: err.message });
    }
  });

  return router;
}
