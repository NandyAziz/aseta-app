import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AsetaApp from '@/app/dashboard/page';
import { ScanView } from '@/components/aseta/scan-view';
import type { SavingsState, Transaction } from '@/types';

const sound = vi.hoisted(() => ({
  playCoinSound: vi.fn(),
  playLevelUpSound: vi.fn(),
  playLimitSound: vi.fn(),
  playTapSound: vi.fn(),
  playEggChirpSound: vi.fn(),
}));
const confettiMock = vi.hoisted(() => vi.fn());
vi.mock('@/utils/sound', () => sound);
vi.mock('canvas-confetti', () => ({ default: confettiMock }));

const STORAGE_KEY = 'aseta-savings-state';
const LAST_ACTIVE_KEY = 'aseta_last_active_date';
const TODAY = '2026-12-28';

function localKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Extra keys such as goldBalance/mutualFundBalance/totalXp are seeded on purpose:
// they exercise the planned schema that is not in SavingsState yet.
type StateOverrides = Partial<SavingsState> & Record<string, unknown>;

function makeState(overrides: StateOverrides = {}): SavingsState {
  return {
    balance: 0,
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
    },
    growth: [],
    goal: null,
    ...overrides,
  } as SavingsState;
}

const SEED_GOAL = { name: 'Dana Darurat', target: 350000, locked: true };

function seed(overrides: StateOverrides = {}, lastActive = TODAY) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(makeState(overrides)));
  localStorage.setItem(LAST_ACTIVE_KEY, lastActive);
}

function readState(): Record<string, unknown> {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
}

function go(tab: 'Beranda' | 'Scan' | 'Riwayat' | 'Evolusi') {
  const nav = screen.getByRole('navigation', { name: 'Navigasi utama' });
  fireEvent.click(within(nav).getByRole('button', { name: tab }));
}

function doubleClick(el: HTMLElement) {
  act(() => {
    el.click();
    el.click();
  });
}

