import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import type { StoredCard } from '../../shared/decks/cards';
import { choiceCard, lettersCard, stressCard, typedCard, type WordFormParams } from '../../shared/decks/word-form';

// The deck page's word editing, over the built dictionary's search index and the entry pages of šìs,
// tàs, naũjas, brangùs, báltas and platùs.

const KEY = 'practice-decks';
const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

type Card = StoredCard & { params: WordFormParams };

const LABELS: Record<string, string> = {
	'plural.genitive': 'Linksniavimas: Kilmininkas, Daugiskaita',
	'plural.accusative': 'Linksniavimas: Galininkas, Daugiskaita',
	'singular.vocative': 'Linksniavimas: Šauksmininkas, Vienaskaita'
};
const NOUN: Record<string, string> = { 'plural.genitive': 'gãtvių', 'plural.accusative': 'gatvès', 'singular.vocative': 'gãtve' };
/** Each word's nominative singular feminine and its forms in the cells above, as the entry pages give them. */
const WORDS: Record<string, { shown: string; forms: Record<string, string> }> = {
	'pronoun/sis': { shown: 'šì', forms: { 'plural.genitive': 'šių̃', 'plural.accusative': 'šiàs' } },
	'pronoun/tas': { shown: 'tà', forms: { 'plural.genitive': 'tų̃', 'plural.accusative': 'tàs' } },
	'adjective/naujas': { shown: 'naujà', forms: { 'plural.genitive': 'naujų̃', 'plural.accusative': 'naujàs', 'singular.vocative': 'naujà' } },
	'adjective/brangus': { shown: 'brangì', forms: { 'plural.genitive': 'brangių̃', 'plural.accusative': 'brangiàs' } },
	'adjective/baltas': { shown: 'baltà', forms: { 'plural.genitive': 'baltų̃', 'plural.accusative': 'báltas' } },
	'adjective/platus': { shown: 'platì', forms: { 'plural.genitive': 'plačių̃', 'plural.accusative': 'plačiàs' } }
};

/** The card of gãtvė's cell with these words, as the website's phrase form builds it. */
function gatve(cell: string, words: string[] = [], results: boolean[] = []): Card {
	const form: WordFormParams = {
		entry: 'noun/gatve',
		cell: `declension.${cell}`,
		baseForm: [...words.map((w) => WORDS[w].shown), 'gãtvė'].join(' '),
		label: LABELS[cell],
		forms: [[...words.map((w) => WORDS[w].forms[cell]), NOUN[cell]].join(' ')],
		gender: 'feminine'
	};
	if (words.length) form.parts = [...words.map((w) => ({ entry: w, forms: [WORDS[w].forms[cell]] })), { entry: 'noun/gatve', forms: [NOUN[cell]] }];
	return { ...typedCard(form), addedAt: '2026-12-01', results: results.map((right) => ({ right, revealed: 0 })) };
}

const VAZIUOJA: Card = {
	...typedCard({ entry: 'verb/vaziuoti', cell: 'conjugation.present.3', baseForm: 'važiúoti', label: 'Asmenavimas: jis / ji, Esamasis', forms: ['važiúoja'] }),
	addedAt: '2026-12-01',
	results: []
};

async function openDeck(page: Page, cards: unknown[]): Promise<void> {
	await page.goto('#/decks');
	await page.evaluate(([key, value]) => {
		localStorage.clear();
		localStorage.setItem(key, value);
	}, [KEY, JSON.stringify({ version: 2, current: 'g1', decks: [{ id: 'g1', name: 'Gatvė', updatedAt: '2026-12-01', cards }] })] as const);
	await page.goto('#/decks/g1');
	await page.reload();
}

const storedCards = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).decks[0].cards, KEY) as Promise<Card[]>;
const answers = (page: Page) => page.locator('td.forms');
/** The block asking to confirm what joining drops, beside the session block's groups of radio buttons. */
const joining = (page: Page) => page.getByRole('group').filter({ has: page.getByRole('button', { name: 'Sujungti' }) });
const together = (page: Page) => page.getByRole('checkbox', { name: 'Keisti visas korteles kartu' });

