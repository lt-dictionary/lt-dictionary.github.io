import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

import type { NewCard, StoredCard } from '../../shared/decks/cards';
import { typedCard, type WordFormParams } from '../../shared/decks/word-form';

// The panel `Pridėti kortelių` on the page of a deck, over the built dictionary's search index and entry pages.

const KEY = 'practice-decks';
const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const NAME = 'Gatvė ir kt.';

type Deck = { id: string; name: string; updatedAt: string; cards: StoredCard[] };

const stored = (card: NewCard): StoredCard => ({ ...card, addedAt: '2026-12-01', results: [] });
const form = (cell: string, forms: string, label = 'Linksniavimas: Kilmininkas, Daugiskaita', entry = 'noun/gatve'): WordFormParams => ({ entry, cell, baseForm: 'gãtvė', label, forms: [forms], gender: 'feminine' });
const GATVIU = stored(typedCard(form('declension.plural.genitive', 'gãtvių')));
/** Cards of words the dictionary does not have, to fill a deck. */
const filling = (count: number) => Array.from({ length: count }, (_, i) => stored(typedCard(form('declension.plural.genitive', 'gãtvių', undefined, `noun/x${i}`))));
const deck = (cards: StoredCard[], id = 'g1', name = NAME): Deck => ({ id, name, updatedAt: '2026-12-01', cards });

async function openDeck(page: Page, cards: StoredCard[] = [], { others = [], current = 'g1' }: { others?: Deck[]; current?: string } = {}): Promise<void> {
	await page.goto('#/decks');
	await page.evaluate(([key, value]) => {
		localStorage.clear();
		localStorage.setItem(key, value);
	}, [KEY, JSON.stringify({ version: 2, current, decks: [deck(cards), ...others] })] as const);
	await page.goto('#/decks/g1');
	await page.reload();
}

const decks = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY) as Promise<{ current: string; decks: Deck[] }>;
const cardsOf = async (page: Page, at = 0) => (await decks(page)).decks[at].cards;
const keysOf = async (page: Page, at = 0) => (await cardsOf(page, at)).map((card) => card.key);

const panel = (page: Page) => page.getByRole('region', { name: 'Pridėti kortelių' });
const opener = (page: Page) => page.getByRole('button', { name: 'Pridėti kortelių' });
const field = (page: Page) => page.getByRole('combobox', { name: 'Ieškoti žodžio' });
const option = (page: Page, word: string) => page.getByRole('option', { name: new RegExp(`^${word} `) });
const way = (page: Page, name: string) => panel(page).getByRole('radio', { name, exact: true });
const wordHeading = (page: Page, word: string) => panel(page).getByRole('heading', { level: 2, name: new RegExp(`^${word} `) });
/** The checkboxes of the forms, without those of whole tables. */
const boxes = (page: Page) => panel(page).locator('td input');
const box = (page: Page, name: string) => panel(page).locator('td').getByRole('checkbox', { name, exact: true });
const GATVIU_BOX = 'gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)';
const GATVES_BOX = 'gatvès (Linksniavimas: Galininkas, Daugiskaita)';
const whole = (page: Page, table = 'Linksniavimas') => panel(page).getByRole('checkbox', { name: `Visos formos: ${table}` });
const checked = (page: Page) => boxes(page).evaluateAll((all) => all.filter((one) => (one as HTMLInputElement).checked).length);
const addSelected = (page: Page) => panel(page).getByRole('button', { name: 'Pridėti pasirinktas' });
const says = (page: Page, text: string) => expect(panel(page).getByRole('status').filter({ hasText: text })).toHaveText(text);

async function find(page: Page, typed: string, word: string): Promise<void> {
	await field(page).fill(typed);
	await option(page, word).click();
	await expect(wordHeading(page, word)).toBeFocused();
}
const findGatve = (page: Page) => find(page, 'gatv', 'gãtvė');

