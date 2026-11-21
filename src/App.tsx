import React, { useState, useEffect } from 'react';
import { Sidebar, NavItem } from './components/Sidebar.tsx';
import { Header } from './components/Header.tsx';
import { QuickAddModal } from './components/QuickAddModal.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { AnimalsPage } from './pages/AnimalsPage.tsx';
import { MaleAnimalsPage } from './pages/MaleAnimalsPage.tsx';
import { CowProfilesPage } from './pages/CowProfilesPage.tsx';
import { MilkPage } from './pages/MilkPage.tsx';
import { SalesPage } from './pages/SalesPage.tsx';
import { CustomersPage } from './pages/CustomersPage.tsx';
import { FeedPage } from './pages/FeedPage.tsx';
import { InventoryPage } from './pages/InventoryPage.tsx';
import { HealthPage } from './pages/HealthPage.tsx';
import { VaccinationPage } from './pages/VaccinationPage.tsx';
import { BreedingPage } from './pages/BreedingPage.tsx';
import { RemindersPage } from './pages/RemindersPage.tsx';
import { WorkersPage } from './pages/WorkersPage.tsx';
import { ExpensesPage } from './pages/ExpensesPage.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { AuditReportPage } from './pages/AuditReportPage.tsx';
import { AllCowsMasterReportPage } from './pages/AllCowsMasterReportPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { api } from './api/api.ts';

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavItem>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [autoOpenTarget, setAutoOpenTarget] = useState<{ tab: NavItem; nonce: number } | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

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

  const pageTitles: Record<NavItem, string> = {
    dashboard: 'Farm Dashboard',
    animals: 'Female Herd Management',
    male: 'Male Animals',
    cowprofiles: 'All Cow Profiles',
    milk: 'Daily Milk Production',
    deliveries: 'Milk Sales & Invoices',
    customers: 'Customers & Receivables',
    feed: 'Daily Feed (Maund/KG)',
    inventory: 'Inventory & Stock Management',
    health: 'Health & Veterinary Cases',
    vaccination: 'Vaccination & Deworming Schedule',
    breeding: 'Breeding, Calving & Calf Growth',
    tasks: 'Task & Reminder Engine',
    workers: 'Workers, Advances & Salary',
    expenses: 'Farm Expenses & Cash Out',
    reports: 'Financial & Operational Reports',
    audit: 'Custom Date Farm Audit',
    cowmaster: 'All Cows Master Report',
    settings: 'Farm Settings, Health & Backup',
  };

  return (
    <div className="min-h-screen bg-[#f3f6f4] text-stone-900 flex font-sans antialiased">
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
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Header */}
        <Header
          title={pageTitles[currentTab]}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onOpenTasks={() => {
            setCurrentTab('tasks');
            setAutoOpenTarget(null);
          }}
          onQuickAdd={() => setIsQuickAddOpen(true)}
          pendingCount={pendingCount}
        />

        {/* Content body */}
        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">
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
            {currentTab === 'animals' && (
              <AnimalsPage autoOpenNonce={autoOpenTarget?.tab === 'animals' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'male' && (
              <MaleAnimalsPage autoOpenNonce={autoOpenTarget?.tab === 'male' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'cowprofiles' && <CowProfilesPage />}
            {currentTab === 'milk' && (
              <MilkPage autoOpenNonce={autoOpenTarget?.tab === 'milk' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'deliveries' && (
              <SalesPage autoOpenNonce={autoOpenTarget?.tab === 'deliveries' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'customers' && (
              <CustomersPage autoOpenNonce={autoOpenTarget?.tab === 'customers' ? autoOpenTarget.nonce : 0} />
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
            {currentTab === 'vaccination' && (
              <VaccinationPage autoOpenNonce={autoOpenTarget?.tab === 'vaccination' ? autoOpenTarget.nonce : 0} />
            )}
            {currentTab === 'breeding' && (
              <BreedingPage autoOpenNonce={autoOpenTarget?.tab === 'breeding' ? autoOpenTarget.nonce : 0} />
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
            {currentTab === 'reports' && <ReportsPage />}
            {currentTab === 'audit' && <AuditReportPage />}
            {currentTab === 'cowmaster' && <AllCowsMasterReportPage />}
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