/** Chooses `word`: a pronoun from the list `Įvardis`, an adjective from the suggestions of `typed` in the field `Būdvardis ar dalyvis` (in `scope` when given). */
async function choose(page: Page, name: 'Įvardis' | 'Būdvardis ar dalyvis', typed: string, word: string, scope = page.locator('body')): Promise<void> {
	if (name === 'Įvardis') return void (await scope.getByRole('combobox', { name }).selectOption({ label: word }));
	await scope.getByRole('button', { name }).click();
	await page.getByRole('combobox', { name }).fill(typed);
	await page.getByRole('listbox').getByRole('option', { name: new RegExp(`^${word} `) }).click();
}

test.describe('words of all the noun cards at once', () => {
	test('adding a pronoun to all cards shows šì in the heading and rebuilds both cards', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive'), gatve('plural.accusative')]);
		await expect(together(page)).toBeChecked();
		await choose(page, 'Įvardis', 'sis', 'šìs');
		await expect(answers(page)).toHaveText(['šių̃ gãtvių', 'šiàs gatvès']);
		await expect(page.locator('.word-line .word-chip')).toHaveText(['šì']);
		await expect(page.getByRole('button', { name: 'Pašalinti žodį: šì' })).toBeFocused();
		await expect(page.getByRole('combobox', { name: 'Įvardis' })).toHaveCount(0);
		expect((await storedCards(page)).map((c) => c.key)).toEqual(['noun/gatve#declension.plural.genitive+pronoun/sis', 'noun/gatve#declension.plural.accusative+pronoun/sis']);
	});

	test('removing naujà from the heading removes it from every card, fetching nothing', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive', ['pronoun/sis', 'adjective/naujas']), gatve('plural.accusative', ['pronoun/sis', 'adjective/naujas'])]);
		const requests: string[] = [];
		page.on('request', (request) => requests.push(request.url()));
		await page.getByRole('button', { name: 'Pašalinti žodį: naujà' }).click();
		await expect(answers(page)).toHaveText(['šių̃ gãtvių', 'šiàs gatvès']);
		expect(requests).toEqual([]);
	});

	test('a rebuilt card starts its marks anew and keeps its place and addedAt', async ({ page }) => {
		await openDeck(page, [gatve('plural.accusative'), gatve('plural.genitive', ['pronoun/sis', 'adjective/naujas'], [true, true, true])]);
		await expect(together(page)).not.toBeChecked();
		const row = page.getByRole('row').filter({ hasText: 'šių̃ naujų̃ gãtvių' });
		await expect(row).toContainText('šiandien');
		await row.getByRole('button', { name: 'Pašalinti žodį: naujà' }).click();
		await expect(answers(page)).toHaveText(['gatvès', 'šių̃ gãtvių']);
		const cards = await storedCards(page);
		expect(cards[1]).toMatchObject({ key: 'noun/gatve#declension.plural.genitive+pronoun/sis', results: [], addedAt: '2026-12-01' });
		await expect(page.locator('td :is(.mark, .due)')).toHaveCount(0);
	});

	test('a group not of a noun shows no checkbox and no word buttons', async ({ page }) => {
		await openDeck(page, [VAZIUOJA]);
		await expect(together(page)).toHaveCount(0);
		await expect(page.getByRole('combobox', { name: 'Įvardis' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Būdvardis ar dalyvis' })).toHaveCount(0);
	});
});

test.describe('words of one card', () => {
	test('unchecked, one card takes its own pronoun and the box stays unchecked', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive', ['pronoun/sis']), gatve('plural.accusative', ['pronoun/sis'])]);
		await together(page).uncheck();
		await expect(page.getByRole('columnheader', { name: 'Žodžiai' })).toBeVisible();
		const row = page.getByRole('row').filter({ hasText: 'šiàs gatvès' });
		await row.getByRole('button', { name: 'Pašalinti žodį: šì' }).click();
		const rebuilt = page.getByRole('row').filter({ hasText: /^Linksniavimas: Galininkas/ });
		await choose(page, 'Įvardis', 'tas', 'tàs', rebuilt);
		await expect(answers(page)).toHaveText(['šių̃ gãtvių', 'tàs gatvès']);
		await expect(together(page)).not.toBeChecked();
	});

	test('unchecking and checking again changes nothing and asks nothing', async ({ page }) => {
		const cards = [gatve('plural.genitive', ['pronoun/sis']), gatve('plural.accusative', ['pronoun/sis'])];
		await openDeck(page, cards);
		await together(page).uncheck();
		await together(page).check();
		await expect(page.getByRole('button', { name: 'Sujungti' })).toHaveCount(0);
		expect(await storedCards(page)).toEqual(cards);
	});

	test('a card whose new key the deck holds is refused with Tokia kortelė kaladėje jau yra.', async ({ page }) => {
		const cards = [gatve('plural.genitive'), gatve('plural.genitive', ['pronoun/tas'])];
		await openDeck(page, cards);
		await expect(together(page)).not.toBeChecked();
		await choose(page, 'Įvardis', 'tas', 'tàs', page.getByRole('row').nth(1));
		await expect(page.locator('#message')).toHaveText('Tokia kortelė kaladėje jau yra.');
		expect(await storedCards(page)).toEqual(cards);
	});
});

