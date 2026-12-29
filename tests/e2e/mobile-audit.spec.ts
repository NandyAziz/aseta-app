import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const OUT = 'tmp/ui-audit';
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const pinHash = createHash('sha256').update('aseta-pin-v1:123456').digest('hex');

function richState() {
  const now = Date.now();
  const ts = new Date(now - 60_000).toISOString();
  const date = new Date(now).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' });
  return {
    balance: 600_000,
    goldBalance: 360_000,
    mutualFundBalance: 240_000,
    totalXp: 12_000,
    dailyCap: 20_000,
    todaySavings: 4_500,
    walletBalance: 2_500_000,
    streak: 3,
    lastActiveDate: TODAY,
    quests: {
      date: TODAY,
      qrisDone: false,
      qrisClaimed: false,
      depositClaimed: false,
      greetCount: 0,
      greetClaimed: false,
    },
    growth: [300_000, 450_000, 600_000],
    goal: { name: 'Dana Darurat', target: 5_000_000, locked: true },
    payoutDestinations: [
      {
        id: 'dest-1',
        bankOrWallet: 'BCA',
        accountNumber: '1234567890',
        createdAt: new Date(now - 86_400_000).toISOString(),
      },
    ],
    pinConfig: { enabled: true, hash: pinHash, algo: 'sha256' },
    history: [
      {
        id: 'tx-qris',
        referenceId: 'AST-AUDIT-0001',
        merchantName: 'Kopi Kenangan',
        originalAmount: 18_200,
        roundedAmount: 20_000,
        savingsAmount: 1_800,
        goldAmount: 1_080,
        fundAmount: 720,
        timestamp: ts,
        date,
      },
      {
        id: 'tx-liq',
        referenceId: 'AST-AUDIT-0002',
        merchantName: 'Cairkan Emas Digital',
        originalAmount: 50_000,
        roundedAmount: 50_000,
        savingsAmount: 50_000,
        direction: 'liquidation',
        asset: 'gold',
        goldAmount: 50_000,
        fundAmount: 0,
        destinationLabel: 'BCA •••• 7890',
        bankOrWallet: 'BCA',
        maskedAccount: '•••• 7890',
        timestamp: new Date(now - 120_000).toISOString(),
        date,
      },
    ],
  };
}

