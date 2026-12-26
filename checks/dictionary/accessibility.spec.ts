import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { CHECKED_PAGES } from './pages';
import { openMenu, panel, showStress } from './word-menu';

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const violationsOf = async (page: import('@playwright/test').Page) =>
	(await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

for (const path of CHECKED_PAGES) {
	test(`${path} has no WCAG 2.2 AA violations axe can find`, async ({ page }) => {
		await page.goto(path);
		expect(await violationsOf(page)).toEqual([]);
	});

	test(`${path} has no WCAG 2.2 AA violations in the dark scheme`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'dark' });
		await page.goto(path);
		expect(await violationsOf(page)).toEqual([]);
	});
}

for (const colorScheme of ['light', 'dark'] as const)
	test(`noun/gatve.html with the window of a form open has no WCAG 2.2 AA violations in the ${colorScheme} scheme`, async ({ page }) => {
		await page.emulateMedia({ colorScheme });
		await page.goto('noun/gatve.html');
		await page.locator('td[data-cell="declension.singular.instrumental"] button').click();
		await expect(page.getByRole('dialog').getByLabel('Laikas')).toBeVisible();
		// Half faded in, its text has too little contrast.
		await expect(page.getByRole('dialog')).toHaveCSS('opacity', '1');
		expect(await violationsOf(page)).toEqual([]);
	});

for (const colorScheme of ['light', 'dark'] as const)
	for (const stress of ['shown', 'hidden'])
		test(`noun/gatve.html with its menu open and its stress marks ${stress} has no WCAG 2.2 AA violations in the ${colorScheme} scheme`, async ({ page }) => {
			await page.emulateMedia({ colorScheme });
			if (stress === 'shown') await showStress(page);
			await page.goto('noun/gatve.html');
			await openMenu(page);
			await expect(panel(page)).toBeVisible();
			expect(await violationsOf(page)).toEqual([]);
		});

test('the not-found page has no WCAG 2.2 AA violations axe can find', async ({ page }) => {
	const response = await page.goto('adjective/aiskuss.html');
	expect(response?.status()).toBe(404);
	expect(await violationsOf(page)).toEqual([]);
});

test('axe reports a link with no text', async ({ page }) => {
	await page.setContent('<!doctype html><html lang="lt"><title>t</title><main><a href="x.html"></a></main></html>');
	expect((await violationsOf(page)).some((v) => v.startsWith('link-name'))).toBe(true);
});

test('the first Tab focuses the skip link, which moves focus to the heading', async ({ page }) => {
	await page.goto('adjective/aiskus.html');
	await page.keyboard.press('Tab');
	const skip = page.locator('a.skip');
	await expect(skip).toBeFocused();
	await expect(skip).toBeInViewport();
	await page.keyboard.press('Enter');
	await expect(page.locator('h1#content')).toBeFocused();
});

test('the page declares Lithuanian, so its heading and forms need no mark of their own', async ({ page }) => {
	await page.goto('adjective/aiskus.html');
	await expect(page.locator('html')).toHaveAttribute('lang', 'lt');
	await expect(page.locator('h1')).toHaveText('aiškus', { useInnerText: true });
	await expect(page.locator('body [lang="lt"]')).toHaveCount(0);
});

test('headings start with the base form and skip no level', async ({ page }) => {
	await page.goto('adjective/aiskus.html');
	const levels = await page.locator('h1, h2, h3, h4, h5, h6').evaluateAll((nodes) => nodes.map((n) => Number(n.tagName[1])));
	expect(levels[0]).toBe(1);
	expect(levels.filter((level) => level === 1)).toHaveLength(1);
	for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
});

test('text grows with the browser font size and nothing overlaps at 200%', async ({ page }) => {
	await page.goto('verb/ryskinti.html');
	const before = await page.locator('main p').first().evaluate((p) => getComputedStyle(p).fontSize);
	await page.addStyleTag({ content: 'html { font-size: 200% }' });
	const after = await page.locator('main p').first().evaluate((p) => getComputedStyle(p).fontSize);
	expect(parseFloat(after)).toBeCloseTo(parseFloat(before) * 2, 0);
	const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
	expect(overflow).toBeLessThanOrEqual(0);
});

test('the table Asmenavimas of rỹškinti is named by its title, a heading right after its section’s heading and one level below it', async ({ page }) => {
	await page.goto('verb/ryskinti.html');
	const section = page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name: 'Formos', exact: true }) });
	await expect(section.getByRole('table').first()).toHaveAccessibleName('Asmenavimas');
	const headings = await page.getByRole('heading').evaluateAll((all) => all.map((h) => `${h.tagName} ${h.textContent!.trim()}`));
	expect(headings[headings.indexOf('H2 Formos') + 1]).toBe('H3 Asmenavimas');
});
