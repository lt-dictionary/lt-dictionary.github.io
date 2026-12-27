import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const PAGE = 'diminutives.html';
const NONE = 'Žodyne tokio daiktavardžio nėra arba iš jo mažybiniai žodžiai nesudaromi.';

const input = (page: Page) => page.getByRole('combobox', { name: 'Įrašykite daiktavardį' });
const result = (page: Page) => page.locator('#generator-result');
const message = (page: Page) => page.locator('.search-status');

async function choose(page: Page, typed: string, noun: string): Promise<void> {
	await input(page).fill(typed);
	await page.getByRole('option').filter({ has: page.getByText(noun, { exact: true }) }).click();
	await expect(result(page).getByRole('heading', { name: noun, exact: true })).toBeVisible();
}

/** The result as `heading: words`. */
const groups = (page: Page) =>
	result(page)
		.locator('h4')
		.evaluateAll((headings) =>
			headings.map((heading) => {
				let list = heading.nextElementSibling!;
				while (list.tagName !== 'UL') list = list.nextElementSibling!;
				return `${heading.textContent}: ${[...list.querySelectorAll('summary')].map((word) => word.textContent).join(', ')}`;
			})
		);

const open = (page: Page, word: string) => result(page).locator('summary', { hasText: word }).click();
const form = (page: Page, word: string, cell: string) => page.getByRole('region', { name: word, exact: true }).locator(`[data-cell="declension.${cell}"]`);
const pageWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

test.describe('the generator', () => {
	test('takes letters typed without their marks, and suggests nouns only', async ({ page }) => {
		await page.goto(PAGE);
		await input(page).fill('saukst');
		await expect(page.getByRole('option', { name: 'šáukštas' })).toBeVisible();
		await input(page).fill('aišk');
		await expect(message(page)).not.toHaveText('');
		await expect(page.getByRole('option', { name: 'aiškùs' })).toHaveCount(0);
	});

	test('says so when the dictionary has no such noun, or none with a singular', async ({ page }) => {
		await page.goto(PAGE);
		for (const typed of ['kompiuteriukas', 'žirklės']) {
			await input(page).fill(typed);
			await expect(message(page), typed).toHaveText(NONE);
			await expect(message(page), typed).toBeVisible();
			await expect(page.getByRole('listbox'), typed).toBeHidden();
			await input(page).fill('');
		}
	});

	test('shows the words in use apart from those the rules form, and leaves out a group without a word', async ({ page }) => {
		await page.goto(PAGE);
		await choose(page, 'katin', 'kãtinas');
		expect(await groups(page)).toEqual(['Vartojami: katinė̃lis, katinùkas', 'Sudaryti pagal taisykles: katinùtis, katinýtis']);
		await expect(result(page)).toContainText('Ne kiekvienas pagal taisykles sudarytas žodis vartojamas.');
		await expect(result(page).getByRole('link', { name: 'kãtinas' })).toHaveAttribute('href', 'noun/katinas.html');
		await choose(page, 'gatv', 'gãtvė');
		expect(await groups(page)).toEqual(['Sudaryti pagal taisykles: gatvẽlė, gatvùtė, gatvýtė']);
		await choose(page, 'lang', 'lángas');
		expect((await groups(page))[1]).toContain('langùkas, langiùkas');
	});

	test('opens and closes the declension of a word in place, all closed at first', async ({ page }) => {
		await page.goto(PAGE);
		await choose(page, 'katin', 'kãtinas');
		await expect(result(page).locator('details[open]')).toHaveCount(0);
		await open(page, 'katinė̃lis');
		await expect(form(page, 'katinė̃lis', 'singular.genitive')).toHaveText('katinė̃lio');
		await expect(form(page, 'katinė̃lis', 'singular.instrumental')).toHaveText('katinėliù');
		await expect(form(page, 'katinė̃lis', 'plural.accusative')).toHaveText('katinėliùs');
		await expect(result(page).getByRole('link', { name: 'Žodžio puslapis' })).toHaveCount(0);
		await open(page, 'katinė̃lis');
		await expect(form(page, 'katinė̃lis', 'singular.genitive')).toBeHidden();
	});

	for (const [typed, noun, word] of [['katė', 'katė̃', 'kačiùkas'], ['kabl', 'kablỹs', 'kablẽlis']])
		test(`${word} has the forms of its entry page and leads there`, async ({ page }) => {
			await page.goto(PAGE);
			await choose(page, typed, noun);
			await open(page, word);
			const cells = page.getByRole('region', { name: word, exact: true }).locator('[data-cell]');
			const own = await cells.evaluateAll((all) => all.map((cell) => [cell.getAttribute('data-cell'), cell.textContent]));
			expect(own).toHaveLength(14);
			await result(page).getByRole('link', { name: 'Žodžio puslapis' }).click();
			await expect(page.locator('h1')).toContainText(word);
			const table = page.locator('section[data-word] table').first().locator('[data-cell]');
			expect(await table.evaluateAll((all) => all.map((cell) => [cell.getAttribute('data-cell'), (cell.querySelector('.stressed') ?? cell).textContent]))).toEqual(own);
		});

	test('another noun replaces the result, which clearing the field leaves, and both are announced', async ({ page }) => {
		await page.goto(PAGE);
		await choose(page, 'katin', 'kãtinas');
		await expect(input(page)).toBeFocused();
		await expect(input(page)).toHaveValue('kãtinas');
		await expect(page.getByRole('listbox')).toBeHidden();
		await expect(page.locator('#generator-status')).toHaveText('kãtinas. Vartojami: 2. Sudaryti pagal taisykles: 2');
		await page.getByRole('button', { name: 'Išvalyti' }).click();
		await expect(input(page)).toHaveValue('');
		await expect(result(page)).toContainText('katinė̃lis');
		await choose(page, 'rank', 'rankà');
		expect((await groups(page))[0]).toBe('Vartojami: rankẽlė, rankùtė, rankýtė');
		await expect(result(page)).not.toContainText('katin');
	});

	test('works with the keyboard alone', async ({ page }) => {
		await page.goto(PAGE);
		await input(page).focus();
		await page.keyboard.type('katin');
		await expect(page.getByRole('option').first()).toBeVisible();
		await page.keyboard.press('Enter');
		const word = result(page).locator('summary', { hasText: 'katinė̃lis' });
		await expect(word).toBeVisible();
		const focused = () => word.evaluate((el) => el === document.activeElement);
		for (let presses = 0; presses < 5 && !(await focused()); presses++) await page.keyboard.press('Tab');
		await expect(word).toBeFocused();
		await expect(word).toHaveCSS('outline-style', 'solid');
		await page.keyboard.press('Enter');
		await expect(form(page, 'katinė̃lis', 'singular.genitive')).toBeVisible();
		await page.keyboard.press('Enter');
		await expect(form(page, 'katinė̃lis', 'singular.genitive')).toBeHidden();
	});

	test('fetches its data on the first focus, not with the page', async ({ page }) => {
		const fetched: string[] = [];
		page.on('request', (request) => /\.json(\?|$)/.test(request.url()) && fetched.push(new URL(request.url()).pathname));
		await page.goto(PAGE, { waitUntil: 'networkidle' });
		await page.locator('#feminine-nouns').scrollIntoViewIfNeeded();
		expect(fetched).toEqual([]);
		await input(page).focus();
		await expect.poll(() => fetched.sort()).toEqual(['/zodynas/diminutives.json', '/zodynas/paieska.json']);
	});

	test('says that it does not work when its data cannot be fetched, and the tables stay', async ({ page, context }) => {
		await page.goto(PAGE);
		await context.setOffline(true);
		await input(page).click();
		await expect(message(page)).toHaveText('Generatorius šiuo metu neveikia.');
		await expect(message(page)).toBeVisible();
		await expect(page.locator('main table:visible')).toHaveCount(3);
	});

	test('the tables stand where they stood before the script added the field', async ({ page }) => {
		const top = () => page.locator('#suffixes').evaluate((el) => el.getBoundingClientRect().top);
		await page.route('**/diminutives.js*', (route) => (route.request().resourceType() === 'script' ? route.abort() : route.continue()));
		await page.goto(PAGE);
		await expect(input(page)).toHaveCount(0);
		const before = await top();
		await page.unrouteAll();
		await page.goto(PAGE);
		await expect(input(page)).toBeVisible();
		expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(1);
	});

	for (const colorScheme of ['light', 'dark'] as const)
		test(`an open declension has no WCAG 2.2 AA violations in the ${colorScheme} scheme`, async ({ page }) => {
			await page.emulateMedia({ colorScheme });
			await page.goto(PAGE);
			await choose(page, 'katė', 'katė̃');
			await open(page, 'kačiùkas');
			const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
			expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
		});
});

