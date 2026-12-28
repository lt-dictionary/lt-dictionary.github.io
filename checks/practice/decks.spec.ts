import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

import { hintOf } from '../../app/exercises/support/hints';
import { FIRST_WORDS, promptText } from '../../app/practice/task';
import { type AnswerResult, type StoredCard } from '../../shared/decks/cards';
import { choiceCard, type Forms, lettersCard, stressCard, typedCard, type WordFormParams } from '../../shared/decks/word-form';

const KEY = 'practice-decks';
const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const CASES: [string, string][] = [
	['nominative', 'Vardininkas'],
	['genitive', 'Kilmininkas'],
	['dative', 'Naudininkas'],
	['accusative', 'Galininkas'],
	['instrumental', 'Įnagininkas'],
	['locative', 'Vietininkas'],
	['vocative', 'Šauksmininkas']
];
const FORMS: Record<string, string[]> = {
	singular: ['gãtvė', 'gãtvės', 'gãtvei', 'gãtvę', 'gatvè', 'gãtvėje', 'gãtve'],
	plural: ['gãtvės', 'gãtvių', 'gãtvėms', 'gatvès', 'gãtvėmis', 'gãtvėse', 'gãtvės']
};

type FormCard = StoredCard & { params: WordFormParams };
type StoredDeck = { id: string; name: string; updatedAt: string; cards: StoredCard[] };
type Stored = { version: number; current: string | null; decks: StoredDeck[] };

const RIGHT: AnswerResult = { right: true, revealed: 0 };
const WRONG: AnswerResult = { right: false, revealed: 0 };
const typed = (form: WordFormParams, results: AnswerResult[] = []): FormCard => ({ ...typedCard(form), addedAt: '2026-12-01', results });

const gatveForm = (number: 'singular' | 'plural', i: number): WordFormParams => ({
	entry: 'noun/gatve',
	cell: `declension.${number}.${CASES[i][0]}`,
	baseForm: 'gãtvė',
	label: `Linksniavimas: ${CASES[i][1]}, ${number === 'singular' ? 'Vienaskaita' : 'Daugiskaita'}`,
	forms: [FORMS[number][i]]
});
const gatve = (number: 'singular' | 'plural', i: number, results: boolean[] = []): FormCard =>
	typed(
		gatveForm(number, i),
		results.map((right) => (right ? RIGHT : WRONG))
	);
const ALL_GATVE = CASES.flatMap((_, i) => [gatve('singular', i), gatve('plural', i)]);
const GEN_PL = gatve('plural', 1);
const ACC_PL = gatve('plural', 3);
const DAT_SG = gatve('singular', 2);
const VAZIUOJA = typed({
	entry: 'verb/vaziuoti',
	cell: 'conjugation.present.3',
	baseForm: 'važiúoti',
	label: 'Asmenavimas: jis / ji, Esamasis',
	forms: ['važiúoja']
});
const ABATIJA = typed({
	entry: 'noun/abatija',
	cell: 'declension.singular.nominative',
	baseForm: 'abatijà',
	label: 'Linksniavimas: Vardininkas, Vienaskaita',
	forms: ['abatijà', 'abãtija']
});
const PHRASE = typed({
	entry: 'noun/gatve',
	cell: 'declension.plural.genitive',
	baseForm: 'tà naujà gãtvė',
	label: 'Linksniavimas: Kilmininkas, Daugiskaita',
	forms: ['tų̃ naujų̃ gãtvių'],
	gender: 'feminine',
	parts: [
		{ entry: 'pronoun/tas', forms: ['tų̃'] },
		{ entry: 'adjective/naujas', forms: ['naujų̃'] },
		{ entry: 'noun/gatve', forms: ['gãtvių'] }
	]
});
/** The card of checks/practice/deck-examples.json with a pronoun and two adjectives. */
const LONG_PHRASE = typed({
	...PHRASE.params,
	baseForm: 'tà naujà platì gãtvė',
	forms: ['tų̃ naujų̃ plačių̃ gãtvių'],
	parts: [
		{ entry: 'pronoun/tas', forms: ['tų̃'] },
		{ entry: 'adjective/naujas', forms: ['naujų̃'] },
		{ entry: 'adjective/platus', forms: ['plačių̃'] },
		{ entry: 'noun/gatve', forms: ['gãtvių'] }
	]
});

const deck = (id: string, name: string, updatedAt: string, cards: StoredCard[]): StoredDeck => ({ id, name, updatedAt, cards });
const state = (current: string, decks: StoredDeck[]): Stored => ({ version: 2, current, decks });
const GATVE_DECK = state('g1', [deck('g1', 'Gatvė ir kt.', '2026-12-01', ALL_GATVE)]);

async function openWith(page: Page, stored: unknown, hash = ''): Promise<void> {
	await page.goto('#/decks');
	await page.evaluate(([key, value]) => {
		localStorage.clear();
		if (value !== null) localStorage.setItem(key, value);
	}, [KEY, stored === null ? null : JSON.stringify(stored)] as const);
	await page.goto(`#/decks${hash && `/${hash.slice(1)}`}`);
	await page.reload();
}

/** Stores the decks, then opens the deck page of `id`. */
async function openDeck(page: Page, decks: unknown, id: string): Promise<void> {
	await openWith(page, decks, `#${id}`);
}

const stored = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), KEY) as Promise<Stored>;
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const deckItem = (page: Page, name: string) => page.locator('article.deck-item').filter({ has: page.getByRole('heading', { name: new RegExp(`^${escapeRegExp(name)}( Dabartinė)?$`) }) });

/** Chooses an action from the menu beside a deck of the list. */
async function deckAction(item: Locator, action: string): Promise<void> {
	await item.getByRole('button', { name: /veiksmai$/ }).click();
	await item.getByRole('button', { name: action, exact: true }).click();
}

const shapes = (icon: string) => (icon.match(/ d="[^"]+"/g) ?? []).join('');
/** What the file of an icon draws. Playwright imports no SVG file. */
const drawn = (name: string) => shapes(readFileSync(resolve(`shared/icons/${name}.svg`), 'utf8'));
const iconOf = async (button: Locator) => shapes(await button.locator('svg.icon[aria-hidden="true"]').innerHTML());

const CSV_COLUMNS = '\ufeffŽodis;Forma;Užuomina;Atsakymas;Kaip atsakyti;Žymė';

/** Starts a session over every card of the deck shown, with the given mode and order. */
async function start(page: Page, options: { mode?: string; order?: string } = {}): Promise<void> {
	if (options.mode) await page.getByRole('radio', { name: options.mode }).check();
	if (options.order) await page.getByRole('radio', { name: options.order }).check();
	await page.getByRole('button', { name: /^Pradėti/ }).click();
}

/** The card's line as text, with `___` where the answer field stands in the hint's blank. */
const prompt = (page: Page) =>
	page.locator('p.exercise').evaluate((line) => {
		const copy = line.cloneNode(true) as HTMLElement;
		for (const field of copy.querySelectorAll('input')) field.replaceWith('___');
		return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
	});
const lineOf = (form: WordFormParams) => `${form.baseForm} — ${promptText({ subject: form.baseForm, segments: hintOf(form, FIRST_WORDS), label: form.label })}`;
const formOf = (text: string) => {
	const card = ALL_GATVE.concat(ABATIJA).filter(({ params }) => text === lineOf(params))[0];
	return { key: card.key, forms: card.params.forms };
};

async function write(page: Page, given: string): Promise<void> {
	await page.getByRole('textbox', { name: 'Įrašykite formą' }).fill(given);
	await page.getByRole('button', { name: 'Tikrinti' }).click();
}

const plain = (text: string) => text.normalize('NFD').replace(/[̀́̃]/g, '').normalize('NFC');

/** Answers every card of a write session right, except `wrongOnce` the first time it comes. */
async function finishWrite(page: Page, wrongOnce: string[] = []): Promise<void> {
	const missed = new Set<string>();
	while (await page.locator('p.exercise').count()) {
		const card = formOf(await prompt(page));
		const wrong = wrongOnce.includes(card.key) && !missed.has(card.key);
		if (wrong) missed.add(card.key);
		await write(page, wrong ? 'x' : plain(card.forms[0]));
		await page.locator('button.next').click();
	}
}

test.describe('the deck list', () => {
	test('lists each deck without its cards and without Mokytis, the current one marked, each name a link to its deck page', async ({ page }) => {
		await openWith(page, state('b2', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL]), deck('b2', 'Veiksmažodžiai', '2026-12-05', [])]));
		await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Veiksmažodžiai Dabartinė', 'Gatvė ir kt.']);
		await expect(deckItem(page, 'Gatvė ir kt.').locator('.meta')).toHaveText('2 kortelės · atnaujinta 2026-12-01');
		await expect(page.getByRole('table')).toHaveCount(0);
		await expect(page.getByRole('button', { name: /^Pašalinti: / })).toHaveCount(0);
		await expect(page.getByRole('link', { name: 'Mokytis' })).toHaveCount(0);
		await page.getByRole('link', { name: 'Gatvė ir kt.' }).click();
		await expect(page).toHaveURL(/\/practice\/#\/decks\/a1$/);
		await expect(page.locator('h1')).toHaveText('Gatvė ir kt.');
		await expect(page.locator('h1')).toBeFocused();
		await expect(page.locator('#intro')).toBeHidden();
		await expect(page).toHaveTitle('Gatvė ir kt. – lt-dictionary');
	});

	test('the menu beside a deck holds its actions, each with an icon hidden from screen readers', async ({ page }) => {
		await openWith(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-05', [GEN_PL]), deck('b2', 'B', '2026-12-01', [])]));
		const item = deckItem(page, 'Gatvė ir kt.');
		const toggle = item.getByRole('button', { name: 'Kaladės „Gatvė ir kt.“ veiksmai' });
		await expect(item.getByRole('button')).toHaveCount(1);
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await expect(item.getByRole('listitem')).toHaveText(['Pervadinti', 'Eksportuoti į Anki', 'Eksportuoti į CSV', 'Ištrinti']);
		await expect(item.locator('.action svg.icon[aria-hidden="true"]')).toHaveCount(4);
		await page.locator('h1').click();
		await expect(item.getByRole('listitem')).toHaveCount(0);
		await deckItem(page, 'B').getByRole('button', { name: /veiksmai$/ }).click();
		await expect(deckItem(page, 'B').getByRole('listitem')).toHaveText(['Padaryti dabartine', 'Pervadinti', 'Ištrinti']);
	});

	test('Escape closes the menu of a deck and returns the focus to its button; the menu keeps to the screen of a phone', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await openWith(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-05', [GEN_PL])]));
		const toggle = page.getByRole('button', { name: /veiksmai$/ });
		await toggle.click();
		await expect(page.locator('.action-list')).toBeInViewport({ ratio: 1 });
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
		await page.keyboard.press('Tab');
		await expect(page.getByRole('button', { name: 'Pervadinti' })).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(page.locator('.action-list')).toHaveCount(0);
		await expect(toggle).toBeFocused();
	});

	test('deleting the current deck makes the latest updated deck current', async ({ page }) => {
		await openWith(page, state('a1', [deck('a1', 'A', '2026-12-07', [GEN_PL]), deck('b2', 'B', '2026-12-01', []), deck('c3', 'C', '2026-12-05', [])]));
		await deckAction(deckItem(page, 'A'), 'Ištrinti');
		await expect(page.getByText('Ištrinti kaladę „A“ su visomis kortelėmis?')).toBeVisible();
		await page.locator('#delete-a1').click();
		const after = await stored(page);
		expect(after.decks.map((d) => d.id)).toEqual(['b2', 'c3']);
		expect(after.current).toBe('c3');
		await expect(page.locator('h1')).toBeFocused();
	});

	test('with no deck, says where forms are added and offers a new deck; the introduction names both places', async ({ page }) => {
		await openWith(page, null);
		await expect(page.getByText('Kaladžių dar nėra. Sukurkite kaladę arba pridėkite formas žodyno straipsnių puslapiuose.')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Nauja kaladė' })).toBeVisible();
		await expect(page.locator('#intro')).toHaveText('Kaladės laikomos tik šioje naršyklėje. Formas į kaladę pridėkite kaladės puslapyje arba žodyno straipsnių puslapiuose.');
	});

	test('an empty deck is deleted at once, with the focus on the heading', async ({ page }) => {
		await openWith(page, state('a1', [deck('a1', 'A', '2026-12-07', []), deck('b2', 'B', '2026-12-01', [GEN_PL])]));
		await deckAction(deckItem(page, 'A'), 'Ištrinti');
		await expect(page.locator('article.deck-item')).toHaveCount(1);
		await expect(page.locator('.confirm')).toHaveCount(0);
		await expect(page.locator('h1')).toHaveText('Kaladės');
		await expect(page.locator('h1')).toBeFocused();
		expect((await stored(page)).decks.map(({ id }) => id)).toEqual(['b2']);
	});

	test('a deck shown empty that got a card meanwhile is not deleted, and shows its card', async ({ page }) => {
		await openWith(page, state('a1', [deck('a1', 'A', '2026-12-07', [])]));
		// A page gets no storage event for its own write, so the list still shows no card.
		await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(state('a1', [deck('a1', 'A', '2026-12-07', [GEN_PL])]))] as const);
		await expect(deckItem(page, 'A').locator('.meta')).toContainText('0 kortelių');
		await deckAction(deckItem(page, 'A'), 'Ištrinti');
		await expect(deckItem(page, 'A').locator('.meta')).toContainText('1 kortelė');
		expect((await stored(page)).decks[0].cards).toHaveLength(1);
	});

	test('the buttons that create, rename and delete a deck show their icons, and the deletion is red', async ({ page }) => {
		const decks = Array.from({ length: 10 }, (_, i) => deck(`d${i}`, `Kaladė ${i}`, '2026-12-10', i ? [] : [GEN_PL]));
		await openWith(page, state('d0', decks));
		const button = (name: string) => page.getByRole('button', { name, exact: true });
		expect(await iconOf(button('Nauja kaladė'))).toBe(drawn('add'));
		await button('Nauja kaladė').click();
		expect(await iconOf(button('Sukurti'))).toBe(drawn('add'));
		expect(await iconOf(button('Atšaukti'))).toBe(drawn('close'));
		await button('Atšaukti').click();
		await deckAction(deckItem(page, 'Kaladė 0'), 'Pervadinti');
		expect(await iconOf(button('Išsaugoti'))).toBe(drawn('save'));
		expect(await iconOf(button('Atšaukti'))).toBe(drawn('close'));
		await button('Atšaukti').click();
		await deckAction(deckItem(page, 'Kaladė 0'), 'Ištrinti');
		expect(await iconOf(button('Ištrinti'))).toBe(drawn('trash'));
		expect(await iconOf(button('Atšaukti'))).toBe(drawn('close'));
		await page.emulateMedia({ colorScheme: 'light' });
		await expect(button('Ištrinti')).toHaveCSS('background-color', 'rgb(168, 37, 27)');
	});

	test('an eleventh deck names the deck it deletes, the one with the earliest updatedAt', async ({ page }) => {
		const decks = Array.from({ length: 10 }, (_, i) => deck(`d${i}`, `Kaladė ${i}`, `2026-12-${String(i + 10).padStart(2, '0')}`, []));
		decks[3] = deck('d3', 'Gatvė ir kt.', '2026-11-20', []);
		await openWith(page, state('d0', decks));
		await page.getByRole('button', { name: 'Nauja kaladė' }).click();
		await expect(page.getByText('Kaladžių gali būti ne daugiau kaip 10: nauja kaladė ištrins kaladę „Gatvė ir kt.“.')).toBeVisible();
		await page.getByRole('button', { name: 'Sukurti' }).click();
		const after = await stored(page);
		expect(after.decks).toHaveLength(10);
		expect(after.decks.map((d) => d.name)).not.toContain('Gatvė ir kt.');
		expect(after.current).toBe(after.decks[9].id);
	});

	test('a deck is renamed, and another made current', async ({ page }) => {
		await openWith(page, state('a1', [deck('a1', 'A', '2026-12-07', []), deck('b2', 'B', '2026-12-01', [])]));
		await deckAction(deckItem(page, 'B'), 'Pervadinti');
		await page.getByRole('textbox', { name: 'Naujas pavadinimas' }).fill('Veiksmažodžiai');
		await page.getByRole('button', { name: 'Išsaugoti' }).click();
		await deckAction(deckItem(page, 'Veiksmažodžiai'), 'Padaryti dabartine');
		const after = await stored(page);
		expect(after.decks[1].name).toBe('Veiksmažodžiai');
		expect(after.current).toBe('b2');
	});

	test('decks of a later version are left alone and said to be newer', async ({ page }) => {
		await openWith(page, { version: 3, decks: [] });
		await expect(page.locator('#message')).toHaveText('Kaladės išsaugotos naujesne pratybų versija. Atnaujinkite puslapį.');
		await expect(page.locator('#decks')).toBeHidden();
		expect(await stored(page)).toEqual({ version: 3, decks: [] });
	});

	test('exporting a deck saves Gatve-ir-kt.txt with a line per card', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL])]));
		const download = page.waitForEvent('download');
		await deckAction(deckItem(page, 'Gatvė ir kt.'), 'Eksportuoti į Anki');
		const file = await download;
		expect(file.suggestedFilename()).toBe('Gatve-ir-kt.txt');
		const text = readFileSync((await file.path())!, 'utf8');
		expect(text.split('\n')).toEqual([
			'#separator:tab',
			'#html:false',
			'#deck:Lietuvių formos::Gatvė ir kt.',
			'#tags column:3',
			'gãtvė — be ___ [2-9]\tgãtvių\tnoun/gatve::declension.plural.genitive',
			'gãtvė — į ___ [2-9]\tgatvès\tnoun/gatve::declension.plural.accusative',
			''
		]);
	});

	test('exporting a deck to CSV saves Gatve-ir-kt.csv with the column names and a row per card', async ({ page }) => {
		await openWith(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [gatve('plural', 1, [true, true, true]), STRESS_GEN_PL])]));
		const download = page.waitForEvent('download');
		await deckAction(deckItem(page, 'Gatvė ir kt.'), 'Eksportuoti į CSV');
		const file = await download;
		expect(file.suggestedFilename()).toBe('Gatve-ir-kt.csv');
		expect(readFileSync((await file.path())!, 'utf8').split('\r\n')).toEqual([
			CSV_COLUMNS,
			'gãtvė;"Linksniavimas: Kilmininkas, Daugiskaita";be ___ [2-9];gãtvių;Įrašyti;Išmokta',
			'gatvė;"Linksniavimas: Kilmininkas, Daugiskaita";be gatvių [2-9];gãtvių;Pažymėti kirtį;',
			''
		]);
	});
});

