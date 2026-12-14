// Logs in to ecommerce.gowelmart.com, runs the syncs, exports the Products Report,
// downloads the new CSV from Notifications and saves it to data/products-export.csv.
// Credentials come from env vars (GitHub Secrets): GWM_EMAIL, GWM_PASSWORD.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'https://ecommerce.gowelmart.com';
const SYNCS = (process.env.SYNCS || 'Product Sync,Stock Sync')
  .split(',').map(s => s.trim()).filter(Boolean);
const SYNC_WAIT_MS = Number(process.env.SYNC_WAIT_MS || 90000);    // let syncs finish before exporting
const EXPORT_TIMEOUT_MS = Number(process.env.EXPORT_TIMEOUT_MS || 15 * 60000);
const OUT = 'data/products-export.csv';

const log = (...a) => console.log(new Date().toISOString(), ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch();
const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1600, height: 1000 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
const page = await ctx.newPage();

// Open a page; the site is sometimes very slow, so retry up to 4 times.
async function go(url) {
  for (let i = 1; i <= 4; i++) {
    try {
      await page.goto(url, { waitUntil: 'commit', timeout: 60000 });
      await page.waitForSelector('button, input', { timeout: 60000 });
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
      await sleep(2000);
      return;
    } catch (e) {
      log(`page load failed (try ${i}/4): ${url}`);
      if (i === 4) throw e;
      await sleep(15000 * i);
    }
  }
}
// The bell icon at the top right (not the "Notifications" link in the sidebar)
async function openBell() {
  const byName = page.locator('main button[aria-label*="otification" i], header button[aria-label*="otification" i], button[title*="otification" i]');
  if (await byName.count()) return byName.first().click();
  const role = page.getByRole('button', { name: /notifications/i });
  if (await role.count()) return role.last().click();
  // fallback: right-most small button near the top of the page
  const btn = await page.evaluateHandle(() => {
    const bs = [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.top < 80 && r.width < 60 && r.width > 0; });
    return bs.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0];
  });
  await btn.asElement().click();
}
async function shot(name) { try { await page.screenshot({ path: `debug-${name}.png`, fullPage: true }); } catch {} }

try {
  // 1. Login
  log('login');
  await go(`${BASE}/login`);
  await page.locator('input[type=email], input[name=email], input[name=username]').first().fill(process.env.GWM_EMAIL);
  await page.locator('input[type=password]').first().fill(process.env.GWM_PASSWORD);
  await page.locator('button[type=submit], button:has-text("Login"), button:has-text("Sign in"), button:has-text("Continue")').first().click();
  await page.waitForURL(u => !u.pathname.startsWith('/login'), { timeout: 60000 });

  // 2. Syncs (Sync History > Sync dropdown)
  for (const name of SYNCS) {
    log('sync:', name);
    await go(`${BASE}/sync-history`);
    await page.getByRole('button', { name: /^Sync$/ }).click();
    await page.getByText(name, { exact: true }).click();
    await sleep(3000);
  }
  if (SYNCS.length) { log(`waiting ${SYNC_WAIT_MS / 1000}s for syncs`); await sleep(SYNC_WAIT_MS); }

  // 3. Export products report
  const startedAt = Date.now();
  log('export');
  await go(`${BASE}/report/products`);
  await shot('1-report-page');
  await page.getByRole('button', { name: /^Export$/ }).first().click();     // opens the drawer
  await sleep(1500);
  await shot('2-export-drawer');
  await page.getByRole('button', { name: /^Export$/ }).last().click();      // confirm button inside the drawer
  await sleep(3000);
  await shot('3-after-export');

  // 4. Poll Notifications for a products-export.csv newer than startedAt
  const deadline = Date.now() + EXPORT_TIMEOUT_MS;
  let saved = false, poll = 0;
  while (!saved && Date.now() < deadline) {
    await sleep(20000);
    poll++;
    await go(`${BASE}/report/products`);
    await openBell();
    await sleep(3000);
    if (poll === 1) await shot('4-notifications');
    const text = await page.evaluate(() => document.body.innerText);
    const names = [...new Set(text.match(/\d{13}-products-export\.csv/g) || [])];
    log('csv names visible:', names.join(', ') || '(none)');
    const fresh = names.map(s => ({ s, ts: Number(s.slice(0, 13)) }))
      .filter(x => x.ts >= startedAt - 120000).sort((a, b) => b.ts - a.ts)[0];
    if (!fresh) { log('not ready yet'); continue; }
    log('found', fresh.s);
    const el = page.getByText(fresh.s).last();
    const row = el.locator('xpath=ancestor::*[.//button or .//a[@href]][1]');
    const btn = row.locator('button, a[href]').last();
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), btn.click()]);
    fs.mkdirSync('data', { recursive: true });
    await dl.saveAs(OUT);
    saved = true;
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
