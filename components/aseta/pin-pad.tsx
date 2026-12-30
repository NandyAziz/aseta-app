'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete } from 'lucide-react';
import { PIN_LENGTH } from '@/utils/pin';
import { triggerHaptic } from '@/lib/native';

type Props = {
  /** Returns true when the PIN was accepted. Rejects reset input and shake. */
  onSubmit: (pin: string) => Promise<boolean> | boolean;
  disabled?: boolean;
  /** Optional extra label above the input. */
  hint?: string;
  /** Inline message shown after a rejected PIN. */
  wrongMessage?: string;
};

/**
 * 6-digit simulated PIN pad: touch keypad, physical keyboard & Backspace,
 * hidden numeric input for mobile keyboards, and a synchronous ref lock so
 * the 6th digit can only trigger one verification.
 */
export function PinPad({
  onSubmit,
  disabled = false,
  hint,
  wrongMessage = 'PIN salah. Coba lagi.',
}: Props) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const pinRef = useRef('');
  const verifyingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const onSubmitRef = useRef(onSubmit);
  const disabledRef = useRef(disabled);
  const wrongRef = useRef(wrongMessage);

  useEffect(() => {
    onSubmitRef.current = onSubmit;
    disabledRef.current = disabled;
    wrongRef.current = wrongMessage;
  }, [onSubmit, disabled, wrongMessage]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const resetWithError = useCallback(() => {
    pinRef.current = '';
    setPin('');
    setError(wrongRef.current);
    setShakeKey(value => value + 1);
    verifyingRef.current = false;
    setBusy(false);
    void triggerHaptic('error');
    setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  const submit = useCallback(
    (candidate: string) => {
      if (verifyingRef.current || disabledRef.current) return;
      verifyingRef.current = true;
      setBusy(true);
      setError('');
      Promise.resolve()
        .then(() => onSubmitRef.current(candidate))
        .then(accepted => {
          if (accepted) {
            // Keep the lock engaged until the parent transitions away.
            setBusy(false);
            return;
          }
          resetWithError();
        })
        .catch(() => {
          resetWithError();
        });
    },
    [resetWithError],
  );

  const updatePin = useCallback(
    (next: string) => {
      pinRef.current = next;
      setPin(next);
      if (next.length === PIN_LENGTH) {
        submit(next);
      }
    },
    [submit],
  );

  const appendDigit = useCallback(
    (digit: string) => {
      if (disabledRef.current || verifyingRef.current) return;
      if (pinRef.current.length >= PIN_LENGTH) return;
      setError('');
      updatePin((pinRef.current + digit).slice(0, PIN_LENGTH));
    },
    [updatePin],
  );

  const deleteDigit = useCallback(() => {
    if (disabledRef.current || verifyingRef.current) return;
    if (pinRef.current.length === 0) return;
    setError('');
    updatePin(pinRef.current.slice(0, -1));
  }, [updatePin]);

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      // The focused input handles its own keys; ignore to avoid double input.
      if (event.target === inputRef.current) return;
      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        appendDigit(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        deleteDigit();
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [appendDigit, deleteDigit]);

  const isLocked = disabled || busy;

  return (
    <div className="mt-3">
      {hint && <p className="text-center text-xs leading-relaxed text-ink-soft">{hint}</p>}

      <div
        key={shakeKey}
        className={`mt-3 flex items-center justify-center gap-2.5 ${
          shakeKey > 0 ? 'animate-mascot-shake' : ''
        }`}
        aria-hidden
      >
        {Array.from({ length: PIN_LENGTH }).map((_, index) => (
          <span
            key={index}
            className={`size-3 rounded-full border transition-colors ${
              index < pin.length ? 'border-brand bg-brand' : 'border-hairline-strong bg-surface'
            }`}
          />
        ))}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {pin.length} dari {PIN_LENGTH} digit PIN terisi
      </p>

      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        enterKeyHint="done"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        aria-label="PIN 6 digit"
        value={pin}
        disabled={isLocked}
        onChange={event => {
          const digits = event.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH);
          if (digits !== pinRef.current) {
            if (verifyingRef.current) return;
            setError('');
            updatePin(digits);
          }
        }}
        onKeyDown={event => {
          if (event.key === 'Backspace') {
            event.preventDefault();
            deleteDigit();
          } else if (/^\d$/.test(event.key)) {
            event.preventDefault();
            appendDigit(event.key);
          }
        }}
        className="sr-only"
      />

      {error && (
        <p role="alert" className="mt-2 text-center text-xs font-medium text-danger">
          {error}
        </p>
      )}

      <div className="mx-auto mt-3 grid max-w-[260px] grid-cols-3 gap-2" aria-label="Keypad PIN">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(digit => (
          <button
            key={digit}
            type="button"
            disabled={isLocked}
            aria-label={`Angka ${digit}`}
            onClick={() => appendDigit(digit)}
            className="flex min-h-12 min-w-12 items-center justify-center rounded-xl bg-subtle text-lg font-semibold text-ink tabular-nums transition-colors hover:bg-brand-soft active:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
          >
            {digit}
          </button>
        ))}
        <span aria-hidden />
        <button
          type="button"
          disabled={isLocked}
          aria-label="Angka 0"
          onClick={() => appendDigit('0')}
          className="flex min-h-12 min-w-12 items-center justify-center rounded-xl bg-subtle text-lg font-semibold text-ink tabular-nums transition-colors hover:bg-brand-soft active:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
        >
          0
        </button>
        <button
          type="button"
          disabled={isLocked}
          aria-label="Hapus digit terakhir"
          onClick={deleteDigit}
          className="flex min-h-12 min-w-12 items-center justify-center rounded-xl bg-subtle text-ink-soft transition-colors hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Delete className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
      </div>
    </div>
  );
}
