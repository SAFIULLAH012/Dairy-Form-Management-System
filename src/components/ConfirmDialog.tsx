import React from 'react';
import { Modal } from './Modal.tsx';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title?: string;
  message?: string;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title = 'Confirm Delete',
  message = 'Are you sure you want to delete this record? This action cannot be undone.',
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
  loading = false,
}) => {
  return (
    <Modal
      title={title}
      isOpen={isOpen}
      onClose={onCancel}
      maxWidth="sm"
      footer={
        <>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 text-xs font-bold text-[#77827B] hover:bg-[#E7ECE8] rounded-xl cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-bold text-white bg-[#DC5362] hover:bg-[#b83b4a] rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Deleting...' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3 p-3 bg-[#FDF2F2] border border-[#DC5362]/25 rounded-xl text-[#202923]">
        <AlertTriangle className="w-5 h-5 text-[#DC5362] shrink-0 mt-0.5" />
        <p className="text-xs font-semibold leading-relaxed">{message}</p>
      </div>
    </Modal>
  );
};
