'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

// Layout-effect timing restores focus synchronously before paint on the client
// while keeping server rendering warning-free.
const useModalEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Shared scroll-lock state so overlapping sheets never unlock too early.
let openSheetCount = 0;
let previousBodyOverflow = '';

function lockBodyScroll() {
  if (typeof document === 'undefined') return;
  if (openSheetCount === 0) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  openSheetCount += 1;
}

/** Releases one lock; returns true only when no other sheet remains open. */
function unlockBodyScroll(): boolean {
  if (typeof document === 'undefined') return true;
  openSheetCount = Math.max(0, openSheetCount - 1);
  if (openSheetCount === 0) {
    document.body.style.overflow = previousBodyOverflow;
    previousBodyOverflow = '';
    return true;
  }
  return false;
}

/**
 * Modal focus + scroll management: locks body scroll, focuses the first
 * control, closes on Escape, keeps Tab inside the dialog, and restores focus
 * safely even when the trigger element has already unmounted.
 */
export function useModalA11y(
  open: boolean,
  onClose: () => void,
  ref: RefObject<HTMLElement | null>,
) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useModalEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    let wasLocked = true;
    lockBodyScroll();

    const focusables = () =>
      Array.from(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
        item => !item.hasAttribute('disabled') && item.getAttribute('aria-hidden') !== 'true',
      );
    const initial = focusables()[0];
    if (initial) {
      initial.focus();
    } else {
      dialog?.focus?.();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      let shouldRestoreFocus = false;
      if (wasLocked) {
        wasLocked = false;
        shouldRestoreFocus = unlockBodyScroll();
      }
      try {
        // Never steal focus from a newer sheet that overlaps this exit animation.
        if (
          shouldRestoreFocus &&
          previous &&
          typeof previous.focus === 'function' &&
          document.contains(previous)
        ) {
          previous.focus();
        }
      } catch {
        // Trigger may have unmounted or be hidden; focus restore is best-effort.
      }
    };
  }, [open, ref]);
}
