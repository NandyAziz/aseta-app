import { expect, test } from '@playwright/test';

type SeedState = Record<string, unknown>;

const STORAGE_KEY = 'aseta-savings-state';
const LAST_ACTIVE_KEY = 'aseta_last_active_date';

function baseState(overrides: SeedState = {}): SeedState {
  return {
    balance: 0,
    dailyCap: 20000,
    todaySavings: 0,
    history: [],
    walletBalance: 2_500_000,
    streak: 0,
    lastActiveDate: '',
    quests: {
      date: '2026-12-28',
      qrisDone: false,
      qrisClaimed: false,
      depositClaimed: false,
      greetCount: 0,
      greetClaimed: false,
    },
    growth: [],
    goal: null,
    ...overrides,
  };
}

async function seedStorage(
  page: import('@playwright/test').Page,
  state: SeedState,
  lastActive?: string,
): Promise<void> {
  await page.addInitScript(
    ([stateJson, lastActiveValue, storageKey, lastActiveKey]) => {
      if (!window.location.pathname.startsWith('/dashboard')) return;
      try {
        window.localStorage.setItem(storageKey, stateJson);
        if (lastActiveValue !== null) window.localStorage.setItem(lastActiveKey, lastActiveValue);
      } catch {
        // Ignore blocked storage in the test harness.
      }
    },
    [JSON.stringify(state), lastActive ?? null, STORAGE_KEY, LAST_ACTIVE_KEY] as const,
  );
}