test.describe('the deck page', () => {
	test('shows the deck name, Kortelės (N), the session block above the cards under their word, and no link below them', async ({ page }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL, DAT_SG])]), 'a1');
		await expect(page.locator('h1')).toHaveText('Gatvė ir kt.');
		await expect(page.getByRole('heading', { level: 2 })).toHaveText('Kortelės (3)');
		const start = page.getByRole('button', { name: 'Pradėti' });
		const table = page.getByRole('region', { name: 'Kortelės: gãtvė' });
		await expect(page.getByRole('button', { name: 'Pridėti kortelių' })).toBeVisible();
		expect((await start.boundingBox())!.y).toBeLessThan((await table.boundingBox())!.y);
		await expect(page.getByRole('table').getByRole('row')).toHaveCount(4);
		await expect(page.locator('#deck-view').getByRole('link')).toHaveCount(0);
	});

	test('pressing Pradėti shows the first card in place of the deck page, at the same address', async ({ page }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL, DAT_SG])]), 'a1');
		await start(page);
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 3 iš 3');
		await expect(page.getByRole('table')).toHaveCount(0);
		await expect(page).toHaveURL(/\/practice\/#\/decks\/a1$/);
	});

	test('Kaladės in the trail shows the deck list with its heading and intro', async ({ page }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL])]), 'a1');
		await trail(page).getByRole('link', { name: 'Kaladės' }).click();
		await expect(page.locator('h1')).toHaveText('Kaladės');
		await expect(page.locator('#intro')).toBeVisible();
		await expect(page.locator('article.deck-item')).toHaveCount(1);
		await expect(page).toHaveTitle('Kaladės – lt-dictionary');
	});

	test('a form added on the page goes to its deck, and one added on an entry page still to the current deck', async ({ page }) => {
		await openDeck(page, state('v1', [deck('g1', 'Gatvė ir kt.', '2026-12-01', []), deck('v1', 'Veiksmažodžiai', '2026-12-01', [])]), 'g1');
		await page.getByRole('combobox', { name: 'Ieškoti žodžio' }).fill('gatv');
		await page.getByRole('option', { name: /^gãtvė / }).click();
		await page.getByRole('checkbox', { name: /^gãtvių / }).check();
		await page.getByRole('button', { name: 'Pridėti pasirinktas' }).click();
		await expect(page.getByRole('heading', { level: 2 })).toHaveText('Kortelės (1)');
		await page.goto('../zodynas/noun/namas.html');
		await page.locator('.word-menu-button').click();
		await page.getByRole('button', { name: 'Pridėti į pratybas' }).click();
		await expect.poll(async () => (await stored(page)).decks.map(({ cards }) => cards.length)).toEqual([1, 14]);
	});

	test('a deck with no card has its page, which says so, shows the panel that adds cards and offers no Pradėti', async ({ page }) => {
		await openDeck(page, state('a1', [deck('a1', 'Tuščia', '2026-12-01', [])]), 'a1');
		await expect(page.locator('h1')).toHaveText('Tuščia');
		await expect(page.getByRole('heading', { level: 2 })).toHaveText('Kortelės (0)');
		await expect(page.getByText('Kaladėje kortelių nėra.')).toBeVisible();
		await expect(page.getByRole('region', { name: 'Pridėti kortelių' })).toBeVisible();
		await expect(page.getByRole('button', { name: /^Pradėti/ })).toHaveCount(0);
	});

	test('groups the cards by their word in the order of each word first card, keeping the deck order', async ({ page }) => {
		const before = state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, VAZIUOJA, PHRASE, ACC_PL])]);
		await openDeck(page, before, 'a1');
		await expect(page.getByRole('heading', { level: 3 })).toHaveText(['gãtvė', 'važiúoti']);
		const gatveTable = page.getByRole('region', { name: 'Kortelės: gãtvė' }).getByRole('table');
		await expect(gatveTable.locator('tbody tr td:nth-child(2)')).toHaveText(['gãtvių', 'tų̃ naujų̃ gãtvių', 'gatvès']);
		expect((await stored(page)).decks[0].cards.map((c) => c.key)).toEqual(before.decks[0].cards.map((c) => c.key));
	});

	test('a row reads its form, answer and mark, with the remove button last', async ({ page }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [gatve('plural', 1, [true, true, true]), ABATIJA])]), 'a1');
		const table = page.getByRole('region', { name: 'Kortelės: gãtvė' }).getByRole('table');
		await expect(table.getByRole('columnheader')).toHaveText(['Forma', 'Atsakymas', 'Žymė', 'Veiksmai']);
		await expect(table.getByRole('row').nth(1).getByRole('cell')).toHaveText(['Linksniavimas: Kilmininkas, Daugiskaita', 'gãtvių', 'Išmokta', '']);
		await expect(page.getByRole('region', { name: 'Kortelės: abatijà' }).getByRole('row').nth(1).getByRole('cell').nth(1)).toHaveText('abatijà, abãtija');
	});

	test('mastered and difficult cards are marked in words', async ({ page }) => {
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [gatve('plural', 1, [true, true, true]), gatve('plural', 3, [false, true, false]), gatve('singular', 2, [true, true])])]), 'g1');
		const marks = page.getByRole('table').getByRole('row').locator('td:nth-child(3)');
		await expect(marks).toHaveText(['Išmokta', 'Sunki', '']);
		await expect(marks.nth(2).locator('.mark')).toHaveCount(0);
	});

	test('the remove button of a card shows only an icon, hidden from screen readers, with its name as a tooltip', async ({ page }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL])]), 'a1');
		const name = 'Pašalinti: gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)';
		const remove = page.getByRole('button', { name });
		await expect(remove.locator('svg.icon[aria-hidden="true"]')).toHaveCount(1);
		await expect(remove).toHaveText('');
		await expect(remove).toHaveAttribute('title', name);
	});

	test('the remove button of a card is reached with Tab and removes the card with Enter', async ({ page }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL])]), 'a1');
		await page.getByRole('region', { name: 'Kortelės: gãtvė' }).focus();
		await page.keyboard.press('Tab');
		const remove = page.getByRole('button', { name: 'Pašalinti: gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)' });
		await expect(remove).toBeFocused();
		await expect(remove).toHaveCSS('outline-style', 'solid');
		await page.keyboard.press('Enter');
		expect((await stored(page)).decks[0].cards.map((c) => c.key)).toEqual([ACC_PL.key]);
	});

	test('removing a card from a deck that is not current keeps the others in order and the other decks unchanged', async ({ page }) => {
		const before = state('b2', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL, ABATIJA]), deck('b2', 'Kita', '2026-12-05', [GEN_PL])]);
		await openDeck(page, before, 'a1');
		await page.getByRole('button', { name: 'Pašalinti: gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)' }).click();
		const after = await stored(page);
		expect(after.decks[0].cards.map((c) => c.key)).toEqual([ACC_PL.key, ABATIJA.key]);
		expect(after.decks[1]).toEqual(before.decks[1]);
	});

	test('removing a card moves the focus to the card that took its place in its word table', async ({ page }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL, DAT_SG])]), 'a1');
		await page.getByRole('button', { name: 'Pašalinti: gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)' }).click();
		await expect(page.getByRole('heading', { level: 2 })).toHaveText('Kortelės (2)');
		await expect(page.getByRole('button', { name: 'Pašalinti: gatvès (Linksniavimas: Galininkas, Daugiskaita)' })).toBeFocused();
	});

	test('removing the last card of a word table moves the focus to the card before it, and the only card of a word to the deck heading', async ({ page }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL, DAT_SG, ABATIJA])]), 'a1');
		await page.getByRole('button', { name: 'Pašalinti: gãtvei (Linksniavimas: Naudininkas, Vienaskaita)' }).click();
		await expect(page.getByRole('button', { name: 'Pašalinti: gatvès (Linksniavimas: Galininkas, Daugiskaita)' })).toBeFocused();
		await page.getByRole('button', { name: 'Pašalinti: abatijà, abãtija (Linksniavimas: Vardininkas, Vienaskaita)' }).click();
		await expect(page.locator('h1')).toBeFocused();
	});

	test('a change in another tab redraws the page and keeps the deck shown', async ({ page, context }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-05', [GEN_PL, ACC_PL]), deck('b2', 'Veiksmažodžiai', '2026-12-01', [ABATIJA])]), 'a1');
		const other = await context.newPage();
		await other.goto('#/decks');
		await deckAction(deckItem(other, 'Veiksmažodžiai'), 'Padaryti dabartine');
		expect((await stored(page)).current).toBe('b2');
		await expect(page.locator('h1')).toHaveText('Gatvė ir kt.');
		await expect(page.getByRole('heading', { level: 2 })).toHaveText('Kortelės (2)');
	});

	test('a session finished in another tab is no longer offered with Tęsti', async ({ page, context }) => {
		await openDeck(page, GATVE_DECK, 'g1');
		await start(page);
		await write(page, plain(formOf(await prompt(page)).forms[0]));
		await page.locator('button.next').click();
		await page.reload();
		await expect(page.getByRole('button', { name: 'Tęsti' })).toBeVisible();
		const other = await context.newPage();
		await other.goto('#/decks');
		await other.evaluate((key) => {
			localStorage.removeItem('practice-decks-session:g1');
			localStorage.setItem(key, localStorage.getItem(key)!.replace('"2026-12-01"', '"2026-12-20"'));
		}, KEY);
		await expect(page.getByRole('button', { name: 'Tęsti' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Pradėti' })).toBeVisible();
	});

	test('a list shown unreadable appears once another tab stores readable decks', async ({ page, context }) => {
		await openWith(page, { version: 3, decks: [] });
		await expect(page.locator('#decks')).toBeHidden();
		const other = await context.newPage();
		await other.goto('#/decks');
		await other.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(GATVE_DECK)] as const);
		await expect(page.locator('article.deck-item')).toHaveCount(1);
	});

	test('a card added in another tab during a session leaves the shown card and its typed answer in place', async ({ page, context }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-05', [GEN_PL, ACC_PL, DAT_SG])]), 'a1');
		await start(page, { order: 'Kaip kaladėje' });
		for (let i = 0; i < 2; i++) {
			await write(page, plain(formOf(await prompt(page)).forms[0]));
			await page.locator('button.next').click();
		}
		await page.getByRole('textbox', { name: 'Įrašykite formą' }).fill('gat');
		const other = await context.newPage();
		await other.goto('#/decks');
		await other.evaluate(
			([key, card]) => {
				const value = JSON.parse(localStorage.getItem(key)!);
				value.decks[0].cards.push(card);
				localStorage.setItem(key, JSON.stringify(value));
			},
			[KEY, ABATIJA] as const
		);
		expect((await stored(page)).decks[0].cards).toHaveLength(4);
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 1 iš 3');
		await expect(page.getByRole('textbox', { name: 'Įrašykite formą' })).toHaveValue('gat');
		expect(formOf(await prompt(page)).key).toBe(DAT_SG.key);
	});
});