test.describe('a vocative card', () => {
	test('takes no pronoun, shows – read as Šauksmininkas be įvardžio, and keeps the box checked', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive'), gatve('singular.vocative')]);
		await choose(page, 'Įvardis', 'tas', 'tàs');
		await choose(page, 'Būdvardis ar dalyvis', 'nauj', 'naũjas');
		await expect(answers(page)).toHaveText(['tų̃ naujų̃ gãtvių', 'naujà gãtve']);
		await expect(together(page)).toBeChecked();
		const vocative = page.getByRole('row').filter({ hasText: 'naujà gãtve' });
		await expect(vocative.locator('.no-pronoun')).toHaveText('–Šauksmininkas be įvardžio');
		await expect(vocative.locator('.no-pronoun [aria-hidden="true"]')).toHaveText('–');
		expect((await storedCards(page)).map((c) => c.key)).toEqual(['noun/gatve#declension.plural.genitive+pronoun/tas+adjective/naujas', 'noun/gatve#declension.singular.vocative+adjective/naujas']);
	});

	test('a write session takes naujà gãtve as the answer and asks for no pronoun', async ({ page }) => {
		await openDeck(page, [gatve('singular.vocative', ['adjective/naujas'])]);
		await page.getByRole('button', { name: /^Pradėti/ }).click();
		await page.getByRole('textbox', { name: 'Įrašykite formą' }).fill('nauja gatve');
		await page.getByRole('button', { name: 'Tikrinti' }).click();
		await expect(page.getByText('Teisingai!')).toBeVisible();
	});
});

