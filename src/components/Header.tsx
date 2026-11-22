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
    <header className="sticky top-0 z-30 flex items-center justify-between px-5 py-3.5 bg-white border-b border-[#E7ECE8] shadow-xs shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="p-1.5 text-[#77827B] hover:text-[#202923] hover:bg-[#F5F7F6] rounded-xl lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#77827B]">
            <span>BA Farm</span>
            <span>/</span>
            <span className="text-[#124B38] font-bold">Management</span>
          </div>
          <h1 className="text-lg font-black text-[#202923] tracking-tight truncate">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F7F6] rounded-xl border border-[#E7ECE8] text-[11px] font-medium text-[#77827B]">
          <Calendar className="w-3.5 h-3.5 text-[#124B38]" />
          <span>{todayStr}</span>
        </div>

        <button
          onClick={onOpenTasks}
          className="relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#202923] bg-[#F5F7F6] hover:bg-[#E7ECE8] rounded-xl border border-[#E7ECE8] transition-all cursor-pointer shadow-2xs"
          title="View Pending Reminders & Tasks"
        >
          <Bell className="w-3.5 h-3.5 text-[#124B38]" />
          <span className="hidden sm:inline">Tasks</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
              pendingCount > 0
                ? 'bg-[#E9A23B] text-[#0C382B]'
                : 'bg-stone-200 text-[#77827B]'
            }`}
          >
            {pendingCount}
          </span>
        </button>

        <button
          onClick={onQuickAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#124B38] hover:bg-[#0C382B] rounded-xl shadow-xs transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Quick Add</span>
        </button>
      </div>
    </header>
  );
};
