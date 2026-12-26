import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import { act, menuButton, openMenu, panel, showStress } from './word-menu';
import { typedCard, type WordFormParams } from '../../shared/decks/word-form';

const KEY = 'practice-decks';
const GATVE = 'noun/gatve.html';
const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const GENITIVE_PLURAL: WordFormParams = { entry: 'noun/gatve', cell: 'declension.plural.genitive', baseForm: 'gãtvė', label: 'Linksniavimas: Kilmininkas, Daugiskaita', forms: ['gãtvių'] };
const typed = (form: WordFormParams) => ({ ...typedCard(form), addedAt: '2026-12-01', results: [] });
const genitivePlural = typed(GENITIVE_PLURAL);
const filler = (i: number) => typed({ ...GENITIVE_PLURAL, entry: 'f', cell: String(i) });

// The checks name the forms as the cards hold them, with stress marks.
test.beforeEach(({ page }) => showStress(page));

type StoredDeck = { id: string; name: string; updatedAt: string; cards: { key: string; exercise: string; input: string; params: WordFormParams & { wrong?: string[] } }[] };
type Stored = { version: number; current: string | null; decks: StoredDeck[] };

async function openWith(page: Page, stored: unknown): Promise<void> {
	await page.goto(GATVE);
	await page.evaluate(([key, value]) => (value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value)), [KEY, stored === null ? null : JSON.stringify(stored)] as const);
	await page.reload();
}

const stored = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), KEY) as Promise<Stored>;
const today = (page: Page) => page.evaluate(() => new Date().toISOString().slice(0, 10));
const bar = (page: Page) => page.locator('.deck-bar');
const VAZIUOTI = 'verb/vaziuoti.html';
/** The box the selection mode puts in a cell. */
const box = (page: Page, cell: string) => page.locator(`td[data-cell="${cell}"] input[type="checkbox"]`);
/** The cells whose box is checked and can still be changed, in page order. */
const checkedCells = (page: Page) =>
	page.locator('td[data-cell] input[type="checkbox"]:checked:not(:disabled)').evaluateAll((boxes) => boxes.map((b) => (b.closest('td') as HTMLElement).dataset.cell as string));
const oneDeck = (cards: unknown[]) => ({ version: 2, current: 'a1', decks: [{ id: 'a1', name: 'Gatvė ir kt.', updatedAt: '2026-12-01', cards }] });

