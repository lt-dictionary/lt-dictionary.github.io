
import { expect, type Page, test } from '@playwright/test';

const PAGE = 'sakiniai/vaziuoti.html';

// The slots of važiúoti as the builder labels them, in frame order.
const MEANS = 'Priemonė (kuo?)';
const ROUTE = 'Kelias (kuo?)';
const ROUTE_PER = 'Kelias (per ką?)';
const DIR3 = 'Kryptis (į ką?)';

const choose = (page: Page, label: string, option: string) => page.getByLabel(label, { exact: true }).selectOption({ label: option });

/** Sets every control, so the sentence no longer depends on the random first draw. */
async function compose(page: Page, choices: { subject: string; tense: string; marker: string; slots: Record<string, [string, string?, string?]> }) {
	await choose(page, 'Asmuo', choices.subject);
	await choose(page, 'Laikas', choices.tense);
	await choose(page, 'Laiko žodis', choices.marker);
	for (const slot of [MEANS, ROUTE, ROUTE_PER, DIR3]) {
		const [filler, determiner, adjective] = choices.slots[slot] ?? ['nėra'];
		await choose(page, slot, filler);
		if (determiner) await choose(page, `${slot}: įvardis`, determiner);
		if (adjective) await choose(page, `${slot}: būdvardis`, adjective);
	}
}

const sentence = (page: Page) => page.locator('p.sentence');

test('a sentence chosen by the reader', async ({ page }) => {
	await page.goto(PAGE);
	await compose(page, {
		subject: 'jìs',
		tense: 'būtasis kartinis',
		marker: 'vãkar',
		slots: { [MEANS]: ['automobìlis', 'šìs', 'nėra'], [ROUTE]: ['kẽlias', 'nėra', 'platùs'], [DIR3]: ['Palangà'] }
	});
	await expect(sentence(page)).toHaveText('Jìs vãkar važiãvo šiuõ automobiliù plačiù keliù į Palañgą.');
});

test('choosing a slot clears the other slot of its role', async ({ page }) => {
	await page.goto(PAGE);
	await choose(page, ROUTE, 'kẽlias');
	await choose(page, ROUTE_PER, 'mìškas');
	await expect(page.getByLabel(ROUTE, { exact: true })).toHaveValue('');
	await expect(sentence(page)).toContainText('per mìšką');
});

test('the controls appear and Kitas sakinys shows a new sentence', async ({ page }) => {
	await page.goto(PAGE);
	await expect(page.getByLabel('Asmuo', { exact: true })).toBeVisible();
	const first = await sentence(page).textContent();
	expect(first).toMatch(/\.$/);
	// A new seed may draw the same sentence; ten draws in a row cannot all repeat it.
	const seen = new Set<string | null>([first]);
	for (let i = 0; i < 10 && seen.size < 2; i++) {
		await page.getByRole('button', { name: 'Kitas sakinys' }).click();
		seen.add(await sentence(page).textContent());
	}
	expect(seen.size).toBeGreaterThan(1);
});

test('a right answer to the verb', async ({ page }) => {
	await page.goto(PAGE);
	await compose(page, { subject: 'aš', tense: 'esamasis', marker: 'dabar̃', slots: { [MEANS]: ['automobìlis', 'šìs', 'greĩtas'] } });
	await expect(sentence(page)).toHaveText('Aš dabar̃ važiúoju šiuõ greitù automobiliù.');
	await page.getByRole('button', { name: 'Įrašykite veiksmažodį' }).click();
	await expect(page.locator('p.exercise')).toHaveText('Aš dabar̃ ___ (važiúoti) šiuõ greitù automobiliù.');
	await page.getByLabel('Atsakymas').fill('važiuoju');
	await page.getByRole('button', { name: 'Tikrinti' }).click();
	await expect(page.locator('p.result')).toHaveText('Teisingai!');
});

test('a wrong answer to the noun group', async ({ page }) => {
	await page.goto(PAGE);
	await compose(page, { subject: 'jì', tense: 'būsimasis', marker: 'rytój', slots: { [DIR3]: ['Káunas'] } });
	await expect(sentence(page)).toHaveText('Jì rytój važiuõs į Káuną.');
	await page.getByRole('button', { name: 'Įrašykite žodžių junginį' }).click();
	await expect(page.locator('p.exercise')).toHaveText('Jì rytój važiuõs į ___ (Káunas).');
	await page.getByLabel('Atsakymas').fill('Kaunas');
	await page.getByRole('button', { name: 'Tikrinti' }).click();
	await expect(page.locator('p.result')).toHaveText('Neteisingai. Teisingas atsakymas: Káuną');
});

test.describe('with JavaScript turned off', () => {
	test.use({ javaScriptEnabled: false });

	test('the builder page lists five sentences and shows no controls', async ({ page }) => {
		await page.goto(PAGE);
		await expect(page.locator('h1')).toHaveText('važiúoti: sakinių konstruktorius');
		await expect(page.locator('ol.sentences li')).toHaveCount(5);
		await expect(page.locator('select, button, input')).toHaveCount(0);
	});
});
