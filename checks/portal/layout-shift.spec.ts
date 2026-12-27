import { expect, type Page, test } from '@playwright/test';

const KEYS = ['noun/gatve#declension.singular.nominative', 'noun/gatve#declension.plural.genitive'];
const card = (key: string) => ({ key, entry: 'noun/gatve', cell: key.split('#')[1], baseForm: 'gãtvė', label: 'Linksniavimas', forms: ['gãtvė'], addedAt: '2026-12-08', results: [] });
const SESSION = {
	'practice-decks': { version: 1, current: 'k3x9q2', decks: [{ id: 'k3x9q2', name: 'Gatvė ir kt.', updatedAt: '2026-12-08', cards: KEYS.map(card) }] },
	'practice-decks-session:k3x9q2': { deck: 'k3x9q2', mode: 'flashcards', order: 'deck', cards: KEYS, queue: KEYS.slice(1), attempts: {}, deckCards: KEYS }
};

/** Opens the home page with its script files arriving after the first paint, as over a slow network, and returns where the first letter was before and after them, and the layout shift in between. */
async function loadSlowly(page: Page, stored: Record<string, unknown>) {
	await page.setViewportSize({ width: 360, height: 640 });
	await page.addInitScript((entries) => {
		for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value));
		const measured = window as unknown as { shift: number };
		measured.shift = 0;
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries() as unknown as { value: number }[]) measured.shift += entry.value;
		}).observe({ type: 'layout-shift', buffered: true });
	}, stored);
	let release = () => {};
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route(/\.js(\?|$)/, async (route) => {
		await held;
		await route.continue();
	});
	await page.goto('/', { waitUntil: 'commit' });
	const letter = page.locator('.letters a').first();
	await expect(letter).toBeVisible();
	// A paint has to come before the scripts, or nothing shown has moved.
	await page.waitForTimeout(300);
	const before = await letter.boundingBox();
	release();
	await expect(page.getByRole('combobox')).toBeVisible();
	await page.waitForTimeout(300);
	const after = await letter.boundingBox();
	return { before, after, shift: await page.evaluate(() => (window as unknown as { shift: number }).shift) };
}

for (const [name, stored] of [
	['without an unfinished session', {}],
	['with an unfinished session', SESSION]
] as const)
	test(`nothing moves while the home page loads over a slow network, ${name}`, async ({ page }) => {
		const { before, after, shift } = await loadSlowly(page, stored);
		await expect(page.getByRole('region', { name: 'Nebaigtos pratybos' })).toBeVisible({ visible: 'practice-decks' in stored });
		expect(after, `layout shift ${shift.toFixed(3)}`).toEqual(before);
		expect(shift).toBeLessThan(0.01);
	});