test.describe('the state of a deck on its page', () => {
	const TWO = state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-28', [GEN_PL]), deck('b2', 'Veiksmažodžiai', '2026-12-01', [ACC_PL])]);
	const line = (page: Page) => page.locator('.deck-head .meta');
	const view = (page: Page) => page.locator('#decks');

	test('says that the deck is current and when it was updated, above Kortelės (N)', async ({ page }) => {
		await openDeck(page, TWO, 'a1');
		await expect(line(page)).toHaveText('Dabartinė · atnaujinta 2026-12-28');
		expect((await line(page).boundingBox())!.y).toBeLessThan((await page.getByRole('heading', { level: 2 }).boundingBox())!.y);
		await openDeck(page, TWO, 'b2');
		await expect(line(page)).toHaveText('atnaujinta 2026-12-01');
	});

	test('has the menu of the list, with every action on the screen of a phone', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await openDeck(page, TWO, 'b2');
		await page.getByRole('button', { name: 'Kaladės „Veiksmažodžiai“ veiksmai' }).click();
		await expect(page.locator('.action')).toHaveText(['Padaryti dabartine', 'Pervadinti', 'Eksportuoti į Anki', 'Eksportuoti į CSV', 'Ištrinti']);
		await expect(page.locator('.action-list')).toBeInViewport({ ratio: 1 });
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
	});

	test('has its text in line with the menu button, and never breaks inside the date', async ({ page }) => {
		const middle = async (locator: Locator) => { const box = (await locator.boundingBox())!; return box.y + box.height / 2; };
		await openDeck(page, TWO, 'a1');
		expect(Math.abs((await middle(line(page))) - (await middle(page.getByRole('button', { name: /veiksmai$/ }))))).toBeLessThanOrEqual(1.5);
		await page.setViewportSize({ width: 320, height: 640 });
		expect(await line(page).locator('.date').evaluate((date) => date.getClientRects().length)).toBe(1);
	});

	test('makes the deck current', async ({ page }) => {
		await openDeck(page, TWO, 'b2');
		await deckAction(view(page), 'Padaryti dabartine');
		await expect(line(page)).toHaveText('Dabartinė · atnaujinta 2026-12-01');
		await expect(page.locator('h1')).toBeFocused();
		expect((await stored(page)).current).toBe('b2');
		await page.getByRole('button', { name: /veiksmai$/ }).click();
		await expect(page.locator('.action')).toHaveText(['Pervadinti', 'Eksportuoti į Anki', 'Eksportuoti į CSV', 'Ištrinti']);
	});

	test('renames the deck in its heading, trail and title, at the same address', async ({ page }) => {
		await openDeck(page, TWO, 'a1');
		await deckAction(view(page), 'Pervadinti');
		const name = page.getByRole('textbox', { name: 'Naujas pavadinimas' });
		await expect(name).toBeFocused();
		await name.fill('Gatvės');
		await page.getByRole('button', { name: 'Išsaugoti' }).click();
		await expect(page.locator('h1')).toHaveText('Gatvės');
		await expect(page.locator('h1')).toBeFocused();
		await expect(trail(page).locator('[aria-current="page"]')).toHaveText('Gatvės');
		await expect(page).toHaveTitle('Gatvės – lt-dictionary');
		await expect(page).toHaveURL(/#\/decks\/a1$/);
	});

	test('exports the same files as the list', async ({ page }) => {
		await openDeck(page, TWO, 'a1');
		for (const [action, name] of [['Eksportuoti į Anki', 'Gatve-ir-kt.txt'], ['Eksportuoti į CSV', 'Gatve-ir-kt.csv']]) {
			const download = page.waitForEvent('download');
			await deckAction(view(page), action);
			expect((await download).suggestedFilename()).toBe(name);
		}
	});

	test('deletes the deck after a question and shows the list, from which Back does not lead to the deck', async ({ page }) => {
		await openWith(page, TWO);
		await page.getByRole('link', { name: 'Gatvė ir kt.' }).click();
		await expect(page.locator('h1')).toHaveText('Gatvė ir kt.');
		await deckAction(view(page), 'Ištrinti');
		await page.getByRole('button', { name: 'Ištrinti', exact: true }).click();
		await expect(page).toHaveURL(/\/practice\/#\/decks$/);
		await expect(page.locator('h1')).toHaveText('Kaladės');
		await expect(page.locator('h1')).toBeFocused();
		await expect(page.locator('article.deck-item')).toHaveCount(1);
		await page.goBack();
		await expect(page).not.toHaveURL(/a1$/);
		await expect(page.locator('h1')).toHaveText('Kaladės');
	});

	test('closes its form when the address moves to another deck', async ({ page }) => {
		await openDeck(page, TWO, 'a1');
		await deckAction(view(page), 'Pervadinti');
		await page.evaluate(() => void (location.hash = '#/decks/b2'));
		await expect(page.locator('h1')).toHaveText('Veiksmažodžiai');
		await expect(page.getByRole('textbox', { name: 'Naujas pavadinimas' })).toHaveCount(0);
	});

	test('is gone during a session and on its summary', async ({ page }) => {
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL])]), 'g1');
		await start(page);
		await expect(page.locator('p.exercise')).toBeVisible();
		await expect(page.locator('.deck-head')).toHaveCount(0);
		await finishWrite(page);
		await expect(page.getByRole('button', { name: 'Atgal į kaladę' })).toBeVisible();
		await expect(page.locator('.deck-head')).toHaveCount(0);
	});
});

test.describe('a removed card when motion is not reduced', () => {
	test.use({ reducedMotion: 'no-preference' });

	test('its row fades and collapses before the card leaves the deck and the focus moves', async ({ page }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL, ABATIJA])]), 'a1');
		const remove = page.getByRole('button', { name: 'Pašalinti: gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)' });
		const row = page.getByRole('row').filter({ has: remove });
		await remove.click();
		await expect(row).toHaveClass(/removing/);
		expect((await stored(page)).decks[0].cards.map((c) => c.key)).toEqual([GEN_PL.key, ACC_PL.key, ABATIJA.key]);
		await expect(page.getByRole('heading', { level: 2 })).toHaveText('Kortelės (2)');
		expect((await stored(page)).decks[0].cards.map((c) => c.key)).toEqual([ACC_PL.key, ABATIJA.key]);
		await expect(page.getByRole('button', { name: 'Pašalinti: gatvès (Linksniavimas: Galininkas, Daugiskaita)' })).toBeFocused();
	});

	test('a second press while the row collapses removes nothing more', async ({ page }) => {
		await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL, ABATIJA])]), 'a1');
		const remove = page.getByRole('button', { name: 'Pašalinti: gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)' });
		await remove.click();
		await remove.dispatchEvent('click');
		await expect(page.getByRole('heading', { level: 2 })).toHaveText('Kortelės (2)');
		await page.waitForTimeout(500);
		expect((await stored(page)).decks[0].cards.map((c) => c.key)).toEqual([ACC_PL.key, ABATIJA.key]);
	});
});

test('with reduced motion a removed card goes at once, its row never collapsing', async ({ page }) => {
	await openDeck(page, state('a1', [deck('a1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL])]), 'a1');
	await page.getByRole('button', { name: 'Pašalinti: gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)' }).click();
	expect((await stored(page)).decks[0].cards.map((c) => c.key)).toEqual([ACC_PL.key]);
	await expect(page.locator('tr.removing')).toHaveCount(0);
});

test.describe('setting up a session', () => {
	test('#/decks/<id> opens the deck page with its session block and its cards', async ({ page }) => {
		await openWith(page, GATVE_DECK, '#g1');
		await expect(page.locator('h1')).toHaveText('Gatvė ir kt.');
		await expect(page.getByRole('button', { name: 'Pradėti' })).toBeVisible();
		await expect(page.getByRole('button', { name: /^Pašalinti: / })).toHaveCount(14);
		await expect(page.getByRole('checkbox')).toHaveCount(0);
	});

	test('an id no deck has shows the deck list and drops the id from the address', async ({ page }) => {
		await openWith(page, GATVE_DECK, '#k3x9q2');
		await expect(page.locator('article.deck-item')).toHaveCount(1);
		expect(new URL(page.url()).hash).toBe('#/decks');
		expect(new URL(page.url()).pathname).toMatch(/\/practice\/$/);
	});

	test('Pradėti starts a session of all 14 cards, Pratimai and Sumaišyti chosen', async ({ page }) => {
		await openWith(page, GATVE_DECK, '#g1');
		await expect(page.getByRole('radio', { name: 'Pratimai' })).toBeChecked();
		await expect(page.getByRole('radio', { name: 'Sumaišyti' })).toBeChecked();
		await start(page);
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 14 iš 14');
	});

	test('a card removed before starting is not in the session, and the deck no longer holds it', async ({ page }) => {
		await openWith(page, GATVE_DECK, '#g1');
		await page.getByRole('button', { name: 'Pašalinti: gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)' }).click();
		await expect(page.getByRole('heading', { level: 2 })).toHaveText('Kortelės (13)');
		await start(page);
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 13 iš 13');
		expect((await stored(page)).decks[0].cards).toHaveLength(13);
	});

	test('an unfinished session is offered with Tęsti above the cards, and resumes at its stored card', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [gatve('singular', 0), gatve('singular', 1), gatve('singular', 2)])]), '#g1');
		await start(page, { order: 'Kaip kaladėje' });
		await write(page, 'gatvė');
		await page.locator('button.next').click();
		await page.reload();
		const resume = page.getByRole('button', { name: 'Tęsti' });
		expect((await resume.boundingBox())!.y).toBeLessThan((await page.getByRole('table').boundingBox())!.y);
		await expect(page.getByRole('button', { name: 'Pradėti iš naujo' })).toBeVisible();
		await resume.click();
		expect(formOf(await prompt(page)).forms[0]).toBe('gãtvės');
	});

	test('Kaip kaladėje shows the cards in the deck’s order', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [gatve('singular', 0), gatve('singular', 1), gatve('singular', 2)])]), '#g1');
		await start(page, { order: 'Kaip kaladėje', mode: 'Kortelės' });
		const seen: string[] = [];
		for (let i = 0; i < 3; i++) {
			seen.push(await prompt(page));
			await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
			await page.getByRole('button', { name: 'Gerai' }).click();
		}
		expect(seen.map((text) => formOf(text).forms[0])).toEqual(['gãtvė', 'gãtvės', 'gãtvei']);
	});

	const FIVE = state('g1', [deck('g1', 'G', '2026-12-01', [0, 1, 2, 3, 4].map((i) => gatve('singular', i)))]);

	test('each mode and order shows an icon hidden from screen readers, and the radio is named by its text', async ({ page }) => {
		await openWith(page, FIVE, '#g1');
		for (const name of ['Pratimai', 'Kortelės', 'Sumaišyti', 'Kaip kaladėje']) {
			const label = page.locator('.settings label').filter({ has: page.getByRole('radio', { name, exact: true }) });
			await expect(label.locator('svg.icon[aria-hidden="true"]')).toHaveCount(1);
		}
		await expect(page.getByRole('group', { name: 'Režimas' }).getByRole('radio').first()).toHaveAccessibleName('Pratimai');
	});
});

