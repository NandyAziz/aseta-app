/**
 * Copies text to the clipboard with a safe fallback. Returns `true` only when
 * the copy path actually succeeded, so callers never show "Tersalin" falsely.
 */
export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the execCommand fallback.
    }
  }
  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') {
    return false;
  }
  let textarea: HTMLTextAreaElement | null = null;
  try {
    textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    return ok === true;
  } catch {
    return false;
  } finally {
    try {
      if (textarea && textarea.parentNode) textarea.parentNode.removeChild(textarea);
    } catch {
      // Ignore cleanup failures.
    }
  }
}

/** Safe localStorage write that never throws (quota / private mode). */
export function safeStorageSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
