import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import { CHECKED_PAGES } from './pages';

test.describe('at a viewport 320 CSS pixels wide', () => {
	test.use({ viewport: { width: 320, height: 568 } });

	for (const path of CHECKED_PAGES) {
		test(`${path} does not scroll sideways`, async ({ page }) => {
			await page.goto(path);
			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
			expect(overflow).toBeLessThanOrEqual(0);
		});
	}

	test('the rỹškinti conjugation table scrolls sideways in its block with the keyboard', async ({ page }) => {
		await page.goto('verb/ryskinti.html');
		const block = page.locator('.table-scroll').first();
		const widths = await block.evaluate((b) => ({ scroll: b.scrollWidth, client: b.clientWidth }));
		expect(widths.scroll).toBeGreaterThan(widths.client);
		await block.focus();
		await expect(block).toBeFocused();
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => block.evaluate((b) => b.scrollLeft)).toBeGreaterThan(0);
	});
});

test.describe('with JavaScript turned off', () => {
	test.use({ javaScriptEnabled: false });

	test('the page of aiškùs shows its plain heading, its stressed form, its four tables without and four with stress marks, and the footer', async ({ page }) => {
		await page.goto('adjective/aiskus.html');
		await expect(page.locator('h1')).toHaveText('aiškus');
		await expect(page.locator('p.stress')).toHaveText('Kirčiavimas: aiškùs');
		await expect(page.locator('table')).toHaveCount(8);
		await expect(page.locator('table').first()).toContainText('aiškaus');
		await expect(page.locator('table').nth(4)).toContainText('aiškaũs');
		await expect(page.locator('footer a[href="https://github.com/lt-dictionary/lt-dictionary"]')).toBeVisible();
	});
});

test('every request of the checked pages goes to the site itself', async ({ page, baseURL }) => {
	const origin = new URL(baseURL!).origin;
	const requests: string[] = [];
	page.on('request', (request) => requests.push(request.url()));
	for (const path of CHECKED_PAGES) await page.goto(path);
	expect(requests.filter((url) => new URL(url).origin !== origin)).toEqual([]);
});

test.describe('under a subpath', () => {
	test('the index, a letter page with a Lithuanian letter and the stylesheet load', async ({ page }) => {
		await page.goto('index.html');
		await page.getByRole('link', { name: 'Š', exact: true }).click();
		await expect(page).toHaveURL(/\/repository\/letters\/%C5%A1\.html$/);
		await expect(page.locator('h1')).toHaveText('Š');
		const maxWidth = await page.locator('body').evaluate((body) => getComputedStyle(body).maxWidth);
		expect(maxWidth).not.toBe('none');
	});

	test('an entry links back to the index under the subpath', async ({ page }) => {
		await page.goto('adjective/aiskus.html');
		await page.getByRole('link', { name: 'Rodyklė' }).click();
		await expect(page).toHaveURL(/\/repository\/index\.html$/);
	});

	test('a missing address shows the not-found page with a link to the index', async ({ page }) => {
		const response = await page.goto('adjective/aiskuss.html');
		expect(response?.status()).toBe(404);
		await expect(page.locator('h1')).toHaveText('Puslapis nerastas');
		await expect(page.getByRole('link', { name: /rodyklę/i })).toBeVisible();
	});
});

test('the site works opened from disk, without a server', async ({ page }) => {
	await page.goto(pathToFileURL(resolve('dist/index.html')).href);
	await page.getByRole('link', { name: 'A', exact: true }).click();
	await page.getByRole('link', { name: 'aiškus', exact: true }).click();
	await expect(page.locator('h1')).toHaveText('aiškus');
	const maxWidth = await page.locator('body').evaluate((body) => getComputedStyle(body).maxWidth);
	expect(maxWidth).not.toBe('none');
});