async function assertNoOverflow(page: import('@playwright/test').Page, label: string) {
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

test('mobile overflow audit and screenshots', async ({ page }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(5_000);
  // Dev-server compilation of /dashboard can be slow on a cold low-RAM Windows host.
  page.setDefaultNavigationTimeout(45_000);
  mkdirSync(OUT, { recursive: true });
  const consoleErrors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', error => consoleErrors.push(error.message));

  await page.addInitScript(state => {
    // `trailingSlash: true` serves /dashboard/ in dev and static export.
    if (!window.location.pathname.startsWith('/dashboard')) return;
    window.localStorage.setItem('aseta-savings-state', JSON.stringify(state));
    window.localStorage.setItem('aseta_last_active_date', state.lastActiveDate);
  }, richState());

  // ===== 390 x 844 screenshots =====
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  // The dev-only Next.js indicator overlaps the bottom-left tab on 320-390px
  // viewports; hide it so the audit measures the app, not the dev overlay.
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
  await expect(page.getByText('Total Aset', { exact: true }).first()).toBeVisible();
  // The mount effect stamps history state; wait for hydration before clicking.
  await page.waitForFunction(
    () => (window.history.state as { asetaTab?: string } | null)?.asetaTab === 'home',
  );
  await page.screenshot({ path: `${OUT}/beranda-clean-390.png` });

  const tabBar = () => page.getByRole('navigation', { name: 'Tab bawah' });
  await tabBar().getByRole('button', { name: /Riwayat/ }).click();
  const receiptRow = page.getByRole('button', { name: /Lihat resi Kopi Kenangan/ });
  await expect(receiptRow).toBeVisible();
  await receiptRow.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.waitForTimeout(220);
  await page.screenshot({ path: `${OUT}/receipt-sheet-390.png` });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await tabBar().getByRole('button', { name: /Beranda/ }).click();
  await page.getByRole('button', { name: 'Cairkan Dana' }).click();
  await page.getByRole('button', { name: 'Ya, lanjutkan' }).click();
  const sheet = page.getByRole('dialog', { name: 'Pencairan aset portofolio' });
  await expect(sheet).toBeVisible();
  await sheet.locator('#liquidateAmount').fill('100000');
  await page.waitForTimeout(220);
  await page.screenshot({ path: `${OUT}/cairkan-step1-390.png` });

  await sheet.getByRole('button', { name: 'Lanjut ke Tinjauan' }).click();
  await expect(page.getByRole('heading', { name: 'Tinjauan Pencairan' })).toBeVisible();
  await page.waitForTimeout(220);
  await page.screenshot({ path: `${OUT}/cairkan-review-390.png` });

  await page.getByRole('button', { name: 'Konfirmasi Pencairan' }).click();
  await expect(page.getByRole('heading', { name: 'Konfirmasi PIN' })).toBeVisible();
  await page.waitForTimeout(220);
  await page.screenshot({ path: `${OUT}/pin-sheet-390.png` });
  await page.getByRole('button', { name: 'Hapus digit terakhir' }).click();
  await page.getByRole('button', { name: 'Kembali ke tinjauan' }).click();
  await page.getByRole('button', { name: 'Kembali ke detail' }).click();
  await page.getByRole('button', { name: 'Tutup' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await expect(page.getByRole('heading', { name: 'Batas Harian Tabungan' })).toBeVisible();
  await page.waitForTimeout(220);
  await page.screenshot({ path: `${OUT}/settings-390.png` });

  await page.getByRole('button', { name: 'Kembali' }).click();
  await tabBar().getByRole('button', { name: /Scan/ }).click();
  await expect(page.getByRole('heading', { name: /Scan QRIS/i }).first()).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Tab bawah' })).toHaveCount(0);
  await page.waitForTimeout(220);
  await page.screenshot({ path: `${OUT}/scan-no-tabbar-390.png` });

  // ===== 320 x 720 overflow checks =====
  await page.setViewportSize({ width: 320, height: 720 });
  await assertNoOverflow(page, 'scan');

  await page.getByRole('button', { name: 'Kembali' }).click();
  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await expect(page.getByRole('heading', { name: 'Batas Harian Tabungan' })).toBeVisible();
  await assertNoOverflow(page, 'pengaturan');

  await page.getByRole('button', { name: 'Kembali' }).click();
  await tabBar().getByRole('button', { name: /Riwayat/ }).click();
  await page.getByRole('button', { name: /Lihat resi Kopi Kenangan/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await assertNoOverflow(page, 'resi');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await tabBar().getByRole('button', { name: /Beranda/ }).click();
  await page.getByRole('button', { name: 'Cairkan Dana' }).click();
  await page.getByRole('button', { name: 'Ya, lanjutkan' }).click();
  const narrowSheet = page.getByRole('dialog', { name: 'Pencairan aset portofolio' });
  await narrowSheet.locator('#liquidateAmount').fill('100000');
  await assertNoOverflow(page, 'cairkan step 1');
  await narrowSheet.getByRole('button', { name: 'Lanjut ke Tinjauan' }).click();
  await expect(page.getByRole('heading', { name: 'Tinjauan Pencairan' })).toBeVisible();
  await assertNoOverflow(page, 'cairkan step 2');
  await page.getByRole('button', { name: 'Konfirmasi Pencairan' }).click();
  await expect(page.getByRole('heading', { name: 'Konfirmasi PIN' })).toBeVisible();
  await assertNoOverflow(page, 'pin sheet');

  expect(consoleErrors).toEqual([]);
});
