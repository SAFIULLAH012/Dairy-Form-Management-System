import React, { useEffect, useState } from 'react';
import { Menu, Plus, Calendar } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { api } from '../api/api.ts';

interface HeaderProps {
  title: string;
  onOpenMobileMenu: () => void;
  onOpenTasks: () => void;
  onQuickAdd: () => void;
  pendingCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  onOpenMobileMenu,
  onQuickAdd,
}) => {
  const [farmAvatar, setFarmAvatar] = useState<string>('');
  const [farmName, setFarmName] = useState<string>('BA Farm');
  const isNativeMobile = Capacitor.isNativePlatform();

  useEffect(() => {
    const loadSettings = () => {
      api.getSettings().then(s => {
        if (s?.logoUrl) setFarmAvatar(s.logoUrl);
        else setFarmAvatar('');
        if (s?.farmName) setFarmName(s.farmName);
      }).catch(() => {});
    };
    loadSettings();
    window.addEventListener('farm-settings-updated', loadSettings);
    window.addEventListener('farm-sync-updated', loadSettings);
    return () => {
      window.removeEventListener('farm-settings-updated', loadSettings);
      window.removeEventListener('farm-sync-updated', loadSettings);
    };
  }, []);

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <header
      style={{
        paddingTop: isNativeMobile
          ? 'max(env(safe-area-inset-top, 20px), 24px)'
          : 'max(env(safe-area-inset-top, 8px), 8px)',
      }}
      className="sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 pb-2 bg-white border-b border-[#E7ECE8] shadow-xs shrink-0"
    >
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          onClick={onOpenMobileMenu}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#77827B] hover:text-[#202923] hover:bg-[#F5F7F6] rounded-xl lg:hidden cursor-pointer shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        {/* Circular Farm Profile Avatar */}
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden border-2 border-[#124B38]/20 bg-[#DDF5E9] flex items-center justify-center shrink-0 shadow-2xs">
          {farmAvatar ? (
            <img src={farmAvatar} alt={farmName} className="w-full h-full object-cover" />
          ) : (
            <span className="text-[11px] font-black text-[#124B38]">
              {(farmName || 'BA').slice(0, 2).toUpperCase()}
            </span>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#77827B]">
            <span className="truncate max-w-[120px]">{farmName}</span>
            <span>/</span>
            <span className="text-[#124B38] font-bold">Management</span>
          </div>
          <h1 className="text-sm sm:text-lg font-black text-[#202923] tracking-tight leading-tight truncate">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F7F6] rounded-xl border border-[#E7ECE8] text-[11px] font-medium text-[#77827B]">
          <Calendar className="w-3.5 h-3.5 text-[#124B38]" />
          <span>{todayStr}</span>
        </div>

        <button
          onClick={onQuickAdd}
          className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Quick Add</span>
        </button>
      </div>
    </header>
  );
};
