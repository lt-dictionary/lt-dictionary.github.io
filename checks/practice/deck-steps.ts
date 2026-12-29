/** Decks of `gãtvė` and the steps the checks of the decks share. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { Locator, Page } from '@playwright/test';

import { hintOf } from '../../app/exercises/support/hints';
import { AS_STORED, firstWords, promptText } from '../../app/practice/task';
import type { AnswerResult, StoredCard } from '../../shared/decks/cards';
import { choiceCard, type Forms, lettersCard, stressCard, typedCard, type WordFormParams } from '../../shared/decks/word-form';

export const KEY = 'practice-decks';
export const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

export const CASES: [string, string][] = [
	['nominative', 'Vardininkas'],
	['genitive', 'Kilmininkas'],
	['dative', 'Naudininkas'],
	['accusative', 'Galininkas'],
	['instrumental', 'Įnagininkas'],
	['locative', 'Vietininkas'],
	['vocative', 'Šauksmininkas']
];
export const FORMS: Record<string, string[]> = {
	singular: ['gãtvė', 'gãtvės', 'gãtvei', 'gãtvę', 'gatvè', 'gãtvėje', 'gãtve'],
	plural: ['gãtvės', 'gãtvių', 'gãtvėms', 'gatvès', 'gãtvėmis', 'gãtvėse', 'gãtvės']
};

export type FormCard = StoredCard & { params: WordFormParams };
export type StoredDeck = { id: string; name: string; updatedAt: string; cards: StoredCard[] };
export type Stored = { version: number; current: string | null; decks: StoredDeck[] };

export const RIGHT: AnswerResult = { right: true, revealed: 0 };
export const WRONG: AnswerResult = { right: false, revealed: 0 };
export const typed = (form: WordFormParams, results: AnswerResult[] = []): FormCard => ({ ...typedCard(form), addedAt: '2026-12-01', results });

export const gatveForm = (number: 'singular' | 'plural', i: number): WordFormParams => ({
	entry: 'noun/gatve',
	cell: `declension.${number}.${CASES[i][0]}`,
	baseForm: 'gãtvė',
	label: `Linksniavimas: ${CASES[i][1]}, ${number === 'singular' ? 'Vienaskaita' : 'Daugiskaita'}`,
	forms: [FORMS[number][i]]
});
export const gatve = (number: 'singular' | 'plural', i: number, results: boolean[] = []): FormCard =>
	typed(
		gatveForm(number, i),
		results.map((right) => (right ? RIGHT : WRONG))
	);
export const ALL_GATVE = CASES.flatMap((_, i) => [gatve('singular', i), gatve('plural', i)]);
export const GEN_PL = gatve('plural', 1);
export const ACC_PL = gatve('plural', 3);
export const DAT_SG = gatve('singular', 2);
export const VAZIUOJA = typed({
	entry: 'verb/vaziuoti',
	cell: 'conjugation.present.3',
	baseForm: 'važiúoti',
	label: 'Asmenavimas: jis / ji, Esamasis',
	forms: ['važiúoja']
});
export const ABATIJA = typed({
	entry: 'noun/abatija',
	cell: 'declension.singular.nominative',
	baseForm: 'abatijà',
	label: 'Linksniavimas: Vardininkas, Vienaskaita',
	forms: ['abatijà', 'abãtija']
});
export const PHRASE = typed({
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
export const LONG_PHRASE = typed({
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

export const deck = (id: string, name: string, updatedAt: string, cards: StoredCard[]): StoredDeck => ({ id, name, updatedAt, cards });
export const state = (current: string, decks: StoredDeck[]): Stored => ({ version: 2, current, decks });
export const GATVE_DECK = state('g1', [deck('g1', 'Gatvė ir kt.', '2026-12-01', ALL_GATVE)]);

export async function openWith(page: Page, stored: unknown, hash = ''): Promise<void> {
	await page.goto('#/decks');
	await page.evaluate(([key, value]) => {
		localStorage.clear();
		if (value !== null) localStorage.setItem(key, value);
	}, [KEY, stored === null ? null : JSON.stringify(stored)] as const);
	await page.goto(`#/decks${hash && `/${hash.slice(1)}`}`);
	await page.reload();
}

/** Stores the decks, then opens the deck page of `id`. */
export async function openDeck(page: Page, decks: unknown, id: string): Promise<void> {
	await openWith(page, decks, `#${id}`);
}