test.describe('the deck controls of an entry page', () => {
	// The labels a build gave before the tables' titles moved out of their captions. A changed label
	// would split a learner's results for a card between the old label and the new one.
	const LABELS: Record<string, Record<string, string>> = JSON.parse(readFileSync(resolve('checks/dictionary/card-labels.json'), 'utf8'));
	for (const [path, labels] of Object.entries(LABELS)) {
		test(`the cards added from ${path} keep the labels an earlier build gave them`, async ({ page }) => {
			await page.goto(path);
			await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ version: 2, current: 'a1', decks: [{ id: 'a1', name: 'K', updatedAt: '2026-12-01', cards: [] }] })), KEY);
			await page.reload();
			await act(page, 'Pridėti į pratybas');
			await expect(bar(page)).toBeVisible();
			const { cards } = (await stored(page)).decks[0];
			expect(Object.fromEntries(cards.map((card) => [card.key, card.params.label]))).toEqual(labels);
		});
	}

	test('the whole word adds the 14 forms of gãtvė to the current deck, from gãtvė to gãtvės', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pridėti į pratybas');
		await expect(bar(page).getByRole('status')).toHaveText('Pridėta 14 kortelių į kaladę „Gatvė ir kt.“');
		const { cards } = (await stored(page)).decks[0];
		expect(cards).toHaveLength(14);
		expect(cards[0]).toMatchObject({ key: 'noun/gatve#declension.singular.nominative', params: { forms: ['gãtvė'], label: 'Linksniavimas: Vardininkas, Vienaskaita' } });
		expect(cards[13]).toMatchObject({ key: 'noun/gatve#declension.plural.vocative', params: { forms: ['gãtvės'] } });
	});

	test('the cards added with the stress marks hidden are the cards added with them shown', async ({ page, browser }) => {
		const cardsOf = async (on: Page) => {
			await openWith(on, oneDeck([]));
			await act(on, 'Pridėti į pratybas');
			return (await stored(on)).decks[0].cards;
		};
		const shown = await cardsOf(page);
		const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
		const hidden = await context.newPage();
		const cards = await cardsOf(hidden);
		await expect(hidden.locator('h1')).toHaveText('gatvė', { useInnerText: true });
		expect(cards).toHaveLength(14);
		expect(cards).toEqual(shown);
		await context.close();
	});

	test('a card added from the page of gãtvė keeps the noun’s gender', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pridėti į pratybas');
		const { cards } = (await stored(page)).decks[0];
		expect(cards.find((card) => card.key === 'noun/gatve#declension.plural.genitive')?.params.gender).toBe('feminine');
	});

	test('the add and select buttons show an icon before their text, hidden from screen readers', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pasirinkti formas');
		for (const name of ['Pridėti į pratybas', 'Pasirinkti formas', 'Pridėti pasirinktas']) {
			const button = page.locator('.word-menu-panel button, .deck button', { hasText: name });
			await expect(button.locator('svg.icon[aria-hidden="true"]')).toHaveCount(1);
			await expect(button).toHaveText(name);
		}
	});

	test('the first add ever creates the deck Kaladė with today’s date and makes it current', async ({ page }) => {
		await openWith(page, null);
		await act(page, 'Pridėti į pratybas');
		const name = `Kaladė ${await today(page)}`;
		const state = await stored(page);
		expect(state.decks.map((deck) => deck.name)).toEqual([name]);
		expect(state.current).toBe(state.decks[0].id);
		await expect(bar(page).getByRole('status')).toContainText(name);
	});

	test('two selected forms go to the current deck and the checkboxes disappear', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pasirinkti formas');
		await expect(page.getByRole('checkbox')).toHaveCount(14);
		await page.getByRole('checkbox', { name: 'gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)' }).check();
		await page.getByRole('checkbox', { name: 'gatvès (Linksniavimas: Galininkas, Daugiskaita)' }).check();
		await page.getByRole('button', { name: 'Pridėti pasirinktas' }).click();
		expect((await stored(page)).decks[0].cards.map((card) => card.key)).toEqual(['noun/gatve#declension.plural.genitive', 'noun/gatve#declension.plural.accusative']);
		await expect(page.getByRole('checkbox')).toHaveCount(0);
		await expect(page.locator('td[data-cell="declension.plural.genitive"]')).toHaveText('gãtvių', { useInnerText: true });
	});

	test('a form the deck holds is checked and cannot be changed', async ({ page }) => {
		await openWith(page, oneDeck([genitivePlural]));
		await act(page, 'Pasirinkti formas');
		const box = page.getByRole('checkbox', { name: 'gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)' });
		await expect(box).toBeChecked();
		await expect(box).toBeDisabled();
	});

	test('a Shift-click checks the range from the last box changed and leaves a form the deck holds as it is', async ({ page }) => {
		await openWith(page, oneDeck([genitivePlural]));
		await act(page, 'Pasirinkti formas');
		await box(page, 'declension.plural.nominative').click();
		await box(page, 'declension.plural.dative').click({ modifiers: ['Shift'] });
		expect(await checkedCells(page)).toEqual(['declension.plural.nominative', 'declension.plural.dative']);
		await expect(box(page, 'declension.plural.genitive')).toBeChecked();
		await expect(box(page, 'declension.plural.genitive')).toBeDisabled();
	});

	test('a Shift-click unchecks the run of the column from N. to Š.', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pasirinkti formas');
		await box(page, 'declension.singular.nominative').click();
		await box(page, 'declension.singular.vocative').click({ modifiers: ['Shift'] });
		await box(page, 'declension.singular.dative').click();
		await box(page, 'declension.singular.vocative').click({ modifiers: ['Shift'] });
		expect(await checkedCells(page)).toEqual(['declension.singular.nominative', 'declension.singular.genitive']);
	});

	test('reopening the selection mode forgets the last box changed', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pasirinkti formas');
		await box(page, 'declension.singular.nominative').click();
		await page.getByRole('button', { name: 'Atšaukti' }).click();
		await act(page, 'Pasirinkti formas');
		await box(page, 'declension.singular.locative').click({ modifiers: ['Shift'] });
		expect(await checkedCells(page)).toEqual(['declension.singular.locative']);
	});

	test.describe('on the page of važiúoti', () => {
		test.beforeEach(async ({ page }) => {
			await page.goto(VAZIUOTI);
			await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ version: 2, current: 'a1', decks: [{ id: 'a1', name: 'K', updatedAt: '2026-12-01', cards: [] }] })), KEY);
			await page.reload();
			await act(page, 'Pasirinkti formas');
		});

		test('a Shift-click down one column takes the six forms of Esamasis and none of Būtasis kartinis', async ({ page }) => {
			await box(page, 'conjugation.present.firstSingular').click();
			await box(page, 'conjugation.present.thirdPlural').click({ modifiers: ['Shift'] });
			const cells = await checkedCells(page);
			expect(cells).toHaveLength(6);
			expect(cells.every((cell) => cell.startsWith('conjugation.present.'))).toBe(true);
		});

		test('a Shift-click across two rows and two columns takes the rectangle', async ({ page }) => {
			await box(page, 'conjugation.present.firstSingular').click();
			await box(page, 'conjugation.past.secondSingular').click({ modifiers: ['Shift'] });
			expect((await checkedCells(page)).sort()).toEqual(['conjugation.past.firstSingular', 'conjugation.past.secondSingular', 'conjugation.present.firstSingular', 'conjugation.present.secondSingular']);
		});

		test('a Shift-click into the next table follows the page', async ({ page }) => {
			await box(page, 'conjugation.conditional.thirdPlural').click();
			await box(page, 'imperative.imperative.firstPlural').click({ modifiers: ['Shift'] });
			expect(await checkedCells(page)).toEqual(['conjugation.conditional.thirdPlural', 'imperative.imperative.secondSingular', 'imperative.imperative.firstPlural']);
		});
	});

	test('cancelling leaves the selection mode adding nothing', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pasirinkti formas');
		await page.getByRole('checkbox').first().check();
		await page.getByRole('button', { name: 'Atšaukti' }).click();
		await expect(page.getByRole('checkbox')).toHaveCount(0);
		expect((await stored(page)).decks[0].cards).toEqual([]);
	});

	test('the controls do not name the current deck before an add', async ({ page }) => {
		await openWith(page, oneDeck([genitivePlural]));
		await openMenu(page);
		await expect(page.getByRole('button', { name: 'Pridėti į pratybas' })).toBeVisible();
		await expect(page.locator('main')).not.toContainText('Gatvė ir kt.');
		await expect(page.locator('.deck-line')).toBeEmpty();
	});

	test('a full deck takes no form and says so', async ({ page }) => {
		await openWith(page, oneDeck(Array.from({ length: 295 }, (_, i) => filler(i))));
		await act(page, 'Pridėti į pratybas');
		await expect(bar(page).getByRole('status')).toContainText('pilna');
		expect((await stored(page)).decks[0].cards).toHaveLength(295);
	});

	test('decks of a later version are not changed and the page offers no button', async ({ page }) => {
		await openWith(page, { version: 3, current: 'a1', decks: [] });
		await openMenu(page);
		await expect(page.locator('.deck-line')).toHaveText('Kaladės išsaugotos naujesne pratybų versija. Atnaujinkite puslapį.');
		await expect(page.getByRole('button', { name: 'Pridėti į pratybas' })).toBeHidden();
		await expect(panel(page).getByRole('checkbox', { name: 'Rodyti kirčius' })).toBeVisible();
		expect(await stored(page)).toEqual({ version: 3, current: 'a1', decks: [] });
	});

	for (const scheme of ['light', 'dark'] as const) {
		test(`the selection mode has no WCAG 2.2 AA violations axe can find in the ${scheme} scheme`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await openWith(page, oneDeck([genitivePlural]));
			await act(page, 'Pasirinkti formas');
			// axe's target-size rule counts the sticky menu bar as a crowding neighbour of any link scrolled under it, so the page is judged from its top.
			await page.evaluate(() => window.scrollTo(0, 0));
			const violations = (await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()).violations.map((v) => v.id);
			expect(violations).toEqual([]);
		});
	}
});

