// Logs in to ecommerce.gowelmart.com, runs the syncs, exports the Products Report,
// downloads the new CSV from Notifications and saves it to data/products-export.csv.
// Credentials come from env vars (GitHub Secrets): GWM_EMAIL, GWM_PASSWORD.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'https://ecommerce.gowelmart.com';
const SYNCS = (process.env.SYNCS || 'Product Sync,Stock Sync,Bill Orders Sync,Resync Failed Orders,Canceled Orders Sync')
  .split(',').map(s => s.trim()).filter(Boolean);
const SYNC_WAIT_MS = Number(process.env.SYNC_WAIT_MS || 90000);    // let syncs finish before exporting
const EXPORT_TIMEOUT_MS = Number(process.env.EXPORT_TIMEOUT_MS || 15 * 60000);
const OUT = 'data/products-export.csv';

const log = (...a) => console.log(new Date().toISOString(), ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch();
const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1600, height: 1000 } });
const page = await ctx.newPage();

async function shot(name) { try { await page.screenshot({ path: `debug-${name}.png`, fullPage: true }); } catch {} }

try {
  // 1. Login
  log('login');
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await page.locator('input[type=email], input[name=email], input[name=username]').first().fill(process.env.GWM_EMAIL);
  await page.locator('input[type=password]').first().fill(process.env.GWM_PASSWORD);
  await page.locator('button[type=submit], button:has-text("Login"), button:has-text("Sign in"), button:has-text("Continue")').first().click();
  await page.waitForURL(u => !u.pathname.startsWith('/login'), { timeout: 60000 });

  // 2. Syncs (Sync History > Sync dropdown)
  for (const name of SYNCS) {
    log('sync:', name);
    await page.goto(`${BASE}/sync-history`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /^Sync$/ }).click();
    await page.getByText(name, { exact: true }).click();
    await sleep(3000);
  }
  if (SYNCS.length) { log(`waiting ${SYNC_WAIT_MS / 1000}s for syncs`); await sleep(SYNC_WAIT_MS); }

  // 3. Export products report
  const startedAt = Date.now();
  log('export');
  await page.goto(`${BASE}/report/products`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /^Export$/ }).first().click();     // opens the drawer
  await page.getByRole('dialog').getByRole('button', { name: /^Export$/ }).click(); // confirms

  // 4. Poll Notifications for a products-export.csv newer than startedAt
  const deadline = Date.now() + EXPORT_TIMEOUT_MS;
  let saved = false;
  while (!saved && Date.now() < deadline) {
    await sleep(20000);
    await page.goto(`${BASE}/report/products`, { waitUntil: 'networkidle' });
    await page.getByText('Notifications', { exact: true }).first().click();
    await sleep(2500);
    const items = page.getByText(/^\d{13}-products-export\.csv$/);
    const n = await items.count();
    for (let i = 0; i < n; i++) {
      const label = (await items.nth(i).innerText()).trim();
      const ts = Number(label.slice(0, 13));
      if (ts < startedAt - 60000) continue;
      log('found', label);
      const row = items.nth(i).locator('xpath=ancestor::*[.//button][1]');
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), row.locator('button').last().click()]);
      fs.mkdirSync('data', { recursive: true });
      await dl.saveAs(OUT);
      saved = true;
      break;
    }
    if (!saved) log('not ready yet');
  }
  if (!saved) throw new Error('Export did not appear in Notifications in time');

  const rows = fs.readFileSync(OUT, 'utf8').split(/\r?\n/).filter(Boolean).length - 1;
  fs.writeFileSync('data/last-sync.json', JSON.stringify({ syncedAt: new Date().toISOString(), rows, syncs: SYNCS }, null, 2));
  log(`saved ${OUT} (${rows} rows)`);
} catch (e) {
  await shot('error');
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
