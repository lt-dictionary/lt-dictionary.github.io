import { expect, type Page, test } from '@playwright/test';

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

	test('the home page shows its heading, the letters right below it, its links and the credit of the data, and no search field', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('h1')).toHaveText('Lietuvių kalbos žodynas ir pratybos');
		await expect(page.locator('main')).not.toContainText('Įrankiai lietuvių kalbai mokytis');
		expect(await page.locator('main > :visible').evaluateAll((blocks) => blocks.slice(0, 2).map((el) => el.tagName + el.className))).toEqual(['H1', 'ULletters alphabet']);
		const main = page.locator('main');
		await expect(main.getByRole('link', { name: 'G', exact: true })).toHaveAttribute('href', 'zodynas/letters/g.html');
		await expect(main.getByRole('link', { name: 'Linksniai', exact: true })).toHaveAttribute('href', 'zodynas/cases.html');
		await expect(main.getByRole('link', { name: 'Asmenavimas', exact: true })).toHaveAttribute('href', 'zodynas/conjugation.html');
		await expect(main.getByRole('link', { name: 'Mažybiniai žodžiai', exact: true })).toHaveAttribute('href', 'zodynas/diminutives.html');
		await expect(main.getByRole('link', { name: 'Spalvos', exact: true })).toHaveAttribute('href', 'zodynas/categories/topic/colors.html');
		await expect(main.getByRole('link', { name: 'Sakinių pratybos', exact: true })).toHaveAttribute('href', 'practice/');
		await expect(page.locator('footer')).toContainText('licencija MIT');
		await expect(main.getByRole('link', { name: 'Kaladės', exact: true })).toHaveAttribute('href', 'practice/#/decks');
		await expect(page.getByRole('combobox')).toBeHidden();
	});

	test('a former dictionary address shows the not-found page with its link home', async ({ page }) => {
		const response = await page.goto('/adjective/aiskus.html');
		expect(response?.status()).toBe(404);
		await expect(page.locator('h1')).toHaveText('Puslapis nerastas');
		await expect(page.locator('main').getByRole('link', { name: 'Pradžia' })).toBeVisible();
	});
});

test('the tab is named by the heading, and the field comes right after the heading with no label between them', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveTitle('Lietuvių kalbos žodynas ir pratybos – lt-dictionary');
	const field = page.getByRole('combobox', { name: 'Ieškoti žodyne' });
	await expect(field).toHaveAttribute('placeholder', 'Ieškoti žodyne');
	expect(await page.locator('main').evaluate((main) => [...main.children].slice(0, 2).map((el) => el.id))).toEqual(['content', 'search']);
	expect(await page.locator('#search').innerText()).toBe('');
});

test('at 320 CSS pixels the whole heading is shown and the page does not scroll sideways', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 568 });
	await page.goto('/');
	expect(await page.locator('h1').evaluate((h1) => h1.scrollWidth - h1.clientWidth)).toBeLessThanOrEqual(0);
	expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test.describe('clearing the search', () => {
	const cross = (page: Page) => page.getByRole('button', { name: 'Išvalyti paiešką' });

	test('an empty field shows no cross; the cross removes the text and the suggestions, keeps the focus and goes', async ({ page }) => {
		await page.goto('/');
		const field = page.getByRole('combobox');
		await expect(field).toBeVisible();
		await expect(cross(page)).toBeHidden();
		await field.fill('aišk');
		await expect(page.getByRole('option').first()).toBeVisible();
		await cross(page).click();
		await expect(field).toHaveValue('');
		await expect(field).toBeFocused();
		await expect(page.getByRole('option')).toHaveCount(0);
		await expect(cross(page)).toBeHidden();
	});

	test('the Tab key reaches the cross, and Enter on it clears a message too', async ({ page }) => {
		await page.goto('/');
		const field = page.getByRole('combobox');
		await field.fill('qqq');
		await expect(page.getByRole('status')).toHaveText('Nieko nerasta');
		await page.keyboard.press('Tab');
		await expect(cross(page)).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(field).toBeFocused();
		await expect(field).toHaveValue('');
		await expect(page.getByRole('status')).toHaveText('');
	});

	test('Escape closes the suggestions first and clears the field next', async ({ page }) => {
		await page.goto('/');
		const field = page.getByRole('combobox');
		await field.fill('aišk');
		await expect(page.getByRole('listbox')).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.getByRole('listbox')).toBeHidden();
		await expect(field).toHaveValue('aišk');
		await page.keyboard.press('Escape');
		await expect(field).toHaveValue('');
		await expect(field).toBeFocused();
	});
});

test('Nieko nerasta covers no link', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('combobox').fill('qqq');
	await expect(page.getByRole('status')).toBeVisible();
	// Fails when another element lies over the link.
	for (const name of ['A', 'Ž', 'Linksniai']) await page.locator('main').getByRole('link', { name, exact: true }).click({ trial: true });
});