test.describe('the panel', () => {
	test('opens in place of the button Pridėti kortelių, between the state of the deck and its cards, with the focus in the field', async ({ page }) => {
		await openDeck(page, [GATVIU]);
		await expect(panel(page)).toHaveCount(0);
		await expect(opener(page).locator('svg.icon[aria-hidden="true"]')).toHaveCount(1);
		await opener(page).click();
		await expect(opener(page)).toHaveCount(0);
		await expect(field(page)).toBeFocused();
		await expect(field(page)).toHaveValue('');
		await expect(panel(page).getByRole('group', { name: 'Kaip atsakyti' }).getByRole('radio')).toHaveCount(4);
		const order = await page.locator('.deck-head, .add-cards, h2:has-text("Kortelės (1)")').evaluateAll((all) => all.map((one) => one.className || one.tagName));
		expect(order).toEqual(['deck-head', 'add-cards settings', 'H2']);
	});

	test('Uždaryti adds nothing and returns the focus, and the panel opens again without the word and with Įrašyti chosen', async ({ page }) => {
		await openDeck(page, filling(1));
		await opener(page).click();
		await way(page, 'Pažymėti kirtį').check();
		await findGatve(page);
		await box(page, GATVIU_BOX).check();
		const close = panel(page).getByRole('button', { name: 'Uždaryti', exact: true });
		await expect(close.locator('svg.icon[aria-hidden="true"]')).toHaveCount(1);
		await close.click();
		await expect(panel(page)).toHaveCount(0);
		await expect(opener(page)).toBeFocused();
		expect(await keysOf(page)).toEqual([filling(1)[0].key]);
		await opener(page).click();
		await expect(boxes(page)).toHaveCount(0);
		await expect(way(page, 'Įrašyti')).toBeChecked();
	});

	test('a new deck opens with it, the focus on the heading', async ({ page }) => {
		await openDeck(page, [GATVIU]);
		await page.goto('#/decks');
		await page.getByRole('button', { name: 'Nauja kaladė' }).click();
		await page.getByRole('link', { name: /^Kaladė \d{4}-\d{2}-\d{2}$/ }).click();
		await expect(panel(page)).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Kortelės (0)' })).toBeVisible();
		await expect(page.getByText('Kaladėje kortelių nėra.')).toBeVisible();
		await expect(page.getByRole('heading', { level: 1, name: /^Kaladė \d/ })).toBeFocused();
	});

	test('stays open after the first cards, and removing the last card does not open it', async ({ page }) => {
		await openDeck(page);
		await findGatve(page);
		await box(page, GATVIU_BOX).check();
		await addSelected(page).click();
		await expect(page.getByRole('heading', { name: 'Kortelės (1)' })).toBeVisible();
		await expect(panel(page)).toBeVisible();
		await page.reload();
		await expect(opener(page)).toBeVisible();
		await page.getByRole('button', { name: /^Pašalinti: gãtvių/ }).click();
		await expect(page.getByRole('heading', { name: 'Kortelės (0)' })).toBeVisible();
		await expect(panel(page)).toHaveCount(0);
	});

	test('is not shown during a session or in its summary', async ({ page }) => {
		await openDeck(page, [GATVIU]);
		await page.getByRole('button', { name: 'Pradėti' }).click();
		await expect(page.locator('p.exercise')).toBeVisible();
		await expect(opener(page).or(panel(page))).toHaveCount(0);
		await page.getByRole('textbox').fill('gatvių');
		await page.getByRole('button', { name: 'Tikrinti' }).click();
		await page.getByRole('button', { name: 'Rezultatas' }).click();
		await expect(page.getByRole('button', { name: 'Atgal į kaladę' })).toBeVisible();
		await expect(opener(page).or(panel(page))).toHaveCount(0);
	});
});

