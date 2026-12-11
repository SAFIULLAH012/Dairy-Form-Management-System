/**
 * Strongly-typed API & Application Client for Dairy Farm ERP
 *
 * Windows Desktop / Laptop (Electron) & Web Architecture:
 * Communicates with the local Express / SQLite backend with seamless
 * in-browser offline fallback support.
 */

import { getPlatformAdapters } from '../infrastructure/platform/index.ts';
import { LocalAppService } from '../domain/services/LocalAppService.ts';

let localAppInstance: LocalAppService | null = null;

function getLocalApp(): LocalAppService {
  if (!localAppInstance) {
    const adapters = getPlatformAdapters();
    localAppInstance = new LocalAppService(adapters.db, adapters.storage);
  }
  return localAppInstance;
}

const isNative = false;

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    let errorMsg = `HTTP Error ${res.status}`;
    try {
      const err = await res.json();
      if (err.error) errorMsg = err.error;
    } catch {
      // ignore
    }
    const apiError: any = new Error(errorMsg);
    apiError.isApiError = true;
    apiError.status = res.status;
    throw apiError;
  }

  return res.json();
}

export const api = {
  isNativePlatform: () => isNative,
  getPlatformInfo: () => getPlatformAdapters(),

  // --- ANIMALS ---
  async getAnimals(params?: { sex?: 'Female' | 'Male'; status?: string; group?: string }) {
    try {
      const query = new URLSearchParams();
      if (params?.sex) query.set('sex', params.sex);
      if (params?.status) query.set('status', params.status);
      if (params?.group) query.set('group', params.group);
      const qs = query.toString();
      return await fetchJson<any[]>(`/api/animals${qs ? `?${qs}` : ''}`);
    } catch {
      return getLocalApp().getAnimals(params);
    }
  },

  async getAnimal(id: string) {
    try {
      return await fetchJson<any>(`/api/animals/${encodeURIComponent(id)}`);
    } catch {
      return getLocalApp().getAnimal(id);
    }
  },

  async createAnimal(data: any) {
    try {
      return await fetchJson<any>('/api/animals', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().createAnimal(data);
    }
  },

  async updateAnimal(id: string, data: any) {
    try {
      return await fetchJson<any>(`/api/animals/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().updateAnimal(id, data);
    }
  },

  async deleteAnimal(id: string) {
    try {
      return await fetchJson<any>(`/api/animals/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteAnimal(id);
    }
  },

  async markSold(id: string, data: { saleDate: string; buyer: string; salePrice: number; notes?: string }) {
    try {
      return await fetchJson<any>(`/api/animals/${encodeURIComponent(id)}/sold`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().markSold(id, data);
    }
  },

  async markDeceased(id: string, data: { deathDate: string; deathReason: string; notes?: string }) {
    try {
      return await fetchJson<any>(`/api/animals/${encodeURIComponent(id)}/deceased`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().markDeceased(id, data);
    }
  },

  async getTimeline(id: string) {
    try {
      return await fetchJson<any[]>(`/api/animals/${encodeURIComponent(id)}/timeline`);
    } catch {
      return getLocalApp().getTimeline(id);
    }
  },

  async deleteStatusHistory(animalId: string, histId: string) {
    try {
      return await fetchJson<any>(`/api/animals/${encodeURIComponent(animalId)}/timeline/${encodeURIComponent(histId)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteStatusHistory(histId);
    }
  },

  async bulkUpdateGroup(animalIds: string[], newGroup: string, reason?: string) {
    try {
      return await fetchJson<any>('/api/animals/bulk/group', {
        method: 'POST',
        body: JSON.stringify({ animalIds, newGroup, reason }),
      });
    } catch {
      return getLocalApp().bulkUpdateGroup(animalIds, newGroup, reason);
    }
  },

  // --- MILK ---
  async getMilkShifts() {
    try {
      return await fetchJson<any[]>('/api/milk/shifts');
    } catch {
      return getLocalApp().getMilkShifts();
    }
  },

  async saveMilkShift(shift: any) {
    try {
      return await fetchJson<any>('/api/milk/shifts', {
        method: 'POST',
        body: JSON.stringify(shift),
      });
    } catch (err: any) {
      if (err?.isApiError) throw err;
      return getLocalApp().saveMilkShift(shift);
    }
  },

  async deleteMilkShift(id: string) {
    try {
      return await fetchJson<any>(`/api/milk/shifts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch (err: any) {
      if (err?.isApiError) throw err;
      return getLocalApp().deleteMilkShift(id);
    }
  },

  async getMilkTotals(fromDate?: string, toDate?: string) {
    try {
      const query = new URLSearchParams();
      if (fromDate) query.set('fromDate', fromDate);
      if (toDate) query.set('toDate', toDate);
      return await fetchJson<any[]>(`/api/milk/total${query.toString() ? `?${query.toString()}` : ''}`);
    } catch {
      return getLocalApp().getMilkTotals(fromDate, toDate);
    }
  },

  async getMilkDailyTotals(fromDate?: string, toDate?: string) {
    try {
      const query = new URLSearchParams();
      if (fromDate) query.set('fromDate', fromDate);
      if (toDate) query.set('toDate', toDate);
      return await fetchJson<any[]>(`/api/milk/daily${query.toString() ? `?${query.toString()}` : ''}`);
    } catch {
      return getLocalApp().getMilkDailyTotals(fromDate, toDate);
    }
  },

  async saveMilkTotal(data: any) {
    try {
      return await fetchJson<any>('/api/milk/total', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().saveMilkTotal(data);
    }
  },

  async updateDailyMilk(date: string, data: any) {
    try {
      return await fetchJson<any>(`/api/milk/daily/${encodeURIComponent(date)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().updateDailyMilk(date, data);
    }
  },

  async deleteDailyMilk(date: string) {
    try {
      return await fetchJson<any>(`/api/milk/daily/${encodeURIComponent(date)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteDailyMilk(date);
    }
  },

  async deleteIndividualDailyMilk(date: string, animalId: string) {
    try {
      return await fetchJson<any>(`/api/milk/individual-daily?date=${encodeURIComponent(date)}&animalId=${encodeURIComponent(animalId)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteIndividualDailyMilk(date, animalId);
    }
  },

  async getMilkAllocations(fromDate?: string, toDate?: string) {
    const q = new URLSearchParams();
    if (fromDate) q.append('fromDate', fromDate);
    if (toDate) q.append('toDate', toDate);
    try {
      return await fetchJson<any[]>(`/api/milk/allocations?${q.toString()}`);
    } catch {
      return getLocalApp().getMilkAllocations(fromDate, toDate);
    }
  },

  async saveMilkAllocation(data: { date: string; calfLitres: number; farmUseLitres: number; notes?: string }) {
    try {
      return await fetchJson<any>('/api/milk/allocations', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().saveMilkAllocation(data);
    }
  },

  async deleteMilkAllocation(date: string) {
    try {
      return await fetchJson<any>(`/api/milk/allocations/${encodeURIComponent(date)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteMilkAllocation(date);
    }
  },

  async updateIndividualDailyMilk(date: string, animalId: string, data: { morningLitres: number; eveningLitres: number; otherLitres: number }) {
    try {
      return await fetchJson<any>('/api/milk/individual-daily', {
        method: 'PUT',
        body: JSON.stringify({ date, animalId, ...data }),
      });
    } catch {
      return getLocalApp().updateIndividualDailyMilk(date, animalId, data);
    }
  },

  async unlockMilkShift(date: string, shift: string, reason: string) {
    // No-op in daily-grain architecture
    try {
      return await fetchJson<any>('/api/milk/unlock', {
        method: 'POST',
        body: JSON.stringify({ date, shift, reason }),
      });
    } catch {
      return getLocalApp().unlockMilkShift(date, shift, reason);
    }
  },

  async getMilkIndividual(date: string, shift: string) {
    try {
      return await fetchJson<any[]>(`/api/milk/individual?date=${date}`);
    } catch {
      return getLocalApp().getMilkIndividual(date, shift);
    }
  },

  async getMilkIndividualDaily(date?: string, animalId?: string) {
    try {
      const query = new URLSearchParams();
      if (date) query.set('date', date);
      if (animalId) query.set('animalId', animalId);
      return await fetchJson<any[]>(`/api/milk/individual-daily${query.toString() ? `?${query.toString()}` : ''}`);
    } catch {
      return getLocalApp().getMilkIndividualDaily(date, animalId);
    }
  },

  async saveMilkIndividual(
    date: string,
    shift: string,
    entries: any[],
    fatPercent?: number,
    snfPercent?: number,
    lr?: number,
    calculatedRate?: number,
    calculatedAmount?: number
  ) {
    try {
      return await fetchJson<any>('/api/milk/individual', {
        method: 'POST',
        body: JSON.stringify({ date, shift, entries, fatPercent, lr, snfPercent, calculatedRate, calculatedAmount }),
      });
    } catch {
      return getLocalApp().saveMilkIndividual(date, shift, entries, fatPercent, snfPercent, lr, calculatedRate, calculatedAmount);
    }
  },

  async getAnimalMilkHistory(animalId: string) {
    try {
      return await fetchJson<any[]>(`/api/milk/history/${encodeURIComponent(animalId)}`);
    } catch {
      return getLocalApp().getAnimalMilkHistory(animalId);
    }
  },

  async getAnimalDailyMilkHistory(animalId: string, limit?: number) {
    try {
      const query = limit ? `?limit=${limit}` : '';
      return await fetchJson<any[]>(`/api/milk/animal-daily/${encodeURIComponent(animalId)}${query}`);
    } catch {
      return getLocalApp().getAnimalDailyMilkHistory(animalId, limit);
    }
  },

  async revertDailyMilkEntry(auditId: string) {
    try {
      return await fetchJson<any>('/api/milk/revert', {
        method: 'POST',
        body: JSON.stringify({ auditId }),
      });
    } catch {
      return getLocalApp().revertDailyMilkEntry(auditId);
    }
  },

  async recordMilkCorrection(data: any) {
    try {
      return await fetchJson<any>('/api/milk/corrections', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().milkRepo.recordCorrection(data);
    }
  },

  async getMilkCorrections(date?: string, shift?: string) {
    try {
      const q = new URLSearchParams();
      if (date) q.set('date', date);
      if (shift) q.set('shift', shift);
      return await fetchJson<any[]>(`/api/milk/corrections${q.toString() ? `?${q.toString()}` : ''}`);
    } catch {
      return getLocalApp().milkRepo.listCorrections(date, shift);
    }
  },

  // --- FEED & INVENTORY ---
  async getFeedTransactions(fromDate?: string, toDate?: string, group?: string) {
    try {
      const query = new URLSearchParams();
      if (fromDate) query.set('fromDate', fromDate);
      if (toDate) query.set('toDate', toDate);
      if (group) query.set('group', group);
      return await fetchJson<any[]>(`/api/feed/transactions${query.toString() ? `?${query.toString()}` : ''}`);
    } catch {
      return getLocalApp().getFeedTransactions(fromDate, toDate, group);
    }
  },

  async recordFeed(data: any) {
    try {
      return await fetchJson<any>('/api/feed/transactions', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().recordFeed(data);
    }
  },

  async updateFeedTransaction(id: string, data: any) {
    try {
      return await fetchJson<any>(`/api/feed/transactions/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().updateFeedTransaction(id, data);
    }
  },

  async deleteFeedTransaction(id: string) {
    try {
      return await fetchJson<any>(`/api/feed/transactions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteFeedTransaction(id);
    }
  },

  async getInventoryItems() {
    try {
      return await fetchJson<any[]>('/api/inventory/items');
    } catch {
      return getLocalApp().getInventoryItems();
    }
  },

  async createInventoryItem(data: any) {
    try {
      return await fetchJson<any>('/api/inventory/items', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch (err: any) {
      if (err?.isApiError) throw err;
      return getLocalApp().saveInventoryItem(data);
    }
  },

  async updateInventoryItem(id: string, data: any) {
    try {
      return await fetchJson<any>(`/api/inventory/items/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } catch (err: any) {
      if (err?.isApiError) throw err;
      return getLocalApp().saveInventoryItem({ ...data, id });
    }
  },

  async deleteInventoryItem(id: string) {
    try {
      return await fetchJson<any>(`/api/inventory/items/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch (err: any) {
      if (err?.isApiError) throw err;
      return getLocalApp().deleteInventoryItem(id);
    }
  },

  async deleteInventoryCategory(category: string) {
    try {
      return await fetchJson<any>(`/api/inventory/categories/${encodeURIComponent(category)}`, {
        method: 'DELETE',
      });
    } catch (err: any) {
      if (err?.isApiError) throw err;
      return getLocalApp().deleteInventoryCategory(category);
    }
  },

  async recordStockMovement(data: any) {
    try {
      return await fetchJson<any>('/api/inventory/transactions', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().recordStockMovement(data);
    }
  },

  async getInventoryTransactions(itemId?: string) {
    try {
      return await fetchJson<any[]>(`/api/inventory/transactions${itemId ? `?itemId=${itemId}` : ''}`);
    } catch {
      return getLocalApp().getInventoryTransactions(itemId);
    }
  },

  // --- HEALTH & VACCINATION ---
  async getHealthCases(animalId?: string, status?: string) {
    try {
      const query = new URLSearchParams();
      if (animalId) query.set('animalId', animalId);
      if (status) query.set('status', status);
      return await fetchJson<any[]>(`/api/health/cases${query.toString() ? `?${query.toString()}` : ''}`);
    } catch {
      return getLocalApp().getHealthCases(animalId, status);
    }
  },

  async createHealthCase(data: any) {
    try {
      return await fetchJson<any>('/api/health/cases', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch (err: any) {
      if (err?.isApiError) throw err;
      return getLocalApp().createHealthCase(data);
    }
  },

  async updateHealthCase(id: string, data: any) {
    try {
      return await fetchJson<any>(`/api/health/cases/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().updateHealthCase(id, data);
    }
  },

  async deleteHealthCase(id: string) {
    try {
      return await fetchJson<any>(`/api/health/cases/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteHealthCase(id);
    }
  },

  async getVaccinations(animalId?: string) {
    try {
      return await fetchJson<any[]>(`/api/vaccinations${animalId ? `?animalId=${animalId}` : ''}`);
    } catch {
      return getLocalApp().getVaccinations(animalId);
    }
  },

  async recordVaccination(data: any) {
    try {
      return await fetchJson<any>('/api/vaccinations', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch (err: any) {
      if (err?.isApiError) throw err;
      return getLocalApp().recordVaccination(data);
    }
  },

  async updateVaccination(id: string, data: any) {
    try {
      return await fetchJson<any>(`/api/vaccinations/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().updateVaccination(id, data);
    }
  },

  async deleteVaccination(id: string) {
    try {
      return await fetchJson<any>(`/api/vaccinations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteVaccination(id);
    }
  },

  // --- BREEDING & CALVING ---
  async getBreedingRecords(animalId?: string) {
    try {
      return await fetchJson<any[]>(`/api/breeding/records${animalId ? `?animalId=${animalId}` : ''}`);
    } catch {
      return getLocalApp().getBreedingRecords(animalId);
    }
  },

  async recordBreedingEvent(data: any) {
    try {
      return await fetchJson<any>('/api/breeding/records', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch (err: any) {
      if (err?.isApiError) throw err;
      return getLocalApp().recordBreedingEvent(data);
    }
  },

  async updateBreedingRecord(id: string, data: any) {
    try {
      return await fetchJson<any>(`/api/breeding/records/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().updateBreedingRecord(id, data);
    }
  },

  async deleteBreedingRecord(id: string) {
    try {
      return await fetchJson<any>(`/api/breeding/records/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteBreedingRecord(id);
    }
  },

  async recordCalving(data: any) {
    try {
      return await fetchJson<any>('/api/breeding/calving', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().recordCalving(data);
    }
  },

  async getGrowth(animalId: string) {
    try {
      return await fetchJson<any[]>(`/api/growth/${encodeURIComponent(animalId)}`);
    } catch {
      return getLocalApp().getGrowth(animalId);
    }
  },

  async recordGrowth(animalId: string, data: any) {
    try {
      return await fetchJson<any>(`/api/growth/${encodeURIComponent(animalId)}`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().recordGrowth(animalId, data);
    }
  },

  async updateGrowth(id: string, data: any) {
    try {
      return await fetchJson<any>(`/api/growth/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().updateGrowth(id, data);
    }
  },

  async deleteGrowth(id: string) {
    try {
      return await fetchJson<any>(`/api/growth/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteGrowth(id);
    }
  },

  // --- CUSTOMERS & INVOICES ---
  async getCustomers() {
    try {
      return await fetchJson<any[]>('/api/customers');
    } catch {
      return getLocalApp().getCustomers();
    }
  },

  async createCustomer(data: any) {
    try {
      return await fetchJson<any>('/api/customers', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().createCustomer(data);
    }
  },

  async getDeliveries(fromDate?: string, toDate?: string, customerId?: string) {
    try {
      const query = new URLSearchParams();
      if (fromDate) query.set('fromDate', fromDate);
      if (toDate) query.set('toDate', toDate);
      if (customerId) query.set('customerId', customerId);
      return await fetchJson<any[]>(`/api/deliveries${query.toString() ? `?${query.toString()}` : ''}`);
    } catch {
      return getLocalApp().getDeliveries(fromDate, toDate, customerId);
    }
  },

  async createDelivery(data: any) {
    try {
      return await fetchJson<any>('/api/deliveries', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().createDelivery(data);
    }
  },

  async recordPayment(deliveryId: string, data: any) {
    try {
      return await fetchJson<any>(`/api/deliveries/${encodeURIComponent(deliveryId)}/pay`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().recordPayment(deliveryId, data);
    }
  },

  async settlePendingDeliveries(data: {
    date: string;
    method?: 'Cash' | 'Bank Transfer' | 'Cheque' | 'Other';
    items: Array<{ invoiceId: string; ratePerL: number }>;
    notes?: string;
  }) {
    try {
      return await fetchJson<any[]>('/api/deliveries/settle-batch', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().settlePendingDeliveries(data);
    }
  },

  async getPayments() {
    try {
      return await fetchJson<any[]>('/api/payments');
    } catch {
      return getLocalApp().getPayments();
    }
  },

  async updateDelivery(id: string, data: any) {
    try {
      return await fetchJson<any>(`/api/deliveries/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().updateDelivery(id, data);
    }
  },

  async deleteDelivery(id: string) {
    try {
      return await fetchJson<any>(`/api/deliveries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteDelivery(id);
    }
  },

  // --- WORKERS & EXPENSES ---
  async getWorkers() {
    try {
      return await fetchJson<any[]>('/api/workers');
    } catch {
      return getLocalApp().getWorkers();
    }
  },

  async createWorker(data: any) {
    try {
      return await fetchJson<any>('/api/workers', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().createWorker(data);
    }
  },

  async getWorkerLedger(workerId: string) {
    try {
      return await fetchJson<any>(`/api/workers/${encodeURIComponent(workerId)}/ledger`);
    } catch {
      return getLocalApp().getWorkerLedger(workerId);
    }
  },

  async recordWorkerTx(workerId: string, data: any) {
    try {
      return await fetchJson<any>(`/api/workers/${encodeURIComponent(workerId)}/transactions`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().recordWorkerTx(workerId, data);
    }
  },

  async deleteWorker(workerId: string) {
    try {
      return await fetchJson<any>(`/api/workers/${encodeURIComponent(workerId)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteWorker(workerId);
    }
  },

  async getExpenses(fromDate?: string, toDate?: string, category?: string) {
    try {
      const query = new URLSearchParams();
      if (fromDate) query.set('fromDate', fromDate);
      if (toDate) query.set('toDate', toDate);
      if (category) query.set('category', category);
      return await fetchJson<any[]>(`/api/expenses${query.toString() ? `?${query.toString()}` : ''}`);
    } catch {
      return getLocalApp().getExpenses(fromDate, toDate, category);
    }
  },

  async recordExpense(data: any) {
    try {
      return await fetchJson<any>('/api/expenses', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().recordExpense(data);
    }
  },

  async updateExpense(id: string, data: any) {
    try {
      return await fetchJson<any>(`/api/expenses/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().updateExpense(id, data);
    }
  },

  async deleteExpense(id: string) {
    try {
      return await fetchJson<any>(`/api/expenses/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteExpense(id);
    }
  },

  // --- REMINDERS & NOTIFICATIONS ---
  async getTasks(status?: string) {
    try {
      return await fetchJson<any[]>(`/api/reminders${status ? `?status=${status}` : ''}`);
    } catch {
      return getLocalApp().getTasks(status);
    }
  },

  async createTask(data: any) {
    try {
      return await fetchJson<any>('/api/reminders', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().createTask(data);
    }
  },

  async completeTask(id: string) {
    try {
      return await fetchJson<any>(`/api/reminders/${encodeURIComponent(id)}/complete`, {
        method: 'POST',
      });
    } catch {
      return getLocalApp().completeTask(id);
    }
  },

  async deleteTask(id: string) {
    try {
      return await fetchJson<any>(`/api/reminders/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {
      return getLocalApp().deleteTask(id);
    }
  },

  async getNotificationsSummary() {
    try {
      return await fetchJson<any>('/api/reminders/notifications');
    } catch {
      return getLocalApp().getNotificationsSummary();
    }
  },

  // --- REPORTS ---
  async getFinancialReport(fromDate?: string, toDate?: string) {
    try {
      const query = new URLSearchParams();
      if (fromDate) query.set('fromDate', fromDate);
      if (toDate) query.set('toDate', toDate);
      return await fetchJson<any>(`/api/reports/financial${query.toString() ? `?${query.toString()}` : ''}`);
    } catch {
      return getLocalApp().getFinancialReport(fromDate, toDate);
    }
  },

  async getHerdStatistics() {
    try {
      return await fetchJson<any>('/api/reports/herd');
    } catch {
      return getLocalApp().getHerdStatistics();
    }
  },

  // --- SETTINGS, HEALTH & BACKUP ---
  async getSettings() {
    try {
      return await fetchJson<any>('/api/settings');
    } catch {
      return getLocalApp().getSettings();
    }
  },

  async saveSettings(data: any) {
    try {
      return await fetchJson<any>('/api/settings', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return getLocalApp().saveSettings(data);
    }
  },

  async getGroups() {
    try {
      return await fetchJson<string[]>('/api/settings/groups');
    } catch {
      return getLocalApp().getGroups();
    }
  },

  async saveGroups(groups: string[]) {
    try {
      return await fetchJson<any>('/api/settings/groups', {
        method: 'POST',
        body: JSON.stringify({ groups }),
      });
    } catch {
      return getLocalApp().saveGroups(groups);
    }
  },

  async getDatabaseHealth() {
    try {
      return await fetchJson<any>('/api/settings/health');
    } catch {
      return getLocalApp().getDatabaseHealth();
    }
  },

  async cleanDatabase() {
    return getLocalApp().cleanDatabase();
  },

  async getAuditLogs() {
    return [];
  },

  async exportBackup() {
    try {
      return await fetchJson<any>('/api/backup/export');
    } catch {
      return getLocalApp().generateBackup();
    }
  },

  async validateBackup(content: any) {
    try {
      return await fetchJson<any>('/api/backup/validate', {
        method: 'POST',
        body: JSON.stringify(content),
      });
    } catch {
      return getLocalApp().validateBackup(content);
    }
  },

  async restoreBackup(payload: any, mode: 'merge' | 'replace' = 'merge') {
    try {
      return await fetchJson<any>('/api/backup/restore', {
        method: 'POST',
        body: JSON.stringify({ payload, mode }),
      });
    } catch {
      return getLocalApp().restoreBackup(payload, mode);
    }
  },

  async resetAllData() {
    try {
      return await fetchJson<any>('/api/system/reset-all-data', {
        method: 'POST',
      });
    } catch (err: any) {
      if (err?.isApiError) throw err;
      return getLocalApp().resetAllData();
    }
  },

  // --- CSV IMPORT / EXPORT ---
  async previewCsv(module: 'ANIMALS' | 'MILK' | 'CUSTOMERS', text: string) {
    try {
      return await fetchJson<any>('/api/csv/preview', {
        method: 'POST',
        body: JSON.stringify({ module, text }),
      });
    } catch {
      return getLocalApp().previewCsv(module, text);
    }
  },

  // Convenience: preview animals CSV directly (used by Settings CSV Import card)
  async previewAnimalsCsv(csvText: string) {
    return this.previewCsv('ANIMALS', csvText);
  },

  // Convenience: preview + execute animals CSV in one call
  async importAnimalsCsv(csvText: string): Promise<{ count: number }> {
    const preview = await this.previewCsv('ANIMALS', csvText);
    if (!preview || preview.validRows.length === 0) {
      throw new Error('No valid rows found in CSV. Check your file format.');
    }
    return this.executeCsvImport(preview);
  },

  async executeCsvImport(preview: any) {
    try {
      return await fetchJson<any>('/api/csv/import', {
        method: 'POST',
        body: JSON.stringify({ preview }),
      });
    } catch {
      return getLocalApp().executeCsvImport(preview);
    }
  },

  // --- ATTACHMENTS & MEDIA ---
  async saveAttachment(meta: {
    entityType: 'ANIMAL' | 'HEALTH' | 'VACCINE' | 'EXPENSE' | 'INVOICE' | 'OTHER';
    entityId: string;
    fileName: string;
    mimeType: string;
    fileData: Uint8Array | string;
  }) {
    return getLocalApp().saveAttachment(meta);
  },

  async getAttachments(entityType: string, entityId: string) {
    return getLocalApp().getAttachments(entityType, entityId);
  },

  async deleteAttachment(id: string) {
    return getLocalApp().deleteAttachment(id);
  },

  // Platform hardware helpers
  async capturePhoto(): Promise<string | null> {
    return getPlatformAdapters().camera.capturePhoto();
  },

  async pickFromGallery(): Promise<string | null> {
    return getPlatformAdapters().camera.pickFromGallery();
  },

  async shareText(title: string, text: string) {
    return getPlatformAdapters().share.shareText(title, text);
  },

  // --- SYNC ENGINE (LAN / HOTSPOT / REMOTE) ---
  async getSyncInfo() {
    try {
      return await fetchJson<any>('/api/sync/info');
    } catch {
      return getLocalApp().getSyncInfo();
    }
  },

  async updateSyncConfig(cfg: any) {
    try {
      return await fetchJson<any>('/api/sync/config', {
        method: 'PUT',
        body: JSON.stringify(cfg),
      });
    } catch {
      return getLocalApp().updateSyncConfig(cfg);
    }
  },

  async getSyncConflicts(status?: 'pending' | 'resolved') {
    try {
      return await fetchJson<any[]>(`/api/sync/conflicts${status ? `?status=${status}` : ''}`);
    } catch {
      return getLocalApp().getSyncConflicts(status);
    }
  },

  async resolveSyncConflict(conflictId: string, choice: 'keep_local' | 'keep_remote') {
    try {
      return await fetchJson<any>(`/api/sync/conflicts/${encodeURIComponent(conflictId)}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ choice }),
      });
    } catch {
      return getLocalApp().resolveSyncConflict(conflictId, choice);
    }
  },

  async getSyncLogs() {
    try {
      return await fetchJson<any[]>('/api/sync/logs');
    } catch {
      return getLocalApp().getSyncLogs();
    }
  },

  async getSyncDevices() {
    try {
      return await fetchJson<any[]>('/api/sync/devices');
    } catch {
      return getLocalApp().getSyncDevices();
    }
  },

  async approveSyncDevice(deviceId: string, customName?: string, priority?: number) {
    try {
      return await fetchJson<any>(`/api/sync/devices/${encodeURIComponent(deviceId)}/approve`, {
        method: 'POST',
        body: JSON.stringify({ customName, priority }),
      });
    } catch {
      return getLocalApp().approveSyncDevice(deviceId, customName, priority);
    }
  },

  async rejectSyncDevice(deviceId: string) {
    try {
      return await fetchJson<any>(`/api/sync/devices/${encodeURIComponent(deviceId)}/reject`, {
        method: 'POST',
      });
    } catch {
      return getLocalApp().rejectSyncDevice(deviceId);
    }
  },

  async deleteSyncDevice(deviceId: string) {
    try {
      return await fetchJson<any>(`/api/sync/devices/${encodeURIComponent(deviceId)}`, {
        method: 'DELETE',
      });
    } catch {
      return { deviceId, deleted: true };
    }
  },

  async syncWithPeer(peerUrl: string, pin: string, fallbackUrls: string[] = [], onProgress?: (status: string) => void) {
    return getLocalApp().syncWithPeer(peerUrl, pin, fallbackUrls, onProgress);
  },
};