test.describe('choosing the way of answering', () => {
	const way = (page: Page) => page.getByRole('group', { name: 'Kaip atsakyti' });
	const choosing = (page: Page) => way(page).getByRole('radio', { name: 'Pasirinkti iš variantų' });
	const inBoxes = (page: Page) => way(page).getByRole('radio', { name: 'Įrašyti į langelius' });
	const markingStress = (page: Page) => way(page).getByRole('radio', { name: 'Pažymėti kirtį' });
	const typing = (page: Page) => way(page).getByRole('radio', { name: 'Įrašyti', exact: true });
	const plain = (form: string) => form.normalize('NFD').replace(/[\u0300\u0301\u0303]/g, '').normalize('NFC');

	test('the whole word by choosing adds 14 cards with wrong options beside the 14 typed ones', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await openMenu(page);
		await expect(typing(page)).toBeChecked();
		await act(page, 'Pridėti į pratybas');
		await openMenu(page);
		await choosing(page).check();
		await act(page, 'Pridėti į pratybas');
		await expect(bar(page).getByRole('status')).toHaveText('Pridėta 14 kortelių į kaladę „Gatvė ir kt.“');
		const { cards } = (await stored(page)).decks[0];
		expect(cards.map((card) => card.input)).toEqual([...Array(14).fill('enter-answer'), ...Array(14).fill('select-option')]);
		for (const { key, params } of cards.slice(14)) {
			expect(key).toBe(`noun/gatve#${params.cell}~word-form~select-option`);
			expect(new Set([params.forms[0], ...params.wrong!].map(plain)).size).toBe(4);
		}
	});

	test('the whole word in boxes adds 14 cards beside the typed ones', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pridėti į pratybas');
		await openMenu(page);
		await inBoxes(page).check();
		await act(page, 'Pridėti į pratybas');
		await expect(bar(page).getByRole('status')).toHaveText('Pridėta 14 kortelių į kaladę „Gatvė ir kt.“');
		const { cards } = (await stored(page)).decks[0];
		expect(cards.map((card) => card.input)).toEqual([...Array(14).fill('enter-answer'), ...Array(14).fill('enter-letters')]);
		cards.slice(14).forEach(({ key, params }, i) => {
			expect(key).toBe(`noun/gatve#${params.cell}~word-form~enter-letters`);
			expect(params).toEqual(cards[i].params);
		});
	});

	test('a form held only as a typed card can be selected for the boxes', async ({ page }) => {
		await openWith(page, oneDeck([genitivePlural]));
		await openMenu(page);
		await inBoxes(page).check();
		await act(page, 'Pasirinkti formas');
		const genitive = box(page, 'declension.plural.genitive');
		await expect(genitive).not.toBeChecked();
		await genitive.check();
		await page.getByRole('button', { name: 'Pridėti pasirinktas' }).click();
		expect((await stored(page)).decks[0].cards.map((card) => card.key)).toEqual([genitivePlural.key, `${genitivePlural.key}~word-form~enter-letters`]);
	});

	test('the whole word by its stress adds 14 cards beside the typed ones', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pridėti į pratybas');
		await openMenu(page);
		await markingStress(page).check();
		await act(page, 'Pridėti į pratybas');
		await expect(bar(page).getByRole('status')).toHaveText('Pridėta 14 kortelių į kaladę „Gatvė ir kt.“');
		const { cards } = (await stored(page)).decks[0];
		expect(cards.map((card) => card.exercise)).toEqual([...Array(14).fill('word-form'), ...Array(14).fill('stress')]);
		cards.slice(14).forEach(({ key, params }, i) => {
			expect(key).toBe(`noun/gatve#${params.cell}~stress~select-syllable`);
			expect(params).toEqual(cards[i].params);
		});
	});

	test('a form held only as a typed card can be selected for its stress', async ({ page }) => {
		await openWith(page, oneDeck([genitivePlural]));
		await openMenu(page);
		await markingStress(page).check();
		await act(page, 'Pasirinkti formas');
		const genitive = box(page, 'declension.plural.genitive');
		await expect(genitive).not.toBeChecked();
		await genitive.check();
		await page.getByRole('button', { name: 'Pridėti pasirinktas' }).click();
		expect((await stored(page)).decks[0].cards.map((card) => card.key)).toEqual([genitivePlural.key, `${genitivePlural.key}~stress~select-syllable`]);
	});

	test('a form of one syllable gets no stress card, which is said when nothing else was selected', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await page.goto('verb/eiti.html');
		await openMenu(page);
		await markingStress(page).check();
		await act(page, 'Pasirinkti formas');
		await box(page, 'imperative.imperative.secondSingular').check();
		await page.getByRole('button', { name: 'Pridėti pasirinktas' }).click();
		await expect(page.locator('.deck > .deck-message')).toHaveText('Šios formos turi tik vieną skiemenį.');
		await expect(bar(page)).toBeHidden();
		expect((await stored(page)).decks[0].cards).toEqual([]);
		await box(page, 'imperative.imperative.firstPlural').check();
		await page.getByRole('button', { name: 'Pridėti pasirinktas' }).click();
		await expect(bar(page).getByRole('status')).toHaveText('Pridėta 1 kortelė į kaladę „Gatvė ir kt.“');
		expect((await stored(page)).decks[0].cards.map((card) => card.key)).toEqual(['verb/eiti#imperative.imperative.firstPlural~stress~select-syllable']);
	});

	test('is typing again when the page is opened anew', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await openMenu(page);
		await choosing(page).check();
		await page.reload();
		await openMenu(page);
		await expect(typing(page)).toBeChecked();
	});

	test('a form held only as a typed card can be selected for choosing, and its box follows the way chosen', async ({ page }) => {
		await openWith(page, oneDeck([genitivePlural]));
		await openMenu(page);
		await choosing(page).check();
		await act(page, 'Pasirinkti formas');
		const genitive = box(page, 'declension.plural.genitive');
		await expect(genitive).not.toBeChecked();
		await expect(genitive).toBeEnabled();
		await openMenu(page);
		await typing(page).check();
		await expect(genitive).toBeChecked();
		await expect(genitive).toBeDisabled();
		await openMenu(page);
		await choosing(page).check();
		await expect(genitive).not.toBeChecked();
		await genitive.check();
		await page.getByRole('button', { name: 'Pridėti pasirinktas' }).click();
		expect((await stored(page)).decks[0].cards.map((card) => card.key)).toEqual([genitivePlural.key, `${genitivePlural.key}~word-form~select-option`]);
	});

	for (const chosenWay of ['Įrašyti į langelius', 'Pasirinkti iš variantų', 'Pažymėti kirtį']) test(`${chosenWay} does not change phrases, which are typed`, async ({ page }) => {
		const chosen = way(page).getByRole('radio', { name: chosenWay });
		await openWith(page, oneDeck([]));
		await openMenu(page);
		await chosen.check();
		await act(page, 'Pridėti junginį');
		await openMenu(page);
		await expect(way(page)).toBeHidden();
		await page.getByRole('radio', { name: 'tàs' }).check();
		await page.getByRole('button', { name: 'Pridėti junginius' }).click();
		await expect(bar(page).getByRole('status')).toHaveText('Pridėta 12 kortelių į kaladę „Gatvė ir kt.“');
		expect(new Set((await stored(page)).decks[0].cards.map((card) => card.input))).toEqual(new Set(['enter-answer']));
		await openMenu(page);
		await expect(chosen).toBeChecked();
	});

	test('the arrow keys change it', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await openMenu(page);
		await typing(page).focus();
		await page.keyboard.press('ArrowDown');
		await expect(inBoxes(page)).toBeChecked();
		await page.keyboard.press('ArrowDown');
		await expect(choosing(page)).toBeChecked();
		await expect(choosing(page)).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await expect(markingStress(page)).toBeChecked();
	});

	test('a word whose forms are all spelled alike has no options, which is said above the tables', async ({ page }) => {
		await page.route('**/decks.js*', async (route) => {
			const response = await route.fetch();
			const rewrite = `document.querySelectorAll('td[data-cell]').forEach((td, i) => (td.textContent = i % 2 ? 'taksì' : 'tàksi'));`;
			await route.fulfill({ response, body: rewrite + (await response.text()) });
		});
		await openWith(page, oneDeck([]));
		await openMenu(page);
		await choosing(page).check();
		await act(page, 'Pridėti į pratybas');
		await expect(page.locator('.deck > .deck-message')).toHaveText('Šių formų variantų sudaryti negalima.');
		await expect(bar(page)).toBeHidden();
		expect((await stored(page)).decks[0].cards).toEqual([]);
		await act(page, 'Pasirinkti formas');
		await box(page, 'declension.plural.genitive').check();
		await page.getByRole('button', { name: 'Pridėti pasirinktas' }).click();
		await expect(page.locator('.deck > .deck-message')).toHaveText('Šių formų variantų sudaryti negalima.');
		await openMenu(page);
		await typing(page).check();
		await expect(page.locator('.deck > .deck-message')).toHaveText('');
	});

	for (const scheme of ['light', 'dark'] as const) {
		test(`has no WCAG 2.2 AA violations axe can find in the ${scheme} scheme, also at 320 px, where the page does not scroll sideways`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await openWith(page, oneDeck([]));
			await openMenu(page);
		await choosing(page).check();
			const violations = async () => (await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
			expect(await violations()).toEqual([]);
			await page.setViewportSize({ width: 320, height: 568 });
			// Opened anew: right after a resize the menu is still changing its colours to the narrow layout's.
			await page.reload();
			expect(await violations()).toEqual([]);
			expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
		});
	}
});