test.describe('the diminutives page at 320 px', () => {
	test.use({ viewport: { width: 320, height: 640 } });

	test('does not scroll sideways with an open declension', async ({ page }) => {
		await page.goto(PAGE);
		expect(await pageWidth(page)).toBe(320);
		await choose(page, 'katė', 'katė̃');
		await open(page, 'kačiùkas');
		await expect(form(page, 'kačiùkas', 'plural.locative')).toBeVisible();
		expect(await pageWidth(page)).toBe(320);
	});

	test('a table of words scrolls in its own block with its row headers in view, and no ending breaks after its hyphen', async ({ page }) => {
		await page.goto(PAGE);
		const scroll = page.locator('#masculine-nouns + .table-scroll');
		await scroll.focus();
		await expect(scroll).toBeFocused();
		await scroll.evaluate((el) => (el.scrollLeft = el.scrollWidth));
		expect(await scroll.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
		expect(await page.evaluate(() => window.scrollX)).toBe(0);
		const box = (await scroll.getByRole('rowheader', { name: 'kãtinas', exact: true }).boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.width).toBeLessThanOrEqual(160);
		const lines = await page.locator('.case-table thead th, .case-table.suffixes tbody th').evaluateAll((cells) =>
			cells
				.filter((cell) => cell.textContent!.startsWith('-'))
				.map((cell) => {
					const range = document.createRange();
					range.selectNodeContents(cell);
					return range.getClientRects().length;
				})
		);
		expect(lines).toHaveLength(8 + 7);
		expect(new Set(lines)).toEqual(new Set([1]));
	});
});

test.describe('the diminutives page with JavaScript off', () => {
	test.use({ javaScriptEnabled: false });

	test('starts with its tables, shows no generator, and a word opens its entry page', async ({ page }) => {
		await page.goto(PAGE);
		await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('Priesagos');
		await expect(page.locator('.generator')).toBeHidden();
		await expect(page.locator('main table:visible')).toHaveCount(3);
		await page.locator('table.feminine-nouns').getByRole('link', { name: 'kačiùkas' }).click();
		await expect(page.locator('h1')).toContainText('kačiùkas');
	});
});