test.describe('a session', () => {
	test('in Pratimai, a form typed without stress marks is right, and a wrong letter is wrong with the right form shown', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL])]), '#g1');
		await start(page);
		expect(await prompt(page)).toBe('gãtvė — be ___ [2-9]');
		await write(page, 'gatviu');
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: gãtvių');
		const comparison = page.locator('.comparison');
		await expect(comparison).toHaveAttribute('aria-hidden', 'true');
		await expect(comparison.locator('> span')).toHaveText(['Įrašėte:', 'gatviu', 'Turėjo būti:', 'gãtvių']);
		await expect(comparison.locator('.wrong')).toHaveText(['u']);
		await expect(comparison.locator('.wrong')).toHaveCSS('text-decoration-line', 'line-through');
		await expect(comparison.locator('.missing')).toHaveText(['ų']);
		await expect(comparison.locator('.missing')).toHaveCSS('text-decoration-line', 'underline');
		await page.locator('button.next').click();
		await expect(comparison).toHaveCount(0);
		await write(page, 'gatvių');
		await expect(page.locator('.result')).toHaveText('Teisingai!');
		await expect(comparison).toHaveCount(0);
	});

	test('in Pratimai the answer field stands in the blank, with the label as its placeholder and description', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL])]), '#g1');
		await start(page);
		const field = page.getByRole('textbox', { name: 'Įrašykite formą' });
		await expect(page.locator('p.exercise .hint input')).toHaveCount(1);
		await expect(field).toHaveAttribute('placeholder', 'Linksniavimas: Kilmininkas, Daugiskaita');
		await expect(field).toHaveAccessibleDescription('Linksniavimas: Kilmininkas, Daugiskaita');
		await expect(field).toBeFocused();
		await expect(page.getByText('Formos pavadinimas')).toHaveCount(0);
	});

	test('in Kortelės the label is a line under the hint', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL])]), '#g1');
		await start(page, { mode: 'Kortelės' });
		expect(await prompt(page)).toBe('gãtvė — be ___ [2-9]');
		await expect(page.locator('p.form-label')).toHaveText('Linksniavimas: Kilmininkas, Daugiskaita');
	});

	test('a card without a hint shows its base form and the field with its label', async ({ page }) => {
		const pronominal: FormCard = typed({
			entry: 'adjective/naujas',
			cell: 'pronominal.feminine.singular.genitive',
			baseForm: 'naũjas',
			label: 'Įvardžiuotinės formos: Kilmininkas, mot. vns.',
			forms: ['naujõsios']
		});
		await openWith(page, state('g1', [deck('g1', 'N', '2026-12-01', [pronominal])]), '#g1');
		await start(page);
		expect(await prompt(page)).toBe('naũjas — ___');
		await expect(page.getByRole('textbox', { name: 'Įrašykite formą' })).toHaveAttribute('placeholder', 'Įvardžiuotinės formos: Kilmininkas, mot. vns.');
	});

	test('the number mark shows its numeral by keyboard', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [typed({ ...GEN_PL.params, gender: 'feminine' })])]), '#g1');
		await start(page);
		await expect(page.locator('.numeral')).toHaveText('');
		const mark = page.getByRole('button', { name: '[2-9]' });
		await mark.focus();
		await page.keyboard.press('Enter');
		await expect(mark).toHaveAttribute('aria-expanded', 'true');
		await expect(page.locator('.numeral[role="status"]')).toHaveText('dviejų̃–devynių̃');
	});

	test('a card without a gender shows both numerals', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [gatve('singular', 1)])]), '#g1');
		await start(page);
		await page.getByRole('button', { name: '[1]' }).click();
		await expect(page.locator('.numeral')).toHaveText('víeno / vienõs');
	});

	test('a verb card in Kortelės shows the pronoun and the time word', async ({ page }) => {
		const verb: FormCard = typed({
			entry: 'verb/vaziuoti',
			cell: 'conjugation.past.firstSingular',
			baseForm: 'važiúoti',
			label: 'Asmenuotė: Būtasis kartinis laikas, aš',
			forms: ['važiavaũ']
		});
		await openWith(page, state('g1', [deck('g1', 'V', '2026-12-01', [verb])]), '#g1');
		await start(page, { mode: 'Kortelės' });
		expect(await prompt(page)).toBe('važiúoti — aš vakar ___');
		await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
		await expect(page.locator('.result')).toHaveText('važiavaũ');
	});

	test('a phrase is right when each word is one of its forms, and wrong with one word wrong', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'J', '2026-12-01', [PHRASE])]), '#g1');
		await start(page);
		expect(await prompt(page)).toBe('tà naujà gãtvė — be ___ [2-9]');
		await write(page, 'tų naujos gatvių');
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: tų̃ naujų̃ gãtvių');
		await expect(page.locator('.comparison .wrong')).toHaveText(['o', 's']);
		await expect(page.locator('.comparison .missing')).toHaveText(['ų̃']);
		await page.locator('button.next').click();
		await write(page, 'tų naujų gatvių');
		await expect(page.locator('.result')).toHaveText('Teisingai!');
	});

	test('a phrase of a pronoun and two adjectives is checked word by word', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'J', '2026-12-01', [LONG_PHRASE])]), '#g1');
		await start(page);
		expect(await prompt(page)).toBe('tà naujà platì gãtvė — be ___ [2-9]');
		await write(page, 'tų naujų plačių gatvių');
		await expect(page.locator('.result')).toHaveText('Teisingai!');
	});

	test('the second stressed form of a cell is right too', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'A', '2026-12-01', [ABATIJA])]), '#g1');
		await start(page);
		await write(page, 'abatija');
		await expect(page.locator('.result')).toHaveText('Teisingai!');
	});

	test('in Kortelės, Dar kartą counts the card as wrong and brings it back', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL])]), '#g1');
		await start(page, { mode: 'Kortelės' });
		await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
		await expect(page.locator('.result')).toHaveText('gãtvių');
		await expect(page.getByRole('button', { name: 'Gerai' })).toBeFocused();
		await page.getByRole('button', { name: 'Dar kartą' }).click();
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 1 iš 1');
		await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
		await page.getByRole('button', { name: 'Gerai' }).click();
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 0 iš 1');
	});

	test('by keyboard: Enter checks, the result is announced and focus moves to the next button', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL])]), '#g1');
		await start(page);
		await page.keyboard.type('gatvių');
		await page.keyboard.press('Enter');
		await expect(page.getByRole('status').filter({ hasText: 'Teisingai!' })).toBeVisible();
		await expect(page.locator('button.next')).toBeFocused();
	});

	test('after one error in 5 cards the summary shows 4 of 5 and records the results in the deck', async ({ page }) => {
		const five = [gatve('singular', 0), gatve('singular', 1), gatve('singular', 2), gatve('singular', 3), gatve('singular', 4)];
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', five)]), '#g1');
		await start(page);
		await finishWrite(page, [five[1].key]);
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 4 iš 5');
		await expect(page.locator('.summary li').filter({ hasText: five[1].params.label })).toContainText('Bandymų: 2');
		const after = (await stored(page)).decks[0];
		const today = await page.evaluate(() => new Date().toISOString().slice(0, 10));
		const [right, wrong] = [RIGHT, WRONG].map((result) => [{ ...result, answeredAt: today }]);
		expect(after.cards.map((c) => c.results)).toEqual([right, wrong, right, right, right]);
		expect(after.updatedAt).toBe(today);
	});

	test('Atgal į kaladę on the summary shows the deck page with the marks the session recorded', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [gatve('plural', 1, [true, true]), ACC_PL])]), '#g1');
		await start(page);
		await finishWrite(page);
		await page.getByRole('button', { name: 'Atgal į kaladę' }).click();
		await expect(page).toHaveURL(/\/practice\/#\/decks\/g1$/);
		await expect(page.locator('h1')).toBeFocused();
		await expect(page.getByRole('heading', { level: 2 })).toHaveText('Kortelės (2)');
		await expect(page.getByRole('table').getByRole('row').locator('td:nth-child(3)')).toHaveText(['Išmokta', '']);
		await expect(page.getByRole('button', { name: 'Pradėti' })).toBeVisible();
	});

	test('the summary exports only the cards not right first time', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL])]), '#g1');
		await start(page);
		await finishWrite(page, [ACC_PL.key]);
		const download = page.waitForEvent('download');
		await page.getByRole('button', { name: 'Eksportuoti klaidas į Anki' }).click();
		const lines = readFileSync((await (await download).path())!, 'utf8').split('\n').filter((line) => line && !line.startsWith('#'));
		expect(lines).toEqual(['gãtvė — į ___ [2-9]\tgatvès\tnoun/gatve::declension.plural.accusative']);
	});

	test('an unfinished session is offered again after reopening and resumes at its 7th card', async ({ page }) => {
		await openWith(page, GATVE_DECK, '#g1');
		await start(page);
		for (let i = 0; i < 6; i++) {
			await write(page, plain(formOf(await prompt(page)).forms[0]));
			await page.locator('button.next').click();
		}
		await page.reload();
		await page.getByRole('button', { name: 'Tęsti' }).click();
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 8 iš 14');
	});

	test('a card removed meanwhile ends the unfinished session', async ({ page }) => {
		await openWith(page, GATVE_DECK, '#g1');
		await start(page);
		await write(page, plain(formOf(await prompt(page)).forms[0]));
		await page.locator('button.next').click();
		await page.reload();
		await expect(page.getByRole('button', { name: 'Tęsti' })).toBeVisible();
		await page.getByRole('button', { name: /^Pašalinti: / }).first().click();
		await expect(page.getByRole('button', { name: 'Tęsti' })).toHaveCount(0);
		await page.reload();
		await expect(page.getByRole('button', { name: 'Tęsti' })).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Pradėti' })).toBeVisible();
	});

	test('a session fetches nothing after the page has loaded', async ({ page }) => {
		await openWith(page, GATVE_DECK, '#g1');
		const requests: string[] = [];
		page.on('request', (request) => requests.push(request.url()));
		await start(page);
		await finishWrite(page);
		await expect(page.locator('.score')).toBeVisible();
		expect(requests).toEqual([]);
	});
});

const pastOf = (person: string, form: string): FormCard => typed({ entry: 'verb/vaziuoti', cell: `conjugation.past.${person}`, baseForm: 'važiúoti', label: `Asmenavimas: Būtasis kartinis, ${person}`, forms: [form] });
const PAST = [pastOf('firstSingular', 'važiavaũ'), pastOf('secondSingular', 'važiavaĩ')];

/** Opens the word of the hint and chooses `word` from its set. */
async function chooseWord(page: Page, shown: string, word: string): Promise<void> {
	await page.getByRole('button', { name: shown, exact: true }).click();
	await page.getByRole('group', { name: 'Pasirinkite žodį' }).getByRole('button', { name: word, exact: true }).click();
}

test.describe('the words of a hint', () => {
	test('a past word chosen on one card is shown on the next past card', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'V', '2026-12-01', PAST)]), '#g1');
		await start(page, { order: 'Kaip kaladėje' });
		await chooseWord(page, 'vakar', 'neseniai');
		expect(await prompt(page)).toBe('važiúoti — aš neseniai ___');
		await expect(page.getByRole('button', { name: 'neseniai', exact: true })).toBeFocused();
		await expect(page.getByRole('status').filter({ hasText: 'neseniai' })).toHaveCount(1);
		await write(page, 'važiavau');
		await page.locator('button.next').click();
		expect(await prompt(page)).toBe('važiúoti — tu neseniai ___');
	});

	test('a genitive word leaves an instrumental card at su', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [gatve('singular', 1), gatve('singular', 4)])]), '#g1');
		await start(page, { order: 'Kaip kaladėje' });
		await chooseWord(page, 'be', 'nėra');
		expect(await prompt(page)).toBe('gãtvė — nėra ___ [1]');
		await write(page, 'gatvės');
		await page.locator('button.next').click();
		expect(await prompt(page)).toBe('gãtvė — su ___ [1]');
	});

	test('changing a word keeps what was typed', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL])]), '#g1');
		await start(page);
		await page.getByRole('textbox', { name: 'Įrašykite formą' }).fill('gatv');
		await chooseWord(page, 'be', 'nėra');
		await expect(page.getByRole('textbox', { name: 'Įrašykite formą' })).toHaveValue('gatv');
	});

	test('a chosen word holds after closing the tab and resuming with Tęsti', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'V', '2026-12-01', PAST)]), '#g1');
		await start(page, { order: 'Kaip kaladėje' });
		await chooseWord(page, 'vakar', 'praėjusią savaitę');
		await page.reload();
		await page.getByRole('button', { name: 'Tęsti' }).click();
		expect(await prompt(page)).toBe('važiúoti — aš praėjusią savaitę ___');
	});

	test('with Atsitiktinai each genitive card shows a word of the set', async ({ page }) => {
		const genitives = [gatve('singular', 1), GEN_PL, { ...gatve('singular', 1), key: 'noun/gatve#declension.singular.genitive+x' }];
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', genitives)]), '#g1');
		await start(page, { mode: 'Kortelės', order: 'Kaip kaladėje' });
		await chooseWord(page, 'be', 'Atsitiktinai');
		for (let i = 0; i < 3; i++) {
			expect(await prompt(page)).toMatch(/^gãtvė — (be|nėra|prie|iki) ___ \[(1|2-9)\]$/);
			await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
			await page.getByRole('button', { name: 'Gerai' }).click();
		}
	});

	test('by keyboard: Enter opens the words, the arrow keys move, Space chooses, Escape closes without a change', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL])]), '#g1');
		await start(page);
		const word = page.locator('button.hint-word');
		await word.focus();
		await page.keyboard.press('Enter');
		const group = page.getByRole('group', { name: 'Pasirinkite žodį' });
		await expect(group.getByRole('button', { name: 'be', exact: true })).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Escape');
		await expect(group).toHaveCount(0);
		await expect(word).toHaveText('be');
		await expect(word).toBeFocused();
		await page.keyboard.press('Enter');
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press(' ');
		await expect(word).toHaveText('prie');
		await expect(word).toBeFocused();
		await expect(word).toHaveAttribute('aria-expanded', 'false');
	});
});

const chosen = (form: WordFormParams, wrong: Forms, results: AnswerResult[] = []): StoredCard => ({ ...choiceCard(form, wrong), addedAt: '2026-12-01', results });
const CHOSEN_GEN_PL = chosen({ ...GEN_PL.params, gender: 'feminine' }, ['gãtvėms', 'gãtvėse', 'gãtvės']);
const CHOSEN_ACC_PL = chosen({ ...ACC_PL.params, gender: 'feminine' }, ['gãtvėms', 'gãtvių', 'gãtvę']);
const optionGroup = (page: Page) => page.getByRole('group', { name: 'Pasirinkite formą' });
const option = (page: Page, text: string) => optionGroup(page).getByRole('button', { name: text, exact: true });

test.describe('a card answered by choosing', () => {
	const ONE = state('g1', [deck('g1', 'G', '2026-12-01', [CHOSEN_GEN_PL])]);

	test('shows the hint with its blank, the label under it and the 4 forms as buttons, with no field', async ({ page }) => {
		await openDeck(page, ONE, 'g1');
		await start(page);
		expect(await prompt(page)).toBe('gãtvė — be ___ [2-9]');
		await expect(page.locator('p.form-label')).toHaveText('Linksniavimas: Kilmininkas, Daugiskaita');
		expect((await optionGroup(page).getByRole('button').allTextContents()).sort()).toEqual(['gãtvių', 'gãtvėms', 'gãtvėse', 'gãtvės'].sort());
		await expect(page.getByRole('textbox')).toHaveCount(0);
		await expect(page.locator('button.next')).toBeHidden();
	});

	test('keeps its options in place when a word of the hint changes', async ({ page }) => {
		await openDeck(page, ONE, 'g1');
		await start(page);
		const before = await optionGroup(page).getByRole('button').allTextContents();
		await chooseWord(page, 'be', 'nėra');
		expect(await prompt(page)).toBe('gãtvė — nėra ___ [2-9]');
		expect(await optionGroup(page).getByRole('button').allTextContents()).toEqual(before);
	});

	test('pressed right says so, marks the option by a sign and lets no other be pressed', async ({ page }) => {
		await openDeck(page, ONE, 'g1');
		await start(page);
		await option(page, 'gãtvių').click();
		await expect(page.locator('.result')).toHaveText('Teisingai!');
		await expect(page.locator('.option.right')).toHaveText('gãtvių ✓');
		await expect(page.locator('.option.wrong')).toHaveCount(0);
		for (const button of await optionGroup(page).getByRole('button').all()) await expect(button).toBeDisabled();
		await expect(page.locator('button.next')).toBeFocused();
	});

	test('pressed wrong marks both options, shows the right form and comes back 3 cards later', async ({ page }) => {
		const others = [gatve('singular', 0), gatve('singular', 1), gatve('singular', 2), gatve('singular', 4)];
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [CHOSEN_GEN_PL, ...others])]), 'g1');
		await start(page, { order: 'Kaip kaladėje' });
		await option(page, 'gãtvėms').click();
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: gãtvių');
		await expect(page.locator('.option.wrong')).toHaveText('gãtvėms ✗');
		await expect(page.locator('.option.right')).toHaveText('gãtvių ✓');
		await page.locator('button.next').click();
		for (let i = 0; i < 3; i++) {
			await expect(optionGroup(page)).toHaveCount(0);
			await write(page, plain(formOf(await prompt(page)).forms[0]));
			await page.locator('button.next').click();
		}
		await expect(optionGroup(page)).toBeVisible();
	});

	test('is answered by keyboard: the arrow keys reach the second option, Enter chooses it, the result is announced', async ({ page }) => {
		await openDeck(page, ONE, 'g1');
		await start(page);
		await expect(optionGroup(page)).toBeFocused();
		const second = (await optionGroup(page).getByRole('button').allTextContents())[1];
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('ArrowDown');
		await expect(option(page, second)).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('status').filter({ hasText: second === 'gãtvių' ? 'Teisingai!' : 'Neteisingai.' })).toBeVisible();
		await expect(page.locator('button.next')).toBeFocused();
	});

	test('is not answered by an Enter pressed twice on the card before', async ({ page }) => {
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL, CHOSEN_ACC_PL])]), 'g1');
		await start(page, { order: 'Kaip kaladėje' });
		await write(page, 'gatvių');
		await expect(page.locator('button.next')).toBeFocused();
		await page.keyboard.press('Enter');
		await page.keyboard.press('Enter');
		await expect(option(page, 'gatvès')).toBeEnabled();
		await expect(page.locator('.result')).toHaveText('');
	});

	test('shows its hint below the menu on a low screen scrolled down by the card before', async ({ page }) => {
		await page.setViewportSize({ width: 760, height: 480 });
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [CHOSEN_GEN_PL, CHOSEN_ACC_PL])]), 'g1');
		await start(page, { order: 'Kaip kaladėje' });
		await option(page, 'gãtvių').click();
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		await page.locator('button.next').click();
		await expect(option(page, 'gatvès')).toBeEnabled();
		const menu = (await page.locator('.menu-bar').boundingBox())!;
		const line = (await page.locator('p.exercise').boundingBox())!;
		expect(line.y).toBeGreaterThanOrEqual(menu.y + menu.height);
	});

	test('stands beside typed cards in one session, each asked in its own way', async ({ page }) => {
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL, CHOSEN_ACC_PL])]), 'g1');
		await start(page, { order: 'Kaip kaladėje' });
		await expect(page.getByRole('textbox', { name: 'Įrašykite formą' })).toBeVisible();
		await write(page, 'gatvių');
		await page.locator('button.next').click();
		await expect(page.getByRole('textbox')).toHaveCount(0);
		await option(page, 'gatvès').click();
		await page.locator('button.next').click();
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 2 iš 2');
	});

	test('in Kortelės shows no options, and Rodyti atsakymą shows the form', async ({ page }) => {
		await openDeck(page, ONE, 'g1');
		await start(page, { mode: 'Kortelės' });
		await expect(page.locator('p.form-label')).toHaveText('Linksniavimas: Kilmininkas, Daugiskaita');
		await expect(optionGroup(page)).toHaveCount(0);
		await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
		await expect(page.locator('.result')).toHaveText('gãtvių');
	});
});

