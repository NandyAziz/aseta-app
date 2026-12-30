import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorPanel } from '@/components/error-panel';

describe('ErrorPanel', () => {
  it('shows the actual runtime error message and retries on demand', () => {
    const onRetry = vi.fn();
    render(<ErrorPanel error={new Error('WebView bridge crashed')} onRetry={onRetry} />);

    expect(screen.getByTestId('error-message').textContent).toContain('WebView bridge crashed');
    fireEvent.click(screen.getByRole('button', { name: 'Coba Lagi' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders object errors with a message', () => {
    render(<ErrorPanel error={{ message: 'Preferences gagal' }} onRetry={() => {}} />);

    expect(screen.getByTestId('error-message').textContent).toContain('Preferences gagal');
  });
});
