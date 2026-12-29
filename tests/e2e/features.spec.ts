import { test, expect, type Page } from '@playwright/test';

const STORAGE_KEY = 'aseta-savings-state';
const LAST_ACTIVE_KEY = 'aseta_last_active_date';
const TODAY = '2026-12-28';

function baseState(overrides: Record<string, unknown> = {}) {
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
    lastActiveDate: TODAY,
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
    payoutDestinations: [],
    pinConfig: { enabled: false },
    ...overrides,
  };
}

async function seed(page: Page, state: Record<string, unknown>) {
  await page.addInitScript(
    ({ state, storageKey, lastKey, today }) => {
      if (!window.location.pathname.startsWith('/dashboard')) return;
      window.localStorage.setItem(storageKey, JSON.stringify(state));
      window.localStorage.setItem(lastKey, today);
    },
    { state, storageKey: STORAGE_KEY, lastKey: LAST_ACTIVE_KEY, today: TODAY },
  );
}

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

const TX = {
  id: 'tx-seed',
  merchantName: 'Kopi Kenangan',
  originalAmount: 18200,
  roundedAmount: 20000,
  savingsAmount: 1800,
  goldAmount: 1080,
  fundAmount: 720,
  timestamp: '2026-12-28T03:00:00.000Z',
  date: '28/12/2026',
};

