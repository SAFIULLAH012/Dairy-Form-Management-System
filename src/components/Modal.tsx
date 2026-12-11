import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  subtitle?: string;
}

export const Modal: React.FC<ModalProps> = ({
  title,
  isOpen,
  onClose,
  children,
  footer,
  maxWidth = 'lg',
  subtitle,
}) => {
  const mouseDownOnBackdrop = useRef(false);
  const modalBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Enter' && !e.defaultPrevented && footer) {
        const active = document.activeElement as HTMLElement | null;
        if (
          active &&
          active.tagName === 'INPUT' &&
          !active.hasAttribute('data-no-enter-save') &&
          modalBoxRef.current?.contains(active)
        ) {
          const footerBtns = modalBoxRef.current.querySelectorAll<HTMLButtonElement>('[data-modal-footer] button');
          const primaryBtn = footerBtns.length > 0 ? footerBtns[footerBtns.length - 1] : null;
          if (primaryBtn && !primaryBtn.disabled) {
            e.preventDefault();
            primaryBtn.click();
          }
        }
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    full: 'max-w-6xl w-full',
  }[maxWidth];

  return (
    <div
      style={{ paddingTop: 'max(env(safe-area-inset-top, 20px), 20px)' }}
      className="fixed inset-0 z-[60] flex items-center justify-center px-3 pb-3 sm:px-4 sm:pb-4 bg-black/45 backdrop-blur-xs transition-opacity"
      onMouseDown={e => {
        mouseDownOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget && mouseDownOnBackdrop.current) {
          onClose();
        }
        mouseDownOnBackdrop.current = false;
      }}
    >
      <div
        ref={modalBoxRef}
        className={`bg-white rounded-[22px] shadow-2xl flex flex-col w-full ${maxWidthClasses} max-h-[90vh] border border-[#E7ECE8] overflow-hidden animate-in fade-in zoom-in-95 duration-150`}
      >
        {/* Header (Reference B style) */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-[#E7ECE8] bg-white">
          <div>
            <h2 className="text-base font-extrabold text-[#202923] tracking-tight">{title}</h2>
            {subtitle && <p className="text-[11px] text-[#77827B] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#77827B] hover:text-[#202923] hover:bg-[#F5F7F6] rounded-full transition-colors cursor-pointer shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-[#202923] text-xs leading-relaxed">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div data-modal-footer className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#E7ECE8] bg-[#F5F7F6]/80 rounded-b-[22px]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