function openLiquidate() {
  fireEvent.click(screen.getByRole('button', { name: 'Cairkan Dana' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ya, lanjutkan' }));
}

function openSettings() {
  fireEvent.click(screen.getByRole('button', { name: 'Pengaturan' }));
}

function fillLiquidationDestination(bank = 'BCA', account = '1234567890') {
  fireEvent.change(document.querySelector('#payout-bank') as HTMLInputElement, {
    target: { value: bank },
  });
  fireEvent.change(document.querySelector('#payout-account') as HTMLInputElement, {
    target: { value: account },
  });
}

function continueToReview() {
  fireEvent.click(screen.getByRole('button', { name: 'Lanjut ke Tinjauan' }));
}

const makeTx = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 'tx-1',
  merchantName: 'Kopi Kenangan',
  originalAmount: 18200,
  roundedAmount: 20000,
  savingsAmount: 1800,
  timestamp: '2026-12-28T03:00:00.000Z',
  date: '28/12/2026',
  ...overrides,
});

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  // Freeze the clock so local date keys match the fixtures (Asia/Jakarta).
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-28T03:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('dashboard basic flows (passing invariants)', () => {
  it('renders with empty localStorage', () => {
    render(<AsetaApp />);
    expect(screen.getByRole('navigation', { name: 'Navigasi utama' })).toBeTruthy();
    expect(screen.getByText('Total Aset')).toBeTruthy();
  });

  it('falls back to initial state when localStorage JSON is corrupt', () => {
    localStorage.setItem(STORAGE_KEY, '{broken-json');
    render(<AsetaApp />);
    expect(screen.getByRole('navigation', { name: 'Navigasi utama' })).toBeTruthy();
  });

  it('blocks a round-up when dailyCap is 0', async () => {
    seed({ dailyCap: 0 });
    render(<AsetaApp />);
    go('Scan');
    const payButton = await screen.findByRole('button', { name: /Bayar Kopi Kenangan/ });
    expect((payButton as HTMLButtonElement).disabled).toBe(true);
  });

  it('keeps the manual QRIS draft when the payable amounts are blocked (button disabled)', async () => {
    seed({ dailyCap: 20000, todaySavings: 0 });
    render(<AsetaApp />);
    go('Scan');
    const input = (await screen.findByPlaceholderText('Contoh: 18200')) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '20000' } });
    const button = screen.getByRole('button', { name: 'Bayar & Tabung' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(input.value).toBe('20000');
  });

  it('levels up and plays the level-up sound when XP crosses the threshold', async () => {
    seed({ balance: 4900 });
    render(<AsetaApp />);
    go('Scan');
    const payButton = await screen.findByRole('button', { name: /Bayar Kopi Kenangan/ });
    fireEvent.click(payButton);
    await waitFor(() => expect(readState().balance).toBe(6700));
    expect(sound.playLevelUpSound).toHaveBeenCalledTimes(1);
    go('Evolusi');
    expect(await screen.findByText(/Lv 2 \/ 10/)).toBeTruthy();
  });

  it('limits mascot taps to 3 per day with sequential clicks', async () => {
    seed();
    render(<AsetaApp />);
    go('Evolusi');
    const tapButton = await screen.findByRole('button', { name: /^Sapa .* untuk progres misi harian/ });
    fireEvent.click(tapButton);
    fireEvent.click(tapButton);
    fireEvent.click(tapButton);
    fireEvent.click(tapButton);
    await waitFor(() => expect(sound.playLimitSound).toHaveBeenCalledTimes(1));
    expect(sound.playTapSound).toHaveBeenCalledTimes(3);
    expect((readState().quests as { greetCount: number }).greetCount).toBe(3);
  });

  it('increments the streak on consecutive-day savings', async () => {
    const yesterday = new Date(Date.now() - 86_400_000);
    seed({ streak: 2, lastActiveDate: localKey(yesterday) }, localKey(yesterday));
    render(<AsetaApp />);
    go('Scan');
    fireEvent.click(await screen.findByRole('button', { name: /Bayar Kopi Kenangan/ }));
    await waitFor(() => expect(readState().streak).toBe(3));
  });

  it('resets daily accumulators at 00:30 WIB on a new local day (not UTC)', async () => {
    vi.setSystemTime(new Date('2026-12-27T17:30:00.000Z')); // 28 Dec 00:30 WIB
    const oldQuests = {
      date: '2026-12-27',
      qrisDone: true,
      qrisClaimed: false,
      depositClaimed: false,
      greetCount: 3,
      greetClaimed: false,
    };
    seed(
      {
        balance: 4000,
        todaySavings: 4000,
        history: [makeTx()],
        growth: [4000],
        quests: oldQuests,
      },
      '2026-12-27',
    );
    render(<AsetaApp />);
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    await waitFor(() => {
      const saved = readState();
      expect(saved.todaySavings).toBe(0);
      expect((saved.quests as { date: string }).date).toBe('2026-12-28');
      expect(saved.balance).toBe(4000);
      expect((saved.history as unknown[]).length).toBe(1);
    });
    expect(localStorage.getItem(LAST_ACTIVE_KEY)).toBe('2026-12-28');
  });

  it('does not offer a claim button for an unfinished mission or an already claimed one', async () => {
    seed();
    const { unmount } = render(<AsetaApp />);
    go('Evolusi');
    expect(await screen.findByRole('heading', { name: 'Misi Harian' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Klaim 100 XP untuk misi Bayar QRIS/ })).toBeNull();
    unmount();

    seed({
      balance: 100,
      quests: { date: TODAY, qrisDone: true, qrisClaimed: true, depositClaimed: false, greetCount: 0, greetClaimed: false },
    });
    render(<AsetaApp />);
    go('Evolusi');
    expect(await screen.findByText('Diklaim')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Klaim 100 XP untuk misi Bayar QRIS/ })).toBeNull();
  });

  it('renders the goal editor and saves a normal target', async () => {
    seed({ goal: SEED_GOAL });
    render(<AsetaApp />);
    fireEvent.click(screen.getByRole('button', { name: /Edit target Dana Darurat/ }));
    const input = document.querySelector('#goal-target') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '500000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect((readState().goal as { target: number }).target).toBe(500000));
  });

  it('starts from goal null and creates a target through the manual form', async () => {
    seed();
    render(<AsetaApp />);
    expect(readState().goal).toBeNull();
    const create = await screen.findByRole('button', { name: 'Buat Target Tabungan' });
    fireEvent.click(create);
    const nameInput = document.querySelector('#goal-name') as HTMLInputElement;
    const targetInput = document.querySelector('#goal-target') as HTMLInputElement;
    expect(nameInput.value).toBe('');
    expect(targetInput.value).toBe('');
    expect(nameInput.placeholder).toMatch(/Contoh/);
    expect(targetInput.placeholder).toMatch(/Contoh/);

    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(screen.getByRole('alert').textContent).toMatch(/Nama target wajib diisi/);
    expect(screen.queryByRole('button', { name: 'Simpan' })).toBeTruthy();

    fireEvent.change(nameInput, { target: { value: 'Dana Darurat' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.change(targetInput, { target: { value: '' } });
    expect(targetInput.value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(screen.getByRole('alert').textContent).toMatch(/lebih dari Rp0/);

    fireEvent.change(targetInput, { target: { value: '500000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() =>
      expect(readState().goal).toMatchObject({ name: 'Dana Darurat', target: 500000, locked: false }),
    );
    expect(screen.getByText('Dana Darurat')).toBeTruthy();
  });

  it('supports edit, lock/unlock, delete to goal null, and reset to goal null', async () => {
    seed({ goal: SEED_GOAL });
    render(<AsetaApp />);
    fireEvent.click(screen.getByRole('button', { name: /Edit target Dana Darurat/ }));
    fireEvent.change(document.querySelector('#goal-target') as HTMLInputElement, {
      target: { value: '700000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() =>
      expect(readState().goal).toMatchObject({ name: 'Dana Darurat', target: 700000 }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Buka Kunci' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ya, buka kunci' }));
    await waitFor(() => expect((readState().goal as { locked: boolean }).locked).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Kunci' }));
    await waitFor(() => expect((readState().goal as { locked: boolean }).locked).toBe(true));

    fireEvent.click(screen.getByRole('button', { name: /Hapus kantong Dana Darurat/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Ya, hapus' }));
    await waitFor(() => expect(readState().goal).toBeNull());
    expect(screen.getByRole('button', { name: 'Buat Target Tabungan' })).toBeTruthy();
  });

  it('Reset Data restores goal to null and the empty state', async () => {
    seed({ goal: SEED_GOAL });
    render(<AsetaApp />);
    openSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'Reset Data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Reset' }));
    await waitFor(() => expect(readState().goal).toBeNull());
    expect(
      await screen.findByRole('button', { name: 'Buat Target Tabungan' }),
    ).toBeTruthy();
  });
});

describe('BUGS: proven broken behaviour', () => {
  it('BUG (P1, A4): rapid double-click on Bayar exceeds dailyCap and duplicates the transaction', async () => {
    seed({ dailyCap: 2000, todaySavings: 0 });
    render(<AsetaApp />);
    go('Scan');
    const payButton = await screen.findByRole('button', { name: /Bayar Kopi Kenangan/ });
    doubleClick(payButton);
    await waitFor(() => expect(readState().todaySavings).toBe(1800));
    const saved = readState();
    expect(saved.todaySavings).toBe(1800);
    expect((saved.history as unknown[]).length).toBe(1);
  });

  it('BUG (P1, A5): rapid double-click on Setor Manual exceeds dailyCap and creates duplicate ids', async () => {
    seed({ dailyCap: 5000, todaySavings: 0 });
    render(<AsetaApp />);
    fireEvent.click(screen.getByRole('button', { name: /Setor Manual/ }));
    const input = await screen.findByLabelText(/nominal setor/i);
    fireEvent.change(input, { target: { value: '5000' } });
    const submit = screen.getByRole('button', { name: /Setor Sekarang/ });
    doubleClick(submit);
    await waitFor(() => expect(readState().todaySavings).toBe(5000));
    const saved = readState();
    expect(saved.todaySavings).toBe(5000);
    const history = saved.history as { id: string }[];
    expect(history).toHaveLength(1);
    expect(new Set(history.map(tx => tx.id)).size).toBe(history.length);
  });

  it('BUG (P1, A3): rapid double-click on Konfirmasi Pencairan over-liquidates and drives balance negative', async () => {
    seed({ balance: 10000, goldBalance: 6000, mutualFundBalance: 4000, totalXp: 10000 });
    render(<AsetaApp />);
    openLiquidate();
    fillLiquidationDestination();
    const input = document.querySelector('#liquidateAmount') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '6000' } });
    continueToReview();
    const confirm = screen.getByRole('button', { name: 'Konfirmasi Pencairan' });
    doubleClick(confirm);
    await waitFor(() => expect(readState().walletBalance).toBeGreaterThan(2_500_000));
    const saved = readState();
    expect(Number(saved.balance)).toBeGreaterThanOrEqual(0);
    expect(saved.walletBalance).toBe(2_506_000);
  });

  it('BUG (P1, A13): double-clicking a mission claim fires success effects twice', async () => {
    seed({ quests: { date: TODAY, qrisDone: true, qrisClaimed: false, depositClaimed: false, greetCount: 0, greetClaimed: false } });
    render(<AsetaApp />);
    go('Evolusi');
    const claim = await screen.findByRole('button', { name: /Klaim 100 XP untuk misi Bayar QRIS/ });
    doubleClick(claim);
    await waitFor(() => expect(readState().totalXp).toBe(100));
    // Canonical decision: mission rewards add XP only, never Rupiah to balance.
    expect(readState().balance).toBe(0);
    expect(confettiMock).toHaveBeenCalledTimes(1);
    expect(sound.playCoinSound).toHaveBeenCalledTimes(1);
  });

  it('BUG (P2, B7): rapid 4th mascot tap bypasses the daily limit feedback', async () => {
    seed();
    render(<AsetaApp />);
    go('Evolusi');
    const tapButton = await screen.findByRole('button', { name: /^Sapa .* untuk progres misi harian/ });
    act(() => {
      tapButton.click();
      tapButton.click();
      tapButton.click();
      tapButton.click();
    });
    await waitFor(() => expect((readState().quests as { greetCount: number }).greetCount).toBe(3));
    expect(sound.playLimitSound).toHaveBeenCalledTimes(1);
    expect(sound.playTapSound).toHaveBeenCalledTimes(3);
  });

  it('BUG (P1, A9): corrupt history containing null crashes the dashboard', () => {
    seed({ history: [null as unknown as Transaction] });
    expect(() => render(<AsetaApp />)).not.toThrow();
  });

  it('BUG (P1, A9): searching history with a non-string merchantName crashes Riwayat', async () => {
    seed({ history: [makeTx({ merchantName: null as unknown as string })] });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<AsetaApp />);
    go('Riwayat');
    const search = (await screen.findByPlaceholderText('Cari nama merchant...')) as HTMLInputElement;
    expect(() => fireEvent.change(search, { target: { value: 'kopi' } })).not.toThrow();
    consoleError.mockRestore();
  });

  it('BUG (P2, B2): clearing the daily cap input snaps back to the old value', async () => {
    seed({ dailyCap: 20000 });
    render(<AsetaApp />);
    go('Scan');
    const toggle = await screen.findByRole('button', { name: /Sisa limit hari ini/ });
    fireEvent.click(toggle);
    const capInput = document.querySelector('#daily-cap-input') as HTMLInputElement;
    fireEvent.change(capInput, { target: { value: '' } });
    expect(capInput.value).toBe('');
  });

  it('BUG (P1, A8): clearing the goal target input snaps back to the old value', async () => {
    seed({ goal: SEED_GOAL });
    render(<AsetaApp />);
    fireEvent.click(screen.getByRole('button', { name: /Edit target Dana Darurat/ }));
    const input = document.querySelector('#goal-target') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
  });

  it('BUG (P1, A8): submitting an empty goal target should validate and keep the editor open', async () => {
    seed({ goal: SEED_GOAL });
    render(<AsetaApp />);
    fireEvent.click(screen.getByRole('button', { name: /Edit target Dana Darurat/ }));
    const input = document.querySelector('#goal-target') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(screen.queryByRole('button', { name: 'Simpan' })).toBeTruthy();
  });

  it('BUG (P2, B8): hero balance claims a hard-coded +4,2% p.a even at Rp0', () => {
    seed({ balance: 0 });
    render(<AsetaApp />);
    expect(screen.queryByText(/\+4,2% p\.a/)).toBeNull();
  });

  it('BUG (P2, B1): fresh state has no example goal and shows the create empty state', () => {
    seed();
    render(<AsetaApp />);
    const heading = screen.getByRole('heading', { name: 'Kantong Terkunci' });
    const card = heading.closest('section') ?? heading.parentElement!;
    expect(within(card).queryByText(/Contoh|Dummy/i)).toBeNull();
    expect(within(card).getByRole('button', { name: 'Buat Target Tabungan' })).toBeTruthy();
    expect(readState().goal).toBeNull();
  });

  it('keeps Cairkan Dana active when goal is null', async () => {
    seed({ balance: 10000, goldBalance: 6000, mutualFundBalance: 4000, totalXp: 10000 });
    render(<AsetaApp />);
    const button = screen.getByRole('button', { name: 'Cairkan Dana' }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    openLiquidate();
    expect(screen.getByRole('dialog', { name: 'Pencairan aset portofolio' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Pencairan aset portofolio' })).toBeNull(),
    );
  });

  it('drops corrupt or legacy example goal data to null while keeping valid user goals', () => {
    seed({ goal: { name: '', target: -10, locked: true } as unknown as SavingsState['goal'] });
    const { unmount } = render(<AsetaApp />);
    expect(screen.getByRole('button', { name: 'Buat Target Tabungan' })).toBeTruthy();
    unmount();
    localStorage.clear();
    seed({
      goal: {
        name: 'Perbaikan LCD HP',
        target: 350000,
        locked: true,
        isExample: true,
      } as unknown as SavingsState['goal'],
    });
    const { unmount: unmountExample } = render(<AsetaApp />);
    expect(screen.getByRole('button', { name: 'Buat Target Tabungan' })).toBeTruthy();
    unmountExample();
    localStorage.clear();
    seed({ goal: { name: 'Perbaikan LCD HP', target: 350000, locked: true } });
    const { unmount: unmountStripped } = render(<AsetaApp />);
    expect(screen.getByRole('button', { name: 'Buat Target Tabungan' })).toBeTruthy();
    unmountStripped();
    localStorage.clear();
    seed({ goal: { name: 'Liburan', target: 750000, locked: true } });
    render(<AsetaApp />);
    expect(screen.getByText('Liburan')).toBeTruthy();
  });

  it('BUG (P1, A11): a getUserMedia promise resolving after unmount leaks a live camera track', async () => {
    const stop = vi.fn();
    let resolveStream: (stream: MediaStream) => void = () => {};
    const pending = new Promise<MediaStream>(resolve => {
      resolveStream = resolve;
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn(() => pending) },
    });
    const { unmount } = render(
      <ScanView
        dailyCap={20000}
        remainingCap={20000}
        walletBalance={2500000}
        onPay={vi.fn()}
        onManualPay={vi.fn()}
        onSaveDailyCap={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Mulai Scan/ }));
    unmount();
    await act(async () => {
      resolveStream({ getTracks: () => [{ stop }] } as unknown as MediaStream);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(stop).toHaveBeenCalled();
  });

  it('BUG (P1, A10): Scan sub-screen has no accessible Back button', async () => {
    seed();
    render(<AsetaApp />);
    go('Scan');
    expect(await screen.findByRole('button', { name: 'Kembali' })).toBeTruthy();
  });

  it('BUG (P1, A10/B10): Escape does not close the reset confirmation modal', async () => {
    seed();
    render(<AsetaApp />);
    openSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'Reset Data' }));
    expect(screen.getByRole('dialog', { name: 'Konfirmasi reset data' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Konfirmasi reset data' })).toBeNull());
  });
});

describe('NEW FEATURES: required behaviour not yet implemented', () => {
  it('FEATURE (P1, A12): Setor Manual opens a free nominal form instead of instantly depositing Rp5.000', async () => {
    seed();
    render(<AsetaApp />);
    fireEvent.click(screen.getByRole('button', { name: /Setor Manual/ }));
    const input = await screen.findByLabelText(/nominal setor/i);
    expect((input as HTMLInputElement).inputMode).toBe('numeric');
    expect(readState().balance).toBe(0);
  });

  it('FEATURE (R12): Setor Manual sanitises weird drafts and supports Enter submit', async () => {
    seed({ dailyCap: 50000 });
    render(<AsetaApp />);
    fireEvent.click(screen.getByRole('button', { name: /Setor Manual/ }));
    const input = (await screen.findByLabelText(/nominal setor/i)) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
    fireEvent.change(input, { target: { value: '1e5' } });
    expect(input.value).toBe('100000');
    fireEvent.change(input, { target: { value: 'Rp 25.000' } });
    expect(input.value).toBe('25000');
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(readState().todaySavings).toBe(25000));
  });

  it('FEATURE (R14): cash-out keeps separate gold and mutual-fund pockets and preserves totalXp', async () => {
    seed({ balance: 10000, goldBalance: 6000, mutualFundBalance: 4000, totalXp: 10000 });
    render(<AsetaApp />);
    openLiquidate();
    fillLiquidationDestination();
    fireEvent.click(screen.getByRole('radio', { name: /Reksadana/ }));
    fireEvent.change(document.querySelector('#liquidateAmount') as HTMLInputElement, {
      target: { value: '4000' },
    });
    continueToReview();
    fireEvent.click(screen.getByRole('button', { name: 'Konfirmasi Pencairan' }));
    await waitFor(() => expect(readState().walletBalance).toBe(2_504_000));
    const saved = readState();
    expect(saved.goldBalance).toBe(6000);
    expect(saved.mutualFundBalance).toBe(0);
    expect(saved.totalXp).toBe(10000);
    expect((saved.history as unknown[]).length).toBe(1);
  });

  it('FEATURE (R14): cash-out does not reduce the mascot level (totalXp stays cumulative)', async () => {
    seed({ balance: 10000, goldBalance: 6000, mutualFundBalance: 4000, totalXp: 10000 });
    render(<AsetaApp />);
    openLiquidate();
    fillLiquidationDestination();
    fireEvent.change(document.querySelector('#liquidateAmount') as HTMLInputElement, {
      target: { value: '6000' },
    });
    continueToReview();
    fireEvent.click(screen.getByRole('button', { name: 'Konfirmasi Pencairan' }));
    await waitFor(() => expect(readState().walletBalance).toBe(2_506_000));
    go('Evolusi');
    expect(await screen.findByText(/Lv 2 \/ 10/)).toBeTruthy();
  });

  it('FEATURE (R14): cash-out modal offers "Keduanya" and disables Rp0 asset options', async () => {
    seed({ balance: 5000, goldBalance: 5000, mutualFundBalance: 0 });
    render(<AsetaApp />);
    openLiquidate();
    expect(screen.queryByRole('radio', { name: /Keduanya/ })).toBeTruthy();
    const reksa = screen.getByRole('radio', { name: /Reksadana/ }) as HTMLButtonElement;
    expect(reksa.disabled).toBe(true);
  });

  it('FEATURE (R14): legacy single-balance state migrates to two pockets and totalXp without losing Rp1', async () => {
    seed({ balance: 67000 });
    render(<AsetaApp />);
    await waitFor(() => {
      const saved = readState();
      expect(saved.totalXp).toBe(67000);
      expect(saved.goldBalance).toBe(40200);
      expect(saved.mutualFundBalance).toBe(26800);
      expect(Number(saved.goldBalance) + Number(saved.mutualFundBalance)).toBe(67000);
    });
  });

  it('FEATURE (R13): Back returns from Scan to Beranda', async () => {
    seed();
    render(<AsetaApp />);
    go('Scan');
    fireEvent.click(await screen.findByRole('button', { name: 'Kembali' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Scan QRIS' })).toBeTruthy(),
    );
  });
});

describe('regression coverage for reviewer and UI findings', () => {
  it('reports a denied camera permission instead of staying in starting state', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn(() =>
          Promise.reject(new DOMException('Permission denied', 'NotAllowedError')),
        ),
      },
    });
    render(
      <ScanView
        dailyCap={20000}
        remainingCap={20000}
        walletBalance={2500000}
        onPay={vi.fn()}
        onManualPay={vi.fn()}
        onSaveDailyCap={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Mulai Scan/ }));
    expect(await screen.findByText(/Izin kamera ditolak/)).toBeTruthy();
  });

  it('rejects scientific notation and decimals in the liquidation amount', async () => {
    seed({ balance: 10000, goldBalance: 6000, mutualFundBalance: 4000, totalXp: 10000 });
    render(<AsetaApp />);
    openLiquidate();
    fillLiquidationDestination();
    const input = document.querySelector('#liquidateAmount') as HTMLInputElement;
    for (const value of ['1e5', '12.9', '-5000', '']) {
      fireEvent.change(input, { target: { value } });
      fireEvent.click(screen.getByRole('button', { name: 'Lanjut ke Tinjauan' }));
      await waitFor(() => expect(readState().balance).toBe(10000));
    }
    expect(screen.queryByRole('button', { name: 'Konfirmasi Pencairan' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Pencairan aset portofolio' })).toBeTruthy();
    expect(readState().walletBalance).toBe(2_500_000);
  });

  it('disables liquidation confirmation and leaves radios unchecked when there are no assets', () => {
    seed({ balance: 0, goldBalance: 0, mutualFundBalance: 0 });
    render(<AsetaApp />);
    openLiquidate();
    const next = screen.getByRole('button', { name: 'Lanjut ke Tinjauan' }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    const sourceGroup = screen.getByRole('radiogroup', { name: 'Pilih sumber pencairan' });
    const radios = within(sourceGroup).getAllByRole('radio');
    expect(radios.every(radio => radio.getAttribute('aria-checked') === 'false')).toBe(true);
  });

  it('restores focus to the stable Cairkan Dana button after closing the modal', async () => {
    seed({ balance: 10000, goldBalance: 6000, mutualFundBalance: 4000, totalXp: 10000 });
    render(<AsetaApp />);
    openLiquidate();
    expect(screen.getByRole('dialog', { name: 'Pencairan aset portofolio' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Pencairan aset portofolio' })).toBeNull(),
    );
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cairkan Dana' }));
  });

  it('normalizes a goal without a locked flag to locked and shows Terkunci', async () => {
    seed({ goal: { name: 'Dana Darurat', target: 50000 } as unknown as SavingsState['goal'] });
    render(<AsetaApp />);
    const heading = screen.getByRole('heading', { name: 'Kantong Terkunci' });
    const card = heading.closest('section') ?? heading.parentElement!;
    expect(within(card).getByText('Terkunci')).toBeTruthy();
    await waitFor(() => {
      expect((readState().goal as { locked: boolean }).locked).toBe(true);
    });
  });

  it('plays level-up sound when a mission claim crosses the level threshold', async () => {
    seed({
      totalXp: 4950,
      balance: 4950,
      goldBalance: 2970,
      mutualFundBalance: 1980,
      quests: {
        date: TODAY,
        qrisDone: true,
        qrisClaimed: false,
        depositClaimed: false,
        greetCount: 0,
        greetClaimed: false,
      },
    });
    render(<AsetaApp />);
    go('Evolusi');
    const claim = await screen.findByRole('button', { name: /Klaim 100 XP untuk misi Bayar QRIS/ });
    fireEvent.click(claim);
    await waitFor(() => expect(readState().totalXp).toBe(5050));
    expect(sound.playCoinSound).toHaveBeenCalledTimes(1);
    expect(sound.playLevelUpSound).toHaveBeenCalledTimes(1);
    expect(readState().balance).toBe(4950);
  });

  it('resets stale todaySavings on a fresh day before a QRIS round-up and mission toast', async () => {
    seed({
      dailyCap: 20000,
      todaySavings: 5000,
      quests: {
        date: '2026-12-27',
        qrisDone: true,
        qrisClaimed: true,
        depositClaimed: true,
        greetCount: 3,
        greetClaimed: true,
      },
    });
    render(<AsetaApp />);
    go('Scan');
    fireEvent.click(await screen.findByRole('button', { name: /Bayar Kopi Kenangan/ }));
    await waitFor(() => expect(readState().todaySavings).toBe(1800));
    expect(readState().balance).toBe(1800);
    expect(await screen.findByText(/misi ☕ siap diklaim/)).toBeTruthy();
  });

  it('resets stale todaySavings when tapping the mascot on a fresh day', async () => {
    seed({
      todaySavings: 5000,
      quests: {
        date: '2026-12-27',
        qrisDone: true,
        qrisClaimed: true,
        depositClaimed: true,
        greetCount: 3,
        greetClaimed: true,
      },
    });
    render(<AsetaApp />);
    go('Evolusi');
    const tapButton = await screen.findByRole('button', {
      name: /^Sapa .* untuk progres misi harian/,
    });
    fireEvent.click(tapButton);
    await waitFor(() => expect(readState().todaySavings).toBe(0));
    expect((readState().quests as { greetCount: number }).greetCount).toBe(1);
  });

  it('caps sanitized history at 50 persisted transactions', async () => {
    seed({
      history: Array.from({ length: 60 }, (_, index) =>
        makeTx({ id: `tx-${index}`, merchantName: `Transaksi ${index}` }),
      ),
    });
    render(<AsetaApp />);
    await waitFor(() => expect((readState().history as unknown[]).length).toBe(50));
  });

  it('syncs the active view from browser popstate history entries', () => {
    seed();
    render(<AsetaApp />);
    go('Scan');
    expect((window.history.state as { asetaTab?: string }).asetaTab).toBe('scan');
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: { asetaTab: 'home' } }));
    });
    expect(screen.getByRole('button', { name: 'Scan QRIS' })).toBeTruthy();
  });

  it('floors decimal drafts in the deposit modal', async () => {
    seed();
    render(<AsetaApp />);
    fireEvent.click(screen.getByRole('button', { name: /Setor Manual/ }));
    const input = (await screen.findByLabelText(/nominal setor/i)) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '12.9' } });
    expect(input.value).toBe('12');
    fireEvent.change(input, { target: { value: '12,5' } });
    expect(input.value).toBe('12');
  });

  it('renders liquidation rows with a negative neutral amount', () => {
    seed({
      history: [
        makeTx({
          id: 'liq-1',
          merchantName: 'Cairkan Emas Digital',
          originalAmount: 4000,
          roundedAmount: 4000,
          savingsAmount: 4000,
          direction: 'liquidation',
          asset: 'gold',
          goldAmount: 4000,
          fundAmount: 0,
        }),
      ],
    });
    render(<AsetaApp />);
    const amount = screen.getByText('−Rp4.000');
    expect(amount.className).not.toContain('text-brand');
  });

  it('renders real pocket allocations after a one-pocket cash-out and wraps the sr-only table', async () => {
    seed({
      balance: 10000,
      goldBalance: 6000,
      mutualFundBalance: 4000,
      totalXp: 10000,
      growth: [4000, 10000],
    });
    render(<AsetaApp />);
    const section = screen.getByRole('region', { name: 'Pertumbuhan Portofolio' });
    expect(within(section).getByRole('img', { name: 'Alokasi: 60% emas, 40% reksadana' })).toBeTruthy();
    const table = section.querySelector('table');
    expect(table?.className).not.toContain('sr-only');
    expect(table?.parentElement?.className).toContain('sr-only');

    openLiquidate();
    fillLiquidationDestination();
    fireEvent.click(screen.getByRole('radio', { name: /Reksadana/ }));
    fireEvent.change(document.querySelector('#liquidateAmount') as HTMLInputElement, {
      target: { value: '4000' },
    });
    continueToReview();
    fireEvent.click(screen.getByRole('button', { name: 'Konfirmasi Pencairan' }));
    await waitFor(() => expect(readState().mutualFundBalance).toBe(0));
    expect(
      within(section).getByRole('img', { name: 'Alokasi: 100% emas, 0% reksadana' }),
    ).toBeTruthy();
    expect(within(section).getAllByText('Rp6.000').length).toBeGreaterThanOrEqual(1);
  });
});

describe('known gaps (not regression bugs)', () => {
  it.todo('G1: streak is recomputed on mount before the first transaction (roadmap)');
  it.todo('G1: broken-streak notification toast (roadmap)');
});