test.describe('with JavaScript turned off', () => {
	test.use({ javaScriptEnabled: false });

	test('the page of gãtvė has its table and no menu', async ({ page }) => {
		await page.goto(GATVE);
		await expect(page.locator('table')).toHaveCount(1);
		await expect(page.locator('#deck')).toBeHidden();
		await expect(page.getByRole('button')).toHaveCount(0);
	});
});

test('where the browser blocks local storage, the menu holds the switch of the stress marks and no deck control', async ({ page }) => {
	await page.addInitScript(() =>
		Object.defineProperty(window, 'localStorage', {
			get() {
				throw new DOMException('blocked', 'SecurityError');
			}
		})
	);
	await page.goto(GATVE);
	await openMenu(page);
	await expect(panel(page).getByRole('checkbox', { name: 'Rodyti kirčius' })).toBeVisible();
	await expect(panel(page).getByRole('button')).toHaveCount(0);
	await expect(page.locator('#deck')).toBeHidden();
});

test.describe('the bar after adding', () => {
	const ADD_ALL = 'Pridėti į pratybas';

	test('Mokytis leads to the setup of the current deck, by its id', async ({ page, baseURL }) => {
		await openWith(page, oneDeck([]));
		await expect(bar(page)).toBeHidden();
		await act(page, ADD_ALL);
		const study = bar(page).getByRole('link', { name: 'Mokytis' });
		expect(await study.evaluate((a) => (a as HTMLAnchorElement).href)).toBe(new URL('/practice/#/decks/a1', baseURL).href);
	});

	test('forms already in the deck are said in the bar, which still links to the deck', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, ADD_ALL);
		await page.reload();
		await act(page, ADD_ALL);
		await expect(bar(page).getByRole('status')).toHaveText('Visos šios formos jau yra kaladėje „Gatvė ir kt.“');
		await expect(bar(page).getByRole('link', { name: 'Mokytis' })).toBeVisible();
	});

	test('Uždaryti hides the bar, and the next add shows it again with the new outcome', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, ADD_ALL);
		await bar(page).getByRole('button', { name: 'Uždaryti' }).click();
		await expect(bar(page)).toBeHidden();
		await expect(menuButton(page)).toBeFocused();
		await act(page, ADD_ALL);
		await expect(bar(page).getByRole('status')).toHaveText('Visos šios formos jau yra kaladėje „Gatvė ir kt.“');
	});

	test('Escape in the bar hides it', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, ADD_ALL);
		await bar(page).getByRole('link', { name: 'Mokytis' }).focus();
		await page.keyboard.press('Escape');
		await expect(bar(page)).toBeHidden();
		await expect(menuButton(page)).toBeFocused();
	});

	test('a failed save is said above the tables, with no bar', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await page.evaluate((key) => {
			const setItem = Storage.prototype.setItem;
			Storage.prototype.setItem = function (name: string, value: string) {
				if (name === key) throw new DOMException('full', 'QuotaExceededError');
				return setItem.call(this, name, value);
			};
		}, KEY);
		await act(page, ADD_ALL);
		await expect(page.locator('.deck-message')).toHaveText('Kaladės išsaugoti nepavyko.');
		await expect(bar(page)).toBeHidden();
	});

	test('another entry page shows no bar', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, ADD_ALL);
		await expect(bar(page)).toBeVisible();
		await page.goto('adjective/aiskus.html');
		await expect(menuButton(page)).toBeVisible();
		await expect(bar(page)).toBeHidden();
	});

	test('going back to the page through the history shows no bar', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, ADD_ALL);
		await page.goto('adjective/aiskus.html');
		await page.goBack();
		await expect(menuButton(page)).toBeVisible();
		await expect(bar(page)).toBeHidden();
	});

	test('deleting the deck in another tab hides the bar', async ({ page, context }) => {
		await openWith(page, oneDeck([]));
		await act(page, ADD_ALL);
		await expect(bar(page)).toBeVisible();
		const other = await context.newPage();
		await other.goto(GATVE);
		await other.evaluate((key) => localStorage.setItem(key, JSON.stringify({ version: 2, current: null, decks: [] })), KEY);
		await expect(bar(page)).toBeHidden();
		await other.close();
	});

	test('at 360 × 640 px the last line of the page is visible above the bar', async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 640 });
		await openWith(page, oneDeck([]));
		await act(page, ADD_ALL);
		await expect(bar(page).getByRole('status')).not.toBeEmpty();
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		const last = await page.locator('.site-footer').evaluate((footer) => footer.getBoundingClientRect().bottom);
		const barTop = await bar(page).evaluate((element) => element.getBoundingClientRect().top);
		expect(last).toBeLessThanOrEqual(barTop);
	});

	test('by keyboard the focus is on the menu’s button after the add, and Tab reaches Mokytis and Uždaryti in full view', async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 640 });
		await openWith(page, oneDeck([]));
		await menuButton(page).focus();
		await page.keyboard.press('Enter');
		// The switch of the stress marks and the ways of answering, one Tab stop for the group, come first.
		for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
		await expect(page.getByRole('button', { name: ADD_ALL })).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(bar(page).getByRole('status')).toHaveText('Pridėta 14 kortelių į kaladę „Gatvė ir kt.“');
		await expect(menuButton(page)).toBeFocused();
		for (const target of [bar(page).getByRole('link', { name: 'Mokytis' }), bar(page).getByRole('button', { name: 'Uždaryti' })]) {
			await page.keyboard.press('Tab');
			await expect(target).toBeFocused();
			const box = (await target.boundingBox())!;
			expect(box.y).toBeGreaterThanOrEqual(0);
			expect(box.y + box.height).toBeLessThanOrEqual(640);
		}
	});

	for (const scheme of ['light', 'dark'] as const) {
		test(`the bar has no WCAG 2.2 AA violations axe can find in the ${scheme} scheme`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await openWith(page, oneDeck([]));
			await act(page, ADD_ALL);
			await expect(bar(page).getByRole('status')).not.toBeEmpty();
			const violations = (await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
			expect(violations).toEqual([]);
		});
	}
});

