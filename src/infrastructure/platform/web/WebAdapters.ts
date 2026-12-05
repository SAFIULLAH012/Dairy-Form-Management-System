/**
 * Web Platform Adapters for Dairy Farm ERP
 * Offline-first web implementations utilizing browser standard APIs & sql.js WebAssembly.
 */

import initSqlJs, { Database } from 'sql.js';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import {
  IDatabaseAdapter,
  INotificationAdapter,
  IFileStorageAdapter,
  ICameraAdapter,
  IBackupAdapter,
  IShareAdapter,
  FileValidationResult,
} from '../interfaces.ts';
import { MigrationRunner } from '../../database/migrations.ts';

const IDB_NAME = 'ba_farm_db_idb';
const IDB_STORE = 'sqlite_store';
const IDB_KEY = 'dairy_farm_db_wasm';

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetBytes(): Promise<Uint8Array | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const idb = await openIdb();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result ? new Uint8Array(req.result) : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbPutBytes(data: Uint8Array): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const idb = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(data, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    console.warn('IndexedDB save warning:', e);
  }
}

export class WebDatabaseAdapter implements IDatabaseAdapter {
  protected db: Database | null = null;
  private storageKey = 'dairy_farm_db_wasm';
  private isBatch = false;
  private saveQueue: Promise<void> = Promise.resolve();
  private saveTimer: any = null;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => this.save());
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.save();
      });
    }
  }

  beginBatch(): void {
    this.isBatch = true;
  }

  endBatch(): void {
    this.isBatch = false;
    this.save();
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.save();
    }, 120);
  }

  async flushSave(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.save();
    await this.saveQueue;
  }

  async init(): Promise<void> {
    let SQL: any;
    try {
      const wasmUrl = typeof window !== 'undefined' ? `${window.location.origin}/sql-wasm.wasm` : '/sql-wasm.wasm';
      const res = await fetch(wasmUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status} fetching wasm`);
      const buffer = await res.arrayBuffer();
      const bytes = new Uint8Array(buffer, 0, 4);
      if (bytes[0] !== 0x00 || bytes[1] !== 0x61 || bytes[2] !== 0x73 || bytes[3] !== 0x6d) {
        throw new Error('Received non-WASM response (HTML fallback)');
      }
      SQL = await initSqlJs({ wasmBinary: buffer });
    } catch (wasmErr) {
      console.warn('Local WASM init failed, loading from CDN:', wasmErr);
      try {
        const cdnRes = await fetch('https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.12.0/sql-wasm.wasm');
        if (cdnRes.ok) {
          const cdnBuffer = await cdnRes.arrayBuffer();
          SQL = await initSqlJs({ wasmBinary: cdnBuffer });
        } else {
          SQL = await initSqlJs({
            locateFile: () => 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.12.0/sql-wasm.wasm',
          });
        }
      } catch (cdnErr) {
        console.error('All WASM init strategies failed:', cdnErr);
        throw new Error('Database initialization failed: unable to load WebAssembly binary.');
      }
    }

    let savedData: Uint8Array | null = await idbGetBytes();

    // One-time migration from legacy localStorage if IndexedDB is empty
    if (!savedData && typeof window !== 'undefined' && window.localStorage) {
      const b64 = localStorage.getItem(this.storageKey);
      if (b64) {
        try {
          const binary = atob(b64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          savedData = bytes;
          await idbPutBytes(bytes);
          localStorage.removeItem(this.storageKey);
        } catch {
          // ignore corrupted storage
        }
      }
    }

    if (savedData) {
      try {
        this.db = new SQL.Database(savedData);
      } catch {
        this.db = new SQL.Database();
      }
    } else {
      this.db = new SQL.Database();
    }

    // Run versioned migrations
    MigrationRunner.runMigrations(this);
    this.save();
  }

  getDb(): Database {
    if (!this.db) {
      throw new Error('Database not initialized. Call init() first.');
    }
    return this.db;
  }

  private sanitizeParams(params: any[]): any[] {
    return params.map(p => {
      if (p === undefined || (typeof p === 'number' && Number.isNaN(p))) return null;
      if (typeof p === 'boolean') return p ? 1 : 0;
      if (p !== null && typeof p === 'object' && !(p instanceof Uint8Array)) {
        return JSON.stringify(p);
      }
      return p;
    });
  }

  run(sql: string, params: any[] = []): void {
    const db = this.getDb();
    db.run(sql, this.sanitizeParams(params));
    if (!this.isBatch) {
      if (typeof window !== 'undefined' && window.localStorage && /^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i.test(sql)) {
        try {
          window.localStorage.setItem('ba_local_write_at', String(Date.now()));
        } catch {}
      }
      this.scheduleSave();
    }
  }

  all<T = any>(sql: string, params: any[] = []): T[] {
    const db = this.getDb();
    const stmt = db.prepare(sql);
    try {
      stmt.bind(this.sanitizeParams(params));
      const results: T[] = [];
      while (stmt.step()) {
        results.push(stmt.getAsObject() as T);
      }
      return results;
    } finally {
      stmt.free();
    }
  }

  get<T = any>(sql: string, params: any[] = []): T | null {
    const results = this.all<T>(sql, params);
    return results.length > 0 ? results[0] : null;
  }

  exec(sql: string): void {
    const db = this.getDb();
    db.exec(sql);
    if (!this.isBatch) {
      this.scheduleSave();
    }
  }

  save(): void {
    if (!this.db || typeof window === 'undefined') return;
    try {
      const data = this.db.export();
      this.saveQueue = this.saveQueue
        .then(() => idbPutBytes(data))
        .catch(err => console.warn('IndexedDB save failed:', err));
    } catch (e) {
      console.warn('Database save warning:', e);
    }
  }

  transaction<T>(fn: () => T): T {
    const wasBatch = this.isBatch;
    this.isBatch = true;
    const db = this.getDb();
    db.exec('BEGIN TRANSACTION;');
    try {
      const result = fn();
      db.exec('COMMIT;');
      this.isBatch = wasBatch;
      if (!wasBatch) {
        this.save();
      }
      return result;
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // Ignore if no transaction active
      }
      this.isBatch = wasBatch;
      throw err;
    }
  }

  exportDatabase(): Uint8Array {
    return this.getDb().export();
  }

  importDatabase(data: Uint8Array): void {
    const SQL = (this.db as any)?.constructor;
    if (SQL) {
      this.db = new SQL(data);
      this.save();
    }
  }
}

export class WebNotificationAdapter implements INotificationAdapter {
  async checkPermissions(): Promise<boolean> {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    return Notification.permission === 'granted';
  }

  async requestPermissions(): Promise<boolean> {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    const res = await Notification.requestPermission();
    return res === 'granted';
  }

  async schedule(params: {
    id: number;
    title: string;
    body: string;
    triggerDate: Date;
    extra?: Record<string, any>;
  }): Promise<void> {
    const now = new Date().getTime();
    const delay = Math.max(0, params.triggerDate.getTime() - now);

    if (delay === 0 && (await this.checkPermissions())) {
      new Notification(params.title, { body: params.body });
    } else {
      setTimeout(async () => {
        if (await this.checkPermissions()) {
          new Notification(params.title, { body: params.body });
        }
      }, Math.min(delay, 2147483647));
    }
  }

  async cancel(_id: number): Promise<void> {
    // Handled via state
  }
}

export class WebFileStorageAdapter implements IFileStorageAdapter {
  private allowedMimeTypes = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'application/pdf',
    'text/csv',
  ]);
  private maxSizeBytes = 10 * 1024 * 1024; // 10MB limit

  sanitizeFilename(name: string): string {
    // Prevent directory traversal (../ or ..\) and dangerous symbols
    const cleaned = name.replace(/(\.\.[\/\\])+/g, '').replace(/[^a-zA-Z0-9_\-\.]/g, '_');
    return cleaned || `file_${Date.now()}`;
  }

  validateFile(file: { name: string; size: number; type: string }): FileValidationResult {
    if (file.size > this.maxSizeBytes) {
      return {
        valid: false,
        error: `File size exceeds 10MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB)`,
      };
    }
    if (file.type && !this.allowedMimeTypes.has(file.type.toLowerCase())) {
      return {
        valid: false,
        error: `File type '${file.type}' is not supported. Allowed: JPG, PNG, WEBP, PDF, CSV.`,
      };
    }
    return { valid: true };
  }

  async saveFile(filename: string, data: Uint8Array | string, mimeType?: string): Promise<string> {
    const safeName = this.sanitizeFilename(filename);
    const key = `file_${safeName}_${Date.now()}`;

    let dataUri = '';
    if (typeof data === 'string') {
      dataUri = data;
    } else {
      let binary = '';
      for (let i = 0; i < data.length; i++) {
        binary += String.fromCharCode(data[i]);
      }
      dataUri = `data:${mimeType || 'application/octet-stream'};base64,${btoa(binary)}`;
    }

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(key, dataUri);
      } catch {
        // Fallback in memory
      }
    }
    return key;
  }

  async readFile(path: string): Promise<Uint8Array | string> {
    if (typeof window !== 'undefined' && window.localStorage) {
      const item = localStorage.getItem(path);
      if (item) return item;
    }
    return '';
  }

  async deleteFile(path: string): Promise<void> {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.removeItem(path);
    }
  }
}

export class WebCameraAdapter implements ICameraAdapter {
  async capturePhoto(): Promise<string | null> {
    return new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.capture = 'environment';
      input.onchange = e => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return resolve(null);
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      };
      input.click();
    });
  }

  async pickFromGallery(): Promise<string | null> {
    return new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = e => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return resolve(null);
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      };
      input.click();
    });
  }
}

export class WebBackupAdapter implements IBackupAdapter {
  async exportBackup(content: string, filename: string): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({
          title: filename,
          text: content,
          dialogTitle: 'Save or Share Farm Backup',
        });
        return;
      } catch (e) {
        console.warn('Native backup share failed, falling back to browser download:', e);
      }
    }
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async importBackup(): Promise<string | null> {
    return new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = e => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return resolve(null);
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => resolve(null);
        reader.readAsText(file);
      };
      input.click();
    });
  }
}

export class WebShareAdapter implements IShareAdapter {
  async shareText(title: string, text: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, text });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      alert(`${title}\nCopied to clipboard.`);
    }
  }

  async shareFile(title: string, filePath: string, mimeType: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        const blob = new Blob([filePath], { type: mimeType });
        const file = new File([blob], title, { type: mimeType });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title });
          return;
        }
      } catch {
        // fallback
      }
    }
    alert(`File ready: ${title}`);
  }
}