test.describe('the way of answering', () => {
	test('stays from word to word: two forms of gãtvė and two of nãmas become 4 stress cards', async ({ page }) => {
		await openDeck(page);
		await way(page, 'Pažymėti kirtį').check();
		await findGatve(page);
		await box(page, GATVIU_BOX).check();
		await box(page, GATVES_BOX).check();
		await addSelected(page).click();
		await expect(way(page, 'Pažymėti kirtį')).toBeChecked();
		await find(page, 'nam', 'nãmas');
		await boxes(page).nth(0).check();
		await boxes(page).nth(2).check();
		await addSelected(page).click();
		await expect.poll(async () => (await cardsOf(page)).map((card) => card.exercise)).toEqual(['stress', 'stress', 'stress', 'stress']);
	});

	test('changed after checking keeps the forms checked, and the cards are answered by choosing', async ({ page }) => {
		await openDeck(page);
		await findGatve(page);
		await box(page, GATVIU_BOX).check();
		await box(page, GATVES_BOX).check();
		await way(page, 'Pasirinkti iš variantų').check();
		expect(await checked(page)).toBe(2);
		await addSelected(page).click();
		await says(page, `Pridėta 2 kortelės į kaladę „${NAME}“`);
		expect((await cardsOf(page)).map((card) => card.input)).toEqual(['select-option', 'select-option']);
	});

	test('Įrašyti į langelius makes a card in boxes', async ({ page }) => {
		await openDeck(page);
		await way(page, 'Įrašyti į langelius').check();
		await findGatve(page);
		await box(page, GATVIU_BOX).check();
		await addSelected(page).click();
		await expect.poll(() => keysOf(page)).toEqual(['noun/gatve#declension.plural.genitive~word-form~enter-letters']);
	});
});

test.describe('finding a word', () => {
	test('every part of speech with forms is suggested: vad gives the noun vadà and the verb vadìnti', async ({ page }) => {
		await openDeck(page);
		await field(page).fill('gatv');
		await expect(option(page, 'gãtvė')).toHaveText('gãtvė daiktavardis');
		await field(page).fill('vad');
		await expect(option(page, 'vadà')).toHaveText('vadà daiktavardis');
		await expect(option(page, 'vadìnti')).toHaveText('vadìnti veiksmažodis');
	});

	test('another word takes the place of the first, and nothing is added', async ({ page }) => {
		await openDeck(page);
		await findGatve(page);
		await box(page, GATVIU_BOX).check();
		await box(page, GATVES_BOX).check();
		await find(page, 'nam', 'nãmas');
		await expect(field(page)).toHaveValue('');
		await expect(wordHeading(page, 'gãtvė')).toHaveCount(0);
		await expect(boxes(page)).toHaveCount(14);
		expect(await checked(page)).toBe(0);
		expect(await keysOf(page)).toEqual([]);
	});

	test('qqq: Nieko nerasta, and the forms shown stay', async ({ page }) => {
		await openDeck(page);
		await findGatve(page);
		await field(page).fill('qqq');
		await says(page, 'Nieko nerasta');
		await expect(boxes(page)).toHaveCount(14);
	});

	test('by keyboard: the arrow and Enter choose, the focus goes to the word, and Tab leads to Visos formos', async ({ page }) => {
		await openDeck(page);
		await field(page).focus();
		await page.keyboard.type('gatv');
		await expect(option(page, 'gãtvė')).toBeVisible();
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Enter');
		await expect(wordHeading(page, 'gãtvė')).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(whole(page)).toBeFocused();
	});

	test('Escape closes the suggestions, then empties the field; the cross empties it too; the panel stays', async ({ page }) => {
		await openDeck(page);
		const cross = panel(page).getByRole('button', { name: 'Išvalyti paiešką' });
		await expect(cross).toHaveCount(0);
		await field(page).fill('gatv');
		await expect(option(page, 'gãtvė')).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.getByRole('option')).toHaveCount(0);
		await expect(field(page)).toHaveValue('gatv');
		await page.keyboard.press('Escape');
		await expect(field(page)).toHaveValue('');
		await field(page).fill('gatv');
		await cross.click();
		await expect(field(page)).toHaveValue('');
		await expect(field(page)).toBeFocused();
		await expect(panel(page)).toBeVisible();
	});
});