test.describe('phrase cards on a noun page', () => {
	type PhraseCard = WordFormParams & { key: string };
	const phraseCardsOf = async (page: Page): Promise<PhraseCard[]> => (await stored(page)).decks[0].cards.map(({ key, params }) => ({ key, ...params }));
	const form = (page: Page) => page.getByRole('group', { name: 'Pridėti junginį' });
	const field = (page: Page, name: string) => form(page).getByRole('combobox', { name, exact: true });
	const FIRST = 'Būdvardis arba dalyvis';
	const SECOND = 'Antras būdvardis arba dalyvis';
	const THIRD = 'Trečias būdvardis arba dalyvis';

	async function addPhrase(page: Page, pronoun: string, word: string): Promise<void> {
		await act(page, 'Pridėti junginį');
		await form(page).getByRole('radio', { name: pronoun }).check();
		await field(page, FIRST).fill(word);
		await form(page).getByRole('button', { name: 'Pridėti junginius' }).click();
	}

	/** Opens the form and fills one field per word, adding the fields it needs. */
	async function fillWords(page: Page, pronoun: string, words: string[]): Promise<void> {
		await act(page, 'Pridėti junginį');
		await form(page).getByRole('radio', { name: pronoun }).check();
		for (let i = 1; i < words.length; i++) await form(page).getByRole('button', { name: 'Pridėti žodį' }).click();
		for (const [i, name] of [FIRST, SECOND, THIRD].slice(0, words.length).entries()) await field(page, name).fill(words[i]);
	}

	test('tàs and naujas give 12 phrase cards, one for each case but the vocative in both numbers', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await addPhrase(page, 'tàs', 'naujas');
		await expect(bar(page).getByRole('status')).toHaveText('Pridėta 12 kortelių į kaladę „Gatvė ir kt.“');
		const cards = await phraseCardsOf(page);
		expect(cards).toHaveLength(12);
		expect(cards.some((card) => card.cell.endsWith('vocative'))).toBe(false);
		expect(cards.find((card) => card.cell === 'declension.plural.genitive')).toMatchObject({
			key: 'noun/gatve#declension.plural.genitive+pronoun/tas+adjective/naujas',
			baseForm: 'tà naujà gãtvė',
			forms: ['tų̃ naujų̃ gãtvių'],
			gender: 'feminine',
			parts: [
				{ entry: 'pronoun/tas', forms: ['tų̃'] },
				{ entry: 'adjective/naujas', forms: ['naujų̃'] },
				{ entry: 'noun/gatve', forms: ['gãtvių'] }
			]
		});
		await expect(form(page)).toBeHidden();
		await expect(menuButton(page)).toBeFocused();
	});

	test('an adjective alone gives 14 phrase cards, the vocative among them', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await addPhrase(page, 'Be įvardžio', 'naujas');
		await expect(bar(page).getByRole('status')).toHaveText('Pridėta 14 kortelių į kaladę „Gatvė ir kt.“');
		const cards = await phraseCardsOf(page);
		expect(cards).toHaveLength(14);
		expect(cards.find((card) => card.cell === 'declension.singular.vocative')?.forms).toEqual(['naujà gãtve']);
	});

	test('the field suggests the adjectives and participles of the website', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pridėti junginį');
		await expect(page.locator('#deck-phrase-words option[value="naũjas"]')).toHaveCount(1);
		await expect(page.locator('#deck-phrase-words option[value="nãmas"]')).toHaveCount(0);
	});

	test('with its version in the script’s address, the field still takes its suggestions from the website’s search index', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await expect(page.locator('script[type="module"][src^="../decks.js?v="]')).toHaveCount(1);
		const index = page.waitForRequest((request) => request.url().endsWith('/paieska.json'));
		await act(page, 'Pridėti junginį');
		expect(new URL((await index).url()).pathname).toBe('/zodynas/paieska.json');
		await expect(page.locator('#deck-phrase-words option[value="naũjas"]')).toHaveCount(1);
	});

	test('nothing chosen is said next to the field, and nothing is added', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await addPhrase(page, 'Be įvardžio', '');
		await expect(form(page).getByRole('status')).toHaveText('Pasirinkite įvardį arba įrašykite būdvardį ar dalyvį.');
		await expect(field(page, FIRST)).toBeFocused();
		expect(await phraseCardsOf(page)).toHaveLength(0);
	});

	test('a word that is no adjective or participle of the website is said to be unknown', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await addPhrase(page, 'tàs', 'naujs');
		await expect(form(page).getByRole('status')).toHaveText('Tokio būdvardžio ar dalyvio žodyne nėra.');
		expect(await phraseCardsOf(page)).toHaveLength(0);
	});

	test('words that cannot be loaded are said above the tables, and nothing is added', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await page.route('**/pronoun/tas.html', (route) => route.abort());
		await addPhrase(page, 'tàs', '');
		await expect(page.locator('.deck > .deck-message')).toHaveText('Žodžių įkelti nepavyko.');
		expect(await phraseCardsOf(page)).toHaveLength(0);
	});

	test('Pridėti žodį adds a second and a third field and is hidden with three', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pridėti junginį');
		const addWord = form(page).getByRole('button', { name: 'Pridėti žodį' });
		await addWord.click();
		await expect(field(page, SECOND)).toBeFocused();
		await addWord.click();
		await expect(field(page, THIRD)).toBeFocused();
		await expect(addWord).toBeHidden();
		await expect(form(page).getByRole('combobox')).toHaveCount(3);
	});

	test('removing the second of three fields moves the third up and the focus to the first', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await fillWords(page, 'Be įvardžio', ['naujas', 'platus', 'senas']);
		await form(page).getByRole('button', { name: `Pašalinti: ${SECOND}` }).click();
		await expect(form(page).getByRole('combobox')).toHaveCount(2);
		await expect(field(page, SECOND)).toHaveValue('senas');
		await expect(field(page, FIRST)).toBeFocused();
		await expect(form(page).getByRole('button', { name: 'Pridėti žodį' })).toBeVisible();
		await expect(form(page).getByRole('button', { name: `Pašalinti: ${THIRD}` })).toHaveCount(0);
	});

	test('two adjectives give 14 phrase cards, the words in field order', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await fillWords(page, 'Be įvardžio', ['naujas', 'platus']);
		await form(page).getByRole('button', { name: 'Pridėti junginius' }).click();
		await expect(bar(page).getByRole('status')).toHaveText('Pridėta 14 kortelių į kaladę „Gatvė ir kt.“');
		const cards = await phraseCardsOf(page);
		expect(cards).toHaveLength(14);
		expect(cards.find((card) => card.cell === 'declension.plural.genitive')).toMatchObject({
			key: 'noun/gatve#declension.plural.genitive+adjective/naujas+adjective/platus',
			baseForm: 'naujà platì gãtvė',
			forms: ['naujų̃ plačių̃ gãtvių']
		});
	});

	test('an empty added field is left out of the phrase', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await fillWords(page, 'tàs', ['naujas', '']);
		await form(page).getByRole('button', { name: 'Pridėti junginius' }).click();
		await expect(bar(page).getByRole('status')).toHaveText('Pridėta 12 kortelių į kaladę „Gatvė ir kt.“');
		expect((await phraseCardsOf(page)).find((card) => card.cell === 'declension.plural.genitive')?.key).toBe('noun/gatve#declension.plural.genitive+pronoun/tas+adjective/naujas');
	});

	test('a word typed twice is refused on the later field, and nothing is added', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await fillWords(page, 'Be įvardžio', ['naujas', 'naũjas']);
		await form(page).getByRole('button', { name: 'Pridėti junginius' }).click();
		await expect(form(page).getByRole('status')).toHaveText('Šis žodis jau įrašytas.');
		await expect(field(page, SECOND)).toBeFocused();
		expect(await phraseCardsOf(page)).toHaveLength(0);
	});

	test('Tab reaches each field, its Pašalinti button and then the form buttons', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await act(page, 'Pridėti junginį');
		await form(page).getByRole('button', { name: 'Pridėti žodį' }).focus();
		await page.keyboard.press('Enter');
		await expect(field(page, SECOND)).toBeFocused();
		await field(page, FIRST).focus();
		for (const target of [
			field(page, SECOND),
			form(page).getByRole('button', { name: `Pašalinti: ${SECOND}` }),
			form(page).getByRole('button', { name: 'Pridėti žodį' }),
			form(page).getByRole('button', { name: 'Pridėti junginius' }),
			form(page).getByRole('button', { name: 'Atšaukti' })
		]) {
			await page.keyboard.press('Tab');
			await expect(target).toBeFocused();
		}
	});

	test('a verb page has no phrase button', async ({ page }) => {
		await page.goto('verb/vaziuoti.html');
		await openMenu(page);
		await expect(page.getByRole('button', { name: 'Pridėti į pratybas' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Pridėti junginį' })).toHaveCount(0);
	});

	test('by keyboard the focus goes to the pronoun choice, and Tab reaches every control of the form', async ({ page }) => {
		await openWith(page, oneDeck([]));
		await openMenu(page);
		await page.getByRole('button', { name: 'Pridėti junginį' }).focus();
		await page.keyboard.press('Enter');
		await expect(form(page).getByRole('radio', { name: 'Be įvardžio' })).toBeFocused();
		for (const target of [
			field(page, FIRST),
			form(page).getByRole('button', { name: 'Pridėti žodį' }),
			form(page).getByRole('button', { name: 'Pridėti junginius' }),
			form(page).getByRole('button', { name: 'Atšaukti' })
		]) {
			await page.keyboard.press('Tab');
			await expect(target).toBeFocused();
		}
		await page.keyboard.press('Enter');
		await expect(form(page)).toBeHidden();
		await expect(menuButton(page)).toBeFocused();
	});

	for (const scheme of ['light', 'dark'] as const) {
		test(`the open form has no WCAG 2.2 AA violations axe can find in the ${scheme} scheme`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await openWith(page, oneDeck([]));
			await fillWords(page, 'Be įvardžio', ['', '', '']);
			await form(page).getByRole('button', { name: 'Pridėti junginius' }).click();
			await expect(form(page).getByRole('status')).not.toBeEmpty();
			// axe's target-size rule counts the sticky menu bar as a crowding neighbour of any link scrolled under it, so the page is judged from its top.
			await page.evaluate(() => window.scrollTo(0, 0));
			const violations = (await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
			expect(violations).toEqual([]);
		});
	}
});
