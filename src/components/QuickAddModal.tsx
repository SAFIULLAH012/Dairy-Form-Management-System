import React from 'react';
import { Modal } from './Modal.tsx';
import { NavItem } from './Sidebar.tsx';
import {
  ChevronRight,
  Milk,
  Wheat,
  Stethoscope,
  Truck,
  Receipt,
  Bell,
  GitBranch,
  Package,
  UserCheck,
  LayoutGrid,
} from 'lucide-react';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: NavItem) => void;
}

export const QuickAddModal: React.FC<QuickAddModalProps> = ({ isOpen, onClose, onNavigate }) => {
  const actions = [
    { label: 'Register New Cattle', tab: 'cowprofiles' as NavItem, icon: LayoutGrid, desc: 'Add cow, heifer or breeding bull' },
    { label: 'Log Daily Milk Yield', tab: 'milk' as NavItem, icon: Milk, desc: 'Record shift milk production' },
    { label: 'Record Daily Feed', tab: 'feed' as NavItem, icon: Wheat, desc: 'Distribute silage or vanda ration' },
    { label: 'Inventory Stock Movement', tab: 'inventory' as NavItem, icon: Package, desc: 'Stock in, usage or wastage' },
    { label: 'Veterinary & Vaccination', tab: 'health' as NavItem, icon: Stethoscope, desc: 'Clinical illness or vaccine shot' },
    { label: 'Breeding & Insemination', tab: 'breeding' as NavItem, icon: GitBranch, desc: 'Log A.I. service or calving event' },
    { label: 'Milk Sale Invoice', tab: 'deliveries' as NavItem, icon: Truck, desc: 'Instant cash milk delivery receipt' },
    { label: 'Record Farm Expense', tab: 'expenses' as NavItem, icon: Receipt, desc: 'Cash outlay, feed, or utilities' },
    { label: 'Worker Advance & Payroll', tab: 'workers' as NavItem, icon: UserCheck, desc: 'Staff advance or salary record' },
    { label: 'Create Custom Task', tab: 'tasks' as NavItem, icon: Bell, desc: 'Schedule follow-up reminder' },
  ];

  return (
    <Modal
      title="Quick Add Action"
      subtitle="Select an operation to jump directly to its entry form"
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {actions.map(action => {
          const Icon = action.icon;
          return (
            <button
              key={action.tab}
              onClick={() => {
                onNavigate(action.tab);
                onClose();
              }}
              className="p-3.5 bg-white hover:bg-[#F1FAF5] hover:border-[#1A7254]/40 border border-[#E7ECE8] rounded-[16px] text-left transition-all duration-150 flex items-center justify-between cursor-pointer group shadow-2xs hover:shadow-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#F5F7F6] group-hover:bg-[#DDF5E9] text-[#124B38] flex items-center justify-center shrink-0 transition-colors">
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="font-extrabold text-[#202923] text-xs group-hover:text-[#124B38] transition-colors truncate">
                    {action.label}
                  </div>
                  <div className="text-[11px] text-[#77827B] truncate">
                    {action.desc}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#77827B] group-hover:text-[#124B38] group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          );
        })}
      </div>
    </Modal>
  );
};