test.describe('the forms of the word', () => {
	test('gãtvė: one table with the headers of its entry page and 14 free boxes named by form and label', async ({ page }) => {
		await openDeck(page);
		await findGatve(page);
		await expect(wordHeading(page, 'gãtvė')).toHaveText('gãtvė daiktavardis');
		await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText(['Linksniavimas']);
		await expect(panel(page).locator('thead th')).toHaveText(['Vien.', 'Daug.']);
		await expect(panel(page).locator('tbody th')).toHaveText(['V.', 'K.', 'N.', 'G.', 'Įn.', 'Vt.', 'Š.']);
		await expect(panel(page).locator('td input:enabled:not(:checked)')).toHaveCount(14);
		await expect(box(page, GATVIU_BOX)).toHaveCount(1);
	});

	test('the tables read the same as on the entry pages, for a noun, a verb, an adjective and a pronoun', async ({ page, context }) => {
		await openDeck(page);
		const entryPage = await context.newPage();
		// The words of a table as they stand on the page, without the hidden names of the boxes.
		const read = (scope: Locator) =>
			scope.locator('.paradigm-table').evaluateAll((tables) =>
				tables.map((table) =>
					Array.from(table.querySelectorAll('tr')).map((row) => Array.from(row.children).map((cell) => (cell.querySelector('.stressed') ?? cell.querySelector('[lang="lt"]') ?? cell).textContent!.trim().replace(/\s+/g, '')))
				)
			);
		for (const [typed, word, address] of [['gatv', 'gãtvė', 'noun/gatve'], ['važiuo', 'važiúoti', 'verb/vaziuoti'], ['nauj', 'naũjas', 'adjective/naujas'], ['aš', 'aš', 'pronoun/as']]) {
			await find(page, typed, word);
			await entryPage.goto(`../zodynas/${address}.html`);
			const expected = await read(entryPage.locator('body'));
			expect(expected.length).toBeGreaterThan(0);
			expect(await read(panel(page))).toEqual(expected);
		}
	});

	test('važiúoti: two tables, and one box for a cell of two forms', async ({ page }) => {
		await openDeck(page);
		await find(page, 'vaziuo', 'važiúoti');
		await expect(panel(page).getByRole('heading', { level: 3 })).toHaveText(['Asmenavimas', 'Liepiamoji nuosaka']);
		await expect(box(page, 'važiúok, važiúoki (Liepiamoji nuosaka: tu, Forma)')).toHaveCount(1);
	});

	test('a form the deck holds is checked and disabled in its way of answering only', async ({ page }) => {
		await openDeck(page, [GATVIU]);
		await opener(page).click();
		await findGatve(page);
		await expect(box(page, GATVIU_BOX)).toBeChecked();
		await expect(box(page, GATVIU_BOX)).toBeDisabled();
		await way(page, 'Pasirinkti iš variantų').check();
		await expect(box(page, GATVIU_BOX)).not.toBeChecked();
		await expect(box(page, GATVIU_BOX)).toBeEnabled();
	});

	test('a form only the current deck holds is free on the page of another', async ({ page }) => {
		await openDeck(page, [], { others: [deck([GATVIU], 'v1', 'Veiksmažodžiai')], current: 'v1' });
		await findGatve(page);
		await expect(box(page, GATVIU_BOX)).toBeEnabled();
		await expect(box(page, GATVIU_BOX)).not.toBeChecked();
	});
});

