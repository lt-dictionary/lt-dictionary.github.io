import { expect, type Page, test } from '@playwright/test';

const PUBLISHED = 'https://lt-dictionary.github.io/';
const GATVE = 'zodynas/noun/gatve.html';

/** Serves the built site at its published address, and keeps every request away from the real counter. */
async function publish(page: Page, baseURL: string): Promise<void> {
	await page.route('https://*.goatcounter.com/**', (route) => route.abort());
	await page.route(`${PUBLISHED}**`, async (route) => {
		const { pathname } = new URL(route.request().url());
		await route.fulfill({ response: await route.fetch({ url: new URL(pathname, baseURL).href }) });
	});
}

/** The parameters of every counting request, which are recorded instead of sent. */
async function recordVisits(page: Page): Promise<Record<string, string>[]> {
	const visits: Record<string, string>[] = [];
	await page.exposeFunction('recordVisit', (address: string) => {
		const { origin, pathname, searchParams } = new URL(address);
		expect(origin + pathname).toBe('https://ilya-s.goatcounter.com/count');
		visits.push(Object.fromEntries(searchParams));
	});
	await page.addInitScript(() => {
		navigator.sendBeacon = (address) => {
			(window as unknown as { recordVisit(address: string): void }).recordVisit(String(address));
			return true;
		};
	});
	return visits;
}

test.describe('on the published site', () => {
	test.beforeEach(({ page, baseURL }) => publish(page, baseURL!));

	for (const [address, path] of [
		['', '/'],
		['index.html', '/'],
		[GATVE, '/zodynas/noun/gatve.html'],
		['practice/', '/practice/']
	]) {
		test(`/${address} sends one visit, to ${path}`, async ({ page }) => {
			const visits = await recordVisits(page);
			await page.goto(PUBLISHED + address);
			await expect.poll(() => visits).toEqual([{ p: path }]);
		});
	}

	test('a deck page sends no id of the deck, and moving to the deck list sends nothing more', async ({ page }) => {
		const visits = await recordVisits(page);
		await page.goto(`${PUBLISHED}practice/#/decks/k3x9q2`);
		await expect.poll(() => visits).toEqual([{ p: '/practice/' }]);
		await page.evaluate(() => {
			location.hash = '#/decks';
		});
		await expect(page.locator('h1')).toHaveText('Kaladės');
		expect(visits).toEqual([{ p: '/practice/' }]);
	});

	test('a visit from another site names it, and the next page of the site names none', async ({ page }) => {
		const visits = await recordVisits(page);
		await page.goto(PUBLISHED, { referer: 'https://www.google.com/' });
		await expect.poll(() => visits).toEqual([{ p: '/', r: 'https://www.google.com/' }]);
		await page.getByRole('link', { name: 'G', exact: true }).click();
		await expect.poll(() => visits.slice(1)).toEqual([{ p: '/zodynas/letters/g.html' }]);
	});

	test('the not-found page sends nothing', async ({ page }) => {
		const visits = await recordVisits(page);
		await page.goto(`${PUBLISHED}nera.html`);
		await expect(page.locator('h1')).toHaveText('Puslapis nerastas');
		expect(visits).toEqual([]);
	});

	test('a former address sends one visit, to the page it is forwarded to', async ({ page }) => {
		const visits = await recordVisits(page);
		await page.goto(`${PUBLISHED}noun/gatve.html`);
		await expect(page).toHaveURL(PUBLISHED + GATVE);
		await expect.poll(() => visits).toEqual([{ p: '/zodynas/noun/gatve.html' }]);
	});

	test('counting adds no cookie and no key to local storage', async ({ page, context }) => {
		const visits = await recordVisits(page);
		await page.goto(PUBLISHED + GATVE);
		await expect.poll(() => visits).toHaveLength(1);
		expect(await context.cookies()).toEqual([]);
		expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
	});

	test('the menu works in a browser that cannot send the request', async ({ page }) => {
		await page.addInitScript(() => {
			navigator.sendBeacon = () => {
				throw new Error('blocked');
			};
		});
		await page.goto(PUBLISHED + GATVE);
		const menu = page.getByRole('navigation', { name: 'Svetainės meniu' });
		await menu.locator('summary', { hasText: /^Gramatika$/ }).click();
		await expect(menu.getByRole('link', { name: 'Linksniai' })).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(menu.getByRole('link', { name: 'Linksniai' })).toBeHidden();
	});
});

test('a local build sends nothing', async ({ page }) => {
	const visits = await recordVisits(page);
	await page.goto(GATVE);
	await expect(page.locator('h1')).toContainText('gãtvė');
	expect(visits).toEqual([]);
});
