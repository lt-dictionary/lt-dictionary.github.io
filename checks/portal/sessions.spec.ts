import { expect, type Page, test } from '@playwright/test';

/**
 * Stored decks and sessions in the practice app's format, as they were before cards had their own way
 * of answering; checks/practice/session-examples.json holds the rest, which unit tests read.
 */
const CELLS = ['nominative', 'genitive', 'dative', 'accusative', 'instrumental', 'locative', 'vocative'].flatMap((c) => [`declension.singular.${c}`, `declension.plural.${c}`]);
const KEYS = CELLS.map((cell) => `noun/gatve#${cell}`);
const card = (key: string) => ({ key, entry: 'noun/gatve', cell: key.split('#')[1], baseForm: 'gãtvė', label: 'Linksniavimas', forms: ['gãtvė'], addedAt: '2026-12-08', results: [] });
const decks = (keys = KEYS) => ({ version: 1, current: 'k3x9q2', decks: [{ id: 'k3x9q2', name: 'Gatvė ir kt.', updatedAt: '2026-12-08', cards: keys.map(card) }] });
const session = { deck: 'k3x9q2', mode: 'write', order: 'deck', cards: KEYS, queue: KEYS.slice(6), attempts: {}, deckCards: KEYS };

async function store(page: Page, items: Record<string, unknown>) {
	await page.goto('/');
	await page.evaluate((entries) => {
		localStorage.clear();
		for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value));
	}, items);
	await page.reload();
}

const sessions = (page: Page) => page.getByRole('region', { name: 'Nebaigtos pratybos' });

test('an unfinished session is listed with its mode and progress, and its link opens the deck in the practice app', async ({ page }) => {
	await store(page, { 'practice-decks': decks(), 'practice-decks-session:k3x9q2': session });
	await expect(sessions(page).getByRole('listitem')).toHaveText(['Gatvė ir kt. – Pratimai, atsakyta 6 iš 14']);
	await sessions(page).getByRole('link', { name: 'Gatvė ir kt.' }).click();
	await expect(page).toHaveURL(/\/practice\/#\/decks\/k3x9q2$/);
});

test('with no unfinished session the page shows neither the list nor its heading', async ({ page }) => {
	await store(page, { 'practice-decks': decks() });
	await expect(page.locator('#sessions')).toBeHidden();
	await expect(page.getByRole('heading', { name: 'Nebaigtos pratybos' })).toBeHidden();
});

test('with decks but no unfinished session the link Kaladės still opens the deck list', async ({ page }) => {
	await store(page, { 'practice-decks': decks() });
	await expect(page.locator('#sessions')).toBeHidden();
	await page.getByRole('link', { name: 'Kaladės', exact: true }).click();
	await expect(page).toHaveURL(/\/practice\/#\/decks$/);
});

test('a session of a deck whose cards changed since it started is not listed, and stays stored', async ({ page }) => {
	await store(page, { 'practice-decks': decks(KEYS.slice(1)), 'practice-decks-session:k3x9q2': session });
	await expect(page.locator('#sessions')).toBeHidden();
	expect(await page.evaluate(() => localStorage.getItem('practice-decks-session:k3x9q2'))).not.toBeNull();
});

test('coming back to the home page shows the sessions as they are kept then', async ({ page }) => {
	await store(page, { 'practice-decks': decks(), 'practice-decks-session:k3x9q2': session });
	await sessions(page).getByRole('link', { name: 'Gatvė ir kt.' }).click();
	await expect(page).toHaveURL(/\/practice\/#\/decks\//);
	await page.evaluate(() => localStorage.removeItem('practice-decks-session:k3x9q2'));
	await page.goBack();
	await expect(page.getByRole('combobox')).toBeVisible();
	await expect(page.locator('#sessions')).toBeHidden();
});

test('where local storage is refused the page keeps its search and links, lists nothing and raises no script error', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.addInitScript(() => {
		Object.defineProperty(window, 'localStorage', {
			get() {
				throw new DOMException('The operation is insecure.', 'SecurityError');
			}
		});
	});
	await page.goto('/');
	await expect(page.getByRole('combobox')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Sakinių pratybos' })).toBeVisible();
	await expect(page.locator('#sessions')).toBeHidden();
	expect(errors).toEqual([]);
});

test.describe('with scripts off', () => {
	test.use({ javaScriptEnabled: false });

	test('the page shows no session list', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('main').getByRole('link', { name: 'Kaladės' })).toBeVisible();
		await expect(page.locator('#sessions')).toBeHidden();
	});
});
