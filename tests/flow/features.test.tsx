import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AsetaApp from '@/app/dashboard/page';
import { fallbackPinHash, PIN_ALGO_FNV } from '@/utils/pin';
import type { SavingsState, Transaction } from '@/types';

const sound = vi.hoisted(() => ({
  playCoinSound: vi.fn(),
  playLevelUpSound: vi.fn(),
  playLimitSound: vi.fn(),
  playTapSound: vi.fn(),
  playEggChirpSound: vi.fn(),
}));
vi.mock('@/utils/sound', () => sound);

const confettiMock = vi.hoisted(() => vi.fn());
vi.mock('canvas-confetti', () => ({ default: confettiMock }));

const STORAGE_KEY = 'aseta-savings-state';
const LAST_ACTIVE_KEY = 'aseta_last_active_date';
const TODAY = '2026-12-28';

type StateOverrides = Partial<Omit<SavingsState, 'quests'>> & {
  quests?: Partial<SavingsState['quests']>;
};

function makeState(overrides: StateOverrides = {}): SavingsState {
  const { quests, ...rest } = overrides;
  return {
    balance: 0,
    goldBalance: 0,
    mutualFundBalance: 0,
    totalXp: 0,
    dailyCap: 20000,
    todaySavings: 0,
    history: [],
    walletBalance: 2_500_000,
    streak: 0,
    lastActiveDate: '',
    quests: {
      date: TODAY,
      qrisDone: false,
      qrisClaimed: false,
      depositClaimed: false,
      greetCount: 0,
      greetClaimed: false,
      ...quests,
    },
    growth: [],
    goal: null,
    payoutDestinations: [],
    pinConfig: { enabled: false },
    ...rest,
  };
}

function seed(overrides: StateOverrides = {}, lastActive = TODAY) {
  const state = makeState(overrides);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  localStorage.setItem(LAST_ACTIVE_KEY, lastActive);
  return state;
}

function readState(): SavingsState {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as SavingsState;
}

function makeTx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'tx-1',
    merchantName: 'Kopi Kenangan',
    originalAmount: 18200,
    roundedAmount: 20000,
    savingsAmount: 1800,
    timestamp: '2026-12-28T03:00:00.000Z',
    date: '28/12/2026',
    ...overrides,
  };
}

async function go(tab: 'Beranda' | 'Scan' | 'Riwayat' | 'Evolusi') {
  const nav = screen.getByRole('navigation', { name: 'Navigasi utama' });
  await userEvent.click(within(nav).getByRole('button', { name: tab }));
}

async function openSettings() {
  await userEvent.click(screen.getByRole('button', { name: 'Pengaturan' }));
}

async function openLiquidate() {
  await userEvent.click(screen.getByRole('button', { name: 'Cairkan Dana' }));
  await userEvent.click(screen.getByRole('button', { name: 'Ya, lanjutkan' }));
}

