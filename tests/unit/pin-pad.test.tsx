import { useRef } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PinPad } from '@/components/aseta/pin-pad';
import { useModalA11y } from '@/components/aseta/use-modal-a11y';

describe('PinPad', () => {
  it('keeps the system keyboard closed with inputMode="none"', () => {
    render(<PinPad onSubmit={vi.fn()} />);
    const input = screen.getByLabelText('PIN 6 digit') as HTMLInputElement;
    expect(input.getAttribute('inputmode')).toBe('none');
  });

  it('handles each physical key exactly once and removes one digit per Backspace', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<PinPad onSubmit={onSubmit} />);
    const input = screen.getByLabelText('PIN 6 digit') as HTMLInputElement;

    // Focused input: the digit must be handled once (window keydown), not twice.
    input.focus();
    fireEvent.keyDown(input, { key: '1' });
    expect(input.value).toBe('1');

    // Unfocused input: the same listener remains the single source of truth.
    for (const key of ['2', '3', '4', '5']) {
      fireEvent.keyDown(window, { key });
    }
    expect(input.value).toBe('12345');

    fireEvent.keyDown(input, { key: 'Backspace' });
    expect(input.value).toBe('1234');

    fireEvent.keyDown(window, { key: '5' });
    fireEvent.keyDown(input, { key: '6' });
    expect(input.value).toBe('123456');

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith('123456');
  });
});

function FocusHarness({ disableInitialInputFocus }: { disableInitialInputFocus: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useModalA11y(true, () => {}, ref, { disableInitialInputFocus });
  return (
    <div ref={ref} role="dialog" tabIndex={-1}>
      <input aria-label="Isi PIN" />
    </div>
  );
}

describe('useModalA11y initial focus', () => {
  it('focuses the first input by default for regular modals', () => {
    render(<FocusHarness disableInitialInputFocus={false} />);
    expect(document.activeElement).toBe(screen.getByLabelText('Isi PIN'));
  });

  it('keeps focus on the dialog container for PIN sheets', () => {
    render(<FocusHarness disableInitialInputFocus />);
    expect(document.activeElement).toBe(screen.getByRole('dialog'));
  });
});