test.describe('joining the cards words', () => {
	test('different pronouns: the page names tà as dropped, and Sujungti joins under the first card pronoun', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive', ['pronoun/sis', 'adjective/brangus']), gatve('plural.accusative', ['pronoun/tas', 'adjective/baltas'])]);
		await expect(together(page)).not.toBeChecked();
		await together(page).click();
		await expect(joining(page)).toContainText('Bus pašalinti žodžiai: tà (1 kortelė).');
		await expect(page.getByRole('button', { name: 'Sujungti' })).toBeFocused();
		await page.getByRole('button', { name: 'Sujungti' }).click();
		await expect(answers(page)).toHaveText(['šių̃ brangių̃ baltų̃ gãtvių', 'šiàs brangiàs báltas gatvès']);
		await expect(together(page)).toBeChecked();
	});

	test('Atšaukti leaves the box unchecked, the cards as they were and the focus on the box', async ({ page }) => {
		const cards = [gatve('plural.genitive', ['pronoun/sis']), gatve('plural.accusative', ['pronoun/tas'])];
		await openDeck(page, cards);
		await together(page).click();
		await expect(page.getByRole('button', { name: 'Atšaukti' }).locator('svg.icon[aria-hidden="true"]')).toHaveCount(1);
		await page.getByRole('button', { name: 'Atšaukti' }).click();
		await expect(together(page)).not.toBeChecked();
		await expect(together(page)).toBeFocused();
		expect(await storedCards(page)).toEqual(cards);
	});

	test('words only added: the page asks nothing', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive', ['adjective/naujas']), gatve('plural.accusative')]);
		await together(page).check();
		await expect(answers(page)).toHaveText(['naujų̃ gãtvių', 'naujàs gatvès']);
		await expect(page.getByRole('button', { name: 'Sujungti' })).toHaveCount(0);
		await expect(together(page)).toBeChecked();
	});

	test('of 4 adjectives the first 3 stay and baltà is named as dropped', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive', ['adjective/naujas', 'adjective/platus']), gatve('plural.accusative', ['adjective/brangus', 'adjective/baltas'])]);
		await together(page).click();
		await expect(joining(page)).toContainText('Bus pašalinti žodžiai: baltà (1 kortelė).');
		await page.getByRole('button', { name: 'Sujungti' }).click();
		await expect(answers(page)).toHaveText(['naujų̃ plačių̃ brangių̃ gãtvių', 'naujàs plačiàs brangiàs gatvès']);
	});

	test('gãtvių and tų̃ gãtvių become one card, tų̃ gãtvių, at the place of gãtvių', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive'), gatve('plural.accusative', ['pronoun/tas']), gatve('plural.genitive', ['pronoun/tas'])]);
		await together(page).click();
		await expect(joining(page)).toContainText('Sutampančios kortelės bus pašalintos: 1.');
		await page.getByRole('button', { name: 'Sujungti' }).click();
		await expect(answers(page)).toHaveText(['tų̃ gãtvių', 'tàs gatvès']);
	});
});

