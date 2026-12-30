import { expect, test, type Page } from '@playwright/test';

const STORAGE_KEY = 'aseta-savings-state';
const LAST_ACTIVE_KEY = 'aseta_last_active_date';
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());

function scrollState() {
  const now = Date.now();
  const date = new Date(now).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' });
  const banks = [
    'BCA',
    'Mandiri',
    'BNI',
    'BRI',
    'Dana',
    'OVO',
    'GoPay',
    'ShopeePay',
    'BSI',
    'CIMB',
    'Permata',
    'BTN',
    'Bank Jago',
    'SeaBank',
  ];
  const history = Array.from({ length: 32 }, (_, index) => {
    const ts = new Date(now - index * 3_600_000).toISOString();
    return {
      id: `tx-scroll-${index}`,
      referenceId: `AST-SCROLL-${String(index).padStart(4, '0')}`,
      merchantName: `Merchant Uji ${index + 1}`,
      originalAmount: 12_000 + index * 500,
      roundedAmount: 15_000 + index * 500,
      savingsAmount: 3_000,
      goldAmount: 1_800,
      fundAmount: 1_200,
      timestamp: ts,
      date: new Date(now - index * 3_600_000).toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta',
      }),
    };
  });

  return {
    balance: 900_000,
    goldBalance: 540_000,
    mutualFundBalance: 360_000,
    totalXp: 24_000,
    dailyCap: 20_000,
    todaySavings: 4_500,
    walletBalance: 2_500_000,
    streak: 4,
    lastActiveDate: TODAY,
    quests: {
      date: TODAY,
      qrisDone: true,
      qrisClaimed: false,
      depositClaimed: false,
      greetCount: 1,
      greetClaimed: false,
    },
    growth: [300_000, 450_000, 600_000, 750_000, 900_000],
    goal: { name: 'Dana Darurat', target: 5_000_000, locked: true },
    payoutDestinations: banks.map((bank, index) => ({
      id: `dest-${index + 1}`,
      bankOrWallet: bank,
      accountNumber: String(1234567890 + index),
      createdAt: new Date(now - index * 86_400_000).toISOString(),
    })),
    pinConfig: { enabled: false },
    history,
  };
}

async function seedDashboard(page: Page) {
  const state = scrollState();
  await page.addInitScript(
    ({ state: seed, storageKey, lastKey }) => {
      if (!window.location.pathname.startsWith('/dashboard')) return;
      window.localStorage.setItem(storageKey, JSON.stringify(seed));
      window.localStorage.setItem(lastKey, seed.lastActiveDate);
    },
    { state, storageKey: STORAGE_KEY, lastKey: LAST_ACTIVE_KEY },
  );
}

async function waitForDashboard(page: Page) {
  await expect(page.getByText('Total Aset', { exact: true }).first()).toBeVisible();
  await page.waitForFunction(
    () => (window.history.state as { asetaTab?: string } | null)?.asetaTab === 'home',
  );
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
}

/** Best-effort touch scroll using a real CDP touch gesture. */
async function touchScroll(page: Page, x: number, y: number, distance = 520) {
  const client = await page.context().newCDPSession(page);
  try {
    await client.send('Input.synthesizeScrollGesture', {
      x,
      y,
      xDistance: 0,
      yDistance: -distance,
      gestureSourceType: 'touch',
      speed: 900,
      repeatCount: 0,
    });
  } finally {
    await client.detach().catch(() => {});
  }
  await page.waitForTimeout(180);
}

async function wheelScroll(page: Page, deltaY = 420) {
  await page.mouse.move(195, 420);
  await page.mouse.wheel(0, deltaY);
  await page.waitForTimeout(180);
}

async function windowScrollY(page: Page) {
  return page.evaluate(() => window.scrollY);
}

async function expectScrollable(page: Page, label: string) {
  const metrics = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }));
  expect(
    metrics.scrollHeight,
    `${label} should be taller than the viewport: ${JSON.stringify(metrics)}`,
  ).toBeGreaterThan(metrics.innerHeight + 40);
}