export const stored = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), KEY) as Promise<Stored>;
export const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const deckItem = (page: Page, name: string) => page.locator('article.deck-item').filter({ has: page.getByRole('heading', { name: new RegExp(`^${escapeRegExp(name)}( Dabartinė)?$`) }) });

/** Chooses an action from the menu beside a deck of the list. */
export async function deckAction(item: Locator, action: string): Promise<void> {
	await item.getByRole('button', { name: /veiksmai$/ }).click();
	await item.getByRole('button', { name: action, exact: true }).click();
}

export const shapes = (icon: string) => (icon.match(/ d="[^"]+"/g) ?? []).join('');
/** What the file of an icon draws. Playwright imports no SVG file. */
export const drawn = (name: string) => shapes(readFileSync(resolve(`shared/icons/${name}.svg`), 'utf8'));
export const iconOf = async (button: Locator) => shapes(await button.locator('svg.icon[aria-hidden="true"]').innerHTML());

export const CSV_COLUMNS = '\ufeffŽodis;Forma;Užuomina;Atsakymas;Kaip atsakyti;Žymė';

/** Starts a session over the cards the deck shown has for today, with the given mode and order. */
export async function start(page: Page, options: { mode?: string; order?: string } = {}): Promise<void> {
	if (options.mode) await page.getByRole('radio', { name: options.mode }).check();
	if (options.order) await page.getByRole('radio', { name: options.order }).check();
	await page.getByRole('button', { name: /^Pradėti/ }).click();
}

/** The card's line as text, with `___` where the answer field stands in the hint's blank. */
export const prompt = (page: Page) =>
	page.locator('p.exercise').evaluate((line) => {
		const copy = line.cloneNode(true) as HTMLElement;
		for (const field of copy.querySelectorAll('input')) field.replaceWith('___');
		return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
	});
/** As a session shows the card before any setting is changed. */
export const lineOf = (form: WordFormParams) => `${form.baseForm} — ${promptText({ subject: form.baseForm, segments: hintOf(form, firstWords({ ...AS_STORED, questions: true })), label: form.label })}`;
export const formOf = (text: string) => {
	const card = ALL_GATVE.concat(ABATIJA).filter(({ params }) => text === lineOf(params))[0];
	return { key: card.key, forms: card.params.forms };
};

export async function write(page: Page, given: string): Promise<void> {
	await page.getByRole('textbox', { name: 'Įrašykite formą' }).fill(given);
	await page.getByRole('button', { name: 'Tikrinti' }).click();
}

export const plain = (text: string) => text.normalize('NFD').replace(/[̀́̃]/g, '').normalize('NFC');

/** Answers every card of a write session right until none is left, except `wrongOnce` the first time it comes. */
export async function finishWrite(page: Page, wrongOnce: string[] = []): Promise<void> {
	const missed = new Set<string>();
	while (await page.locator('p.exercise').count()) {
		const card = formOf(await prompt(page));
		const wrong = wrongOnce.includes(card.key) && !missed.has(card.key);
		if (wrong) missed.add(card.key);
		await write(page, wrong ? 'x' : plain(card.forms[0]));
		await automatic(page).click();
	}
}

/** Opens the word of the hint and chooses `word` from its set. */
export async function chooseWord(page: Page, shown: string, word: string): Promise<void> {
	await page.getByRole('button', { name: shown, exact: true }).click();
	await page.getByRole('group', { name: 'Pasirinkite žodį' }).getByRole('button', { name: word, exact: true }).click();
}

export const chosen = (form: WordFormParams, wrong: Forms, results: AnswerResult[] = []): StoredCard => ({ ...choiceCard(form, wrong), addedAt: '2026-12-01', results });
export const CHOSEN_GEN_PL = chosen({ ...GEN_PL.params, gender: 'feminine' }, ['gãtvėms', 'gãtvėse', 'gãtvės']);
export const CHOSEN_ACC_PL = chosen({ ...ACC_PL.params, gender: 'feminine' }, ['gãtvėms', 'gãtvių', 'gãtvę']);
export const optionGroup = (page: Page) => page.getByRole('group', { name: 'Pasirinkite formą' });
export const option = (page: Page, text: string) => optionGroup(page).getByRole('button', { name: text, exact: true });

export const grades = (page: Page) => page.getByRole('group', { name: 'Kaip sekėsi?' });
/** A grade by its name; the time until the card is shown again follows it. */
export const grade = (page: Page, name: string) => grades(page).getByRole('button', { name: new RegExp(`^${name}, `) });
/** The grade Enter gives, the filled one. */
export const automatic = (page: Page) => page.locator('.grade.btn-primary');
/** Grades the answer `Lengva`, after which a session is done with the card, a new one too. */
export const pass = (page: Page) => grade(page, 'Lengva').click();
/** The day answers given now are recorded on: it starts at 4:00. */
export const studyDay = (page: Page) =>
	page.evaluate(() => {
		const day = new Date(Date.now() - 4 * 3600_000);
		return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
	});
/** The time each grade shows, in the grades' order. */
export const waits = (page: Page) => grades(page).locator('.wait').allTextContents();
/** A card that waits for `dueAt` with an interval of days. */
export const waiting = <Card extends StoredCard>(card: Card, dueAt: string, interval = 8): Card => ({ ...card, schedule: { interval, ease: 2.5, dueAt } });

export const inBoxes = (form: WordFormParams, results: AnswerResult[] = []): StoredCard => ({ ...lettersCard(form), addedAt: '2026-12-01', results });
export const BOXED_GEN_PL = inBoxes(GEN_PL.params);
export const DERGEK: WordFormParams = { entry: 'verb/dergeti', cell: 'imperative.imperative.secondSingular', baseForm: 'dergė́ti', label: 'Liepiamoji nuosaka: tu, Vienaskaita', forms: ['dergė́k', 'dergė́ki'] };
export const answerField = (page: Page) => page.getByRole('textbox', { name: 'Įrašykite formą' });
export const openButton = (page: Page) => page.getByRole('button', { name: /^Rodyti (raidę|dar vieną raidę)$/ });
export const openLetters = async (page: Page, times: number) => {
	for (let i = 0; i < times; i++) await openButton(page).click();
};
/** The boxes by word: `_` for an empty one, `*` after an opened letter. */
export const boxes = (page: Page) =>
	page.locator('.letter-word').evaluateAll((words) =>
		words.map((word) => [...word.children].map((box) => (box.textContent || '_') + (box.classList.contains('opened') ? '*' : '')).join('')).join(' ')
	);
/** The number of the box marked as the next one, counted from 1, or null where none is drawn as marked. */
export const markedBox = (page: Page) =>
	page.locator('.letter-box').evaluateAll((all) => {
		const found = all.findIndex((box) => getComputedStyle(box).outlineStyle !== 'none');
		return found < 0 ? null : found + 1;
	});
export const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
export const oneCard = (...cards: StoredCard[]) => state('g1', [deck('g1', 'G', '2026-12-01', cards)]);

export const stressOf = (form: WordFormParams, results: AnswerResult[] = []): StoredCard => ({ ...stressCard(form), addedAt: '2026-12-01', results });
export const STRESS_GEN_PL = stressOf({ ...GEN_PL.params, gender: 'feminine' });
export const galva = (cell: string, label: string, form: string): StoredCard =>
	stressOf({ entry: 'noun/galva', cell: `declension.${cell}`, baseForm: 'galvà', label: `Linksniavimas: ${label}`, forms: [form], gender: 'feminine' });
export const syllables = (page: Page) => page.getByRole('group', { name: 'Paspauskite kirčiuotą skiemenį' });
export const syllable = (page: Page, text: string) => syllables(page).getByRole('button', { name: text, exact: true });

export const trail = (page: Page) => page.getByRole('navigation', { name: 'Naršymo kelias' });