test.describe('a choice card on the deck page', () => {
	test('stands under its word with a note, and its remove button names the way of answering', async ({ page }) => {
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL, CHOSEN_GEN_PL])]), 'g1');
		await expect(page.getByRole('heading', { level: 3 })).toHaveText(['gãtvė']);
		const labels = page.getByRole('region', { name: 'Kortelės: gãtvė' }).locator('tbody td:first-child');
		await expect(labels).toHaveText(['Linksniavimas: Kilmininkas, Daugiskaita', 'Linksniavimas: Kilmininkas, DaugiskaitaPasirinkti iš variantų']);
		await expect(labels.nth(0).locator('.input-note')).toHaveCount(0);
		await page.getByRole('button', { name: 'Pašalinti: gãtvių (Linksniavimas: Kilmininkas, Daugiskaita, pasirinkti iš variantų)' }).click();
		expect((await stored(page)).decks[0].cards.map((card) => card.key)).toEqual([GEN_PL.key]);
	});
});

test.describe('a card of an exercise the page does not know', () => {
	const UNKNOWN: StoredCard = { key: 'noun/gatve~translation~select-option', exercise: 'translation', input: 'select-option', params: { later: true }, addedAt: '2026-12-01', results: [RIGHT] };
	const removeUnknown = (page: Page) => page.getByRole('button', { name: `Pašalinti: ${UNKNOWN.key}` });

	test('is listed last and counted, while a session takes only the known card', async ({ page }) => {
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [UNKNOWN, GEN_PL])]), 'g1');
		await expect(page.getByRole('heading', { level: 2 })).toHaveText('Kortelės (2)');
		await expect(page.getByRole('heading', { level: 3 })).toHaveText(['gãtvė', 'Nežinomos kortelės']);
		await expect(page.locator('.unknown-cards li code')).toHaveText([UNKNOWN.key]);
		await start(page);
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 1 iš 1');
		await write(page, 'x');
		await page.reload();
		await page.getByRole('button', { name: 'Tęsti' }).click();
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 1 iš 1');
	});

	test('alone in a deck is shown with no session block and no export', async ({ page }) => {
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [UNKNOWN])]), 'g1');
		await expect(removeUnknown(page)).toBeVisible();
		await expect(page.getByRole('button', { name: /^Pradėti/ })).toHaveCount(0);
		await expect(page.getByText('Kaladėje kortelių nėra.')).toHaveCount(0);
		await page.getByRole('button', { name: /veiksmai$/ }).click();
		await expect(page.locator('.action')).toHaveText(['Pervadinti', 'Ištrinti']);
		await page.getByRole('button', { name: 'Ištrinti' }).click();
		await expect(page.getByText('Ištrinti kaladę „G“ su visomis kortelėmis?')).toBeVisible();
		expect((await stored(page)).decks).toHaveLength(1);
	});

	test('stays as it is when another card is removed, and can be removed itself', async ({ page }) => {
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL, UNKNOWN])]), 'g1');
		await page.getByRole('button', { name: /^Pašalinti: gãtvių/ }).click();
		expect((await stored(page)).decks[0].cards).toEqual([UNKNOWN]);
		await removeUnknown(page).click();
		expect((await stored(page)).decks[0].cards).toEqual([]);
		await expect(page.locator('h1')).toBeFocused();
	});
});

test.describe('decks and sessions stored by the version before', () => {
	const firstVersion = ({ key, params, addedAt, results }: FormCard) => ({ key, ...params, addedAt, results: results.map(({ right }) => right) });
	const old = (cards: FormCard[]) => ({ version: 1, current: 'g1', decks: [{ id: 'g1', name: 'G', updatedAt: '2026-12-01', cards: cards.map(firstVersion) }] });

	test('show their marks, and are stored in version 2 with the first change only', async ({ page }) => {
		const cards = [gatve('plural', 1, [true, true, true]), gatve('plural', 3, [false, true, false]), ABATIJA];
		await openDeck(page, old(cards), 'g1');
		await expect(page.getByRole('region', { name: 'Kortelės: gãtvė' }).locator('tbody td:nth-child(3)')).toHaveText(['Išmokta', 'Sunki']);
		expect(await stored(page)).toEqual(old(cards));
		await page.getByRole('button', { name: /^Pašalinti: abatijà/ }).click();
		const after = await stored(page);
		expect(after.version).toBe(2);
		expect(after.decks[0].cards).toEqual(cards.slice(0, 2));
	});

	test('a session begun in Rašymas is offered and resumed as Pratimai, its first wrong answer kept', async ({ page }) => {
		const cards = [gatve('singular', 0), gatve('singular', 1), gatve('singular', 2)];
		const keys = cards.map((card) => card.key);
		await openDeck(page, old(cards), 'g1');
		await page.evaluate(
			([session]) => localStorage.setItem('practice-decks-session:g1', session),
			[JSON.stringify({ deck: 'g1', mode: 'write', order: 'deck', cards: keys, queue: [keys[2], keys[1]], attempts: { [keys[0]]: 1, [keys[1]]: 1, [keys[2]]: 0 }, deckCards: keys })]
		);
		await page.reload();
		await page.getByRole('button', { name: 'Tęsti' }).click();
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 2 iš 3');
		await finishWrite(page);
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 2 iš 3');
		expect((await stored(page)).decks[0].cards.map((card) => card.results[0].right)).toEqual([true, false, true]);
	});
});

test('Dar kartą in Kortelės is recorded as a wrong first answer with its grade and date', async ({ page }) => {
	await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [ACC_PL])]), 'g1');
	await start(page, { mode: 'Kortelės' });
	for (const grade of ['Dar kartą', 'Gerai']) {
		await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
		await page.getByRole('button', { name: grade }).click();
	}
	const answeredAt = await page.evaluate(() => new Date().toISOString().slice(0, 10));
	expect((await stored(page)).decks[0].cards[0].results).toEqual([{ right: false, revealed: 0, self: 'again', answeredAt }]);
});

const grades = (page: Page) => page.getByRole('group', { name: 'Kaip sekėsi?' });
const grade = (page: Page, name: string) => grades(page).getByRole('button', { name, exact: true });

test.describe('grading a checked answer', () => {
	const typedCards = (count: number) => state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL, ACC_PL, DAT_SG, gatve('singular', 0), gatve('singular', 3)].slice(0, count))]);
	const next = (page: Page) => page.locator('button.next');
	const today = (page: Page) => page.evaluate(() => new Date().toISOString().slice(0, 10));
	const resultsOf = async (page: Page, key = GEN_PL.key) => (await stored(page)).decks[0].cards.filter((card) => card.key === key)[0].results;
	const openAndStart = async (page: Page, decks: Stored, mode = 'Pratimai') => {
		await openDeck(page, decks, 'g1');
		await start(page, { order: 'Kaip kaladėje', mode });
	};

	test('offers the four grades after the check only, and a press goes on to the next card with that grade', async ({ page }) => {
		await openAndStart(page, typedCards(2));
		await expect(grades(page)).toHaveCount(0);
		await write(page, 'gatvių');
		await expect(grades(page).getByRole('button')).toHaveText(['Dar kartą', 'Sunku', 'Gerai', 'Lengva']);
		await expect(next(page)).toHaveText('Kita kortelė');
		await grade(page, 'Lengva').click();
		expect(await prompt(page)).toBe(lineOf(ACC_PL.params));
		await expect(grades(page)).toHaveCount(0);
		await finishWrite(page);
		expect(await resultsOf(page)).toEqual([{ ...RIGHT, self: 'easy', answeredAt: await today(page) }]);
	});

	test('Enter checks and Enter goes on with no grade', async ({ page }) => {
		await openAndStart(page, typedCards(2));
		await page.getByRole('textbox').fill('gatvių');
		await page.keyboard.press('Enter');
		await expect(next(page)).toBeFocused();
		await page.keyboard.press('Enter');
		expect(await prompt(page)).toBe(lineOf(ACC_PL.params));
		await finishWrite(page);
		expect(await resultsOf(page)).toEqual([{ ...RIGHT, answeredAt: await today(page) }]);
	});

	test('by keyboard: from the next button, Tab goes through the grades in their order', async ({ page }) => {
		await openAndStart(page, typedCards(2));
		await page.getByRole('textbox').fill('gatvių');
		await page.keyboard.press('Enter');
		await page.keyboard.press('Tab');
		await expect(grade(page, 'Dar kartą')).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(grade(page, 'Sunku')).toBeFocused();
		await page.keyboard.press('Enter');
		expect(await prompt(page)).toBe(lineOf(ACC_PL.params));
		await finishWrite(page);
		expect(await resultsOf(page)).toEqual([{ ...RIGHT, self: 'hard', answeredAt: await today(page) }]);
	});

	test('a typing slip graded Gerai does not come back and counts as right first time, though the result says what the check found', async ({ page }) => {
		await openAndStart(page, typedCards(5));
		await write(page, 'gatviu');
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: gãtvių');
		await grade(page, 'Gerai').click();
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 4 iš 5');
		await finishWrite(page);
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 5 iš 5');
		await expect(page.locator('.summary li').first()).toContainText('Bandymų: 1');
		await expect(page.getByRole('button', { name: 'Eksportuoti klaidas į Anki' })).toHaveCount(0);
		expect(await resultsOf(page)).toEqual([{ ...WRONG, self: 'good', answeredAt: await today(page) }]);
	});

	test('a right answer graded Dar kartą comes back 3 cards later and is not right first time', async ({ page }) => {
		await openAndStart(page, typedCards(5));
		await write(page, 'gatvių');
		await expect(page.locator('.result')).toHaveText('Teisingai!');
		await grade(page, 'Dar kartą').click();
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 5 iš 5');
		for (let i = 0; i < 3; i++) {
			const card = formOf(await prompt(page));
			expect(card.key).not.toBe(GEN_PL.key);
			await write(page, plain(card.forms[0]));
			await next(page).click();
		}
		expect(await prompt(page)).toBe(lineOf(GEN_PL.params));
		await finishWrite(page);
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 4 iš 5');
		await expect(page.getByRole('button', { name: 'Eksportuoti klaidas į Anki' })).toBeVisible();
	});

	test('the last card graded Dar kartą is shown again and the session goes on', async ({ page }) => {
		await openAndStart(page, typedCards(1));
		await write(page, 'gatvių');
		await expect(next(page)).toHaveText('Rezultatas');
		await grade(page, 'Dar kartą').click();
		await expect(page.locator('.score')).toHaveCount(0);
		expect(await prompt(page)).toBe(lineOf(GEN_PL.params));
		await expect(page.getByRole('textbox')).toHaveValue('');
	});

	test('a guessed option graded Dar kartą comes back', async ({ page }) => {
		await openAndStart(page, state('g1', [deck('g1', 'G', '2026-12-01', [CHOSEN_GEN_PL, ACC_PL])]));
		await option(page, 'gãtvių').click();
		await expect(next(page)).toBeFocused();
		await grade(page, 'Dar kartą').click();
		await expect(page.getByRole('textbox')).toBeVisible();
		await write(page, 'gatves');
		await next(page).click();
		await expect(option(page, 'gãtvių')).toBeEnabled();
	});

	test('a tab closed before grading keeps what the check found', async ({ page }) => {
		await openAndStart(page, typedCards(2));
		await write(page, 'gatviu');
		await page.reload();
		await page.getByRole('button', { name: 'Tęsti' }).click();
		expect(await prompt(page)).toBe(lineOf(ACC_PL.params));
		await finishWrite(page);
		expect(await resultsOf(page)).toEqual([{ ...WRONG, answeredAt: await today(page) }]);
	});

	test('a grade at the second attempt lets the card pass but is not recorded', async ({ page }) => {
		await openAndStart(page, typedCards(1));
		await write(page, 'x');
		await next(page).click();
		await write(page, 'gatvių');
		await grade(page, 'Lengva').click();
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 0 iš 1');
		expect(await resultsOf(page)).toEqual([{ ...WRONG, answeredAt: await today(page) }]);
	});

	test('a word of the hint changed after the check keeps the answer to be graded', async ({ page }) => {
		await openAndStart(page, typedCards(1));
		await write(page, 'gatviu');
		await chooseWord(page, 'be', 'nėra');
		await grade(page, 'Gerai').click();
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 1 iš 1');
	});

	test('in Kortelės, Sunku and Lengva count as right, with the focus on Gerai after the reveal', async ({ page }) => {
		await openAndStart(page, typedCards(2), 'Kortelės');
		for (const name of ['Sunku', 'Lengva']) {
			await expect(grades(page)).toHaveCount(0);
			await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
			await expect(grades(page).getByRole('button')).toHaveText(['Dar kartą', 'Sunku', 'Gerai', 'Lengva']);
			await expect(grade(page, 'Gerai')).toBeFocused();
			await grade(page, name).click();
		}
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 2 iš 2');
		const answeredAt = await today(page);
		expect(await resultsOf(page)).toEqual([{ ...RIGHT, self: 'hard', answeredAt }]);
		expect(await resultsOf(page, ACC_PL.key)).toEqual([{ ...RIGHT, self: 'easy', answeredAt }]);
	});

	test('a new card graded Lengva is Išmokta after one session, and one graded Gerai has no mark', async ({ page }) => {
		await openAndStart(page, typedCards(2));
		await write(page, 'gatvių');
		await grade(page, 'Lengva').click();
		await write(page, 'gatves');
		await grade(page, 'Gerai').click();
		await page.getByRole('button', { name: 'Atgal į kaladę' }).click();
		await expect(page.getByRole('table').locator('tbody td:nth-child(3)')).toHaveText(['Išmokta', '']);
	});

	test('at 320 CSS pixels the grades stand with equal gaps and nothing scrolls sideways', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 568 });
		await openAndStart(page, typedCards(1));
		await write(page, 'gatvių');
		expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
		const boxes = await Promise.all((await grades(page).getByRole('button').all()).map(async (button) => (await button.boundingBox())!));
		const gaps = boxes.slice(1).map((box, i) => Math.round(box.y > boxes[i].y ? box.y - boxes[i].y - boxes[i].height : box.x - boxes[i].x - boxes[i].width));
		expect(gaps[0]).toBeGreaterThan(0);
		expect(new Set(gaps).size).toBe(1);
		await grade(page, 'Lengva').click();
		await expect(page.locator('.score')).toBeVisible();
	});
});