async function expectScrollWorks(
  page: Page,
  label: string,
  selector: 'window' | 'dialog' = 'window',
) {
  if (selector === 'window') {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const before = await windowScrollY(page);
    await touchScroll(page, 195, 650);
    const afterTouch = await windowScrollY(page);
    if (afterTouch <= before + 10) {
      await wheelScroll(page);
    }
    const after = await windowScrollY(page);
    expect(after, `${label} did not scroll after touch/wheel (before=${before})`).toBeGreaterThan(
      before + 10,
    );
    return;
  }

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const start = await dialog.evaluate(node => node.scrollTop);
  const box = await dialog.boundingBox();
  expect(box, 'dialog should have a bounding box').not.toBeNull();
  if (box) {
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + Math.min(box.height / 2, 320));
    await touchScroll(page, x, y, 360);
    const afterTouch = await dialog.evaluate(node => node.scrollTop);
    if (afterTouch <= start + 5) {
      await page.mouse.move(x, y);
      await page.mouse.wheel(0, 320);
      await page.waitForTimeout(180);
    }
  }
  const after = await dialog.evaluate(node => node.scrollTop);
  expect(after, `${label} dialog did not scroll internally (start=${start})`).toBeGreaterThan(
    start + 5,
  );
}

async function expectScrollUnlocked(page: Page) {
  await page.waitForFunction(
    () =>
      document.documentElement.style.overflow !== 'hidden' &&
      document.body.style.overflow !== 'hidden',
  );
  const styles = await page.evaluate(() => ({
    htmlOverflow: document.documentElement.style.overflow,
    bodyOverflow: document.body.style.overflow,
  }));
  expect(styles.htmlOverflow).not.toBe('hidden');
  expect(styles.bodyOverflow).not.toBe('hidden');
}