test.describe('ASETA bank-grade features', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('settings hides tab bar, updates cap, manages destinations and guards imports', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await seed(page, baseState());
    await page.goto('/dashboard');
    await expect(page.getByRole('navigation', { name: 'Tab bawah' })).toBeVisible();

    await page.getByRole('button', { name: 'Pengaturan' }).click();
    await expect(page.getByRole('navigation', { name: 'Tab bawah' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Batas Harian Tabungan' })).toBeVisible();

    await page.locator('#settings-daily-cap-input').fill('15000');
    await page.getByRole('button', { name: 'Simpan', exact: true }).click();
    await page.waitForFunction(
      key => JSON.parse(window.localStorage.getItem(key) || '{}').dailyCap === 15000,
      STORAGE_KEY,
    );

    await page.locator('#settings-bank').fill('BCA');
    await page.locator('#settings-account').fill('1234567890');
    await page.getByRole('button', { name: 'Tambah Rekening' }).click();
    await expect(page.getByText('•••• 7890')).toBeVisible();
    await expect(page.getByText('Tujuan tersimpan.')).toBeVisible();

    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Unduh Riwayat CSV' }).click(),
    ]);
    expect(csvDownload.suggestedFilename()).toMatch(/^aseta-riwayat-\d{4}-\d{2}-\d{2}\.csv$/);

    const beforeImport = await page.evaluate(key => window.localStorage.getItem(key), STORAGE_KEY);
    await page.locator('#settings-import-file').setInputFiles({
      name: 'invalid.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{not json'),
    });
    await expect(page.getByText('File JSON tidak valid.')).toBeVisible();
    const afterInvalid = await page.evaluate(key => window.localStorage.getItem(key), STORAGE_KEY);
    expect(afterInvalid).toBe(beforeImport);

    const imported = baseState({ balance: 1000, goldBalance: 600, mutualFundBalance: 400 });
    await page.locator('#settings-import-file').setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(imported)),
    });
    await expect(page.getByText('Data berhasil diimpor.')).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(key => JSON.parse(window.localStorage.getItem(key) || '{}').balance, STORAGE_KEY),
      )
      .toBe(1000);

    expect(errors).toEqual([]);
  });

  test('mobile scan hides tab bar, QRIS undo restores pockets and auto-disables', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await seed(page, baseState());
    await page.goto('/dashboard');
    const tabBar = page.getByRole('navigation', { name: 'Tab bawah' });
    await tabBar.getByRole('button', { name: /Scan/ }).click();
    await expect(tabBar).toHaveCount(0);

    await page.getByRole('button', { name: /Bayar Kopi Kenangan/ }).click();
    await expect
      .poll(() =>
        page.evaluate(key => JSON.parse(window.localStorage.getItem(key) || '{}').history?.length, STORAGE_KEY),
      )
      .toBe(1);
    const undo = page.getByRole('button', { name: 'Batalkan QRIS Terakhir' });
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect
      .poll(() =>
        page.evaluate(key => JSON.parse(window.localStorage.getItem(key) || '{}').history?.length, STORAGE_KEY),
      )
      .toBe(0);
    const restored = await page.evaluate(
      key => JSON.parse(window.localStorage.getItem(key) || '{}'),
      STORAGE_KEY,
    );
    expect(restored.balance).toBe(0);
    expect(restored.goldBalance).toBe(0);
    expect(restored.mutualFundBalance).toBe(0);
    expect(restored.totalXp).toBe(0);
    expect(restored.walletBalance).toBe(2_500_000);
    await expect(page.getByRole('button', { name: 'Batalkan QRIS Terakhir' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Kembali' }).click();
    await expect(page.getByRole('navigation', { name: 'Tab bawah' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('receipt sheet opens from Riwayat and Escape closes it without errors', async ({ page }) => {
    const errors = collectErrors(page);
    await seed(
      page,
      baseState({
        balance: 1800,
        goldBalance: 1080,
        mutualFundBalance: 720,
        totalXp: 1800,
        todaySavings: 1800,
        history: [TX],
        growth: [1800],
      }),
    );
    await page.goto('/dashboard');
    await page
      .getByRole('navigation', { name: 'Tab bawah' })
      .getByRole('button', { name: /Riwayat/ })
      .click();
    await page.getByRole('button', { name: /Lihat resi Kopi Kenangan/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Resi Transaksi' })).toBeVisible();
    await expect(dialog.getByText('No. Referensi', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Transaksi ini adalah simulasi lokal ASETA.')).toBeVisible();
    await expect(dialog.getByText('28 Des 2026 · 10:00 WIB')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
    expect(errors).toEqual([]);
  });

  test('liquidation requires destination, keeps XP, shows review and success receipt', async ({ page }) => {
    const errors = collectErrors(page);
    await seed(
      page,
      baseState({
        balance: 1000,
        goldBalance: 600,
        mutualFundBalance: 400,
        totalXp: 1000,
        growth: [1000],
      }),
    );
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Cairkan Dana' }).click();
    const warning = page.getByRole('dialog');
    await warning.getByRole('button', { name: 'Ya, lanjutkan' }).click();

    const dialog = page.getByRole('dialog', { name: 'Pencairan aset portofolio' });
    await dialog.locator('#liquidateAmount').fill('1000');
    await dialog.getByRole('radio', { name: /Keduanya/ }).click();
    await dialog.getByRole('button', { name: 'Lanjut ke Tinjauan' }).click();
    await expect(dialog.getByRole('button', { name: 'Lanjut ke Tinjauan' })).toBeVisible();
    await expect(dialog.getByRole('alert')).toContainText('tujuan');

    await dialog.locator('#payout-bank').fill('BCA');
    await dialog.locator('#payout-account').fill('1234567890');
    await dialog.getByRole('button', { name: 'Lanjut ke Tinjauan' }).click();

    await expect(dialog.getByRole('heading', { name: 'Tinjauan Pencairan' })).toBeVisible();
    await expect(dialog.getByText('Level dan XP maskot tidak berkurang saat dana dicairkan.')).toBeVisible();
    await expect(dialog.getByText('Total Diterima')).toBeVisible();
    await expect(dialog.getByText('Mode Simulasi')).toBeVisible();
    await dialog.getByRole('button', { name: 'Konfirmasi Pencairan' }).click();

    const success = page.getByRole('dialog');
    await expect(success.getByRole('heading', { name: 'Pencairan Berhasil' })).toBeVisible();
    const stored = await page.evaluate(
      key => JSON.parse(window.localStorage.getItem(key) || '{}'),
      STORAGE_KEY,
    );
    expect(stored.balance).toBe(0);
    expect(stored.goldBalance).toBe(0);
    expect(stored.mutualFundBalance).toBe(0);
    expect(stored.totalXp).toBe(1000);
    expect(stored.walletBalance).toBe(2_501_000);
    expect(stored.history[0].direction).toBe('liquidation');
    expect(stored.history[0].destinationLabel).toBe('BCA •••• 7890');

    await success.getByRole('button', { name: 'Lihat Resi' }).click();
    const receipt = page.getByRole('dialog');
    await expect(receipt.getByRole('heading', { name: 'Resi Transaksi' })).toBeVisible();
    await expect(receipt.getByText('Tujuan Pencairan')).toBeVisible();
    await receipt.getByRole('button', { name: 'Tutup', exact: true }).last().click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('PIN gate rejects a wrong PIN then releases liquidation with the correct one', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode('aseta-pin-v1:123456'),
    );
    const hash = [...new Uint8Array(digest)]
      .map(byte => byte.toString(16).padStart(2, '0'))
      .join('');
    await seed(
      page,
      baseState({
        balance: 1000,
        goldBalance: 600,
        mutualFundBalance: 400,
        totalXp: 1000,
        pinConfig: { enabled: true, hash, algo: 'sha256' },
      }),
    );
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Cairkan Dana' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ya, lanjutkan' }).click();

    const dialog = page.getByRole('dialog', { name: 'Pencairan aset portofolio' });
    await dialog.locator('#liquidateAmount').fill('500');
    await dialog.locator('#payout-bank').fill('Dana');
    await dialog.locator('#payout-account').fill('081234567890');
    await dialog.getByRole('button', { name: 'Lanjut ke Tinjauan' }).click();
    await dialog.getByRole('button', { name: 'Konfirmasi Pencairan' }).click();

    await expect(dialog.getByRole('heading', { name: 'Konfirmasi PIN' })).toBeVisible();
    await dialog.getByLabel('PIN 6 digit').fill('000000');
    await expect(dialog.getByText('PIN salah. Coba lagi.')).toBeVisible();
    expect(
      await page.evaluate(
        key => JSON.parse(window.localStorage.getItem(key) || '{}').balance,
        STORAGE_KEY,
      ),
    ).toBe(1000);

    await dialog.getByLabel('PIN 6 digit').fill('123456');
    const success = page.getByRole('dialog');
    await expect(success.getByRole('heading', { name: 'Pencairan Berhasil' })).toBeVisible();
    expect(
      await page.evaluate(
        key => JSON.parse(window.localStorage.getItem(key) || '{}').balance,
        STORAGE_KEY,
      ),
    ).toBe(500);
    expect(errors).toEqual([]);
  });
});