test.describe('many forms at once', () => {
	test('Visos formos checks the 28 forms of its own table', async ({ page }) => {
		await openDeck(page);
		await find(page, 'nauj', 'naũjas');
		await whole(page, 'Aukštesnysis laipsnis').check();
		expect(await checked(page)).toBe(28);
		await expect(panel(page).locator('.table-scroll').nth(2).locator('input:checked')).toHaveCount(28);
		await expect(whole(page)).not.toBeChecked();
	});

	test('one form taken out leaves 13 checked and Visos formos not', async ({ page }) => {
		await openDeck(page);
		await findGatve(page);
		await whole(page).check();
		await box(page, 'gãtve (Linksniavimas: Šauksmininkas, Vienaskaita)').uncheck();
		expect(await checked(page)).toBe(13);
		await expect(whole(page)).not.toBeChecked();
		await box(page, 'gãtve (Linksniavimas: Šauksmininkas, Vienaskaita)').check();
		await expect(whole(page)).toBeChecked();
	});

	test('a form the deck holds stays checked when Visos formos is unchecked', async ({ page }) => {
		await openDeck(page, [GATVIU]);
		await opener(page).click();
		await findGatve(page);
		await whole(page).check();
		expect(await checked(page)).toBe(14);
		await whole(page).uncheck();
		expect(await checked(page)).toBe(1);
		await expect(box(page, GATVIU_BOX)).toBeChecked();
	});

	test('a Shift-click checks the column between two forms', async ({ page }) => {
		await openDeck(page);
		await findGatve(page);
		await box(page, 'gãtvė (Linksniavimas: Vardininkas, Vienaskaita)').click();
		await box(page, 'gãtve (Linksniavimas: Šauksmininkas, Vienaskaita)').click({ modifiers: ['Shift'] });
		expect(await boxes(page).evaluateAll((all) => all.map((one) => (one as HTMLInputElement).checked))).toEqual(Array.from({ length: 14 }, (_, i) => i % 2 === 0));
		await addSelected(page).click();
		await says(page, `Pridėta 7 kortelės į kaladę „${NAME}“`);
	});
});

test.describe('adding', () => {
	test('two forms: the panel says so, hides the tables and waits for the next word', async ({ page }) => {
		await openDeck(page, filling(1));
		await opener(page).click();
		await findGatve(page);
		await box(page, GATVES_BOX).check();
		await box(page, GATVIU_BOX).check();
		await addSelected(page).click();
		await says(page, `Pridėta 2 kortelės į kaladę „${NAME}“`);
		await expect(boxes(page)).toHaveCount(0);
		await expect(field(page)).toBeFocused();
		await expect(field(page)).toHaveValue('');
		await expect(page.getByRole('heading', { name: 'Kortelės (3)' })).toBeVisible();
		await expect(page.locator('.cards td.forms', { hasText: 'gatvès' })).toBeVisible();
		// In the order of the table, not of the presses, after the card the deck had.
		expect((await keysOf(page)).slice(1)).toEqual(['noun/gatve#declension.plural.genitive', 'noun/gatve#declension.plural.accusative']);
	});

	test('several words in a row', async ({ page }) => {
		await openDeck(page);
		await findGatve(page);
		await box(page, GATVIU_BOX).check();
		await addSelected(page).click();
		await find(page, 'nam', 'nãmas');
		await whole(page).check();
		await addSelected(page).click();
		await says(page, `Pridėta 14 kortelių į kaladę „${NAME}“`);
		await expect(field(page)).toBeFocused();
		const keys = await keysOf(page);
		expect(keys).toHaveLength(15);
		expect(keys[0]).toBe('noun/gatve#declension.plural.genitive');
		expect(keys.slice(1).every((key) => key.startsWith('noun/namas#'))).toBe(true);
	});

	test('the 14 cards are those its entry page adds, field by field, for typing, boxes and the stress', async ({ page }) => {
		for (const name of ['Įrašyti', 'Įrašyti į langelius', 'Pažymėti kirtį']) {
			await openDeck(page);
			await way(page, name).check();
			await findGatve(page);
			await whole(page).check();
			await addSelected(page).click();
			await says(page, `Pridėta 14 kortelių į kaladę „${NAME}“`);
			const here = await cardsOf(page);
			await openDeck(page);
			await page.goto('../zodynas/noun/gatve.html');
			await page.locator('.word-menu-button').click();
			await page.getByRole('radio', { name, exact: true }).check();
			await page.getByRole('button', { name: 'Pridėti į pratybas' }).click();
			await expect.poll(async () => (await cardsOf(page)).length).toBe(14);
			expect(here).toEqual(await cardsOf(page));
			expect(here.find(({ key }) => key.startsWith('noun/gatve#declension.plural.genitive'))!.params).toMatchObject({ label: 'Linksniavimas: Kilmininkas, Daugiskaita', gender: 'feminine' });
		}
	});

	test('the cards go to the deck on the page and the current deck stays current', async ({ page }) => {
		const other = deck([GATVIU], 'v1', 'Veiksmažodžiai');
		await openDeck(page, [], { others: [other], current: 'v1' });
		await findGatve(page);
		await whole(page).check();
		await addSelected(page).click();
		await says(page, `Pridėta 14 kortelių į kaladę „${NAME}“`);
		const state = await decks(page);
		expect(state.current).toBe('v1');
		expect(state.decks[0].cards).toHaveLength(14);
		expect(state.decks[1]).toEqual(other);
	});

	test('a deck deleted in another tab: no deck gains a card, and the list is shown', async ({ page }) => {
		const other = deck([], 'v1', 'Veiksmažodžiai');
		await openDeck(page, [], { others: [other] });
		await findGatve(page);
		await box(page, GATVIU_BOX).check();
		// Written by this tab, so that no storage event redraws the page before the press.
		await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify({ version: 2, current: 'v1', decks: [other] })] as const);
		await addSelected(page).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Kaladės' })).toBeVisible();
		await expect(page).toHaveURL(/#\/decks$/);
		expect((await decks(page)).decks).toEqual([other]);
	});

	test('a card added in another tab meanwhile is kept', async ({ page, context }) => {
		await openDeck(page);
		await findGatve(page);
		await box(page, GATVES_BOX).check();
		const tab = await context.newPage();
		await tab.goto('../zodynas/noun/gatve.html');
		await tab.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify({ version: 2, current: 'g1', decks: [deck([GATVIU])] })] as const);
		await expect(box(page, GATVIU_BOX)).toBeDisabled();
		await expect(box(page, GATVES_BOX)).toBeChecked();
		await addSelected(page).click();
		await expect.poll(() => keysOf(page)).toEqual(['noun/gatve#declension.plural.genitive', 'noun/gatve#declension.plural.accusative']);
	});
});

