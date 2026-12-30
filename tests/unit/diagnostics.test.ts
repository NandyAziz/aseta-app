import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearDiagnostics,
  formatDiagnostics,
  getDiagnosticsServerSnapshot,
  getDiagnosticsSnapshot,
  recordDiagnostic,
  subscribeDiagnostics,
} from '@/lib/diagnostics';

describe('lib/diagnostics', () => {
  beforeEach(() => {
    clearDiagnostics();
  });

  it('records errors newest-first with derived message and detail', () => {
    recordDiagnostic('error', new Error('WebView bridge crashed'));
    recordDiagnostic('rejection', 'Promise ditolak');
    recordDiagnostic('boundary', { message: 'Preferences gagal' });

    const entries = getDiagnosticsSnapshot();
    expect(entries).toHaveLength(3);
    expect(entries[0]?.kind).toBe('boundary');
    expect(entries[0]?.message).toBe('Preferences gagal');
    expect(entries[1]?.kind).toBe('rejection');
    expect(entries[1]?.message).toBe('Promise ditolak');
    expect(entries[2]?.kind).toBe('error');
    expect(entries[2]?.message).toBe('WebView bridge crashed');
    expect(entries[2]?.detail).toContain('WebView bridge crashed');
  });

  it('falls back safely for unknown shapes and caps the log at 20 entries', () => {
    expect(recordDiagnostic('error', null).message).toBe('Kesalahan tidak diketahui');
    expect(recordDiagnostic('error', { code: 500 }).message).toContain('500');
    for (let i = 0; i < 25; i += 1) {
      recordDiagnostic('error', `error-${i}`);
    }
    const entries = getDiagnosticsSnapshot();
    expect(entries).toHaveLength(20);
    expect(entries[0]?.message).toBe('error-24');
    expect(entries[19]?.message).toBe('error-5');
  });

  it('notifies subscribers on record and clear and supports unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeDiagnostics(listener);
    recordDiagnostic('error', 'boom');
    expect(listener).toHaveBeenCalledTimes(1);
    clearDiagnostics();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(getDiagnosticsSnapshot()).toHaveLength(0);
    unsubscribe();
    recordDiagnostic('error', 'after-unsubscribe');
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('formats an empty and populated diagnostic log', () => {
    expect(formatDiagnostics()).toContain('tidak ada error tercatat');
    recordDiagnostic('error', new Error('Layar crash'));
    const formatted = formatDiagnostics();
    expect(formatted).toContain('[ERROR] Layar crash');
    expect(formatted).toContain('ASETA Diagnostics (1 entri)');
  });

  it('keeps a stable empty server snapshot for hydration', () => {
    expect(getDiagnosticsServerSnapshot()).toBe(getDiagnosticsServerSnapshot());
    expect(getDiagnosticsServerSnapshot()).toHaveLength(0);
  });
});
