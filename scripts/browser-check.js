/**
 * Uses the page in a real browser, the way a person would.
 *
 * Playwright is not a dependency. Either run `npm install --no-save playwright`
 * or point PLAYWRIGHT at a copy. CHROME can point at the browser to use.
 * With --shots the screens are saved in shots/.
 */

import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { makeServer } from '../src/server/server.js';

const where = process.env.PLAYWRIGHT;
/** @type {any} */
const playwright = await import(where ? pathToFileURL(`${where}/index.mjs`).href : /** @type {any} */ ('playwright')).catch(() => {
  console.error('Playwright was not found. Run: npm install --no-save playwright');
  process.exit(1);
});

const server = makeServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const address = server.address();
const base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}/`;
const browser = await playwright.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
/** @type {string[]} */
const problems = [];
page.on('console', (/** @type {any} */ m) => m.type() !== 'log' && problems.push(m.text()));
page.on('pageerror', (/** @type {any} */ e) => problems.push(e.message));

const text = (/** @type {string} */ id) => page.locator(`#${id}`).innerText();
const ready = () => page.waitForFunction(() => !document.querySelector('#headline')?.textContent?.startsWith('Working'));
const shots = process.argv.includes('--shots');
if (shots) await mkdir('shots', { recursive: true });
/** @param {string} file */
const shot = async (file) => {
  if (!shots) return;
  await page.waitForTimeout(600); // the box is still moving on the map
  await page.screenshot({ path: `shots/${file}.png` });
};
/** @param {() => Promise<unknown>} act */
const andWait = async (act) => {
  await act();
  // The headline changes to "Working out…" at once, and back when it is done.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(() => setTimeout(done)))));
  await ready();
};

let done = 0;
/** @param {string} what @param {() => Promise<unknown>} act */
async function step(what, act) {
  await act();
  done++;
  console.log(`ok ${done} ${what}`);
}

try {
  await step('opens on a city where everything arrives', async () => {
    await page.goto(base);
    await ready();
    assert.match(await text('headline'), /^All 2,400 boxes reached the right desk/);
    assert.equal(await page.locator('#map .stop').count(), 25);
  });

  await step('follows a box to its desk with Next', async () => {
    await page.fill('#box', 't12');
    await page.click('#box-form button[type=submit]');
    assert.match(await text('step-text'), /picks it up at home/);
    const steps = await page.locator('#steps li').count();
    for (let i = 1; i < steps; i++) await page.click('#next');
    assert.match(await text('step-text'), /^It is put down at/);
    assert.ok(await page.locator('#next').isDisabled());
    assert.match(await text('ending'), /^Right\./);
  });

  await step('shows which mark is being read, and the rule on the card', async () => {
    await page.locator('#steps button', { hasText: 'platform crew' }).first().click();
    assert.equal(await page.locator('#lid .paint:not(.unread)').getAttribute('data-mark'), 'to');
    const shown = await page.locator('#lid [data-mark=to]').textContent();
    assert.equal(await page.locator('#card .used b').innerText(), shown);
    assert.match(await text('step-rule'), new RegExp(`^The card says: ${shown}: `));
    await shot('follow');
  });

  await step('refuses a box that does not exist', async () => {
    await page.fill('#box', 'T99999');
    await page.click('#box-form button[type=submit]');
    assert.match(await page.locator('#box').evaluate((/** @type {HTMLInputElement} */ b) => b.validationMessage), /no box called T99999/);
    await page.fill('#box', 'T12');
    await page.click('#box-form button[type=submit]');
    assert.match(await text('step-text'), /picks it up at home/);
  });

  await step('opens the card of a station, with the mouse and the keyboard', async () => {
    const stop = page.locator('#map .stop').first();
    await stop.click();
    const name = await stop.locator('text').textContent();
    assert.equal(await page.locator('#card h3').innerText(), `Platform crew at ${name}`);
    await stop.focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#card h3').innerText(), `Sharing out at ${name}`);
  });

  await step('opens the longest card from the table', async () => {
    const button = page.locator('#loads button').first();
    const rules = await button.innerText();
    await button.click();
    assert.equal(`${await page.locator('#card .rows li').count()} rules`, rules);
  });

  await step('without the office station mark, boxes go astray', async () => {
    await andWait(() => page.uncheck('#mark-to'));
    assert.match(await text('headline'), /were set aside\.$/);
    assert.match(await text('detail'), /^The code is ambiguous in \d+ places/);
    assert.equal(await page.locator('#lid [data-mark=to]').count(), 0);
    assert.equal(await page.locator('#box').inputValue(), 'T12');
    await shot('without-station');
  });

  await step('finds a box that went wrong', async () => {
    await page.click('#lost-box');
    assert.match(await text('ending'), /^(Wrong|Nobody eats this one)\./);
    const told = (await text('steps')).replace(/\s+/g, ' ');
    assert.match(told, /finds nothing painted to go by/);
  });

  await step('a link opens the same box at the same step', async () => {
    await page.locator('#steps button').nth(2).click();
    const before = [await text('headline'), await text('step-text'), await page.locator('#box').inputValue()];
    const link = page.url();
    await page.goto('about:blank');
    await page.goto(link);
    await ready();
    assert.deepEqual([await text('headline'), await text('step-text'), await page.locator('#box').inputValue()], before);
    assert.equal(await page.isChecked('#mark-to'), false);
  });

  await step('painting the mark again puts everything right', async () => {
    await andWait(() => page.check('#mark-to'));
    assert.match(await text('headline'), /^All 2,400/);
    assert.equal(await page.locator('#lost-box').isVisible(), false);
  });

  await step('makes another city', async () => {
    const before = await page.locator('#map .stop text').allTextContents();
    await andWait(() => page.click('#another'));
    assert.equal(await page.locator('#seed').inputValue(), '2');
    assert.notDeepEqual(await page.locator('#map .stop text').allTextContents(), before);
  });

  await step('runs a metro of 20,000 boxes', async () => {
    await andWait(() => page.selectOption('#size', 'metro'));
    assert.match(await text('headline'), /^All 20,000/);
    await shot('metro');
  });

  await step('saves a city, and opens it again', async () => {
    await andWait(() => page.selectOption('#size', 'town'));
    const names = await page.locator('#map .stop text').allTextContents();
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
    const file = await download.path();
    assert.equal(JSON.parse(await readFile(file, 'utf8')).format, 'lidmark-city');
    await andWait(() => page.selectOption('#size', 'city'));
    await page.setInputFiles('#file', file);
    await page.waitForFunction(() => /^All 240 /.test(document.querySelector('#headline')?.textContent ?? ''));
    assert.deepEqual(await page.locator('#map .stop text').allTextContents(), names);
    assert.equal(await page.locator('#size').inputValue(), 'file');
  });

  await step('explains a file that cannot be read, and keeps working', async () => {
    await page.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"other"}') });
    await page.waitForFunction(() => document.querySelector('#headline')?.textContent === 'This is not a Lidmark city file.');
    await page.click('#any-box');
    assert.match(await text('ending'), /^Right\./);
  });

  await step('fits a narrow screen', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot('narrow');
  });

  assert.deepEqual(problems, []);
  console.log(`\nAll ${done} steps passed, with nothing unexpected in the console.`);
} finally {
  await browser.close();
  server.close();
}
