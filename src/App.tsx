import React, { useState, useEffect, useRef } from 'react';
import { Sidebar, NavItem } from './components/Sidebar.tsx';
import { Header } from './components/Header.tsx';
import { QuickAddModal } from './components/QuickAddModal.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { CowProfilesPage } from './pages/CowProfilesPage.tsx';
import { MilkPage } from './pages/MilkPage.tsx';
import { SalesPage } from './pages/SalesPage.tsx';
import { FeedPage } from './pages/FeedPage.tsx';
import { InventoryPage } from './pages/InventoryPage.tsx';
import { HealthPage } from './pages/HealthPage.tsx';
import { BreedingPage } from './pages/BreedingPage.tsx';
import { RemindersPage } from './pages/RemindersPage.tsx';
import { WorkersPage } from './pages/WorkersPage.tsx';
import { ExpensesPage } from './pages/ExpensesPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { api } from './api/api.ts';
import { Capacitor } from '@capacitor/core';
import { Bell, X, ArrowRight, Milk } from 'lucide-react';

function playShiftReminderSound() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now);
    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(659.25, now + 0.18);
    gain2.gain.setValueAtTime(0.22, now + 0.18);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.18);
    osc2.stop(now + 0.65);

    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(783.99, now + 0.38);
    gain3.gain.setValueAtTime(0.25, now + 0.38);
    gain3.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    osc3.start(now + 0.38);
    osc3.stop(now + 1.1);
  } catch {
    // AudioContext blocked or unsupported
  }
}

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavItem>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [autoOpenTarget, setAutoOpenTarget] = useState<{ tab: NavItem; nonce: number } | null>(null);
  const [focusedAnimalId, setFocusedAnimalId] = useState<string | null>(null);
  const [prefillBreeding, setPrefillBreeding] = useState<{ animalId: string; event?: string; nonce: number } | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [activeShiftAlert, setActiveShiftAlert] = useState<{ shiftName: string; time: string } | null>(null);

  const alertedKeysRef = useRef<Set<string>>(new Set());
  const autoSyncBusyRef = useRef(false);
  const lastSyncMarkerRef = useRef<string>('');

  const handleQuickAddNavigate = (tab: NavItem) => {
    setCurrentTab(tab);
    setAutoOpenTarget({ tab, nonce: Date.now() });
  };

  const fetchPendingCount = async () => {
    try {
      const summary = await api.getNotificationsSummary();
      setPendingCount(summary.totalPending || 0);
    } catch {
      // offline / starting up
    }
  };

  useEffect(() => {
    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 15000);
    return () => clearInterval(interval);
  }, []);

  // Silent 3-second auto-sync & live UI refresh when connected
  useEffect(() => {
    const canRefreshUiSafely = () => {
      const tag = document.activeElement?.tagName || '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return false;
      if (document.querySelector('.fixed.inset-0')) return false;
      return true;
    };

    const tick = async () => {
      if (autoSyncBusyRef.current) return;
      autoSyncBusyRef.current = true;
      try {
        const isMobileApk = Capacitor.isNativePlatform();

        if (isMobileApk) {
          const paired = localStorage.getItem('ba_sync_paired') === '1';
          const pending = localStorage.getItem('ba_sync_pending') === '1';
          const peerUrl = localStorage.getItem('ba_sync_peer_url') || '';
          const pin = localStorage.getItem('ba_sync_peer_pin') || '';
          if ((!paired && !pending) || !peerUrl || !pin) return;

          const fallbacks: string[] = (() => {
            try { return JSON.parse(localStorage.getItem('ba_sync_fallback_urls') || '[]'); } catch { return []; }
          })();

          const normalizeLocal = (u: string) =>
            u
              .trim()
              .replace(/\/+$/, '')
              .replace(/^https:\/\/(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|localhost)/i, 'http://$1');

          const probeUrls = Array.from(new Set([normalizeLocal(peerUrl), ...fallbacks.map(normalizeLocal)])).filter(Boolean);
          let reachableUrl = '';
          let remoteInfo: any = null;
          for (const candidate of probeUrls) {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 2000);
            try {
              const pingRes = await fetch(`${candidate}/api/sync/info`, { signal: ctrl.signal });
              if (pingRes.ok) {
                remoteInfo = await pingRes.json();
                reachableUrl = candidate;
                break;
              }
            } catch {
              // try next candidate
            } finally {
              clearTimeout(timer);
            }
          }
          if (!remoteInfo || !reachableUrl) return; // Laptop unreachable right now; skip silently

          if (reachableUrl !== normalizeLocal(peerUrl)) {
            localStorage.setItem('ba_sync_peer_url', reachableUrl);
          }
          if (Array.isArray(remoteInfo.lanUrls) && remoteInfo.lanUrls.length > 0) {
            localStorage.setItem('ba_sync_fallback_urls', JSON.stringify(remoteInfo.lanUrls));
          }

          const localWriteAt = Number(localStorage.getItem('ba_local_write_at') || '0');
          const lastSyncedWriteAt = Number(localStorage.getItem('ba_last_synced_write_at') || '0');
          const remoteVersion = String(remoteInfo.dataVersion ?? remoteInfo.lastSyncAt ?? '');

          const localChanged = localWriteAt > lastSyncedWriteAt;
          const remoteChanged = Boolean(remoteVersion && remoteVersion !== lastSyncMarkerRef.current);
          if (!pending && !localChanged && !remoteChanged) return;

          const res: any = await api.syncWithPeer(reachableUrl, pin, remoteInfo.lanUrls || fallbacks);
          if (res?.pendingApproval) {
            localStorage.removeItem('ba_sync_paired');
            localStorage.setItem('ba_sync_pending', '1');
            return;
          }
          localStorage.removeItem('ba_sync_pending');
          localStorage.setItem('ba_sync_paired', '1');
          localStorage.setItem('ba_last_synced_write_at', localStorage.getItem('ba_local_write_at') || String(Date.now()));
          lastSyncMarkerRef.current = String(res?.dataVersion ?? remoteVersion ?? '');

          const deletedCount = Array.isArray(res?.authoritativeBackup?.data?.deletions) ? res.authoritativeBackup.data.deletions.length : 0;
          if ((res?.summary?.pushedCount ?? 0) > 0 || (res?.summary?.pulledCount ?? 0) > 0 || deletedCount > 0) {
            fetchPendingCount();
            if (canRefreshUiSafely()) {
              window.dispatchEvent(new CustomEvent('farm-sync-updated'));
            }
          }
        } else {
          const [info, devs] = await Promise.all([
            api.getSyncInfo().catch(() => null),
            api.getSyncDevices().catch(() => []),
          ]);
          const pendingDevices = Array.isArray(devs) ? devs.filter((d: any) => d.status === 'pending').length : 0;
          const marker = `${info?.dataVersion || ''}|${info?.lastSyncAt || ''}|${pendingDevices}`;
          if (!lastSyncMarkerRef.current) {
            lastSyncMarkerRef.current = marker;
            return;
          }
          if (marker !== lastSyncMarkerRef.current) {
            lastSyncMarkerRef.current = marker;
            fetchPendingCount();
            if (canRefreshUiSafely()) {
              window.dispatchEvent(new CustomEvent('farm-sync-updated'));
            }
          }
        }
      } catch (err: any) {
        if (err?.message?.includes('PIN') || err?.message?.includes('rejected')) {
          try { localStorage.removeItem('ba_sync_paired'); } catch {}
        }
      } finally {
        autoSyncBusyRef.current = false;
      }
    };

    const syncInterval = setInterval(tick, 2000);
    let eventSource: EventSource | null = null;
    if (!Capacitor.isNativePlatform() && typeof EventSource !== 'undefined') {
      try {
        eventSource = new EventSource('/api/sync/events');
        eventSource.onmessage = () => {
          tick();
        };
      } catch {}
    }
    return () => {
      clearInterval(syncInterval);
      eventSource?.close();
    };
  }, []);

  // Strict Local-Date & Due-Time Notification Engine (Milking & Health shift notifications removed)
  useEffect(() => {
    const checkDueReminders = async () => {
      try {
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const tasks = await api.getTasks();
        if (!Array.isArray(tasks)) return;

        let notifiedMap: Record<string, boolean> = {};
        try {
          notifiedMap = JSON.parse(localStorage.getItem('ba_notified_tasks') || '{}');
        } catch {}

        for (const t of tasks) {
          if (t.status === 'Completed' || t.status === 'Cancelled') continue;
          if (t.sourceModule === 'milk' || t.autoKey?.startsWith('DAILY_MILK_')) continue;
          if (t.sourceModule === 'health' || t.sourceModule === 'vaccination') continue;
          const targetTime = t.dueTime || '09:00';
          if (t.dueDate === todayStr && hhmm >= targetTime) {
            const flagKey = `${t.id}_${t.dueDate}`;
            if (!notifiedMap[flagKey] && !alertedKeysRef.current.has(flagKey)) {
              alertedKeysRef.current.add(flagKey);
              notifiedMap[flagKey] = true;
              try {
                localStorage.setItem('ba_notified_tasks', JSON.stringify(notifiedMap));
              } catch {}
              setActiveShiftAlert({ shiftName: t.title, time: targetTime });
              playShiftReminderSound();
              break;
            }
          }
        }
      } catch {
        // ignore offline errors
      }
    };

    checkDueReminders();
    const remInterval = setInterval(checkDueReminders, 30000);
    return () => clearInterval(remInterval);
  }, []);

  // Auto-dismiss alert after 15 seconds
  useEffect(() => {
    if (!activeShiftAlert) return;
    const t = setTimeout(() => {
      setActiveShiftAlert(null);
    }, 15000);
    return () => clearTimeout(t);
  }, [activeShiftAlert]);

  const pageTitles: Record<NavItem, string> = {
    dashboard: 'Farm Dashboard',
    cowprofiles: 'All Cow Profiles',
    breeding: 'Breeding, Calving & Calf Growth',
    health: 'Health, Treatments & Vaccination Schedule',
    milk: 'Daily Milk Production',
    deliveries: 'Milk Sales & Instant Cash Invoices',
    feed: 'Daily Feed',
    inventory: 'Inventory & Stock Management',
    expenses: 'Farm Expenses & Cash Out',
    workers: 'Workers, Advances & Salary',
    tasks: 'Task & Reminder Engine',
    settings: 'Farm Settings, Milking Shifts & Backup',
  };

  return (
    <div className="h-[100dvh] max-h-[100dvh] w-full max-w-screen overflow-hidden bg-[#f3f6f4] text-stone-900 flex font-sans antialiased">
      {/* Automated Milking Shift Alert Banner */}
      {activeShiftAlert && (
        <div className="fixed top-4 right-4 z-50 animate-in slide-in-from-top-4 duration-300">
          <div className="bg-[#103b2a] text-white px-4 py-3 rounded-2xl shadow-2xl border border-emerald-500/40 flex items-center gap-3 max-w-md">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0 text-emerald-300">
              <Milk className="w-5 h-5 animate-bounce" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300 uppercase tracking-wide">
                <Bell className="w-3.5 h-3.5 animate-pulse" />
                <span>9:00 AM Farm Reminder · {activeShiftAlert.time}</span>
              </div>
              <div className="text-sm font-extrabold truncate">
                {activeShiftAlert.shiftName}
              </div>
            </div>
            <button
              onClick={() => {
                setCurrentTab('tasks');
                setActiveShiftAlert(null);
              }}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow cursor-pointer transition-colors"
            >
              <span>View</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setActiveShiftAlert(null)}
              className="p-1 text-stone-400 hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={tab => {
          setCurrentTab(tab);
          setAutoOpenTarget(null);
          fetchPendingCount();
        }}
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        pendingCount={pendingCount}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 h-[100dvh] max-h-[100dvh] overflow-hidden">
        {/* Top Header */}
        <Header
          title={pageTitles[currentTab] || 'Farm Management'}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onOpenTasks={() => {
            setCurrentTab('tasks');
            setAutoOpenTarget(null);
          }}
          onQuickAdd={() => setIsQuickAddOpen(true)}
          pendingCount={pendingCount}
        />

        {/* Content body - Zero-scrolling on desktop, smooth vertical scroll & horizontal-only table scroll on mobile */}
        <main className="flex-1 p-2 sm:p-2.5 lg:p-3 overflow-y-auto overflow-x-hidden lg:overflow-hidden block lg:flex lg:flex-col min-h-0">
          <ErrorBoundary>
            {currentTab === 'dashboard' && (
              <DashboardPage
                onNavigate={tab => {
                  setCurrentTab(tab);
                  setAutoOpenTarget(null);
                }}
                onOpenQuickAdd={() => setIsQuickAddOpen(true)}
              />
            )}
            {currentTab === 'cowprofiles' && (
              <CowProfilesPage
                autoOpenNonce={autoOpenTarget?.tab === 'cowprofiles' ? autoOpenTarget.nonce : 0}
                focusedAnimalId={focusedAnimalId}
                onClearFocusedAnimal={() => setFocusedAnimalId(null)}
                onOpenBreedingForRepeatHeat={animalId => {
                  setPrefillBreeding({ animalId, event: 'Natural Heat', nonce: Date.now() });
                  setCurrentTab('breeding');
                  setAutoOpenTarget(null);
                }}
              />
            )}
            {currentTab === 'milk' && (
              <MilkPage autoOpenNonce={autoOpenTarget?.tab === 'milk' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'deliveries' && (
              <SalesPage autoOpenNonce={autoOpenTarget?.tab === 'deliveries' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'feed' && (
              <FeedPage autoOpenNonce={autoOpenTarget?.tab === 'feed' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'inventory' && (
              <InventoryPage autoOpenNonce={autoOpenTarget?.tab === 'inventory' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'health' && (
              <HealthPage autoOpenNonce={autoOpenTarget?.tab === 'health' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'breeding' && (
              <BreedingPage
                autoOpenNonce={autoOpenTarget?.tab === 'breeding' ? autoOpenTarget.nonce : 0}
                prefillBreeding={prefillBreeding}
                onOpenCowProfile={animalId => {
                  setFocusedAnimalId(animalId);
                  setCurrentTab('cowprofiles');
                  setAutoOpenTarget(null);
                }}
              />
            )}
            {currentTab === 'tasks' && (
              <RemindersPage
                onNavigateToModule={mod => {
                  setCurrentTab(mod);
                  setAutoOpenTarget(null);
                }}
                autoOpenNonce={autoOpenTarget?.tab === 'tasks' ? autoOpenTarget.nonce : 0}
              />
            )}
            {currentTab === 'workers' && (
              <WorkersPage autoOpenNonce={autoOpenTarget?.tab === 'workers' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'expenses' && (
              <ExpensesPage autoOpenNonce={autoOpenTarget?.tab === 'expenses' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'settings' && <SettingsPage />}
          </ErrorBoundary>
        </main>
      </div>

      {/* Quick Add Modal */}
      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onNavigate={handleQuickAddNavigate}
      />
    </div>
  );
}