test.describe('landing page (Asia/Jakarta context)', () => {
  test('BUG (P1, A1): landing simulator uses the canonical 1 rupiah = 1 XP rate', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/10 rupiah = 1 XP untuk Aseta/i)).toHaveCount(0);
    await expect(page.getByText(/1 rupiah = 1 XP untuk Aseta/i)).toBeVisible();
  });

  test('BUG (P2, B1/B3): landing hero badge uses MASCOT_NAMES as the single source of truth', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Lv 3 · Telur Aseta')).toBeVisible();
    await expect(page.getByText('Lv 3 · Aseta Muda')).toHaveCount(0);
  });

  test('landing renders without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(String(err)));
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    await page.goto('/');
    await expect(page.getByRole('link', { name: /Masuk ke Dashboard/i }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('dashboard time, persistence and layout', () => {
  test('00:30 WIB is a new local day: daily accumulators reset, balances persist', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-27T17:30:00.000Z') }); // 28 Dec 00:30 WIB
    await seedStorage(
      page,
      baseState({
        balance: 4000,
        todaySavings: 4000,
        history: [
          {
            id: 'tx-1',
            merchantName: 'Kopi Kenangan',
            originalAmount: 18200,
            roundedAmount: 20000,
            savingsAmount: 1800,
            timestamp: '2026-12-27T10:00:00.000Z',
            date: '27/12/2026',
          },
        ],
        growth: [4000],
        quests: {
          date: '2026-12-27',
          qrisDone: true,
          qrisClaimed: false,
          depositClaimed: false,
          greetCount: 3,
          greetClaimed: false,
        },
      }),
      '2026-12-27',
    );
    await page.goto('/dashboard');
    await page.clock.runFor(100);
    await expect(page.getByText('Total Aset')).toBeVisible();
    await expect
      .poll(async () =>
        page.evaluate(key => {
          const raw = window.localStorage.getItem(key);
          return raw ? JSON.parse(raw) : null;
        }, STORAGE_KEY),
      )
      .toMatchObject({ balance: 4000, todaySavings: 0, quests: { date: '2026-12-28' } });
    const lastActive = await page.evaluate(key => window.localStorage.getItem(key), LAST_ACTIVE_KEY);
    expect(lastActive).toBe('2026-12-28');
  });

  test.fixme('KNOWN GAP (G1): opening after a missed day shows a reset/neutral streak', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-28T03:00:00.000Z') });
    await seedStorage(page, baseState({ balance: 1000, streak: 5, lastActiveDate: '2026-12-26' }), '2026-12-26');
    await page.goto('/dashboard');
    await page.clock.runFor(100);
    await expect(page.getByText('5 hari beruntun')).toHaveCount(0);
  });

  test('reload preserves savings and history without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(String(err)));
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    await page.goto('/dashboard');
    await expect(page.getByText('Total Aset')).toBeVisible();
    await page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('button', { name: 'Scan' }).click();
    await page.getByRole('button', { name: 'Bayar Kopi Kenangan dan tabung receh Rp1.800' }).click();
    await expect
      .poll(async () =>
        page.evaluate(key => {
          const raw = window.localStorage.getItem(key);
          return raw ? JSON.parse(raw).balance : null;
        }, STORAGE_KEY),
      )
      .toBe(1800);

    await page.reload();
    await expect(page.getByText('Total Aset')).toBeVisible();
    const saved = await page.evaluate(key => {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    }, STORAGE_KEY);
    expect(saved.balance).toBe(1800);
    expect(saved.history[0].merchantName).toBe('Kopi Kenangan');
    expect(errors).toEqual([]);
  });

  test('BUG (P1, A10): Scan sub-screen exposes a 44px Back button that returns to Beranda', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('button', { name: 'Scan' }).click();
    const back = page.getByRole('button', { name: 'Kembali' });
    await expect(back).toBeVisible();
    const box = await back.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    await back.click();
    await expect(page.getByText('Total Aset')).toBeVisible();
  });

  test('goal empty state, manual create, validation, lock, edit, delete and Cairkan Dana', async ({ page }) => {
    await page.goto('/dashboard');
    const goal = page.locator('#kantong');
    await expect(goal.getByRole('button', { name: 'Buat Target Tabungan' })).toBeVisible();
    const cairkan = goal.getByRole('button', { name: 'Cairkan Dana' });
    await expect(cairkan).toBeEnabled();
    await cairkan.click();
    await goal.getByRole('button', { name: 'Ya, lanjutkan' }).click();
    await expect(page.getByRole('dialog', { name: 'Pencairan aset portofolio' })).toBeVisible();
    await page.keyboard.press('Escape');

    await goal.getByRole('button', { name: 'Buat Target Tabungan' }).click();
    const nameInput = page.locator('#goal-name');
    const targetInput = page.locator('#goal-target');
    await expect(nameInput).toHaveValue('');
    await expect(targetInput).toHaveValue('');
    await expect(nameInput).toHaveAttribute('placeholder', /Contoh/);
    await expect(targetInput).toHaveAttribute('placeholder', /Contoh/);
    await expect(targetInput).toHaveAttribute('inputmode', 'numeric');

    await goal.getByRole('button', { name: 'Simpan' }).click();
    await expect(goal.getByRole('alert')).toContainText(/Nama target wajib diisi/);
    await expect(goal.getByRole('button', { name: 'Simpan' })).toBeVisible();
    await nameInput.fill('Dana Darurat');
    await expect(goal.getByRole('alert')).toHaveCount(0);
    await targetInput.fill('500000');
    await targetInput.fill('');
    await expect(targetInput).toHaveValue('');
    await goal.getByRole('button', { name: 'Simpan' }).click();
    await expect(goal.getByRole('alert')).toContainText(/lebih dari Rp0/);
    await targetInput.fill('500000');
    await goal.getByRole('button', { name: 'Simpan' }).click();
    await expect
      .poll(() =>
        page.evaluate(key => {
          const raw = window.localStorage.getItem(key);
          return raw ? JSON.parse(raw).goal : null;
        }, STORAGE_KEY),
      )
      .toMatchObject({ name: 'Dana Darurat', target: 500000, locked: false });
    await expect(goal.getByText('Dana Darurat')).toBeVisible();

    await goal.getByRole('button', { name: 'Kunci' }).click();
    await expect
      .poll(() =>
        page.evaluate(key => {
          const raw = window.localStorage.getItem(key);
          return raw ? JSON.parse(raw).goal.locked : null;
        }, STORAGE_KEY),
      )
      .toBe(true);
    await goal.getByRole('button', { name: 'Buka Kunci' }).click();
    await goal.getByRole('button', { name: 'Ya, buka kunci' }).click();
    await expect
      .poll(() =>
        page.evaluate(key => {
          const raw = window.localStorage.getItem(key);
          return raw ? JSON.parse(raw).goal.locked : null;
        }, STORAGE_KEY),
      )
      .toBe(false);

    await goal.getByRole('button', { name: /Edit target Dana Darurat/ }).click();
    await nameInput.fill('Liburan');
    await targetInput.fill('750000');
    await goal.getByRole('button', { name: 'Simpan' }).click();
    await expect(goal.getByText('Liburan')).toBeVisible();

    await goal.getByRole('button', { name: /Hapus kantong Liburan/ }).click();
    await goal.getByRole('button', { name: 'Ya, hapus' }).click();
    await expect(goal.getByRole('button', { name: 'Buat Target Tabungan' })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(key => {
          const raw = window.localStorage.getItem(key);
          return raw ? JSON.parse(raw).goal : 'missing';
        }, STORAGE_KEY),
      )
      .toBeNull();
  });

  test('mobile 320px: header does not overflow or wrap horizontally', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto('/dashboard');
    await expect(page.getByText('Total Aset')).toBeVisible();
    const metrics = await page.evaluate(() => {
      const header = document.querySelector('header');
      const rect = header?.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        headerHeight: rect?.height ?? 0,
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    // Single-row header (64px + 1px border); anything larger means children wrapped.
    expect(metrics.headerHeight).toBeLessThanOrEqual(72);
  });
});
