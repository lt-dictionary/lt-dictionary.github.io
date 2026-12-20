import { expect, test } from '@playwright/test';

test.describe('at a viewport 320 CSS pixels wide', () => {
	test.use({ viewport: { width: 320, height: 568 } });

	for (const [name, path, query] of [
		['the home page', '/', ''],
		['the home page with suggestions open', '/', 's'],
		['the not-found page', '/nera.html', '']
	]) {
		test(`${name} does not scroll sideways`, async ({ page }) => {
			await page.goto(path);
			if (query) {
				await page.getByRole('combobox').fill(query);
				await expect(page.getByRole('option').first()).toBeVisible();
			}
			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
			expect(overflow).toBeLessThanOrEqual(0);
		});
	}
});

test.describe('with JavaScript turned off', () => {
	test.use({ javaScriptEnabled: false });

	test('the home page shows its heading, its sentence and the links Žodynas, Pratybos and Kaladės, and no search field', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('h1')).toHaveText('Lietuvių kalba');
		await expect(page.locator('main p').first()).toContainText('Įrankiai lietuvių kalbai mokytis');
		await expect(page.getByRole('link', { name: 'Žodynas', exact: true })).toHaveAttribute('href', 'zodynas/');
		await expect(page.getByRole('link', { name: 'Pratybos', exact: true })).toHaveAttribute('href', 'practice/');
		await expect(page.getByRole('link', { name: 'Kaladės', exact: true })).toHaveAttribute('href', 'practice/#/decks');
		await expect(page.getByRole('combobox')).toBeHidden();
	});

	test('a former dictionary address shows the not-found page with its links', async ({ page }) => {
		const response = await page.goto('/adjective/aiskus.html');
		expect(response?.status()).toBe(404);
		await expect(page.locator('h1')).toHaveText('Puslapis nerastas');
		await expect(page.locator('main').getByRole('link', { name: 'Žodynas' })).toBeVisible();
		await expect(page.locator('main').getByRole('link', { name: 'Pradžia' })).toBeVisible();
	});
});

test.describe('the search index', () => {
	test('is not requested before the field is focused, and once for two focuses and two words', async ({ page }) => {
		const requests: string[] = [];
		page.on('request', (request) => {
			if (request.url().endsWith('paieska.json')) requests.push(new URL(request.url()).pathname);
		});
		await page.goto('/');
		await page.waitForLoadState('networkidle');
		expect(requests).toEqual([]);
		const field = page.getByRole('combobox');
		await field.focus();
		await field.fill('aišk');
		await expect(page.getByRole('option').first()).toBeVisible();
		await page.getByRole('link', { name: 'Žodynas' }).focus();
		await field.focus();
		await field.fill('zodis');
		await expect(page.getByRole('option')).toHaveText(['žõdis daiktavardis']);
		expect(requests).toEqual(['/zodynas/paieska.json']);
	});

	test('that cannot be fetched makes the page say search is unavailable, and Žodynas still works', async ({ page }) => {
		await page.route('**/paieska.json', (route) => route.fulfill({ status: 404, body: '' }));
		await page.goto('/');
		await page.getByRole('combobox').focus();
		await expect(page.getByRole('status')).toContainText('Paieška šiuo metu neveikia');
		await page.getByRole('link', { name: 'Žodynas' }).click();
		await expect(page).toHaveURL(/\/zodynas\/$/);
	});

	test('of an unknown format version makes the page say search is unavailable', async ({ page }) => {
		await page.route('**/paieska.json', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"version":2,"entries":[]}' }));
		await page.goto('/');
		await page.getByRole('combobox').fill('s');
		await expect(page.getByRole('status')).toContainText('Paieška šiuo metu neveikia');
	});
});

test.describe('choosing a suggestion', () => {
	test('a click on aiškùs opens zodynas/adjective/aiskus.html', async ({ page }) => {
		await page.goto('/');
		await page.getByRole('combobox').fill('aišk');
		await page.getByRole('option', { name: /aiškùs/ }).click();
		await expect(page).toHaveURL(/\/zodynas\/adjective\/aiskus\.html$/);
	});

	test('Enter without a highlight opens the first suggestion', async ({ page }) => {
		await page.goto('/');
		await page.getByRole('combobox').fill('zodis');
		await expect(page.getByRole('option')).toHaveCount(1);
		await page.keyboard.press('Enter');
		await expect(page).toHaveURL(/\/zodynas\/noun\/zodis\.html$/);
	});

	test('Enter with no suggestion does nothing', async ({ page }) => {
		await page.goto('/');
		await page.getByRole('combobox').fill('qqq');
		await expect(page.getByRole('status')).toHaveText('Nieko nerasta');
		await page.keyboard.press('Enter');
		await expect(page).toHaveURL(/\/$/);
	});
});

test.describe('former dictionary addresses', () => {
	test('/adjective/aiskus.html?x#y lands on zodynas/adjective/aiskus.html?x#y', async ({ page }) => {
		await page.goto('/adjective/aiskus.html?x#y');
		await expect(page).toHaveURL(/\/zodynas\/adjective\/aiskus\.html\?x#y$/);
	});

	test('/nera.html stays on the not-found page', async ({ page }) => {
		const response = await page.goto('/nera.html');
		expect(response?.status()).toBe(404);
		await page.waitForLoadState('networkidle');
		await expect(page).toHaveURL(/\/nera\.html$/);
		await expect(page.locator('h1')).toHaveText('Puslapis nerastas');
	});
});

test('every request goes to the site\'s own origin', async ({ page }) => {
	const requests: string[] = [];
	page.on('request', (request) => requests.push(request.url()));
	await page.goto('/');
	await page.getByRole('combobox').fill('aišk');
	await expect(page.getByRole('option').first()).toBeVisible();
	const origin = new URL(page.url()).origin;
	expect(requests.filter((url) => new URL(url).origin !== origin)).toEqual([]);
});
