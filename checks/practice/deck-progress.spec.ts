import { expect, type Locator, type Page, test } from '@playwright/test';

import { ACC_PL, automatic, DAT_SG, deck, deckItem, gatve, GEN_PL, openDeck, openWith, overflow, pass, start, state, trail, waiting, write } from './deck-steps';

const MIXED = [waiting(gatve('plural', 1), '2099-01-01'), { ...ACC_PL, retiredAt: '2026-12-20' }, gatve('singular', 2, [true]), gatve('singular', 0, [false, false]), gatve('singular', 3)];
const DECKS = state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-05', MIXED), deck('b2', 'Nauja', '2026-12-04', [GEN_PL, DAT_SG]), deck('c3', 'Tuščia', '2026-12-03', [])]);

const progress = (place: Page | Locator) => place.getByRole('group', { name: 'Kaladės pažanga' });
const counts = (place: Page | Locator) => progress(place).locator('.progress-counts');
const shares = (place: Page | Locator) =>
	progress(place)
		.locator('.progress-bar span')
		.evaluateAll((parts) => parts.map((part) => Math.round((part.getBoundingClientRect().width / part.parentElement!.getBoundingClientRect().width) * 100)));

test('the deck list shows what of each deck with cards is still to be done', async ({ page }) => {
	await openWith(page, DECKS);
	await expect(counts(deckItem(page, 'Gatvė ir kt.'))).toHaveText('Vėliau: 1Kartoti: 2Naujos: 1Nebekartojamos: 1');
	expect(await shares(deckItem(page, 'Gatvė ir kt.'))).toEqual([20, 40, 20, 20]);
	await expect(counts(deckItem(page, 'Nauja'))).toHaveText('Vėliau: 0Kartoti: 0Naujos: 2');
	expect(await shares(deckItem(page, 'Nauja'))).toEqual([0, 0, 100]);
	await expect(progress(deckItem(page, 'Tuščia'))).toHaveCount(0);
});

test('the deck page shows the same, follows a card returned and one removed, and leaves it out of a session', async ({ page }) => {
	await openDeck(page, DECKS, 'a1');
	await expect(counts(page)).toHaveText('Vėliau: 1Kartoti: 2Naujos: 1Nebekartojamos: 1');
	await page.getByRole('button', { name: /^Grąžinti į kartojimą: / }).click();
	await expect(counts(page)).toHaveText('Vėliau: 1Kartoti: 2Naujos: 2');
	await page.getByRole('button', { name: /^Pašalinti: gãtvių / }).click();
	await expect(counts(page)).toHaveText('Vėliau: 0Kartoti: 2Naujos: 2');
	await start(page);
	await expect(page.locator('.session-progress')).toBeVisible();
	await expect(progress(page)).toHaveCount(0);
});

test('the answers of an unfinished session count on both pages, also after starting anew', async ({ page }) => {
	const cards = [GEN_PL, ACC_PL, DAT_SG, gatve('singular', 0), gatve('singular', 3)];
	await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-05', cards)]), 'a1');
	await start(page, { order: 'Kaip kaladėje' });
	await write(page, 'gatvių');
	await automatic(page).click();
	await write(page, 'x');
	await automatic(page).click();
	await write(page, 'gatvei');
	await pass(page);
	await trail(page).getByRole('link', { name: 'Kaladės' }).click();
	await expect(counts(page)).toHaveText('Vėliau: 1Kartoti: 2Naujos: 2');
	await page.getByRole('link', { name: 'Gatvė ir kt.' }).click();
	await expect(page.getByRole('button', { name: 'Tęsti' })).toBeVisible();
	await expect(counts(page)).toHaveText('Vėliau: 1Kartoti: 2Naujos: 2');
	await start(page);
	await page.reload();
	await expect(counts(page)).toHaveText('Vėliau: 1Kartoti: 2Naujos: 2');
});

test('the bar is hidden from screen readers, and neither page scrolls sideways at 320 pixels', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	await openWith(page, DECKS);
	await expect(page.locator('.progress-bar')).toHaveCount(2);
	for (const bar of await page.locator('.progress-bar').all()) await expect(bar).toHaveAttribute('aria-hidden', 'true');
	expect(await overflow(page)).toBeLessThanOrEqual(0);
	await openDeck(page, DECKS, 'a1');
	await expect(progress(page)).toBeVisible();
	expect(await overflow(page)).toBeLessThanOrEqual(0);
});
