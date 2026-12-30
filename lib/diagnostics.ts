export type DiagnosticKind = 'error' | 'rejection' | 'boundary';

export type DiagnosticEntry = {
  id: number;
  kind: DiagnosticKind;
  message: string;
  detail: string;
  at: string;
};

const MAX_ENTRIES = 20;
const MAX_TEXT_LENGTH = 2000;

const EMPTY_ENTRIES: DiagnosticEntry[] = [];
let entries: DiagnosticEntry[] = EMPTY_ENTRIES;
let nextId = 1;
const listeners = new Set<() => void>();

function truncate(text: string): string {
  return text.length > MAX_TEXT_LENGTH ? `${text.slice(0, MAX_TEXT_LENGTH)}…` : text;
}

function describeUnknown(error: unknown): { message: string; detail: string } {
  try {
    if (error instanceof Error) {
      const message = error.message || error.name || 'Kesalahan tidak diketahui';
      const detail = error.stack || `${error.name}: ${message}`;
      return { message: truncate(message), detail: truncate(detail) };
    }
    if (typeof error === 'string') {
      const message = error.trim() || 'Kesalahan tidak diketahui';
      return { message: truncate(message), detail: truncate(message) };
    }
    if (error && typeof error === 'object') {
      const candidate = error as { message?: unknown; stack?: unknown };
      if (typeof candidate.message === 'string' && candidate.message.trim().length > 0) {
        const message = candidate.message;
        const detail = typeof candidate.stack === 'string' && candidate.stack.length > 0
          ? candidate.stack
          : message;
        return { message: truncate(message), detail: truncate(detail) };
      }
      try {
        const serialized = JSON.stringify(error);
        if (serialized && serialized !== '{}') {
          return { message: truncate(serialized), detail: truncate(serialized) };
        }
      } catch {
        // Fall through to the generic message.
      }
    }
  } catch {
    // Fall through to the generic message.
  }
  return { message: 'Kesalahan tidak diketahui', detail: 'Kesalahan tidak diketahui' };
}

function notify(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // A broken listener must never break error reporting.
    }
  }
}

/** Records an uncaught runtime error for the diagnostic banner and Settings. */
export function recordDiagnostic(kind: DiagnosticKind, error: unknown): DiagnosticEntry {
  const { message, detail } = describeUnknown(error);
  const entry: DiagnosticEntry = {
    id: nextId,
    kind,
    message,
    detail,
    at: new Date().toISOString(),
  };
  nextId += 1;
  entries = [entry, ...entries].slice(0, MAX_ENTRIES);
  notify();
  return entry;
}

export function clearDiagnostics(): void {
  if (entries.length === 0) return;
  entries = EMPTY_ENTRIES;
  notify();
}

export function subscribeDiagnostics(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDiagnosticsSnapshot(): DiagnosticEntry[] {
  return entries;
}

export function getDiagnosticsServerSnapshot(): DiagnosticEntry[] {
  return EMPTY_ENTRIES;
}

/** Formats the current diagnostic log as plain text for clipboard copying. */
export function formatDiagnostics(list: DiagnosticEntry[] = entries): string {
  if (list.length === 0) return 'ASETA Diagnostics: tidak ada error tercatat.';
  const lines: string[] = [`ASETA Diagnostics (${list.length} entri)`];
  for (const entry of list) {
    lines.push('');
    lines.push(`[${entry.at}] [${entry.kind.toUpperCase()}] ${entry.message}`);
    if (entry.detail && entry.detail !== entry.message) {
      lines.push(entry.detail);
    }
  }
  return lines.join('\n');
}
