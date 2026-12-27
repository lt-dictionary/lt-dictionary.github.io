import { expect, test } from '@playwright/test';

test.describe('the conjugation page at 320 px', () => {
	test.use({ viewport: { width: 320, height: 640 } });

	test('the page does not scroll sideways, and an ending stays on one line above its forms', async ({ page }) => {
		await page.goto('conjugation.html');
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
		const cell = page.locator('table.present td', { hasText: '-ame / -iame' });
		const layout = await cell.evaluate((td) => {
			const range = document.createRange();
			range.selectNode(td.firstChild!);
			return { lines: range.getClientRects().length, ending: range.getBoundingClientRect().bottom, forms: td.querySelector('.example')!.getBoundingClientRect().top };
		});
		expect(layout.lines).toBe(1);
		expect(layout.forms).toBeGreaterThanOrEqual(layout.ending - 4);
	});

	test('the table of the forms made from the infinitive scrolls in its own block, its row headers in view and at most half the screen wide', async ({ page }) => {
		await page.goto('conjugation.html');
		const scroll = page.locator('#infinitive + .table-scroll');
		await scroll.focus();
		await expect(scroll).toBeFocused();
		await scroll.evaluate((el) => (el.scrollLeft = el.scrollWidth));
		expect(await scroll.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
		expect(await page.evaluate(() => window.scrollX)).toBe(0);
		for (const name of ['mes', 'jis, ji, jie, jos']) {
			const box = (await scroll.getByRole('rowheader', { name, exact: true }).boundingBox())!;
			expect(box.x, name).toBeGreaterThanOrEqual(0);
			expect(box.width, name).toBeLessThanOrEqual(160);
		}
	});
});

test.describe('the conjugation page with JavaScript off', () => {
	test.use({ javaScriptEnabled: false });

	test('shows its five tables, and an example verb opens its entry page', async ({ page }) => {
		await page.goto('conjugation.html');
		await expect(page.locator('main table')).toHaveCount(5);
		for (const table of await page.locator('main table').all()) await expect(table).toBeVisible();
		await page.locator('table.present').getByRole('link', { name: 'skal̃bti' }).click();
		await expect(page).toHaveURL(/\/verb\/skalbti\.html$/);
	});
});