// Such a browser runs only the inline classic scripts: the colour scheme's, the search field's place and the unfinished sessions'.
test('in a browser without module scripts the home page raises no error and shows no search field, no empty place for one and no session list', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	const card = { key: 'noun/gatve#declension.singular.nominative', entry: 'noun/gatve', cell: 'declension.singular.nominative', baseForm: 'gãtvė', label: 'Linksniavimas', forms: ['gãtvė'], addedAt: '2026-12-08', results: [] };
	await page.addInitScript(
		([decks, session]) => {
			delete (HTMLScriptElement.prototype as { noModule?: boolean }).noModule;
			localStorage.setItem('practice-decks', JSON.stringify(decks));
			localStorage.setItem('practice-decks-session:k3x9q2', JSON.stringify(session));
		},
		[
			{ version: 1, current: 'k3x9q2', decks: [{ id: 'k3x9q2', name: 'Gatvė ir kt.', updatedAt: '2026-12-08', cards: [card] }] },
			{ deck: 'k3x9q2', mode: 'flashcards', order: 'deck', cards: [card.key], queue: [card.key], attempts: {}, deckCards: [card.key] }
		]
	);
	await page.route((url) => url.pathname.endsWith('.js'), (route) => route.abort());
	await page.goto('/');
	await expect(page.locator('.letters')).toBeVisible();
	await expect(page.locator('#search')).toBeHidden();
	await expect(page.locator('#sessions')).toBeHidden();
	expect(errors).toEqual([]);
});

test.describe('the letters', () => {
	for (const [width, columns, least] of [
		[1100, 15, 36],
		[720, 15, 36],
		[719, 10, 44],
		[560, 10, 44],
		[360, 5, 44],
		[320, 5, 44]
	])
		test(`stand in rows of ${columns} at ${width} px, each box at least ${least} px wide and 32 px high, inside the page's column`, async ({ page }) => {
			await page.setViewportSize({ width, height: 700 });
			await page.goto('/');
			const boxes = await page.locator('.letters a').evaluateAll((links) => links.map((link) => link.getBoundingClientRect()).map(({ left, top, width, height }) => ({ left, top, width, height })));
			const rows = [...new Set(boxes.map((box) => box.top))].map((top) => boxes.filter((box) => box.top === top).length);
			expect(boxes.length).toBeGreaterThan(20);
			expect(rows.slice(0, -1).every((count) => count === columns), rows.join()).toBe(true);
			expect(rows[rows.length - 1]).toBeLessThanOrEqual(columns);
			expect(Math.min(...boxes.map((box) => box.width))).toBeGreaterThanOrEqual(least);
			expect(Math.min(...boxes.map((box) => box.height))).toBeGreaterThanOrEqual(32);
			// No letter is wider than its box, and the grid is no wider than the search field above it.
			expect(await page.locator('.letters a').evaluateAll((links) => links.filter((link) => link.scrollWidth > link.clientWidth).length)).toBe(0);
			const field = (await page.locator('.search-field').boundingBox())!;
			expect(boxes[columns - 1].left + boxes[columns - 1].width).toBeCloseTo(field.x + field.width, 1);
			// One gap: between two boxes of a row and between two rows.
			expect(boxes[1].left - boxes[0].left - boxes[0].width).toBeCloseTo(boxes[columns].top - boxes[0].top - boxes[0].height, 1);
		});

	test('keep one distance to the search field above and to the link below them', async ({ page }) => {
		await page.goto('/');
		await expect(page.getByRole('combobox')).toBeVisible();
		const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
		const [field, letters, link] = [await box('.search-field'), await box('.alphabet'), await box('.alphabet + p')];
		expect(letters.y - field.y - field.height).toBeCloseTo(link.y - letters.y - letters.height, 1);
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
		await page.locator('main').getByRole('link', { name: 'G', exact: true }).focus();
		await field.focus();
		await field.fill('zodis');
		await expect(page.getByRole('option')).toHaveText(['žõdis daiktavardis']);
		expect(requests).toEqual(['/zodynas/paieska.json']);
	});

	test('that cannot be fetched makes the page say search is unavailable and point to the letters, and a letter still opens its page', async ({ page }) => {
		await page.route('**/paieska.json', (route) => route.fulfill({ status: 404, body: '' }));
		await page.goto('/');
		await page.getByRole('combobox').focus();
		await expect(page.getByRole('status')).toHaveText('Paieška šiuo metu neveikia. Žodžius galite rasti pagal pirmąją raidę.');
		await page.locator('main').getByRole('link', { name: 'G', exact: true }).click();
		await expect(page).toHaveURL(/\/zodynas\/letters\/g\.html$/);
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