test.describe('searching for a word', () => {
	test('the adjective field suggests namìnis for nam and not the noun nãmas', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive')]);
		await page.getByRole('button', { name: 'Būdvardis ar dalyvis' }).click();
		await page.getByRole('combobox', { name: 'Būdvardis ar dalyvis' }).fill('nam');
		await expect(page.getByRole('listbox').getByRole('option')).toHaveText(['namìnis būdvardis']);
		await expect(page.locator('.search-status')).toHaveText('1 pasiūlymas');
	});

	test('the list Įvardis offers the six pronouns that agree with a noun, and fetches nothing', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive')]);
		const requests: string[] = [];
		page.on('request', (request) => requests.push(request.url()));
		await expect(page.getByRole('combobox', { name: 'Įvardis' }).locator('option')).toHaveText(['Įvardis', 'jìs', 'kìtas', 'kurìs', 'pàts', 'šìs', 'tàs']);
		expect(requests).toEqual([]);
	});

	test('qqq finds nothing: Nieko nerasta shows under the field without moving it or the heading', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive')]);
		await page.getByRole('button', { name: 'Būdvardis ar dalyvis' }).click();
		const field = page.getByRole('combobox', { name: 'Būdvardis ar dalyvis' });
		const heading = page.getByRole('heading', { name: 'gãtvė' });
		const before = [await field.boundingBox(), await heading.boundingBox()];
		await field.fill('qqq');
		await expect(page.locator('.search-status')).toHaveText('Nieko nerasta');
		await expect(page.locator('.search-status')).toBeVisible();
		await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(0);
		expect([await field.boundingBox(), await heading.boundingBox()]).toEqual(before);
	});

	test('the arrow down and Enter add the first suggestion and close the field', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive')]);
		await page.getByRole('button', { name: 'Būdvardis ar dalyvis' }).click();
		const field = page.getByRole('combobox', { name: 'Būdvardis ar dalyvis' });
		await field.fill('nauj');
		await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(1);
		await field.press('ArrowDown');
		await expect(field).toHaveAttribute('aria-activedescendant', /option-0$/);
		await expect(page.getByRole('listbox').getByRole('option', { name: /^naũjas/ })).toHaveAttribute('aria-selected', 'true');
		await field.press('Enter');
		await expect(field).toHaveCount(0);
		await expect(answers(page)).toHaveText(['naujų̃ gãtvių']);
	});

	test('the cross closes the field, adds nothing and returns the focus to Būdvardis ar dalyvis', async ({ page }) => {
		const cards = [gatve('plural.genitive')];
		await openDeck(page, cards);
		await page.getByRole('button', { name: 'Būdvardis ar dalyvis' }).click();
		await page.getByRole('combobox', { name: 'Būdvardis ar dalyvis' }).fill('nam');
		await page.getByRole('button', { name: 'Uždaryti paiešką' }).click();
		await expect(page.getByRole('combobox', { name: 'Būdvardis ar dalyvis' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Būdvardis ar dalyvis' })).toBeFocused();
		expect(await storedCards(page)).toEqual(cards);
	});

	test('the empty field shows the whole of Būdvardis ar dalyvis and, inside its frame, the cross', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive')]);
		await page.getByRole('button', { name: 'Būdvardis ar dalyvis' }).click();
		const field = page.getByRole('combobox', { name: 'Būdvardis ar dalyvis' });
		await expect(field).toHaveAttribute('placeholder', 'Būdvardis ar dalyvis');
		const room = await field.evaluate((el: HTMLInputElement) => {
			const { fontFamily, fontSize, paddingLeft, paddingRight } = getComputedStyle(el);
			const text = document.body.appendChild(document.createElement('span'));
			Object.assign(text.style, { position: 'absolute', whiteSpace: 'nowrap', fontFamily, fontSize });
			text.textContent = el.placeholder;
			const width = text.getBoundingClientRect().width;
			text.remove();
			return el.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight) - width;
		});
		expect(room).toBeGreaterThanOrEqual(0);
		const cross = (await page.getByRole('button', { name: 'Uždaryti paiešką' }).boundingBox())!;
		const frame = (await page.locator('.search-field').boundingBox())!;
		expect(cross.x).toBeGreaterThan(frame.x);
		expect(cross.x + cross.width).toBeLessThanOrEqual(frame.x + frame.width);
		expect(cross.y).toBeGreaterThanOrEqual(frame.y);
		expect(cross.y + cross.height).toBeLessThanOrEqual(frame.y + frame.height);
	});

	test('Escape closes the field, adds nothing and returns the focus to Būdvardis ar dalyvis', async ({ page }) => {
		const cards = [gatve('plural.genitive')];
		await openDeck(page, cards);
		await page.getByRole('button', { name: 'Būdvardis ar dalyvis' }).click();
		await page.getByRole('combobox', { name: 'Būdvardis ar dalyvis' }).press('Escape');
		await expect(page.getByRole('combobox', { name: 'Būdvardis ar dalyvis' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Būdvardis ar dalyvis' })).toBeFocused();
		expect(await storedCards(page)).toEqual(cards);
	});
});

test.describe('words loaded from the dictionary', () => {
	test('nothing is fetched before a search opens; then one index request and one per chosen word, all under ../zodynas/', async ({ page }) => {
		const requests: string[] = [];
		page.on('request', (request) => requests.push(new URL(request.url()).pathname));
		await openDeck(page, [gatve('plural.genitive'), gatve('plural.accusative')]);
		requests.length = 0;
		await page.waitForTimeout(200);
		expect(requests).toEqual([]);
		await choose(page, 'Įvardis', 'sis', 'šìs');
		await expect(answers(page)).toHaveText(['šių̃ gãtvių', 'šiàs gatvès']);
		await choose(page, 'Būdvardis ar dalyvis', 'nauj', 'naũjas');
		await expect(answers(page)).toHaveText(['šių̃ naujų̃ gãtvių', 'šiàs naujàs gatvès']);
		expect(requests.sort()).toEqual(['/zodynas/adjective/naujas.html', '/zodynas/paieska.json', '/zodynas/pronoun/sis.html']);
	});

	test('the panel Pridėti kortelių and the words of a card share the index and the page of naũjas', async ({ page }) => {
		const requests: string[] = [];
		page.on('request', (request) => requests.push(new URL(request.url()).pathname));
		await openDeck(page, [gatve('plural.genitive')]);
		requests.length = 0;
		await page.getByRole('button', { name: 'Pridėti kortelių' }).click();
		await page.getByRole('combobox', { name: 'Ieškoti žodžio' }).fill('nauj');
		await page.getByRole('option', { name: /^naũjas / }).click();
		await page.getByRole('checkbox', { name: 'naũjas (Linksniavimas: Vardininkas, vyr. vns.)', exact: true }).check();
		await page.getByRole('button', { name: 'Pridėti pasirinktas' }).click();
		await expect(answers(page)).toHaveText(['gãtvių', 'naũjas']);
		await choose(page, 'Būdvardis ar dalyvis', 'nauj', 'naũjas');
		await expect(answers(page)).toHaveText(['naujų̃ gãtvių', 'naũjas']);
		expect(requests.sort()).toEqual(['/zodynas/adjective/naujas.html', '/zodynas/paieska.json']);
	});

	test('the page of a deck without cards fetches nothing of the dictionary until the field gets the focus', async ({ page }) => {
		const requests: string[] = [];
		page.on('request', (request) => requests.push(new URL(request.url()).pathname));
		await openDeck(page, []);
		const field = page.getByRole('combobox', { name: 'Ieškoti žodžio' });
		await expect(field).toBeVisible();
		await page.waitForTimeout(200);
		expect(requests.filter((path) => path.startsWith('/zodynas/'))).toEqual([]);
		await field.focus();
		await expect.poll(() => requests.filter((path) => path.startsWith('/zodynas/'))).toEqual(['/zodynas/paieska.json']);
	});

	test('a failed entry page says Žodžio formų įkelti nepavyko. and changes no card', async ({ page }) => {
		const cards = [gatve('plural.genitive')];
		await openDeck(page, cards);
		await page.route('**/zodynas/adjective/naujas.html', (route) => route.fulfill({ status: 500, body: '' }));
		await choose(page, 'Būdvardis ar dalyvis', 'nauj', 'naũjas');
		await expect(page.locator('#message')).toHaveText('Žodžio formų įkelti nepavyko.');
		expect(await storedCards(page)).toEqual(cards);
	});

	test('a failed index says Paieška šiuo metu neveikia.', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive')]);
		await page.route('**/zodynas/paieska.json', (route) => route.fulfill({ status: 500, body: '' }));
		await page.getByRole('button', { name: 'Būdvardis ar dalyvis' }).click();
		await expect(page.locator('.search-status')).toHaveText('Paieška šiuo metu neveikia.');
	});
});

for (const scheme of ['light', 'dark'] as const) {
	test(`in the ${scheme} scheme, axe finds no WCAG 2.2 AA violation with a search open, a join to confirm and a vocative card`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		const violations = async () => {
			// A button half under the menu bar, which stays at the top, would count as too small to press.
			await page.evaluate(() => scrollTo(0, 0));
			return (await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
		};
		await openDeck(page, [gatve('plural.genitive', ['pronoun/tas']), gatve('singular.vocative'), gatve('plural.accusative', ['pronoun/sis'])]);
		await together(page).click();
		await expect(page.getByRole('button', { name: 'Sujungti' })).toBeVisible();
		expect(await violations()).toEqual([]);
		await page.getByRole('button', { name: 'Sujungti' }).click();
		await expect(together(page)).toBeChecked();
		await expect(page.locator('.no-pronoun')).toBeVisible();
		await page.getByRole('button', { name: 'Būdvardis ar dalyvis' }).click();
		await page.getByRole('combobox', { name: 'Būdvardis ar dalyvis' }).fill('balt');
		await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(2);
		expect(await violations()).toEqual([]);
	});
}

for (const width of [320, 360])
	test(`at ${width} CSS pixels every remove button is whole on the screen without scrolling the table, in a table wide with words too`, async ({ page }) => {
		await page.setViewportSize({ width, height: 640 });
		await openDeck(page, [gatve('singular.vocative'), gatve('plural.genitive'), gatve('plural.accusative')]);
		const box = page.getByRole('region', { name: 'Kortelės: gãtvė' });
		const look = async () => {
			const buttons = box.getByRole('button', { name: /^Pašalinti: .*\(/ });
			await expect(buttons).toHaveCount(3);
			const edge = (await box.boundingBox())!;
			for (const remove of await buttons.all()) {
				const button = (await remove.boundingBox())!;
				expect(button.x + button.width).toBeLessThanOrEqual(edge.x + edge.width);
				// Fails when another cell lies over the button.
				await remove.click({ trial: true });
			}
			expect(await box.evaluate((el) => el.scrollLeft)).toBe(0);
		};
		await look();
		await page.getByRole('checkbox', { name: 'Keisti visas korteles kartu' }).uncheck();
		await expect(box.getByRole('button', { name: 'Būdvardis ar dalyvis' })).toHaveCount(3);
		expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(0);
		await look();
	});

test('at a viewport 320 CSS pixels wide, the words and an open search do not make the page scroll sideways', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 568 });
	await openDeck(page, [gatve('plural.genitive', ['pronoun/sis', 'adjective/naujas', 'adjective/brangus']), gatve('plural.accusative', ['pronoun/sis', 'adjective/naujas', 'adjective/brangus'])]);
	await page.getByRole('button', { name: 'Pašalinti žodį: brangì' }).click();
	await page.getByRole('button', { name: 'Būdvardis ar dalyvis' }).click();
	await page.getByRole('combobox', { name: 'Būdvardis ar dalyvis' }).fill('balt');
	await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(2);
	expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test.describe('choice cards beside typed cards', () => {
	const choice = (cell: string): StoredCard => ({ ...choiceCard(gatve(cell).params, ['gãtvėms']), addedAt: '2026-12-01', results: [] });

	test('a pronoun for all the cards changes the typed ones, and the choice card keeps its form and the checkbox its state', async ({ page }) => {
		await openDeck(page, [gatve('plural.genitive'), choice('plural.genitive'), gatve('plural.accusative')]);
		await expect(together(page)).toBeChecked();
		await choose(page, 'Įvardis', 'sis', 'šìs');
		await expect(answers(page)).toHaveText(['šių̃ gãtvių', 'gãtvių', 'šiàs gatvès']);
		await expect(together(page)).toBeChecked();
		await together(page).uncheck();
		await expect(page.locator('tbody tr').nth(1).locator('td').nth(1)).toHaveText('');
		await expect(page.locator('tbody tr').nth(1).getByRole('button')).toHaveCount(1);
	});

	for (const [name, card] of [['a card in boxes', lettersCard], ['a stress card', stressCard]] as const) test(`a pronoun for all the cards leaves ${name} as it is`, async ({ page }) => {
		await openDeck(page, [gatve('plural.accusative'), { ...card(gatve('plural.genitive').params), addedAt: '2026-12-01', results: [] }]);
		await choose(page, 'Įvardis', 'sis', 'šìs');
		await expect(answers(page)).toHaveText(['šiàs gatvès', 'gãtvių']);
	});

	test('a word with choice cards only shows no word controls', async ({ page }) => {
		await openDeck(page, [choice('plural.genitive'), choice('plural.accusative')]);
		await expect(answers(page)).toHaveText(['gãtvių', 'gatvès']);
		await expect(together(page)).toHaveCount(0);
		await expect(page.getByRole('combobox', { name: 'Įvardis' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Būdvardis ar dalyvis' })).toHaveCount(0);
	});
});