const inBoxes = (form: WordFormParams, results: AnswerResult[] = []): StoredCard => ({ ...lettersCard(form), addedAt: '2026-12-01', results });
const BOXED_GEN_PL = inBoxes(GEN_PL.params);
const DERGEK: WordFormParams = { entry: 'verb/dergeti', cell: 'imperative.imperative.secondSingular', baseForm: 'dergė́ti', label: 'Liepiamoji nuosaka: tu, Vienaskaita', forms: ['dergė́k', 'dergė́ki'] };
const answerField = (page: Page) => page.getByRole('textbox', { name: 'Įrašykite formą' });
const openButton = (page: Page) => page.getByRole('button', { name: /^Rodyti (raidę|dar vieną raidę)$/ });
const openLetters = async (page: Page, times: number) => {
	for (let i = 0; i < times; i++) await openButton(page).click();
};
/** The boxes by word: `_` for an empty one, `*` after an opened letter. */
const boxes = (page: Page) =>
	page.locator('.letter-word').evaluateAll((words) =>
		words.map((word) => [...word.children].map((box) => (box.textContent || '_') + (box.classList.contains('opened') ? '*' : '')).join('')).join(' ')
	);
/** The number of the box marked as the next one, counted from 1, or null where none is drawn as marked. */
const markedBox = (page: Page) =>
	page.locator('.letter-box').evaluateAll((all) => {
		const found = all.findIndex((box) => getComputedStyle(box).outlineStyle !== 'none');
		return found < 0 ? null : found + 1;
	});
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const oneCard = (...cards: StoredCard[]) => state('g1', [deck('g1', 'G', '2026-12-01', cards)]);

test.describe('opening the answer letter by letter', () => {
	const begin = async (page: Page, ...cards: StoredCard[]) => {
		await openDeck(page, oneCard(...cards), 'g1');
		await start(page, { order: 'Kaip kaladėje' });
	};
	const resultOf = async (page: Page, key = GEN_PL.key) => (await stored(page)).decks[0].cards.filter((card) => card.key === key)[0].results.slice(-1)[0];

	test('the first press turns the field into boxes with the first letter, the next one adds the second', async ({ page }) => {
		await begin(page, GEN_PL);
		await expect(page.locator('.letter-box')).toHaveCount(0);
		await expect(answerField(page)).toHaveAttribute('placeholder', 'Linksniavimas: Kilmininkas, Daugiskaita');
		await expect(openButton(page)).toHaveText('Rodyti raidę');
		const before = await answerField(page).elementHandle();
		await openLetters(page, 1);
		expect(await boxes(page)).toBe('g*_____');
		await expect(openButton(page)).toHaveText('Rodyti dar vieną raidę');
		await expect(page.locator('p.form-label')).toHaveText('Linksniavimas: Kilmininkas, Daugiskaita');
		expect(await answerField(page).evaluate((field, old) => field === old, before)).toBe(true);
		await openLetters(page, 1);
		expect(await boxes(page)).toBe('g*a*____');
	});

	test('an opened letter has no stress mark, and a phrase has its boxes by word', async ({ page }) => {
		await begin(page, PHRASE);
		await openLetters(page, 3);
		expect(await boxes(page)).toBe('t*ų* n*____ ______');
	});

	for (const [typedText, after] of [
		['gat', 'gatv*__'],
		['gotv', 'ga*____']
	]) {
		test(`after ${typedText} was typed, the boxes hold ${after}`, async ({ page }) => {
			await begin(page, GEN_PL);
			await answerField(page).fill(typedText);
			await openLetters(page, 1);
			expect(await boxes(page)).toBe(after);
		});
	}

	test('opened letters and those before them cannot be deleted or typed over', async ({ page }) => {
		await begin(page, GEN_PL);
		await answerField(page).fill('gat');
		await openLetters(page, 1);
		await page.keyboard.press('Backspace');
		expect(await boxes(page)).toBe('gatv*__');
		await expect(answerField(page)).toHaveValue('gatv');
		await page.keyboard.type('i');
		await page.keyboard.press('Backspace');
		expect(await boxes(page)).toBe('gatv*__');
		await page.keyboard.type('i');
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.press('Backspace');
		expect(await boxes(page)).toBe('gatv*__');
		await page.keyboard.press('Home');
		await page.keyboard.type('x');
		await expect(answerField(page)).toHaveValue('gatv');
	});

	test('with the whole answer typed nothing is opened, which is said, and the answer counts in full', async ({ page }) => {
		await begin(page, GEN_PL);
		await answerField(page).fill('gatvių');
		await expect(openButton(page)).toBeEnabled();
		await openLetters(page, 1);
		await expect(page.getByText('Visos raidės jau įrašytos.')).toBeVisible();
		await expect(answerField(page)).toHaveValue('gatvių');
		await page.getByRole('button', { name: 'Tikrinti' }).click();
		await expect(page.locator('.result')).toHaveText('Teisingai!');
		await page.locator('button.next').click();
		expect(await resultOf(page)).toMatchObject(RIGHT);
	});

	test('the shorter of two forms is a whole answer too', async ({ page }) => {
		await begin(page, typed(DERGEK));
		await answerField(page).fill('dergėk');
		await openLetters(page, 1);
		await expect(page.getByText('Visos raidės jau įrašytos.')).toBeVisible();
		await expect(answerField(page)).toHaveValue('dergėk');
	});

	test('typing goes on after an opened letter with nothing else pressed, and Enter checks', async ({ page }) => {
		await begin(page, GEN_PL);
		await openLetters(page, 1);
		await expect(answerField(page)).toBeFocused();
		expect(await markedBox(page)).toBe(2);
		await page.keyboard.type('atvių');
		expect(await boxes(page)).toBe('g*atvių');
		await page.keyboard.type('s');
		await expect(answerField(page)).toHaveValue('gatvių');
		await page.keyboard.press('Enter');
		await expect(page.locator('.result')).toHaveText('Teisingai! Parodyta raidžių: 1 iš 6.');
		await expect(openButton(page)).toBeDisabled();
		await expect(page.locator('button.next')).toBeFocused();
	});

	test('a phrase is typed into its boxes without spaces or with them', async ({ page }) => {
		for (const rest of ['ųnaujųgatvių', 'ų naujų gatvių']) {
			await begin(page, PHRASE);
			await openLetters(page, 1);
			await page.keyboard.type(rest);
			expect(await boxes(page)).toBe('t*ų naujų gatvių');
			await page.keyboard.press('Enter');
			await expect(page.locator('.result')).toHaveText('Teisingai! Parodyta raidžių: 1 iš 13.');
		}
	});

	test('a press on any box lets the learner type on, and the arrow keys move the marked box', async ({ page }) => {
		await begin(page, GEN_PL);
		await openLetters(page, 2);
		await openButton(page).focus();
		expect(await markedBox(page)).toBeNull();
		const fifth = (await page.locator('.letter-box').nth(4).boundingBox())!;
		await page.mouse.click(fifth.x + fifth.width / 2, fifth.y + fifth.height / 2);
		expect(await markedBox(page)).toBe(3);
		await page.keyboard.type('t');
		expect(await boxes(page)).toBe('g*a*t___');
		const first = (await page.locator('.letter-box').first().boundingBox())!;
		await page.mouse.click(first.x + first.width / 2, first.y + first.height / 2);
		await page.keyboard.type('v');
		expect(await boxes(page)).toBe('g*a*tv__');
		await page.keyboard.press('ArrowLeft');
		await expect.poll(() => markedBox(page)).toBe(4);
	});

	test('by keyboard: Tab reaches the button after Tikrinti, the letter is announced and the focus goes back to the end of the answer', async ({ page }) => {
		await begin(page, GEN_PL);
		await page.keyboard.press('Tab');
		// [2-9] of the hint stands between the field and the buttons.
		await page.keyboard.press('Tab');
		await expect(page.getByRole('button', { name: 'Tikrinti' })).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(openButton(page)).toBeFocused();
		await page.keyboard.press('Enter');
		await openButton(page).focus();
		await page.keyboard.press(' ');
		await expect(page.getByRole('status').filter({ hasText: 'Raidė 2 iš 6: a' })).toHaveCount(1);
		await expect(answerField(page)).toBeFocused();
		expect(await answerField(page).evaluate((field: HTMLInputElement) => field.selectionStart)).toBe(2);
		await expect(answerField(page)).toHaveAccessibleDescription('Linksniavimas: Kilmininkas, Daugiskaita Raidžių: 6');
	});

	test('a keyboard that composes the whole word, as phones have, fills the boxes and keeps the opened letter', async ({ page }) => {
		await begin(page, GEN_PL);
		await openLetters(page, 1);
		const keyboard = await page.context().newCDPSession(page);
		for (const text of ['a', 'at', 'atv']) await keyboard.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
		expect(await boxes(page)).toBe('g*atv__');
		await keyboard.send('Input.insertText', { text: 'atviųs' });
		await expect(answerField(page)).toHaveValue('gatvių');
		expect(await boxes(page)).toBe('g*atvių');
	});

	test('Tab into the boxes selects nothing, so that typing goes on', async ({ page }) => {
		await begin(page, GEN_PL);
		await openLetters(page, 1);
		await page.keyboard.type('at');
		await page.keyboard.press('Tab');
		await page.keyboard.press('Shift+Tab');
		await expect(answerField(page)).toBeFocused();
		await page.keyboard.type('v');
		expect(await boxes(page)).toBe('g*atv__');
	});

	test('some letters opened: the card passes, and the deck keeps the share', async ({ page }) => {
		await begin(page, GEN_PL, ACC_PL);
		await openLetters(page, 2);
		await page.keyboard.type('tvių');
		await page.keyboard.press('Enter');
		await expect(page.locator('.result')).toHaveText('Teisingai! Parodyta raidžių: 2 iš 6.');
		await page.locator('button.next').click();
		await expect(page.locator('.decks h2')).toHaveText('Liko atsakyti: 1 iš 2');
		await finishWrite(page);
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 2 iš 2');
		expect(await resultOf(page)).toMatchObject({ right: true, revealed: 2 / 6 });
	});

	test('every letter opened: the card comes back 3 cards later with nothing opened, and is not right first time', async ({ page }) => {
		await begin(page, GEN_PL, ACC_PL, DAT_SG, gatve('singular', 0), gatve('singular', 3));
		await openLetters(page, 6);
		await page.getByRole('button', { name: 'Tikrinti' }).click();
		await expect(page.locator('.result')).toHaveText('Teisingai! Parodyta raidžių: 6 iš 6. Kortelė bus pakartota.');
		await page.locator('button.next').click();
		for (let i = 0; i < 3; i++) {
			await write(page, plain(formOf(await prompt(page)).forms[0]));
			await page.locator('button.next').click();
		}
		expect(await prompt(page)).toBe(lineOf(GEN_PL.params));
		await expect(page.locator('.letter-box')).toHaveCount(0);
		await expect(answerField(page)).toHaveValue('');
		await finishWrite(page);
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 4 iš 5');
		expect(await resultOf(page)).toMatchObject({ right: true, revealed: 1 });
	});

	test('every letter of the shorter form opened is a whole answer, and Gerai lets the card pass all the same', async ({ page }) => {
		await begin(page, typed(DERGEK));
		await answerField(page).fill('dergė');
		await openLetters(page, 1);
		expect(await boxes(page)).toBe('dergėk*_');
		await page.getByRole('button', { name: 'Tikrinti' }).click();
		await expect(page.locator('.result')).toHaveText('Teisingai! Parodyta raidžių: 1 iš 6.');
		await begin(page, GEN_PL);
		await openLetters(page, 6);
		await page.getByRole('button', { name: 'Tikrinti' }).click();
		await grade(page, 'Gerai').click();
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 1 iš 1');
	});

	test('a wrong answer says how many letters were opened out of the boxes', async ({ page }) => {
		await begin(page, GEN_PL);
		await openLetters(page, 1);
		await page.keyboard.type('atv');
		await page.keyboard.press('Enter');
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: gãtvių Parodyta raidžių: 1 iš 6.');
		const answer = (await page.locator('.result .answer').boundingBox())!;
		const note = (await page.locator('.result-note').boundingBox())!;
		expect(note.y).toBeGreaterThanOrEqual(answer.y + answer.height - 1);
		await expect(page.locator('.comparison')).toBeVisible();
	});

	test('opened letters stay when a word of the hint changes, and are gone after the tab was closed', async ({ page }) => {
		await begin(page, ACC_PL, GEN_PL);
		await write(page, 'gatves');
		await page.locator('button.next').click();
		await openLetters(page, 2);
		await chooseWord(page, 'be', 'nėra');
		expect(await boxes(page)).toBe('g*a*____');
		await page.reload();
		await page.getByRole('button', { name: 'Tęsti' }).click();
		await expect(answerField(page)).toHaveValue('');
		await expect(page.locator('.letter-box')).toHaveCount(0);
		await expect(openButton(page)).toHaveText('Rodyti raidę');
	});

	test('a choice card and Kortelės have no button that opens a letter', async ({ page }) => {
		await begin(page, CHOSEN_GEN_PL);
		await expect(optionGroup(page)).toBeVisible();
		await expect(openButton(page)).toHaveCount(0);
		await openDeck(page, oneCard(GEN_PL), 'g1');
		await start(page, { mode: 'Kortelės' });
		await expect(page.getByRole('button', { name: 'Rodyti atsakymą' })).toBeVisible();
		await expect(openButton(page)).toHaveCount(0);
	});

	test('half of the letters opened in two sessions marks the card Sunki', async ({ page }) => {
		await openDeck(page, oneCard(typed(GEN_PL.params, [{ right: true, revealed: 0.5 }])), 'g1');
		await start(page);
		await openLetters(page, 3);
		await page.keyboard.type('vių');
		await page.keyboard.press('Enter');
		await page.locator('button.next').click();
		await page.getByRole('button', { name: 'Atgal į kaladę' }).click();
		await expect(page.getByRole('table').locator('tbody td:nth-child(3)')).toHaveText(['Sunki']);
	});

	const STATES = typed({
		entry: 'noun/jungtines-amerikos-valstijos',
		cell: 'declension.plural.instrumental',
		baseForm: 'Jungtìnės Amèrikos Valstìjos',
		label: 'Linksniavimas: Įnagininkas, Daugiskaita',
		forms: ['Jungtìnėmis Amèrikos Valstìjomis']
	});
	const LONG_WORD = typed({
		entry: 'adjective/liuksemburgietiskas',
		cell: 'superlative.feminine.plural.instrumental',
		baseForm: 'liuksemburgiẽtiškas',
		label: 'Aukščiausiasis laipsnis: Įnagininkas, Moteriškoji giminė, Daugiskaita',
		forms: ['liuksemburgietiškiáusiomis']
	});
	for (const [name, card, words] of [
		['a phrase', PHRASE, 3],
		['the longest form, of 3 words', STATES, 3],
		['the longest word, of 26 letters', LONG_WORD, 1]
	] as const) {
		test(`at 320 CSS pixels the boxes of ${name} stand evenly on the screen, with no sideways scroll`, async ({ page }) => {
			await page.setViewportSize({ width: 320, height: 640 });
			await begin(page, card);
			await openLetters(page, 1);
			await expect(page.locator('.letter-word')).toHaveCount(words);
			expect(await overflow(page)).toBeLessThanOrEqual(0);
			const rects = await page.locator('.letter-word').evaluateAll((all) => all.map((word) => [...word.children].map((box) => box.getBoundingClientRect().toJSON() as DOMRect)));
			const gaps = new Set<number>();
			for (const row of rects) {
				for (const box of row) {
					expect(box.left).toBeGreaterThanOrEqual(0);
					expect(box.right).toBeLessThanOrEqual(320);
				}
				row.slice(1).forEach((box, i) => gaps.add(Math.round(box.top > row[i].top ? box.top - row[i].bottom : box.left - row[i].right)));
			}
			expect([...gaps]).toEqual([4]);
		});
	}
});