function enterPin(pin: string) {
  const input = screen.getByLabelText('PIN 6 digit');
  fireEvent.change(input, { target: { value: pin } });
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-28T03:00:00.000Z'));
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('receipt detail sheet', () => {
  it('opens from Riwayat, shows factual receipt rows and restores scroll/focus on close', async () => {
    seed({
      balance: 1800,
      goldBalance: 1080,
      mutualFundBalance: 720,
      totalXp: 1800,
      history: [makeTx()],
    });
    render(<AsetaApp />);
    await go('Riwayat');
    // Wait for the time-based grouping effect so the row DOM is stable.
    await screen.findByText('Hari Ini');
    const row = await screen.findByRole('button', { name: /Lihat resi Kopi Kenangan/ });
    row.focus();
    expect(document.activeElement).toBe(row);
    await userEvent.click(row);
    const dialog = await screen.findByRole('dialog', { name: 'Resi Transaksi' });
    expect(within(dialog).getByText('Berhasil')).toBeTruthy();
    expect(within(dialog).getByText('+Rp1.800')).toBeTruthy();
    expect(within(dialog).getByText('No. Referensi')).toBeTruthy();
    expect(within(dialog).getByText('Tanggal & Waktu (WIB)')).toBeTruthy();
    expect(within(dialog).getByText('28 Des 2026 · 10:00 WIB')).toBeTruthy();
    expect(within(dialog).getAllByText('QRIS Round-Up').length).toBeGreaterThan(0);
    expect(within(dialog).getByText('Rp0')).toBeTruthy();
    expect(
      within(dialog).getByText('Transaksi ini adalah simulasi lokal ASETA.'),
    ).toBeTruthy();
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Resi Transaksi' })).toBeNull(),
    );
    expect(document.body.style.overflow).toBe('');
    await waitFor(() => expect(document.activeElement).toBe(row));
  });

  it('opens an old entry without optional fields and shows fallback asset details', async () => {
    const legacy = makeTx({
      id: 'legacy-old',
      merchantName: 'Warung Lama',
      timestamp: '',
      date: '',
    });
    seed({
      balance: 1800,
      goldBalance: 1080,
      mutualFundBalance: 720,
      history: [legacy],
    });
    render(<AsetaApp />);
    await go('Riwayat');
    await userEvent.click(await screen.findByRole('button', { name: /Lihat resi Warung Lama/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Resi Transaksi' });
    expect(within(dialog).getByText('Waktu tidak tercatat')).toBeTruthy();
    expect(within(dialog).getByText('Emas Digital +Rp1.080')).toBeTruthy();
  });

  it('never claims success when copying fails, and reports success when it works', async () => {
    seed({ balance: 1800, goldBalance: 1080, mutualFundBalance: 720, history: [makeTx()] });
    const originalClipboard = navigator.clipboard;
    const originalExec = document.execCommand;
    const user = userEvent.setup();
    try {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) },
      });
      document.execCommand = vi.fn().mockReturnValue(false);
      render(<AsetaApp />);
      await go('Riwayat');
      await screen.findByText('Hari Ini');
      await user.click(await screen.findByRole('button', { name: /Lihat resi Kopi Kenangan/ }));
      const dialog = await screen.findByRole('dialog', { name: 'Resi Transaksi' });
      await user.click(within(dialog).getByRole('button', { name: 'Salin No. Referensi' }));
      expect(
        await within(dialog).findByText('Gagal menyalin. Salin manual dari detail di atas.'),
      ).toBeTruthy();
      expect(within(dialog).queryByText(/tersalin/)).toBeNull();

      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: vi.fn().mockResolvedValue(undefined) },
      });
      await user.click(within(dialog).getByRole('button', { name: 'Salin Ringkasan Resi' }));
      expect(await within(dialog).findByText('Ringkasan resi tersalin.')).toBeTruthy();
    } finally {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: originalClipboard,
      });
      document.execCommand = originalExec;
    }
  });
});

