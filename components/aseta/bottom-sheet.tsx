'use client';

import { useRef, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useModalA11y } from './use-modal-a11y';

type Props = {
  onClose: () => void;
  label?: string;
  labelledBy?: string;
  describedBy?: string;
  children: ReactNode;
  /** Optional extra classes on the sheet surface. */
  className?: string;
};

const SWIPE_THRESHOLD = 80;

/**
 * Shared mobile bottom sheet: handle-bar swipe-down gesture, body scroll lock,
 * Escape/focus trap/focus restore via `useModalA11y`, and safe backdrop click.
 */
export function BottomSheet({
  onClose,
  label,
  labelledBy,
  describedBy,
  children,
  className = '',
}: Props) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  useModalA11y(true, onClose, sheetRef);

  const swipe = useRef<{ pointerId: number; startY: number } | null>(null);

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    swipe.current = { pointerId: event.pointerId, startY: event.clientY };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort (older WebViews / jsdom).
    }
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const state = swipe.current;
    swipe.current = null;
    if (!state || state.pointerId !== event.pointerId) return;
    if (event.clientY - state.startY > SWIPE_THRESHOLD) {
      onClose();
    }
  }

  function handlePointerCancel() {
    swipe.current = null;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45"
      onClick={onClose}
    >
      <motion.div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy ? undefined : label}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        onClick={event => event.stopPropagation()}
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        className={`w-full max-w-[430px] overflow-y-auto overscroll-contain rounded-t-3xl border-t border-hairline bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-0 outline-none ${className}`}
      >
        <div
          data-testid="sheet-handle"
          aria-hidden
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          className="mx-auto flex w-full cursor-grab touch-none items-center justify-center py-2.5 active:cursor-grabbing"
          style={{ touchAction: 'none' }}
        >
          <span className="h-1 w-9 rounded-full bg-hairline-strong" />
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}
