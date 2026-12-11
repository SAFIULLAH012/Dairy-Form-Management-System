import { Animal, AnimalRecordStatus, StatusHistory } from '../types.ts';
import { IAnimalRepository, IAuditRepository, IReminderRepository, IHealthRepository } from '../repositories.ts';
import { calculateAge } from '../calculations.ts';

export class AnimalService {
  constructor(
    private animalRepo: IAnimalRepository,
    private auditRepo: IAuditRepository,
    private reminderRepo?: IReminderRepository,
    private healthRepo?: IHealthRepository
  ) {}

  async getAnimal(idOrIdentifier: string): Promise<(Animal & { calculatedAge: string }) | null> {
    let animal = await this.animalRepo.findById(idOrIdentifier);
    if (!animal) {
      animal = await this.animalRepo.findByIdentifier(idOrIdentifier);
    }
    if (!animal) return null;

    const age = calculateAge(animal.dob);
    return {
      ...animal,
      calculatedAge: age.display,
    };
  }

  async listAnimals(filters?: { sex?: 'Female' | 'Male'; status?: string; group?: string }) {
    const list = await this.animalRepo.listAll(filters);
    return list.map(a => ({
      ...a,
      calculatedAge: calculateAge(a.dob).display,
    }));
  }

  async registerAnimal(data: Omit<Animal, 'createdAt' | 'updatedAt'>, user: string = 'Operator'): Promise<Animal> {
    const tagToCheck = (data.tag1 || data.id || '').trim();
    const existingById = await this.animalRepo.findById(data.id.trim());
    const existingByTag = tagToCheck ? await this.animalRepo.findByIdentifier(tagToCheck) : null;
    if (existingById || existingByTag) {
      const dupId = (existingById || existingByTag)!.id;
      throw new Error(`Duplicate tag number: "${tagToCheck || data.id}" is already assigned to animal "${dupId}".`);
    }

    const now = new Date().toISOString();
    const isFarmBornCalf =
      data.origin === 'Farm Born' &&
      (data.stage === 'Calf' || (data.dob && (() => { const a = calculateAge(data.dob); return a.years === 0 && a.months < 12; })()));
    const resolvedGroup =
      isFarmBornCalf && (!data.group || data.group === 'High' || data.group === 'Calf' || data.group === 'Calves')
        ? 'Calf'
        : data.group;

    const animal: Animal = {
      ...data,
      id: data.id.trim(),
      tag1: (data.tag1 || data.id).trim(),
      cowNumber: (data.cowNumber || data.id).trim(),
      group: resolvedGroup,
      createdAt: now,
      updatedAt: now,
    };

    const saved = await this.animalRepo.create(animal);

    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: now,
      action: 'CREATE',
      module: 'ANIMAL',
      recordId: animal.id,
      newValues: animal,
      user,
    });

    return saved;
  }

  async updateAnimal(
    id: string,
    updates: Partial<Animal>,
    reason?: string,
    user: string = 'Operator'
  ): Promise<Animal> {
    const current = await this.animalRepo.findById(id);
    if (!current) {
      throw new Error(`Animal ${id} not found.`);
    }

    const now = new Date().toISOString();
    const updated: Animal = {
      ...current,
      ...updates,
      updatedAt: now,
    };

    // Track status and group changes in history
    if (updates.status && updates.status !== current.status) {
      await this.animalRepo.addStatusHistory({
        id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: id,
        changeType: 'STATUS',
        oldValue: current.status,
        newValue: updates.status,
        date: now.slice(0, 10),
        reason,
        user,
        createdAt: now,
      });
    }

    if (updates.group && updates.group !== current.group) {
      await this.animalRepo.addStatusHistory({
        id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: id,
        changeType: 'GROUP',
        oldValue: current.group,
        newValue: updates.group,
        date: now.slice(0, 10),
        reason,
        user,
        createdAt: now,
      });
    }

    if (updates.reproStatus && updates.reproStatus !== current.reproStatus) {
      await this.animalRepo.addStatusHistory({
        id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: id,
        changeType: 'REPRODUCTIVE',
        oldValue: current.reproStatus,
        newValue: updates.reproStatus,
        date: now.slice(0, 10),
        reason,
        user,
        createdAt: now,
      });
    }

    if (updates.milkStatus && updates.milkStatus !== current.milkStatus) {
      await this.animalRepo.addStatusHistory({
        id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: id,
        changeType: 'MILK',
        oldValue: current.milkStatus,
        newValue: updates.milkStatus,
        date: now.slice(0, 10),
        reason,
        user,
        createdAt: now,
      });
    }

    if (updates.stage && updates.stage !== current.stage) {
      await this.animalRepo.addStatusHistory({
        id: `HIST_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        animalId: id,
        changeType: 'STAGE',
        oldValue: current.stage,
        newValue: updates.stage,
        date: now.slice(0, 10),
        reason,
        user,
        createdAt: now,
      });
      if (this.reminderRepo) {
        const label = current.cowNumber || current.tag1 || id;
        await this.reminderRepo.saveTask({
          id: `TASK_STAGE_MAN_${id}_${Date.now()}`,
          title: `Stage Changed: ${label} (${current.stage} → ${updates.stage})`,
          sourceModule: 'tasks',
          dueDate: now.slice(0, 10),
          dueTime: new Date().toTimeString().slice(0, 5),
          status: 'Due',
          linkedRecordId: id,
          notes: `Manual stage change by ${user}: ${current.stage} → ${updates.stage}. ${reason || ''}`.trim(),
          createdAt: now,
        }).catch(() => {});
      }
    }

    const saved = await this.animalRepo.update(updated);

    await this.auditRepo.log({
      id: `AUDIT_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: now,
      action: 'UPDATE',
      module: 'ANIMAL',
      recordId: id,
      oldValues: current,
      newValues: updated,
      reason,
      user,
    });

    return saved;
  }

  async markSold(
    id: string,
    saleDate: string,
    buyer: string,
    salePrice: number,
    notes?: string,
    user: string = 'Operator'
  ) {
    const updated = await this.updateAnimal(
      id,
      {
        status: 'Sold',
        milkStatus: 'Not Milking',
        reproStatus: 'N/A',
        saleDate,
        buyer,
        salePrice,
        notes: notes ? `${notes} (Sold on ${saleDate})` : `Sold to ${buyer}`,
      },
      `Animal sold to ${buyer} for ${salePrice}`,
      user
    );

    // Cancel pending reminders for this animal (Issue #17)
    if (this.reminderRepo) {
      try {
        const tasks = await this.reminderRepo.listTasks();
        const animalTasks = tasks.filter(t => t.linkedRecordId === id && t.status !== 'Completed' && t.status !== 'Cancelled');
        for (const t of animalTasks) {
          await this.reminderRepo.saveTask({ ...t, status: 'Cancelled' });
        }
      } catch (err) {
        console.warn('Could not cancel reminders on animal sale:', err);
      }
    }

    // Permanently remove sold animal and its per-animal records so DB stays lightweight
    await this.animalRepo.purgeAnimalCompletely(id);

    return { ...updated, purged: true };
  }

  async markDeceased(id: string, deathDate: string, deathReason: string, notes?: string, user: string = 'Operator') {
    const updated = await this.updateAnimal(
      id,
      {
        status: 'Deceased',
        milkStatus: 'Not Milking',
        reproStatus: 'N/A',
        deathDate,
        deathReason,
        notes: notes ? `${notes} (Deceased on ${deathDate})` : deathReason,
      },
      `Animal deceased: ${deathReason}`,
      user
    );

    // Close any open health cases for this animal (Issue #16)
    if (this.healthRepo) {
      try {
        const cases = await this.healthRepo.listCases({ animalId: id });
        const openCases = cases.filter(c => c.status !== 'Closed' && c.status !== 'Recovered');
        for (const c of openCases) {
          await this.healthRepo.updateCase({
            ...c,
            status: 'Closed',
            notes: c.notes ? `${c.notes} (Closed: Animal deceased)` : 'Closed: Animal deceased',
            recoveryDate: deathDate,
            updatedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.warn('Could not close health cases on animal death:', err);
      }
    }

    // Cancel pending reminders for this animal (Issue #17)
    if (this.reminderRepo) {
      try {
        const tasks = await this.reminderRepo.listTasks();
        const animalTasks = tasks.filter(t => t.linkedRecordId === id && t.status !== 'Completed' && t.status !== 'Cancelled');
        for (const t of animalTasks) {
          await this.reminderRepo.saveTask({ ...t, status: 'Cancelled' });
        }
      } catch (err) {
        console.warn('Could not cancel reminders on animal death:', err);
      }
    }

    // Permanently remove sold animal and its per-animal records so DB stays lightweight
    await this.animalRepo.purgeAnimalCompletely(id);

    return { ...updated, purged: true };
  }

  async bulkUpdateGroup(animalIds: string[], newGroup: string, reason?: string, user: string = 'Operator') {
    const results = [];
    for (const id of animalIds) {
      const res = await this.updateAnimal(id, { group: newGroup }, reason || `Bulk group assignment to ${newGroup}`, user);
      results.push(res);
    }
    return results;
  }

  async getTimeline(animalId: string) {
    const history = await this.animalRepo.getStatusHistory(animalId);
    return history.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}