describe('liquidation review flow, destination, clamped split and PIN', () => {
  it('requires destination, reviews clamped split, preserves XP and saves destination metadata', async () => {
    seed({
      balance: 1000,
      goldBalance: 100,
      mutualFundBalance: 900,
      totalXp: 1000,
      walletBalance: 2_500_000,
      growth: [1000],
    });
    render(<AsetaApp />);
    await openLiquidate();
    const dialog = await screen.findByRole('dialog', { name: 'Pencairan aset portofolio' });
    await userEvent.click(within(dialog).getByRole('radio', { name: /Keduanya/ }));
    fireEvent.change(within(dialog).getByPlaceholderText('0'), { target: { value: '1000' } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lanjut ke Tinjauan' }));
    expect(within(dialog).getByRole('alert').textContent).toMatch(/wajib diisi/i);

    fireEvent.change(within(dialog).getByPlaceholderText('Contoh: BCA / Dana'), {
      target: { value: 'BCA' },
    });
    fireEvent.change(within(dialog).getByPlaceholderText('Contoh: 1234567890'), {
      target: { value: '1234567890' },
    });
    await userEvent.click(
      within(dialog).getByRole('checkbox', {
        name: 'Simpan tujuan ini untuk pencairan berikutnya',
      }),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lanjut ke Tinjauan' }));

    expect(await within(dialog).findByText('Tinjauan Pencairan')).toBeTruthy();
    expect(within(dialog).getByText('Emas Digital')).toBeTruthy();
    expect(within(dialog).getByText('−Rp100')).toBeTruthy();
    expect(within(dialog).getByText('Reksadana')).toBeTruthy();
    expect(within(dialog).getByText('−Rp900')).toBeTruthy();
    expect(
      within(dialog).getByText('Pembagian disesuaikan dengan saldo tiap kantong agar total tetap sama.'),
    ).toBeTruthy();
    expect(within(dialog).getAllByText('BCA •••• 7890').length).toBeGreaterThan(0);
    expect(within(dialog).getByText('Biaya Admin')).toBeTruthy();
    expect(within(dialog).getByText('Mode Simulasi')).toBeTruthy();
    expect(
      within(dialog).getByText('Level dan XP maskot tidak berkurang saat dana dicairkan.'),
    ).toBeTruthy();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Konfirmasi Pencairan' }));
    expect(await within(dialog).findByText('Berhasil dicairkan')).toBeTruthy();
    await waitFor(() => {
      const saved = readState();
      expect(saved.balance).toBe(0);
      expect(saved.goldBalance).toBe(0);
      expect(saved.mutualFundBalance).toBe(0);
      expect(saved.walletBalance).toBe(2_501_000);
      expect(saved.totalXp).toBe(1000);
      expect(saved.payoutDestinations).toHaveLength(1);
      expect(saved.payoutDestinations?.[0]).toMatchObject({
        bankOrWallet: 'BCA',
        accountNumber: '1234567890',
      });
      const tx = saved.history[0];
      expect(tx.direction).toBe('liquidation');
      expect(tx.referenceId).toMatch(/^AST-\d{8}-/);
      expect(tx.destinationLabel).toBe('BCA •••• 7890');
      expect(tx.goldAmount).toBe(100);
      expect(tx.fundAmount).toBe(900);
    });

    await userEvent.click(within(dialog).getByRole('button', { name: 'Lihat Resi' }));
    const receipt = await screen.findByRole('dialog', { name: 'Resi Transaksi' });
    expect(within(receipt).getByText('Tujuan Pencairan')).toBeTruthy();
    expect(within(receipt).getByText('BCA •••• 7890')).toBeTruthy();
    expect(within(receipt).getByText('0 XP')).toBeTruthy();
  });

  it('asks for the 6-digit PIN before liquidating; wrong PIN blocks, correct executes once', async () => {
    seed({
      balance: 1000,
      goldBalance: 600,
      mutualFundBalance: 400,
      totalXp: 1500,
      walletBalance: 2_500_000,
      pinConfig: {
        enabled: true,
        hash: fallbackPinHash('aseta-pin-v1:123456'),
        algo: PIN_ALGO_FNV,
      },
    });
    render(<AsetaApp />);
    await openLiquidate();
    const dialog = await screen.findByRole('dialog', { name: 'Pencairan aset portofolio' });
    await userEvent.click(within(dialog).getByRole('radio', { name: /Emas Digital/ }));
    fireEvent.change(within(dialog).getByPlaceholderText('0'), { target: { value: '500' } });
    fireEvent.change(within(dialog).getByPlaceholderText('Contoh: BCA / Dana'), {
      target: { value: 'Dana' },
    });
    fireEvent.change(within(dialog).getByPlaceholderText('Contoh: 1234567890'), {
      target: { value: '081234567890' },
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lanjut ke Tinjauan' }));
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Konfirmasi Pencairan' }));

    expect(await within(dialog).findByText('Konfirmasi PIN')).toBeTruthy();
    enterPin('000000');
    expect(await within(dialog).findByText('PIN salah. Coba lagi.')).toBeTruthy();
    expect(readState().balance).toBe(1000);

    enterPin('123456');
    expect(await within(dialog).findByText('Berhasil dicairkan')).toBeTruthy();
    await waitFor(() => {
      const saved = readState();
      expect(saved.balance).toBe(500);
      expect(saved.goldBalance).toBe(100);
      expect(saved.mutualFundBalance).toBe(400);
      expect(saved.walletBalance).toBe(2_500_500);
      expect(saved.totalXp).toBe(1500);
      expect(saved.history).toHaveLength(1);
    });
  });

  it('requires the PIN before unlocking a locked goal when PIN is enabled', async () => {
    seed({
      balance: 1000,
      goldBalance: 600,
      mutualFundBalance: 400,
      goal: { name: 'Laptop', target: 5_000_000, locked: true },
      pinConfig: {
        enabled: true,
        hash: fallbackPinHash('aseta-pin-v1:123456'),
        algo: PIN_ALGO_FNV,
      },
    });
    render(<AsetaApp />);
    await userEvent.click(screen.getByRole('button', { name: 'Buka Kunci' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ya, buka kunci' }));
    expect(await screen.findByText('Konfirmasi PIN')).toBeTruthy();
    enterPin('111111');
    expect(await screen.findByText('PIN salah. Coba lagi.')).toBeTruthy();
    expect(readState().goal?.locked).toBe(true);
    enterPin('123456');
    await waitFor(() => expect(readState().goal?.locked).toBe(false));
  });

  it('goes back a step on Escape in the nested liquidation sheet and closes from detail', async () => {
    seed({ balance: 1000, goldBalance: 600, mutualFundBalance: 400 });
    render(<AsetaApp />);
    await openLiquidate();
    let dialog = await screen.findByRole('dialog', { name: 'Pencairan aset portofolio' });
    fireEvent.change(within(dialog).getByPlaceholderText('0'), { target: { value: '100' } });
    fireEvent.change(within(dialog).getByPlaceholderText('Contoh: BCA / Dana'), {
      target: { value: 'BCA' },
    });
    fireEvent.change(within(dialog).getByPlaceholderText('Contoh: 1234567890'), {
      target: { value: '1234567890' },
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lanjut ke Tinjauan' }));
    expect(await within(dialog).findByText('Tinjauan Pencairan')).toBeTruthy();
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(within(dialog).getByText('Cairkan Aset')).toBeTruthy());
    expect(screen.getByRole('dialog', { name: 'Pencairan aset portofolio' })).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Pencairan aset portofolio' })).toBeNull(),
    );
    expect(document.body.style.overflow).toBe('');
  });
});

describe('settings menu', () => {
  it('hides bottom tab bar on settings and scan, and shows it again on home/history/evolve', async () => {
    seed({});
    render(<AsetaApp />);
    expect(screen.getByRole('navigation', { name: 'Tab bawah' })).toBeTruthy();
    await openSettings();
    expect(await screen.findByRole('heading', { name: 'Reset Data' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Tab bawah' })).toBeNull();
    await go('Scan');
    expect(screen.queryByRole('navigation', { name: 'Tab bawah' })).toBeNull();
    await go('Beranda');
    expect(screen.getByRole('navigation', { name: 'Tab bawah' })).toBeTruthy();
    await go('Riwayat');
    expect(screen.getByRole('navigation', { name: 'Tab bawah' })).toBeTruthy();
    await go('Evolusi');
    expect(screen.getByRole('navigation', { name: 'Tab bawah' })).toBeTruthy();
  });

  it('edits the daily cap live and clamps remaining cap at zero when lowered', async () => {
    seed({ dailyCap: 20000, todaySavings: 15000 });
    render(<AsetaApp />);
    await openSettings();
    const input = await screen.findByLabelText('Ubah batas harian (Rp)');
    expect((input as HTMLInputElement).value).toBe('20.000');
    fireEvent.change(input, { target: { value: '10000' } });
    expect(await screen.findByText(/Sisa setelah disimpan: Rp0/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(readState().dailyCap).toBe(10000));
    await go('Scan');
    expect(screen.getAllByText(/Rp0/).length).toBeGreaterThan(0);
  });

  it('adds, validates, dedupes, masks and deletes saved payout destinations', async () => {
    seed({});
    render(<AsetaApp />);
    await openSettings();
    await userEvent.click(await screen.findByRole('button', { name: 'Tambah Rekening' }));
    expect(await screen.findByText('Nama bank atau e-wallet wajib diisi.')).toBeTruthy();

    await userEvent.type(screen.getByLabelText('Nama Bank / E-Wallet'), 'BCA');
    await userEvent.type(screen.getByLabelText('Nomor Rekening / HP'), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Tambah Rekening' }));
    expect(await screen.findByText('Nomor rekening/HP minimal 4 digit.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Nomor Rekening / HP'), {
      target: { value: '1234567890' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Tambah Rekening' }));
    expect(await screen.findByText('BCA')).toBeTruthy();
    expect(screen.getByText('•••• 7890')).toBeTruthy();
    expect(await screen.findByText('Tujuan tersimpan.')).toBeTruthy();

    await userEvent.type(screen.getByLabelText('Nama Bank / E-Wallet'), 'bca');
    await userEvent.type(screen.getByLabelText('Nomor Rekening / HP'), '1234567890');
    await userEvent.click(screen.getByRole('button', { name: 'Tambah Rekening' }));
    expect(await screen.findByText('Rekening ini sudah tersimpan.')).toBeTruthy();
    expect(readState().payoutDestinations).toHaveLength(1);

    await userEvent.click(
      screen.getByRole('button', { name: 'Hapus BCA •••• 7890' }),
    );
    await waitFor(() => expect(readState().payoutDestinations).toHaveLength(0));
    expect(
      await screen.findByText(/Belum ada rekening tersimpan/),
    ).toBeTruthy();
  });

  it('creates and disables a simulated PIN with old-PIN verification', async () => {
    seed({});
    render(<AsetaApp />);
    await openSettings();
    expect(await screen.findByText('Nonaktif')).toBeTruthy();
    expect(screen.getAllByText(/jangan gunakan PIN bank asli/i).length).toBeGreaterThan(0);
    await userEvent.click(await screen.findByRole('button', { name: 'Buat PIN' }));
    expect(await screen.findByRole('heading', { name: 'Buat PIN Transaksi' })).toBeTruthy();
    enterPin('123456');
    expect(
      (await screen.findAllByText('Ulangi PIN 6 digit baru untuk konfirmasi.')).length,
    ).toBeGreaterThan(0);
    enterPin('123456');
    await waitFor(() => expect(readState().pinConfig?.enabled).toBe(true));
    expect(readState().pinConfig?.algo).toBeTruthy();

    await userEvent.click(await screen.findByRole('button', { name: 'Nonaktifkan PIN' }));
    expect(await screen.findByRole('heading', { name: 'Nonaktifkan PIN' })).toBeTruthy();
    enterPin('000000');
    expect(await screen.findByText('PIN salah. Coba lagi.')).toBeTruthy();
    enterPin('123456');
    await waitFor(() => expect(readState().pinConfig?.enabled).toBe(false));
  });

  it('exports backup files and imports JSON atomically with inline errors', async () => {
    seed({ balance: 1000, goldBalance: 600, mutualFundBalance: 400, totalXp: 1000 });
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    URL.createObjectURL = vi.fn().mockReturnValue('blob:mock');
    URL.revokeObjectURL = vi.fn();
    try {
      render(<AsetaApp />);
      await openSettings();
      await userEvent.click(await screen.findByRole('button', { name: 'Ekspor JSON' }));
      expect(await screen.findByText('File cadangan JSON berhasil diunduh.')).toBeTruthy();
      await userEvent.click(screen.getByRole('button', { name: 'Unduh Riwayat CSV' }));
      expect(await screen.findByText('Riwayat CSV berhasil diunduh.')).toBeTruthy();
      expect(anchorClick).toHaveBeenCalledTimes(2);

      const input = document.getElementById('settings-import-file') as HTMLInputElement;
      const invalidFile = new File(['{"balance":1000,"goldBalance":600,"mutualFundBalance":401}'], 'bad.json', {
        type: 'application/json',
      });
      Object.defineProperty(invalidFile, 'text', {
        value: () => Promise.resolve('{"balance":1000,"goldBalance":600,"mutualFundBalance":401}'),
      });
      fireEvent.change(input, { target: { files: [invalidFile] } });
      expect(
        await screen.findByText('Saldo tidak sama dengan total Emas Digital dan Reksadana.'),
      ).toBeTruthy();
      expect(readState().balance).toBe(1000);
      expect(input.value).toBe('');

      const backup = makeState({
        balance: 5000,
        goldBalance: 3000,
        mutualFundBalance: 2000,
        totalXp: 4200,
        walletBalance: 900_000,
        dailyCap: 35_000,
      });
      const json = JSON.stringify(backup);
      const validFile = new File([json], 'backup.json', { type: 'application/json' });
      Object.defineProperty(validFile, 'text', { value: () => Promise.resolve(json) });
      fireEvent.change(input, { target: { files: [validFile] } });
      expect(await screen.findByText('Data berhasil diimpor.')).toBeTruthy();
      await waitFor(() => {
        const saved = readState();
        expect(saved.balance).toBe(5000);
        expect(saved.goldBalance).toBe(3000);
        expect(saved.mutualFundBalance).toBe(2000);
        expect(saved.totalXp).toBe(4200);
        expect(saved.walletBalance).toBe(900_000);
      });
      // The daily-cap editor follows the imported state instead of a stale draft.
      expect(
        (screen.getByLabelText('Ubah batas harian (Rp)') as HTMLInputElement).value,
      ).toBe('35.000');
    } finally {
      anchorClick.mockRestore();
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });

  it('moves Reset Data into settings and clears new fields plus sheets/navigation', async () => {
    seed({
      balance: 1000,
      goldBalance: 600,
      mutualFundBalance: 400,
      payoutDestinations: [{ id: 'd1', bankOrWallet: 'BCA', accountNumber: '1234567890' }],
      pinConfig: {
        enabled: true,
        hash: fallbackPinHash('aseta-pin-v1:123456'),
        algo: PIN_ALGO_FNV,
      },
    });
    render(<AsetaApp />);
    expect(screen.queryByRole('button', { name: 'Reset semua data' })).toBeNull();
    await openSettings();
    await userEvent.click(await screen.findByRole('button', { name: 'Reset Data' }));
    const dialog = await screen.findByRole('dialog', { name: 'Konfirmasi reset data' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ya, Reset' }));
    await screen.findByRole('button', { name: 'Buat Target Tabungan' });
    await waitFor(() => expect(document.body.style.overflow).toBe(''));
    await waitFor(() => {
      const saved = readState();
      expect(saved.balance).toBe(0);
      expect(saved.history).toEqual([]);
      expect(saved.payoutDestinations).toEqual([]);
      expect(saved.pinConfig).toEqual({ enabled: false });
    });
  });
});

describe('QRIS undo and sheet gestures', () => {
  it('undoes the latest QRIS round-up, restoring pockets, wallet, XP, today savings and growth', async () => {
    seed({
      balance: 1800,
      goldBalance: 1080,
      mutualFundBalance: 720,
      totalXp: 1800,
      todaySavings: 1800,
      walletBalance: 2_498_200,
      growth: [1800],
      history: [makeTx({ goldAmount: 1080, fundAmount: 720, referenceId: 'AST-20261228-ABC123' })],
      quests: { qrisDone: true },
    });
    render(<AsetaApp />);
    await go('Scan');
    const undo = await screen.findByRole('button', { name: 'Batalkan QRIS Terakhir' });
    expect((undo as HTMLButtonElement).disabled).toBe(false);
    await userEvent.click(undo);
    await waitFor(() => {
      const saved = readState();
      expect(saved.balance).toBe(0);
      expect(saved.goldBalance).toBe(0);
      expect(saved.mutualFundBalance).toBe(0);
      expect(saved.walletBalance).toBe(2_500_000);
      expect(saved.totalXp).toBe(0);
      expect(saved.todaySavings).toBe(0);
      expect(saved.growth).toEqual([]);
      expect(saved.history).toEqual([]);
      expect(saved.quests.qrisDone).toBe(false);
    });
    expect(screen.queryByText('Transaksi QRIS terakhir')).toBeNull();
  });

  it('does not reduce today savings when undo targets a previous WIB day and disables invalid undo', async () => {
    seed({
      balance: 1200,
      goldBalance: 600,
      mutualFundBalance: 600,
      totalXp: 7000,
      todaySavings: 0,
      walletBalance: 2_499_000,
      growth: [0, 1200],
      history: [
        makeTx({
          id: 'latest',
          savingsAmount: 1000,
          goldAmount: 500,
          fundAmount: 500,
          timestamp: '2026-12-27T18:30:00.000Z',
        }),
        makeTx({
          id: 'older',
          savingsAmount: 6000,
          goldAmount: 5000,
          fundAmount: 1000,
          timestamp: '2026-12-26T03:00:00.000Z',
        }),
      ],
    });
    render(<AsetaApp />);
    await go('Scan');
    await userEvent.click(await screen.findByRole('button', { name: 'Batalkan QRIS Terakhir' }));
    await waitFor(() => {
      const saved = readState();
      expect(saved.todaySavings).toBe(0);
      expect(saved.balance).toBe(200);
      expect(saved.goldBalance).toBe(100);
      expect(saved.mutualFundBalance).toBe(100);
      expect(saved.totalXp).toBe(6000);
      expect(saved.growth).toEqual([0]);
      expect(saved.history).toHaveLength(1);
    });
    // The remaining older QRIS needs more pocket balance than exists, so undo is disabled.
    const remainingUndo = await screen.findByRole('button', { name: 'Batalkan QRIS Terakhir' });
    expect((remainingUndo as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Transaksi terakhir tidak bisa dibatalkan lagi.')).toBeTruthy();
  });

  it('auto-disables undo after one successful undo even when an older QRIS row is still sufficient', async () => {
    seed({
      balance: 1000,
      goldBalance: 600,
      mutualFundBalance: 400,
      totalXp: 1000,
      todaySavings: 1000,
      history: [
        makeTx({ id: 'latest', savingsAmount: 1000, goldAmount: 600, fundAmount: 400 }),
        makeTx({
          id: 'older',
          savingsAmount: 500,
          goldAmount: 300,
          fundAmount: 200,
          timestamp: '2026-12-27T03:00:00.000Z',
          date: '27/12/2026',
        }),
      ],
    });
    render(<AsetaApp />);
    await go('Scan');
    const undoButton = await screen.findByRole('button', { name: 'Batalkan QRIS Terakhir' });
    expect((undoButton as HTMLButtonElement).disabled).toBe(false);
    await userEvent.click(undoButton);
    await waitFor(() => {
      const saved = readState();
      expect(saved.balance).toBe(0);
      expect(saved.history).toHaveLength(1);
    });
    const afterUndo = await screen.findByRole('button', { name: 'Batalkan QRIS Terakhir' });
    expect((afterUndo as HTMLButtonElement).disabled).toBe(true);
  });

  it('closes the receipt sheet on swipe-down only after 80px on the handle, not on sheet content', async () => {
    seed({ balance: 1800, goldBalance: 1080, mutualFundBalance: 720, history: [makeTx()] });
    render(<AsetaApp />);
    await go('Riwayat');
    // Wait for the time-based grouping effect so the row DOM is stable.
    await screen.findByText('Hari Ini');
    await userEvent.click(await screen.findByRole('button', { name: /Lihat resi Kopi Kenangan/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Resi Transaksi' });
    const handle = screen.getByTestId('sheet-handle');

    fireEvent.pointerDown(handle, { pointerId: 1, clientY: 100 });
    fireEvent.pointerUp(handle, { pointerId: 1, clientY: 170 });
    expect(screen.getByRole('dialog', { name: 'Resi Transaksi' })).toBeTruthy();

    fireEvent.pointerDown(within(dialog).getByText('Resi Transaksi'), {
      pointerId: 2,
      clientY: 100,
    });
    fireEvent.pointerUp(within(dialog).getByText('Resi Transaksi'), {
      pointerId: 2,
      clientY: 300,
    });
    expect(screen.getByRole('dialog', { name: 'Resi Transaksi' })).toBeTruthy();

    await act(async () => {
      fireEvent.pointerDown(handle, { pointerId: 3, clientY: 100 });
      fireEvent.pointerUp(handle, { pointerId: 3, clientY: 220 });
    });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Resi Transaksi' })).toBeNull(),
    );
    expect(document.body.style.overflow).toBe('');
  });
});
