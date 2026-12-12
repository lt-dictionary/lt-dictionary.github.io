import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const violationsOf = async (page: Page) =>
	(await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

const openSuggestions = async (page: Page) => {
	await page.goto('/');
	await page.getByRole('combobox').fill('s');
	await expect(page.getByRole('option')).toHaveCount(10);
	await page.keyboard.press('ArrowDown');
};

for (const scheme of ['light', 'dark'] as const) {
	test(`the home page has no WCAG 2.2 AA violations axe can find, in the ${scheme} scheme`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		await page.goto('/');
		expect(await violationsOf(page)).toEqual([]);
	});

	test(`the home page with its suggestions open has none, in the ${scheme} scheme`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		await openSuggestions(page);
		expect(await violationsOf(page)).toEqual([]);
	});
}

test('the home page with an unfinished session listed has no WCAG 2.2 AA violations axe can find, in both schemes', async ({ page }) => {
	const keys = ['noun/gatve#declension.singular.nominative', 'noun/gatve#declension.plural.genitive'];
	const deck = { id: 'k3x9q2', name: 'Gatvė ir kt.', updatedAt: '2026-12-08', cards: keys.map((key) => ({ key, entry: 'noun/gatve', cell: key.split('#')[1], baseForm: 'gãtvė', label: 'Linksniavimas', forms: ['gãtvė'], addedAt: '2026-12-08', results: [] })) };
	await page.goto('/');
	await page.evaluate(
		([decks, session]) => {
			localStorage.setItem('practice-decks', JSON.stringify(decks));
			localStorage.setItem('practice-decks-session:k3x9q2', JSON.stringify(session));
		},
		[{ version: 1, current: 'k3x9q2', decks: [deck] }, { deck: 'k3x9q2', mode: 'flashcards', order: 'deck', cards: keys, queue: keys.slice(1), attempts: {}, deckCards: keys }]
	);
	for (const scheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme: scheme });
		await page.reload();
		await expect(page.getByRole('region', { name: 'Nebaigtos pratybos' })).toBeVisible();
		expect(await violationsOf(page), scheme).toEqual([]);
	}
});

test('the not-found page has no WCAG 2.2 AA violations axe can find', async ({ page }) => {
	const response = await page.goto('/nera.html');
	expect(response?.status()).toBe(404);
	expect(await violationsOf(page)).toEqual([]);
});

test('the arrow keys highlight a suggestion while focus stays in the field', async ({ page }) => {
	await page.goto('/');
	const field = page.getByRole('combobox');
	await field.fill('aišk');
	// The index arrives after the first keystroke; an arrow pressed before the suggestions has nothing to move to.
	const first = page.getByRole('option').first();
	await expect(first).toBeVisible();
	await page.keyboard.press('ArrowDown');
	await expect(field).toBeFocused();
	await expect(first).toHaveAttribute('aria-selected', 'true');
	await expect(field).toHaveAttribute('aria-activedescendant', (await first.getAttribute('id'))!);
	await expect(field).toHaveAttribute('aria-expanded', 'true');
	await page.keyboard.press('Escape');
	await expect(field).toHaveAttribute('aria-expanded', 'false');
	await expect(page.getByRole('listbox')).toBeHidden();
	await expect(field).toBeFocused();
});

test('the live region announces the number of suggestions and that nothing was found', async ({ page }) => {
	await page.goto('/');
	const field = page.getByRole('combobox');
	await field.fill('s');
	await expect(page.getByRole('status')).toHaveText('10 pasiūlymų');
	await field.fill('qqq');
	await expect(page.getByRole('status')).toHaveText('Nieko nerasta');
	await expect(page.getByRole('option')).toHaveCount(0);
});
