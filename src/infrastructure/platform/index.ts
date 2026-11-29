/**
 * Platform Adapters Factory & Registry for Dairy Farm ERP
 * Tailored for Windows Laptop / Desktop (Electron) and Web environment.
 */

import { Capacitor } from '@capacitor/core';
import { PlatformAdapters } from './interfaces.ts';
import {
  WebDatabaseAdapter,
  WebNotificationAdapter,
  WebFileStorageAdapter,
  WebCameraAdapter,
  WebBackupAdapter,
  WebShareAdapter,
} from './web/WebAdapters.ts';

let activeAdapters: PlatformAdapters | null = null;

export function getPlatformAdapters(): PlatformAdapters {
  if (activeAdapters) {
    return activeAdapters;
  }

  const isNative = Capacitor.isNativePlatform();
  const isElectron =
    typeof window !== 'undefined' &&
    (window.navigator.userAgent.toLowerCase().includes('electron') ||
      (window as any).process?.versions?.electron !== undefined);

  const adapters: PlatformAdapters = {
    db: new WebDatabaseAdapter(),
    notifications: new WebNotificationAdapter(),
    storage: new WebFileStorageAdapter(),
    camera: new WebCameraAdapter(),
    backup: new WebBackupAdapter(),
    share: new WebShareAdapter(),
    isNative,
    platform: isNative ? 'android' : isElectron ? 'desktop' : 'web',
  };

  activeAdapters = adapters;
  return adapters;
}
