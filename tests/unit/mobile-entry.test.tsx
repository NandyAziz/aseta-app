import { renderToString } from 'react-dom/server';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import MobileEntry, { ONBOARDING_STORAGE_KEY } from '@/components/mobile/mobile-entry';
import { INITIAL_STATE } from '@/lib/state';
import { exportStateJson } from '@/utils/backup';

const ORIGINAL_TARGET = process.env.NEXT_PUBLIC_APP_TARGET;

function setNativeTarget() {
  process.env.NEXT_PUBLIC_APP_TARGET = 'native';
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  if (ORIGINAL_TARGET === undefined) {
    delete process.env.NEXT_PUBLIC_APP_TARGET;
  } else {
    process.env.NEXT_PUBLIC_APP_TARGET = ORIGINAL_TARGET;
  }
  window.localStorage.clear();
});

describe('MobileEntry & MobileOnboarding', () => {
  it('renders a neutral solid splash on the server while onboarding status is unknown', () => {
    const html = renderToString(<MobileEntry />);
    expect(html).toContain('data-testid="mobile-entry-splash"');
    expect(html).toContain('bg-[#0F5C46]');
    expect(html).not.toContain('Tabung receh jadi aset');
    expect(html).not.toContain('Masuk ke Dashboard');
    expect(html).not.toContain('Ubah kembalian belanja');
  });

  it('shows the 3-slide onboarding first without any web landing content', () => {
    setNativeTarget();
    render(<MobileEntry />);

    expect(screen.getByTestId('mobile-onboarding')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Tabung receh jadi aset' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Pembulatan QRIS & alokasi 60/40' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Aseta ikut berevolusi' })).toBeTruthy();
    expect(screen.getByText('Emas Digital')).toBeTruthy();
    expect(screen.getByText('Reksadana Pasar Uang')).toBeTruthy();
    expect(screen.getByText('Lv 1–10')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lewati' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lanjut' })).toBeTruthy();

    const slides = screen.getByTestId('onboarding-slides');
    expect(slides.className).toContain('overflow-x-auto');
    expect(slides.className).toContain('snap-x');
    expect(slides.className).toContain('snap-mandatory');
    expect(slides.style.touchAction).toBe('pan-x pan-y');

    expect(screen.queryByText('Masuk ke Dashboard')).toBeNull();
    expect(screen.queryByText('Coba hitung round-up-mu')).toBeNull();
    expect(screen.queryByText(/Ubah kembalian belanja/)).toBeNull();
    expect(screen.queryByRole('img', { name: /Alokasi tabungan/ })).toBeNull();
  });

  it('advances slides with Lanjut and starts inline with Mulai while persisting the flag', async () => {
    setNativeTarget();
    render(<MobileEntry />);

    await userEvent.click(screen.getByRole('button', { name: 'Lanjut' }));
    expect(screen.getByRole('button', { name: 'Lanjut' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Lanjut' }));
    const start = screen.getByRole('button', { name: 'Mulai' });
    await userEvent.click(start);

    expect(window.localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBe('1');
    expect(await screen.findByText('Total Aset')).toBeTruthy();
    expect(screen.queryByTestId('mobile-onboarding')).toBeNull();
    expect(document.querySelector('[data-app-target="native"]')).toBeTruthy();
    // Inline dashboard: no route jump to /dashboard/.
    expect(window.location.pathname).toBe('/');
  });

  it('skips with Lewati, persists the flag, and opens the dashboard inline', async () => {
    setNativeTarget();
    render(<MobileEntry />);

    await userEvent.click(screen.getByRole('button', { name: 'Lewati' }));

    expect(window.localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBe('1');
    expect(await screen.findByText('Total Aset')).toBeTruthy();
    expect(screen.queryByTestId('mobile-onboarding')).toBeNull();
    expect(document.querySelector('[data-app-target="native"]')).toBeTruthy();
    expect(window.location.pathname).toBe('/');
  });

  it('goes straight to the inline dashboard on reopen when the flag is already set', async () => {
    setNativeTarget();
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    render(<MobileEntry />);

    expect(await screen.findByText('Total Aset')).toBeTruthy();
    expect(screen.queryByTestId('mobile-onboarding')).toBeNull();
    expect(screen.queryByTestId('mobile-entry-splash')).toBeNull();
  });

  it('keeps aseta_onboarding_done when the wallet data is reset', async () => {
    setNativeTarget();
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    render(<MobileEntry />);
    expect(await screen.findByText('Total Aset')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Pengaturan' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Reset Data' }));
    const dialog = await screen.findByRole('dialog', { name: 'Konfirmasi reset data' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ya, Reset' }));

    await screen.findByRole('button', { name: 'Buat Target Tabungan' });
    await waitFor(() => expect(document.body.style.overflow).toBe(''));
    expect(window.localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBe('1');
    expect(screen.queryByTestId('mobile-onboarding')).toBeNull();
  });

  it('keeps the onboarding flag outside the wallet export schema', () => {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    const json = exportStateJson(INITIAL_STATE);
    expect(json).not.toContain(ONBOARDING_STORAGE_KEY);
    expect(Object.keys(JSON.parse(json) as Record<string, unknown>)).not.toContain(
      ONBOARDING_STORAGE_KEY,
    );
  });
});
