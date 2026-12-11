import React, { useState, useEffect } from 'react';
import { api } from '../api/api.ts';
import { Capacitor } from '@capacitor/core';
import {
  LayoutDashboard,
  Milk,
  Truck,
  Wheat,
  Package,
  Stethoscope,
  GitBranch,
  Bell,
  UserCheck,
  Receipt,
  Settings,
  LayoutGrid,
  Sparkles,
  Database,
  ChevronRight,
} from 'lucide-react';

export type NavItem =
  | 'dashboard'
  | 'cowprofiles'
  | 'breeding'
  | 'health'
  | 'milk'
  | 'feed'
  | 'inventory'
  | 'deliveries'
  | 'expenses'
  | 'workers'
  | 'tasks'
  | 'settings';

interface SidebarProps {
  currentTab: NavItem;
  onSelectTab: (tab: NavItem) => void;
  isOpen: boolean;
  onClose: () => void;
  pendingCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpen,
  onClose,
  pendingCount,
}) => {
  const [farmName, setFarmName] = useState('BA Farm');

  useEffect(() => {
    api.getSettings().then(res => {
      if (res && res.farmName) setFarmName(res.farmName);
    }).catch(console.error);
  }, []);

  const sections = [
    {
      group: 'Overview',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'tasks', label: 'Tasks & Reminders', icon: Bell, badge: pendingCount },
      ],
    },
    {
      group: 'Herd Management',
      items: [
        { id: 'cowprofiles', label: 'All Cow Profiles', icon: LayoutGrid },
        { id: 'breeding', label: 'Breeding & Calves', icon: GitBranch },
        { id: 'health', label: 'Health & Vet', icon: Stethoscope },
      ],
    },
    {
      group: 'Daily Operations',
      items: [
        { id: 'milk', label: 'Milk Production', icon: Milk },
        { id: 'feed', label: 'Daily Feed', icon: Wheat },
        { id: 'inventory', label: 'Inventory & Stock', icon: Package },
      ],
    },
    {
      group: 'Sales & Finance',
      items: [
        { id: 'deliveries', label: 'Milk Sales & Invoices', icon: Truck },
        { id: 'expenses', label: 'Expenses & Cash Out', icon: Receipt },
        { id: 'workers', label: 'Workers & Advances', icon: UserCheck },
      ],
    },
    {
      group: 'System',
      items: [
        { id: 'settings', label: Capacitor.isNativePlatform() ? 'Sync' : 'Settings, Health & Backup', icon: Settings },
      ],
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-64 bg-gradient-to-b from-[#0C382B] via-[#0E3E30] to-[#0A2E23] text-white flex flex-col transition-transform duration-200 ease-in-out border-r border-[#164c36]/80 shadow-2xl ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div
          style={{ paddingTop: 'max(env(safe-area-inset-top, 20px), 20px)' }}
          className="px-4.5 pb-4.5 border-b border-white/10 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1A7254] to-[#124B38] border border-[#DDF5E9]/20 flex items-center justify-center shadow-md shrink-0">
              <span className="text-white font-black text-base tracking-wider font-mono">BA</span>
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-sm tracking-tight text-white truncate">
                {farmName}
              </h1>
              <p className="text-[10px] text-[#DDF5E9]/70 font-medium tracking-wide">
                Enterprise Dairy ERP
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Section */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3.5 space-y-4 text-xs font-medium">
          {sections.map(sec => (
            <div key={sec.group}>
              <div className="px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wider text-[#DDF5E9]/50">
                {sec.group}
              </div>
              <div className="mt-1 space-y-0.5">
                {sec.items.map(item => {
                  const Icon = item.icon;
                  const isActive = currentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onSelectTab(item.id as NavItem);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-all duration-150 cursor-pointer group ${
                        isActive
                          ? 'bg-[#1A7254] text-white font-bold shadow-sm'
                          : 'text-stone-300/90 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            isActive ? 'text-[#DDF5E9]' : 'text-stone-400 group-hover:text-emerald-200'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="px-1.5 py-0.2 text-[9.5px] font-extrabold rounded-full bg-[#E9A23B] text-[#0C382B] shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Status Section */}
        <div className="p-3.5 border-t border-white/10 bg-[#07241B] text-[11px] text-stone-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="relative flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-[#16A36A]"></span>
              <span className="absolute w-3 h-3 rounded-full bg-[#16A36A]/30 animate-ping"></span>
            </div>
            <span className="font-semibold text-stone-300 text-[11px]">Database Live</span>
          </div>
          <span className="text-[10px] text-[#DDF5E9]/60 font-mono tracking-wider">v1.2</span>
        </div>
      </aside>
    </>
  );
};