test.describe('a card answered in boxes', () => {
	const begin = async (page: Page, mode = 'Pratimai') => {
		await openDeck(page, oneCard(BOXED_GEN_PL), 'g1');
		await start(page, { mode });
	};

	test('shows 6 empty boxes and the label from the start, and a right answer counts no opened letter', async ({ page }) => {
		await begin(page);
		expect(await boxes(page)).toBe('______');
		await expect(page.locator('p.form-label')).toHaveText('Linksniavimas: Kilmininkas, Daugiskaita');
		await expect(answerField(page)).toHaveAccessibleDescription('Linksniavimas: Kilmininkas, Daugiskaita Raidžių: 6');
		await expect(answerField(page)).toBeFocused();
		await expect(page.getByRole('textbox')).toHaveCount(1);
		expect(await markedBox(page)).toBe(1);
		await page.keyboard.type('gatvių');
		await page.keyboard.press('Enter');
		await expect(page.locator('.result')).toHaveText('Teisingai!');
		await page.locator('button.next').click();
		expect((await stored(page)).decks[0].cards[0].results).toMatchObject([RIGHT]);
	});

	test('answered wrong shows the right form and the comparison', async ({ page }) => {
		await begin(page);
		await page.keyboard.type('gatviu');
		await page.keyboard.press('Enter');
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: gãtvių');
		await expect(page.locator('.comparison .wrong')).toHaveText('u');
		await expect(page.locator('.comparison .missing')).toHaveText('ų');
	});

	test('with forms of different length has the boxes of the longest and takes the shorter', async ({ page }) => {
		await openDeck(page, oneCard(inBoxes(DERGEK)), 'g1');
		await start(page);
		expect(await boxes(page)).toBe('_______');
		await page.keyboard.type('dergėk');
		await page.keyboard.press('Enter');
		await expect(page.locator('.result')).toHaveText('Teisingai!');
	});

	test('in Kortelės shows no boxes, and its form after the reveal', async ({ page }) => {
		await begin(page, 'Kortelės');
		expect(await prompt(page)).toBe('gãtvė — be ___ [2-9]');
		await expect(page.locator('.letter-box')).toHaveCount(0);
		await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
		await expect(page.locator('.answer')).toHaveText('gãtvių');
	});

	test('stands beside a typed and a choice card in one session, each asked in its own way', async ({ page }) => {
		await openDeck(page, oneCard(GEN_PL, inBoxes(DAT_SG.params), CHOSEN_ACC_PL), 'g1');
		await start(page, { order: 'Kaip kaladėje' });
		await expect(page.locator('.letter-box')).toHaveCount(0);
		await write(page, 'gatvių');
		await page.locator('button.next').click();
		expect(await boxes(page)).toBe('______');
		await write(page, 'gatvei');
		await page.locator('button.next').click();
		await expect(optionGroup(page)).toBeVisible();
	});

	test('the deck page names its way of answering, in its row and in its button', async ({ page }) => {
		await openDeck(page, oneCard(GEN_PL, BOXED_GEN_PL), 'g1');
		const rows = page.getByRole('table').locator('tbody tr');
		await expect(rows).toHaveCount(2);
		await expect(rows.nth(0)).not.toContainText('Įrašyti');
		await expect(rows.nth(1)).toContainText('Įrašyti į langelius');
		await expect(page.getByRole('button', { name: 'Pašalinti: gãtvių (Linksniavimas: Kilmininkas, Daugiskaita, įrašyti į langelius)' })).toHaveCount(1);
	});
});

const stressOf = (form: WordFormParams, results: AnswerResult[] = []): StoredCard => ({ ...stressCard(form), addedAt: '2026-12-01', results });
const STRESS_GEN_PL = stressOf({ ...GEN_PL.params, gender: 'feminine' });
const galva = (cell: string, label: string, form: string): StoredCard =>
	stressOf({ entry: 'noun/galva', cell: `declension.${cell}`, baseForm: 'galvà', label: `Linksniavimas: ${label}`, forms: [form], gender: 'feminine' });
const syllables = (page: Page) => page.getByRole('group', { name: 'Paspauskite kirčiuotą skiemenį' });
const syllable = (page: Page, text: string) => syllables(page).getByRole('button', { name: text, exact: true });

test.describe('a card on the stress of a form', () => {
	const begin = async (page: Page, ...cards: StoredCard[]) => {
		await openDeck(page, oneCard(...cards), 'g1');
		await start(page, { order: 'Kaip kaladėje' });
	};

	test('shows the form without its mark in the hint, the label under it and the syllables in order', async ({ page }) => {
		await begin(page, STRESS_GEN_PL);
		expect(await prompt(page)).toBe('gatvė — be gatvių [2-9]');
		await expect(page.locator('p.form-label')).toHaveText('Linksniavimas: Kilmininkas, Daugiskaita');
		await expect(syllables(page).getByRole('button')).toHaveText(['ga', 'tvių']);
		await expect(page.getByRole('textbox')).toHaveCount(0);
		await chooseWord(page, 'be', 'nėra');
		expect(await prompt(page)).toBe('gatvė — nėra gatvių [2-9]');
	});

	test('shows no stress mark before the answer when it asks for the base form itself', async ({ page }) => {
		await begin(page, galva('singular.nominative', 'Vardininkas, Vienaskaita', 'galvà'));
		await expect(syllables(page)).toBeVisible();
		expect((await page.locator('main').innerText()).normalize('NFD')).not.toMatch(/[\u0300\u0301\u0303]/);
	});

	test('a cell without a hint shows its form after the base form', async ({ page }) => {
		await begin(page, stressOf({ entry: 'adjective/naujas', cell: 'pronominal.feminine.singular.genitive', baseForm: 'naũjas', label: 'Įvardžiuotinės formos: Kilmininkas', forms: ['naujõsios'] }));
		expect(await prompt(page)).toBe('naujas — naujosios');
		await expect(syllables(page).getByRole('button')).toHaveText(['nau', 'jo', 'sios']);
	});

	test('two cells spelled the same have different right syllables', async ({ page }) => {
		await begin(page, galva('singular.genitive', 'Kilmininkas, Vienaskaita', 'galvõs'), galva('plural.nominative', 'Vardininkas, Daugiskaita', 'gálvos'));
		expect(await prompt(page)).toBe('galva — be galvos [1]');
		await syllable(page, 'vos').click();
		await expect(page.locator('.result')).toHaveText('Teisingai!');
		await page.locator('button.next').click();
		expect(await prompt(page)).toBe('galva — čia yra galvos [2-9]');
		await syllable(page, 'gal').click();
		await expect(page.locator('.result')).toHaveText('Teisingai!');
	});

	test('pressed right shows the mark on the syllable and offers the grades', async ({ page }) => {
		await begin(page, STRESS_GEN_PL);
		await syllable(page, 'ga').click();
		await expect(page.locator('.result')).toHaveText('Teisingai!');
		await expect(syllables(page).getByRole('button')).toHaveText(['gã ✓', 'tvių']);
		await expect(page.locator('.option.wrong')).toHaveCount(0);
		for (const button of await syllables(page).getByRole('button').all()) await expect(button).toBeDisabled();
		await expect(page.locator('button.next')).toBeFocused();
		await expect(grades(page).getByRole('button')).toHaveCount(4);
	});

	test('pressed wrong marks both syllables, gives the form and comes back 3 cards later', async ({ page }) => {
		await begin(page, STRESS_GEN_PL, gatve('singular', 0), gatve('singular', 1), gatve('singular', 2), gatve('singular', 4));
		await syllable(page, 'tvių').click();
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: gãtvių');
		await expect(syllables(page).getByRole('button')).toHaveText(['gã ✓', 'tvių ✗']);
		await page.locator('button.next').click();
		for (let i = 0; i < 3; i++) {
			await expect(syllables(page)).toHaveCount(0);
			await write(page, plain(formOf(await prompt(page)).forms[0]));
			await page.locator('button.next').click();
		}
		await expect(syllables(page).getByRole('button')).toHaveText(['ga', 'tvių']);
	});

	test('with two accepted stresses takes either and shows both', async ({ page }) => {
		for (const pressed of ['ba', 'ja', 'ti']) {
			await begin(page, stressOf(ABATIJA.params));
			await syllable(page, pressed).click();
			await expect(page.locator('.result')).toHaveText(pressed === 'ti' ? 'Neteisingai. Teisingas atsakymas: abatijà, abãtija' : 'Teisingai!');
			await expect(syllables(page).getByRole('button')).toHaveText(['a', 'bã ✓', pressed === 'ti' ? 'ti ✗' : 'ti', 'jà ✓']);
		}
	});

	test('is answered by keyboard: the focus starts on the group, the right arrow twice and Enter press the second syllable', async ({ page }) => {
		await begin(page, STRESS_GEN_PL);
		await expect(syllables(page)).toBeFocused();
		await page.keyboard.press('ArrowRight');
		await page.keyboard.press('ArrowRight');
		await expect(syllable(page, 'tvių')).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('status').filter({ hasText: 'Neteisingai.' })).toBeVisible();
		await expect(page.locator('button.next')).toBeFocused();
	});

	test('is not answered by an Enter pressed twice on the card before', async ({ page }) => {
		await begin(page, GEN_PL, STRESS_GEN_PL);
		await write(page, 'gatvių');
		await expect(page.locator('button.next')).toBeFocused();
		await page.keyboard.press('Enter');
		await page.keyboard.press('Enter');
		await expect(syllable(page, 'ga')).toBeEnabled();
		await expect(page.locator('.result')).toHaveText('');
	});

	test('in Kortelės shows the form without its mark and no syllables, then the stressed form', async ({ page }) => {
		await openDeck(page, oneCard(STRESS_GEN_PL), 'g1');
		await start(page, { mode: 'Kortelės' });
		expect(await prompt(page)).toBe('gatvė — be gatvių [2-9]');
		await expect(page.locator('p.form-label')).toHaveText('Linksniavimas: Kilmininkas, Daugiskaita');
		await expect(syllables(page)).toHaveCount(0);
		await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
		await expect(page.locator('.result')).toHaveText('gãtvių');
		await expect(grades(page).getByRole('button')).toHaveCount(4);
	});

	test('the deck page names it in its row and in its button', async ({ page }) => {
		await openDeck(page, oneCard(GEN_PL, STRESS_GEN_PL), 'g1');
		await expect(page.getByRole('heading', { level: 3 })).toHaveText(['gãtvė']);
		const row = page.getByRole('table').locator('tbody tr').nth(1);
		await expect(row.locator('td').first()).toHaveText('Linksniavimas: Kilmininkas, DaugiskaitaPažymėti kirtį');
		await expect(row.locator('td.forms')).toHaveText('gãtvių');
		await page.getByRole('button', { name: 'Pašalinti: gãtvių (Linksniavimas: Kilmininkas, Daugiskaita, pažymėti kirtį)' }).click();
		expect((await stored(page)).decks[0].cards.map((card) => card.key)).toEqual([GEN_PL.key]);
	});

	const LONG_LABEL = 'Aukščiausiasis laipsnis: Įnagininkas, Moteriškoji giminė, Daugiskaita';
	for (const [name, form, count] of [
		['the form with most syllables, 9', { entry: 'adjective/internacionalinis', baseForm: 'internacionãlinis', forms: ['internacionaliniáusiomis'] }, 9],
		['the longest word, of 26 letters', { entry: 'adjective/liuksemburgietiskas', baseForm: 'liuksemburgiẽtiškas', forms: ['liuksemburgietiškiáusiomis'] }, 8],
		['gãtvių', { entry: 'noun/gatve', baseForm: 'gãtvė', forms: ['gãtvių'] }, 2]
	] as const) {
		test(`at 320 CSS pixels the syllables of ${name} stand evenly on the screen, and the answer moves none`, async ({ page }) => {
			await page.setViewportSize({ width: 320, height: 640 });
			await begin(page, stressOf({ ...form, cell: 'superlative.feminine.plural.instrumental', label: LONG_LABEL }));
			const buttons = syllables(page).getByRole('button');
			await expect(buttons).toHaveCount(count);
			const rects = () => buttons.evaluateAll((all) => all.map((button) => button.getBoundingClientRect().toJSON() as DOMRect));
			// The page scrolls to the next button after the answer, so places are compared with the group's.
			const places = () => buttons.evaluateAll((all) => all.map((button) => [(button as HTMLElement).offsetLeft, (button as HTMLElement).offsetTop, (button as HTMLElement).offsetWidth]));
			const before = await rects();
			const placesBefore = await places();
			expect(await overflow(page)).toBeLessThanOrEqual(0);
			before.forEach((box, i) => {
				expect(box.height).toBeGreaterThanOrEqual(44);
				expect(box.width).toBeGreaterThanOrEqual(44);
				expect(box.left).toBeGreaterThanOrEqual(0);
				expect(box.right).toBeLessThanOrEqual(320);
				if (!i) return;
				const last = before[i - 1];
				expect(Math.round(box.top > last.top ? box.top - last.bottom : box.left - last.right)).toBe(8);
			});
			await buttons.first().click();
			await expect(page.locator('.option.right')).toHaveCount(1);
			expect(await places()).toEqual(placesBefore);
			expect(await overflow(page)).toBeLessThanOrEqual(0);
		});
	}
});

