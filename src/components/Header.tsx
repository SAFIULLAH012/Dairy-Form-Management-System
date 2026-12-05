import React from 'react';
import { Menu, Bell, Plus, Calendar } from 'lucide-react';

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
  onOpenTasks,
  onQuickAdd,
  pendingCount,
}) => {
  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-white border-b border-[#E7ECE8] shadow-xs shrink-0">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          onClick={onOpenMobileMenu}
          className="p-1.5 text-[#77827B] hover:text-[#202923] hover:bg-[#F5F7F6] rounded-xl lg:hidden cursor-pointer shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#77827B]">
            <span>BA Farm</span>
            <span>/</span>
            <span className="text-[#124B38] font-bold">Management</span>
          </div>
          <h1 className="text-sm sm:text-lg font-black text-[#202923] tracking-tight leading-tight">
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