async function expectNoHorizontalOverflow(page: Page, label: string) {
  const metrics = await page.evaluate(() => ({
    viewport: window.innerWidth,
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  expect(metrics.doc, `${label} document overflow: ${JSON.stringify(metrics)}`).toBeLessThanOrEqual(
    metrics.viewport + 1,
  );
  expect(metrics.body, `${label} body overflow: ${JSON.stringify(metrics)}`).toBeLessThanOrEqual(
    metrics.viewport + 1,
  );
}

test.describe('mobile scroll and touch regression', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('vertical touch/wheel scrolling works on landing and every dashboard screen', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    page.setDefaultTimeout(8_000);
    page.setDefaultNavigationTimeout(45_000);
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', error => errors.push(error.message));
    await seedDashboard(page);

    await page.goto('/');
    await expectScrollable(page, 'Landing');
    await expectScrollWorks(page, 'Landing');
    await expectNoHorizontalOverflow(page, 'Landing 390');

    await page.goto('/dashboard/');
    await waitForDashboard(page);
    await expectScrollable(page, 'Beranda');
    await expectScrollWorks(page, 'Beranda');

    const tabBar = page.getByRole('navigation', { name: 'Tab bawah' });
    await tabBar.getByRole('button', { name: /Riwayat/ }).click();
    await expect(page.getByRole('heading', { name: /Riwayat/ })).toBeVisible();
    await expectScrollable(page, 'Riwayat');
    await expectScrollWorks(page, 'Riwayat');
    await expectNoHorizontalOverflow(page, 'Riwayat 390');

    await tabBar.getByRole('button', { name: /Evolusi/ }).click();
    await expect(page.getByText('Cara Kerja Aseta').first()).toBeVisible();
    await expectScrollable(page, 'Evolusi');
    await expectScrollWorks(page, 'Evolusi');

    await tabBar.getByRole('button', { name: /Beranda/ }).click();
    await page.getByRole('button', { name: 'Pengaturan' }).click();
    await expect(page.getByRole('heading', { name: /Batas Harian Tabungan/ })).toBeVisible();
    await expectScrollable(page, 'Pengaturan');
    await expectScrollWorks(page, 'Pengaturan');
    await expectNoHorizontalOverflow(page, 'Pengaturan 390');

    expect(errors).toEqual([]);
  });

  test('320px viewport stays overflow-free and scrolls with touch', async ({ page }) => {
    test.setTimeout(120_000);
    page.setDefaultTimeout(8_000);
    page.setDefaultNavigationTimeout(45_000);
    await page.setViewportSize({ width: 320, height: 720 });
    await seedDashboard(page);

    await page.goto('/');
    await expectNoHorizontalOverflow(page, 'Landing 320');
    await expectScrollable(page, 'Landing 320');
    await expectScrollWorks(page, 'Landing 320');

    await page.goto('/dashboard/');
    await waitForDashboard(page);
    await expectNoHorizontalOverflow(page, 'Beranda 320');
    const tabBar = page.getByRole('navigation', { name: 'Tab bawah' });
    await tabBar.getByRole('button', { name: /Riwayat/ }).click();
    await expect(page.getByRole('heading', { name: /Riwayat/ })).toBeVisible();
    await expectNoHorizontalOverflow(page, 'Riwayat 320');
    await expectScrollable(page, 'Riwayat 320');
    await expectScrollWorks(page, 'Riwayat 320');
  });

  test('scroll lock is released after opening and closing every sheet', async ({ page }) => {
    test.setTimeout(120_000);
    page.setDefaultTimeout(8_000);
    page.setDefaultNavigationTimeout(45_000);
    await seedDashboard(page);
    await page.goto('/dashboard/');
    await waitForDashboard(page);
    await expectScrollUnlocked(page);

    // Deposit modal
    await page.getByRole('navigation', { name: 'Aksi cepat' }).getByRole('button', { name: 'Setor Manual' }).click();
    await expect(page.getByRole('dialog', { name: 'Setor Manual' })).toBeVisible();
    await page
      .getByRole('dialog', { name: 'Setor Manual' })
      .getByRole('button', { name: 'Tutup' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Setor Manual' })).toBeHidden();
    await expectScrollUnlocked(page);
    await expectScrollWorks(page, 'Beranda after DepositModal');

    // Receipt sheet from the recent activity row
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const receiptRow = page.getByRole('button', { name: /Lihat resi Merchant Uji/ }).first();
    await receiptRow.scrollIntoViewIfNeeded();
    await receiptRow.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const receiptLock = await page.evaluate(() => ({
      html: document.documentElement.style.overflow,
      body: document.body.style.overflow,
    }));
    expect(receiptLock.html).toBe('hidden');
    expect(receiptLock.body).toBe('hidden');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expectScrollUnlocked(page);
    await expectScrollWorks(page, 'Beranda after ReceiptSheet');

    // Liquidation sheet (warning confirm -> sheet -> close)
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.getByRole('button', { name: 'Cairkan Dana' }).click();
    await page.getByRole('button', { name: 'Ya, lanjutkan' }).click();
    const liquidateDialog = page.getByRole('dialog', { name: 'Pencairan aset portofolio' });
    await expect(liquidateDialog).toBeVisible();
    await liquidateDialog.getByRole('button', { name: 'Tutup' }).click();
    await expect(liquidateDialog).toBeHidden();
    await expectScrollUnlocked(page);
    await expectScrollWorks(page, 'Beranda after LiquidateSheet');

    // Reset confirmation sheet from Settings
    await page.getByRole('button', { name: 'Pengaturan' }).click();
    await page.getByRole('button', { name: 'Reset Data' }).click();
    const resetDialog = page.getByRole('dialog', { name: 'Konfirmasi reset data' });
    await expect(resetDialog).toBeVisible();
    await resetDialog.getByRole('button', { name: 'Batal' }).click();
    await expect(resetDialog).toBeHidden();
    await expectScrollUnlocked(page);
    await expectScrollWorks(page, 'Pengaturan after Reset sheet');
  });

  test('long bottom sheet scrolls internally without closing or unlocking the page', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    page.setDefaultTimeout(8_000);
    page.setDefaultNavigationTimeout(45_000);
    await seedDashboard(page);
    await page.goto('/dashboard/');
    await waitForDashboard(page);

    await page.getByRole('button', { name: 'Cairkan Dana' }).click();
    await page.getByRole('button', { name: 'Ya, lanjutkan' }).click();
    const dialog = page.getByRole('dialog', { name: 'Pencairan aset portofolio' });
    await expect(dialog).toBeVisible();

    const metrics = await dialog.evaluate(node => ({
      scrollHeight: node.scrollHeight,
      clientHeight: node.clientHeight,
    }));
    expect(
      metrics.scrollHeight,
      `Liquidation sheet should overflow internally: ${JSON.stringify(metrics)}`,
    ).toBeGreaterThan(metrics.clientHeight + 100);

    const locked = await page.evaluate(() => ({
      html: document.documentElement.style.overflow,
      body: document.body.style.overflow,
    }));
    expect(locked.html).toBe('hidden');
    expect(locked.body).toBe('hidden');

    await expectScrollWorks(page, 'Liquidate long sheet', 'dialog');
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Tutup' }).click();
    await expect(dialog).toBeHidden();
    await expectScrollUnlocked(page);
    await expectScrollWorks(page, 'Beranda after long sheet');
  });

  test('uncaught errors surface in the diagnostics banner and can be dismissed', async ({
    page,
  }) => {
    page.setDefaultTimeout(8_000);
    page.setDefaultNavigationTimeout(45_000);
    await page.goto('/');
    await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });

    await page.evaluate(() => {
      window.dispatchEvent(new ErrorEvent('error', { message: 'Uji crash WebView', error: new Error('Uji crash WebView') }));
    });
    const banner = page.getByTestId('diagnostics-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('Uji crash WebView');

    await page.evaluate(() => {
      window.dispatchEvent(
        new PromiseRejectionEvent('unhandledrejection', {
          promise: Promise.resolve(),
          reason: 'Uji rejection',
        }),
      );
    });
    await expect(banner).toContainText('Uji rejection');
    await banner.getByRole('button', { name: 'Tutup' }).click();
    await expect(banner).toBeHidden();
  });

  test('navigation flow has zero console errors, page errors, or 404 requests', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    page.setDefaultTimeout(8_000);
    page.setDefaultNavigationTimeout(45_000);
    const errors: string[] = [];
    const badResponses: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
    });
    page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
    page.on('response', response => {
      if (response.status() >= 400) {
        badResponses.push(`${response.status()} ${response.url()}`);
      }
    });
    await seedDashboard(page);

    await page.goto('/');
    await page.getByRole('link', { name: /Masuk ke Dashboard/ }).first().click();
    await expect(page).toHaveURL(/\/dashboard\/?$/);
    await waitForDashboard(page);

    const tabBar = page.getByRole('navigation', { name: 'Tab bawah' });
    await tabBar.getByRole('button', { name: /Riwayat/ }).click();
    await expect(page.getByRole('heading', { name: /Riwayat/ })).toBeVisible();
    await tabBar.getByRole('button', { name: /Evolusi/ }).click();
    await expect(page.getByText('Cara Kerja Aseta').first()).toBeVisible();
    await tabBar.getByRole('button', { name: /Scan/ }).click();
    await expect(page.getByRole('heading', { name: /Scan QRIS/i })).toBeVisible();
    await page.getByRole('button', { name: 'Kembali' }).click();
    await tabBar.getByRole('button', { name: /Beranda/ }).click();
    await expect(page.getByText('Total Aset', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Pengaturan' }).click();
    await expect(page.getByRole('heading', { name: /Batas Harian Tabungan/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Diagnostik' })).toBeVisible();
    await page.getByRole('button', { name: 'Kembali' }).click();
    await expect(page.getByText('Total Aset', { exact: true }).first()).toBeVisible();

    expect(badResponses).toEqual([]);
    expect(errors).toEqual([]);
  });
});