test('without scripts a deck address says that the exercises and decks need JavaScript, with no control', async ({ browser }) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto('#/decks/k3x9q2');
	await expect(page.getByText('Pratyboms ir kaladėms reikia JavaScript.')).toBeVisible();
	await expect(page.locator('#decks')).toBeHidden();
	await expect(page.getByRole('button')).toHaveCount(0);
	await context.close();
});

for (const scheme of ['light', 'dark'] as const) {
	test.describe(`in the ${scheme} scheme, axe finds no WCAG 2.2 AA violation`, () => {
		test.beforeEach(async ({ page }) => page.emulateMedia({ colorScheme: scheme }));
		const violations = async (page: Page) => (await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

		test('on the deck list', async ({ page }) => {
			await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL]), deck('b2', 'B', '2026-11-01', [])]));
			expect(await violations(page)).toEqual([]);
		});

		test('on the deck page with marks', async ({ page }) => {
			await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [gatve('plural', 1, [true, true, true]), gatve('plural', 3, [false, false, true]), ABATIJA])]), 'g1');
			expect(await violations(page)).toEqual([]);
		});

		test('on the deck page with its menu open, its name being changed and its deletion asked about', async ({ page }) => {
			await openDeck(page, GATVE_DECK, 'g1');
			await page.getByRole('button', { name: /veiksmai$/ }).click();
			expect(await violations(page)).toEqual([]);
			await page.getByRole('button', { name: 'Pervadinti' }).click();
			expect(await violations(page)).toEqual([]);
			await deckAction(page.locator('#decks'), 'Ištrinti');
			await expect(page.locator('.confirm')).toBeVisible();
			expect(await violations(page)).toEqual([]);
		});

		test('on the deck page with an unfinished session offered', async ({ page }) => {
			await openWith(page, GATVE_DECK, '#g1');
			await start(page);
			await page.reload();
			await expect(page.getByRole('button', { name: 'Tęsti' })).toBeVisible();
			expect(await violations(page)).toEqual([]);
		});

		test('on a checked card with its numeral and its word choices open, and on the summary', async ({ page }) => {
			await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL])]), '#g1');
			await start(page);
			await page.getByRole('button', { name: '[2-9]' }).click();
			await page.getByRole('button', { name: 'be', exact: true }).click();
			await expect(page.getByRole('group', { name: 'Pasirinkite žodį' })).toBeVisible();
			expect(await violations(page)).toEqual([]);
			await page.keyboard.press('Escape');
			await write(page, 'x');
			expect(await violations(page)).toEqual([]);
			await page.locator('button.next').click();
			await write(page, 'gatvių');
			await page.locator('button.next').click();
			await expect(page.locator('.score')).toBeVisible();
			expect(await violations(page)).toEqual([]);
		});

		test('on a checked answer and a revealed flashcard with their grades', async ({ page }) => {
			const one = state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL])]);
			for (const mode of ['Pratimai', 'Kortelės']) {
				await openDeck(page, one, 'g1');
				await start(page, { mode });
				if (mode === 'Pratimai') await write(page, 'gatvių');
				else await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
				await expect(grades(page)).toBeVisible();
				expect(await violations(page)).toEqual([]);
			}
		});

		test('on a choice card before and after a wrong answer, and on the deck page with it and an unknown card', async ({ page }) => {
			const unknown: StoredCard = { key: 'x', exercise: 'translation', input: 'tap', params: {}, addedAt: '2026-12-01', results: [] };
			await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [CHOSEN_GEN_PL, unknown])]), 'g1');
			expect(await violations(page)).toEqual([]);
			await start(page);
			expect(await violations(page)).toEqual([]);
			await option(page, 'gãtvėms').click();
			expect(await violations(page)).toEqual([]);
		});

		test('on a stress card before and after a wrong answer, and on the deck page with it', async ({ page }) => {
			await openDeck(page, oneCard(STRESS_GEN_PL), 'g1');
			expect(await violations(page)).toEqual([]);
			await start(page);
			expect(await violations(page)).toEqual([]);
			await syllable(page, 'tvių').click();
			await expect(page.locator('.option.right')).toBeVisible();
			expect(await violations(page)).toEqual([]);
		});

		test('on a typed card with opened letters before and after the check, and with nothing left to open', async ({ page }) => {
			await openDeck(page, oneCard(GEN_PL, BOXED_GEN_PL), 'g1');
			await start(page, { order: 'Kaip kaladėje' });
			expect(await violations(page)).toEqual([]);
			await openLetters(page, 2);
			expect(await violations(page)).toEqual([]);
			await page.keyboard.type('tvių');
			await openLetters(page, 1);
			await expect(page.getByText('Visos raidės jau įrašytos.')).toBeVisible();
			expect(await violations(page)).toEqual([]);
			await page.getByRole('button', { name: 'Tikrinti' }).click();
			expect(await violations(page)).toEqual([]);
			await page.locator('button.next').click();
			await expect(page.locator('.letter-box')).toHaveCount(6);
			expect(await violations(page)).toEqual([]);
		});

		test('on a flashcard with its word choices open, and revealed', async ({ page }) => {
			await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL])]), '#g1');
			await start(page, { mode: 'Kortelės' });
			await page.getByRole('button', { name: 'be', exact: true }).click();
			expect(await violations(page)).toEqual([]);
			await page.keyboard.press('Escape');
			await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
			expect(await violations(page)).toEqual([]);
		});
	});
}

test('at a viewport 320 CSS pixels wide, a past card with praėjusią savaitę and its field does not make the page scroll sideways', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 568 });
	await openWith(page, state('g1', [deck('g1', 'V', '2026-12-01', PAST)]), '#g1');
	await start(page, { order: 'Kaip kaladėje' });
	await chooseWord(page, 'vakar', 'praėjusią savaitę');
	const field = page.getByRole('textbox', { name: 'Įrašykite formą' });
	await expect(field).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
	const box = (await field.boundingBox())!;
	expect(box.x + box.width).toBeLessThanOrEqual(320);
});

test('at a viewport 320 CSS pixels wide, the deck page does not scroll sideways and each word table scrolls in its own box', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 568 });
	await openDeck(page, GATVE_DECK, 'g1');
	const box = page.getByRole('region', { name: 'Kortelės: gãtvė' });
	await expect(box).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
	const last = page.getByRole('button', { name: /^Pašalinti: / }).last();
	await last.scrollIntoViewIfNeeded();
	await expect(last).toBeInViewport();
	for (const remove of await page.getByRole('button', { name: /^Pašalinti: / }).all()) {
		const size = (await remove.boundingBox())!;
		expect(size.width).toBeGreaterThanOrEqual(24);
		expect(size.height).toBeGreaterThanOrEqual(24);
	}
	await box.focus();
	await expect(box).toBeFocused();
});

const trail = (page: Page) => page.getByRole('navigation', { name: 'Naršymo kelias' });

test.describe('the breadcrumb trail', () => {
	test('of the deck list reads Pradžia / Kaladės, with Kaladės as the current page', async ({ page }) => {
		await openWith(page, GATVE_DECK);
		await expect(trail(page).getByRole('listitem')).toHaveText(['Pradžia', 'Kaladės']);
		await expect(trail(page).locator('[aria-current="page"]')).toHaveText('Kaladės');
		await expect(trail(page).getByRole('link', { name: 'Pradžia' })).toHaveAttribute('href', '../');
	});

	test('of a deck reads Pradžia / Kaladės / <deck name>, and Kaladės leads back to the list', async ({ page }) => {
		await openWith(page, GATVE_DECK);
		await page.getByRole('link', { name: 'Gatvė ir kt.' }).click();
		await expect(trail(page).getByRole('listitem')).toHaveText(['Pradžia', 'Kaladės', 'Gatvė ir kt.']);
		await expect(trail(page).locator('[aria-current="page"]')).toHaveText('Gatvė ir kt.');
		await trail(page).getByRole('link', { name: 'Kaladės' }).click();
		await expect(page).toHaveURL(/\/practice\/#\/decks$/);
		await expect(trail(page).getByRole('listitem')).toHaveText(['Pradžia', 'Kaladės']);
	});

	test('stays the deck’s while a card is shown and on the summary', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', 'G', '2026-12-01', [gatve('plural', 1, [true, true]), ACC_PL])]), '#g1');
		await start(page);
		await expect(trail(page).getByRole('listitem')).toHaveText(['Pradžia', 'Kaladės', 'G']);
		await finishWrite(page);
		await expect(page.getByRole('button', { name: 'Atgal į kaladę' })).toBeVisible();
		await expect(trail(page).getByRole('listitem')).toHaveText(['Pradžia', 'Kaladės', 'G']);
	});

	test('a deck name with markup shows as text', async ({ page }) => {
		await openWith(page, state('g1', [deck('g1', '<b>G</b> & "K"', '2026-12-01', [GEN_PL])]), '#g1');
		await expect(trail(page).locator('[aria-current="page"]')).toHaveText('<b>G</b> & "K"');
		await expect(trail(page).locator('b')).toHaveCount(0);
	});

	test('without scripts a deck address shows the trail Pradžia / Pratybos', async ({ browser }) => {
		const context = await browser.newContext({ javaScriptEnabled: false });
		const page = await context.newPage();
		await page.goto('#/decks');
		await expect(trail(page).getByRole('listitem')).toHaveText(['Pradžia', 'Pratybos']);
		await context.close();
	});
});

test.describe('moving between the views', () => {
	test('going back from a deck page shows the deck list again', async ({ page }) => {
		await openWith(page, GATVE_DECK);
		await page.getByRole('link', { name: 'Gatvė ir kt.' }).click();
		await expect(page.locator('h1')).toHaveText('Gatvė ir kt.');
		await page.goBack();
		await expect(page).toHaveURL(/\/practice\/#\/decks$/);
		await expect(page.locator('h1')).toHaveText('Kaladės');
		await expect(page.locator('article.deck-item')).toHaveCount(1);
	});

	test('Sakinių pratybos in the menu leads from the deck list to the sentence form, which loads the sentence script alone', async ({ page }) => {
		await openWith(page, GATVE_DECK);
		const scripts: string[] = [];
		page.on('request', (request) => {
			const path = new URL(request.url()).pathname;
			if (path.startsWith('/practice/') && path.endsWith('.js')) scripts.push(path);
		});
		const menu = page.getByRole('navigation', { name: 'Svetainės meniu' });
		await menu.getByText('Pratybos', { exact: true }).click();
		await menu.getByRole('link', { name: 'Sakinių pratybos' }).click();
		await expect(page.locator('#nustatymai')).toBeVisible();
		expect(scripts).toEqual(['/practice/sentences.js']);
	});

	test('the deck list loads start.js and the deck script, and not the sentence script', async ({ page }) => {
		const scripts: string[] = [];
		page.on('request', (request) => {
			const path = new URL(request.url()).pathname;
			if (path.startsWith('/practice/') && path.endsWith('.js')) scripts.push(path);
		});
		await page.goto('#/decks');
		await expect(page.locator('#decks')).toBeVisible();
		expect(scripts).toEqual(['/practice/start.js', '/practice/decks.js']);
	});

	test('a fragment that names no view shows the sentence form and drops the fragment', async ({ page }) => {
		await page.goto('#/nera');
		await expect(page.locator('#nustatymai')).toBeVisible();
		expect(new URL(page.url()).hash).toBe('');
	});
});

test('where the browser blocks local storage, the deck list says decks cannot be kept here', async ({ page }) => {
	await page.addInitScript(() =>
		Object.defineProperty(window, 'localStorage', {
			get() {
				throw new DOMException('blocked', 'SecurityError');
			}
		})
	);
	await page.goto('#/decks');
	await expect(page.locator('#message')).toHaveText('Šioje naršyklėje kaladžių išsaugoti negalima.');
	await expect(page.locator('#decks')).toBeHidden();
});

test('at a viewport 320 CSS pixels wide, a choice card and the deck page with an unknown card do not scroll sideways, and the options stand evenly', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 568 });
	const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
	const long: StoredCard = { key: `noun/${'gatve'.repeat(12)}~stress~select-option`, exercise: 'translation', input: 'tap', params: {}, addedAt: '2026-12-01', results: [] };
	await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [CHOSEN_GEN_PL, long])]), 'g1');
	expect(await overflow()).toBeLessThanOrEqual(0);
	await start(page);
	await expect(optionGroup(page)).toBeVisible();
	expect(await overflow()).toBeLessThanOrEqual(0);
	const boxes = await Promise.all((await optionGroup(page).getByRole('button').all()).map(async (button) => (await button.boundingBox())!));
	const gaps = boxes.slice(1).map((box, i) => Math.round(box.y - boxes[i].y - boxes[i].height));
	expect(gaps[0]).toBeGreaterThan(0);
	expect(new Set(gaps).size).toBe(1);
});