test.describe('nothing added', () => {
	test('no form checked, and every form held', async ({ page }) => {
		await openDeck(page);
		await findGatve(page);
		await addSelected(page).click();
		await says(page, 'Pasirinkite bent vieną formą.');
		await whole(page).check();
		await addSelected(page).click();
		await findGatve(page);
		await expect(whole(page)).toBeDisabled();
		await addSelected(page).click();
		await says(page, `Visos šios formos jau yra kaladėje „${NAME}“`);
		expect(await keysOf(page)).toHaveLength(14);
	});

	test('a form of one syllable has no stress card; beside a longer one only that one is added', async ({ page }) => {
		await openDeck(page);
		await way(page, 'Pažymėti kirtį').check();
		await find(page, 'aš', 'aš');
		await box(page, 'aš (Linksniavimas: Vardininkas, Vienaskaita)').check();
		await addSelected(page).click();
		await says(page, 'Šios formos turi tik vieną skiemenį.');
		expect(await checked(page)).toBe(1);
		await panel(page).locator('td label', { hasText: 'manimì' }).click();
		await expect(panel(page).getByText('Šios formos turi tik vieną skiemenį.')).toBeVisible();
		await addSelected(page).click();
		await says(page, `Pridėta 1 kortelė į kaladę „${NAME}“`);
		expect(await keysOf(page)).toHaveLength(1);
	});

	test('14 forms do not fit beside 295 cards: none is added and they stay checked', async ({ page }) => {
		await openDeck(page, filling(295));
		await opener(page).click();
		await findGatve(page);
		await whole(page).check();
		await addSelected(page).click();
		await says(page, `Kaladė „${NAME}“ pilna: joje gali būti ne daugiau kaip 300 kortelių. Nieko nepridėta.`);
		expect(await checked(page)).toBe(14);
		expect(await keysOf(page)).toHaveLength(295);
	});

	test('decks that cannot be stored: the panel says so beside the button and keeps the forms checked', async ({ page }) => {
		await openDeck(page);
		await findGatve(page);
		await box(page, GATVIU_BOX).check();
		await page.evaluate((key) => {
			const setItem = Storage.prototype.setItem;
			Storage.prototype.setItem = function (name, value) {
				if (name === key) throw new Error('full');
				setItem.call(this, name, value);
			};
		}, KEY);
		await addSelected(page).click();
		await says(page, 'Kaladžių išsaugoti nepavyko.');
		expect(await checked(page)).toBe(1);
		expect(await keysOf(page)).toEqual([]);
	});

	test('a remark goes away with a change of the way of answering, and is said anew when pressed again', async ({ page }) => {
		await openDeck(page);
		await findGatve(page);
		await addSelected(page).click();
		const remark = panel(page).getByText('Pasirinkite bent vieną formą.');
		const first = await remark.elementHandle();
		await addSelected(page).click();
		await expect.poll(() => first!.evaluate((node) => node.isConnected)).toBe(false);
		await expect(remark).toBeVisible();
		await way(page, 'Įrašyti į langelius').check();
		await expect(remark).toHaveCount(0);
	});
});

