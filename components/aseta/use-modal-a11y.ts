'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

// Layout-effect timing restores focus synchronously before paint on the client
// while keeping server rendering warning-free.
const useModalEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type SavedScrollStyles = {
  htmlOverflow: string;
  bodyOverflow: string;
  bodyPosition: string;
};

// Shared token-based scroll-lock state so overlapping sheets never unlock too
// early and StrictMode's double mount/cleanup stays balanced.
const activeLocks = new Set<symbol>();
let savedStyles: SavedScrollStyles | null = null;

function lockBodyScroll(token: symbol) {
  if (typeof document === 'undefined') return;
  if (activeLocks.has(token)) return;
  if (activeLocks.size === 0) {
    const html = document.documentElement;
    const body = document.body;
    savedStyles = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
    };
    // Lock both roots so a sheet never lets the background document scroll in
    // Android WebView, while the sheet's own `.sheet-safe` scroller stays live.
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
  }
  activeLocks.add(token);
}

/** Releases one token; returns true only when no other sheet remains open. */
function unlockBodyScroll(token: symbol): boolean {
  if (!activeLocks.delete(token)) return false;
  if (activeLocks.size === 0) {
    if (typeof document !== 'undefined' && savedStyles) {
      document.documentElement.style.overflow = savedStyles.htmlOverflow;
      document.body.style.overflow = savedStyles.bodyOverflow;
      document.body.style.position = savedStyles.bodyPosition;
    }
    savedStyles = null;
    return true;
  }
  return false;
}

/**
 * Modal focus + scroll management: locks document scroll, focuses the first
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
    const lockToken = Symbol('aseta-modal-scroll-lock');
    lockBodyScroll(lockToken);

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
      const shouldRestoreFocus = unlockBodyScroll(lockToken);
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
