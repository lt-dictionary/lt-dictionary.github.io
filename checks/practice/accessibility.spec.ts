import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SESSION = 'v1.1.3-7-5.k9z2';

const violationsOf = async (page: Page) =>
	(await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

const check = async (page: Page) => {
	await page.getByRole('textbox').fill('x');
	await page.getByRole('button', { name: 'Tikrinti' }).click();
	await expect(page.locator('button.next')).toBeVisible();
};

for (const scheme of ['light', 'dark'] as const) {
	test.describe(`in the ${scheme} scheme`, () => {
		test.beforeEach(async ({ page }) => page.emulateMedia({ colorScheme: scheme }));

		test('the form has no WCAG 2.2 AA violations axe can find', async ({ page }) => {
			await page.goto('./');
			await expect(page.getByRole('button', { name: 'Pradėti' })).toBeVisible();
			expect(await violationsOf(page)).toEqual([]);
		});

		test('an exercise has none', async ({ page }) => {
			await page.goto(`#/sentences/${SESSION}`);
			await expect(page.locator('p.exercise')).toBeVisible();
			expect(await violationsOf(page)).toEqual([]);
		});

		test('a checked exercise has none', async ({ page }) => {
			await page.goto(`#/sentences/${SESSION}`);
			await check(page);
			expect(await violationsOf(page)).toEqual([]);
		});

		test('the score has none', async ({ page }) => {
			await page.goto(`#/sentences/${SESSION}`);
			for (let k = 0; k < 5; k++) {
				await check(page);
				await page.locator('button.next').click();
			}
			await expect(page.locator('.score')).toBeVisible();
			expect(await violationsOf(page)).toEqual([]);
		});
	});
}

test('the page with a message has none', async ({ page }) => {
	await page.goto('#/sentences/v2.1.3-7-10.xhul4y');
	await expect(page.locator('#pranesimas')).not.toBeEmpty();
	expect(await violationsOf(page)).toEqual([]);
});