test.describe('words that cannot be loaded', () => {
	test('the index: Paieška šiuo metu neveikia.', async ({ page }) => {
		await page.route('**/paieska.json', (route) => route.fulfill({ status: 500 }));
		await openDeck(page);
		await field(page).fill('gatv');
		await says(page, 'Paieška šiuo metu neveikia.');
	});

	test('an entry page that fails once: the panel says so with the focus in the field, and the second choice shows the forms', async ({ page }) => {
		let failed = false;
		await page.route('**/noun/gatve.html', (route) => {
			if (failed) return route.continue();
			failed = true;
			return route.fulfill({ status: 500 });
		});
		await openDeck(page);
		await field(page).fill('gatv');
		await option(page, 'gãtvė').click();
		await says(page, 'Žodžio formų įkelti nepavyko.');
		await expect(field(page)).toBeFocused();
		await findGatve(page);
		await expect(boxes(page)).toHaveCount(14);
		await expect(panel(page).getByText('Žodžio formų įkelti nepavyko.')).toHaveCount(0);
	});

	test('a slow page of the word chosen first does not replace the second word', async ({ page }) => {
		let release = () => {};
		const held = new Promise<void>((resolve) => (release = resolve));
		await page.route('**/noun/gatve.html', async (route) => {
			await held;
			await route.continue();
		});
		await openDeck(page);
		await field(page).fill('gatv');
		await option(page, 'gãtvė').click();
		await find(page, 'nam', 'nãmas');
		const arrived = page.waitForResponse('**/noun/gatve.html');
		release();
		await (await arrived).finished();
		await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
		await expect(wordHeading(page, 'nãmas')).toBeVisible();
		await expect(boxes(page)).toHaveCount(14);
	});
});

test.describe('on a small screen and with the keyboard', () => {
	test('after the 112 forms of naũjas the field with the focus and the message are on a screen 320 pixels wide', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await openDeck(page);
		await find(page, 'nauj', 'naũjas');
		for (const table of ['Linksniavimas', 'Įvardžiuotinės formos', 'Aukštesnysis laipsnis', 'Aukščiausiasis laipsnis']) await whole(page, table).check();
		await addSelected(page).click();
		await says(page, `Pridėta 112 kortelių į kaladę „${NAME}“`);
		await expect(field(page)).toBeFocused();
		await expect(field(page)).toBeInViewport({ ratio: 1 });
		await expect(panel(page).getByText('Pridėta 112 kortelių')).toBeInViewport({ ratio: 1 });
		// Not under the menu bar either, which stays at the top.
		const { top, menu } = await field(page).evaluate((node) => ({ top: node.getBoundingClientRect().top, menu: document.elementFromPoint(160, 2)!.closest('header, nav, .menu')!.getBoundingClientRect().bottom }));
		expect(top).toBeGreaterThanOrEqual(menu);
	});

	for (const width of [320, 1280])
		test(`at ${width} pixels the buttons stay on the screen in the tables of naũjas, and cover no focused box`, async ({ page }) => {
			await page.setViewportSize({ width, height: 640 });
			await openDeck(page);
			await find(page, 'nauj', 'naũjas');
			await panel(page).getByRole('heading', { name: 'Įvardžiuotinės formos' }).evaluate((node) => node.scrollIntoView());
			await expect(addSelected(page)).toBeInViewport({ ratio: 1 });
			await expect(panel(page).getByRole('button', { name: 'Uždaryti', exact: true })).toBeInViewport({ ratio: 1 });
			await whole(page).focus();
			for (let i = 0; i < 40; i++) {
				await page.keyboard.press('Tab');
				const hidden = await page.evaluate(() => {
					const { left, top, right, bottom } = document.activeElement!.getBoundingClientRect();
					if (document.activeElement!.tagName !== 'INPUT') return '';
					return [[left + 1, top + 1], [right - 1, bottom - 1]].every(([x, y]) => document.elementFromPoint(x, y)?.closest('label')?.contains(document.activeElement)) ? '' : `${document.activeElement!.closest('label')!.textContent} ${top}–${bottom}`;
				});
				expect(hidden, `after ${i + 1} presses of Tab`).toBe('');
			}
		});

	for (const width of [320, 1280])
		test(`at ${width} pixels no form of važiúoti shows over the persons while the table scrolls sideways`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await openDeck(page);
			await find(page, 'vaziuo', 'važiúoti');
			const table = panel(page).getByRole('region', { name: 'Asmenavimas' });
			await table.evaluate((node) => node.scrollIntoView({ block: 'center' }));
			const covered = await table.evaluate((node) => {
				const found: string[] = [];
				for (let left = 0; left < node.scrollWidth - node.clientWidth; left += 20) {
					node.scrollLeft = left;
					for (const header of node.querySelectorAll('tbody th')) {
						const box = header.getBoundingClientRect();
						for (let x = box.left + 2; x < box.right; x += 8) {
							// The forms stand on the first line of a cell.
							const top = document.elementFromPoint(x, box.top + 16);
							if (!header.contains(top)) found.push(`${header.textContent} at ${left}: ${top?.textContent}`);
						}
					}
				}
				return found;
			});
			expect(covered).toEqual([]);
		});

	test('at 320 pixels the five tenses of važiúoti scroll in their box with the persons in view, and the page does not scroll sideways', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await openDeck(page);
		await find(page, 'vaziuo', 'važiúoti');
		const table = panel(page).getByRole('region', { name: 'Asmenavimas' });
		expect(await table.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
		await table.evaluate((node) => (node.scrollLeft = node.scrollWidth));
		const left = (await table.boundingBox())!.x;
		const persons = await table.locator('tbody th').evaluateAll((all) => all.map((one) => [one.firstChild!.textContent, one.getBoundingClientRect().left]));
		expect(persons).toEqual(['aš', 'tu', 'jis / ji', 'mes', 'jūs', 'jie / jos'].map((person) => [person, left]));
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
	});

	test('the room for the buttons goes with the panel', async ({ page }) => {
		await openDeck(page);
		const room = () => page.evaluate(() => document.documentElement.style.scrollPaddingBottom);
		expect(await room()).not.toBe('');
		await panel(page).getByRole('button', { name: 'Uždaryti', exact: true }).click();
		expect(await room()).toBe('');
	});
});

for (const scheme of ['light', 'dark'] as const)
	for (const width of [320, 1280])
		test(`in the ${scheme} scheme at ${width} pixels, axe finds no WCAG 2.2 AA violation in the panel with the tables of naũjas and a remark`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await page.setViewportSize({ width, height: 800 });
			await openDeck(page, [GATVIU]);
			await opener(page).click();
			await find(page, 'nauj', 'naũjas');
			await box(page, 'naũjo (Linksniavimas: Kilmininkas, vyr. vns.)').check();
			await whole(page, 'Aukštesnysis laipsnis').check();
			await whole(page, 'Aukštesnysis laipsnis').uncheck();
			await box(page, 'naũjo (Linksniavimas: Kilmininkas, vyr. vns.)').uncheck();
			await addSelected(page).click();
			await says(page, 'Pasirinkite bent vieną formą.');
			// A row half under the buttons, which stay at the bottom, would count as too small to press.
			await page.setViewportSize({ width, height: 6000 });
			await page.evaluate(() => scrollTo(0, 0));
			const { violations } = await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze();
			expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
		});
