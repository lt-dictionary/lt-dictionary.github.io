import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { check, compare, type Exercise as Sentence } from 'lt-sentence';
import { describe, expect, test } from 'vitest';

import * as exercises from '../../app/exercises';
import { stress } from '../../app/exercises/stress';
import { wordForm } from '../../app/exercises/word-form';
import type { AnyExercise } from '../../app/practice/exercise';
import { AS_STORED, FIRST_WORDS, firstWords, promptText, type SelectOptionTask } from '../../app/practice/task';
import type { NewCard } from '../../shared/decks/cards';
import { choiceCard, type Forms, lettersCard, stressCard, typedCard, type WordFormParams } from '../../shared/decks/word-form';
import { withoutStress } from '../../shared/spelling';

const PLAIN = firstWords({ ...AS_STORED, spell: withoutStress });

const FOLDER = resolve(__dirname, '../../app/exercises');

/** The files of the folder that define an exercise the list does not export. */
async function missing(files: string[], listed: AnyExercise[]): Promise<string[]> {
	const found: string[] = [];
	for (const file of files) {
		const defined = Object.values((await import(`${FOLDER}/${file}`)) as Record<string, AnyExercise>);
		if (!defined.some((exercise) => listed.includes(exercise))) found.push(`${file} is not exported from exercises/index.ts`);
	}
	return found;
}
const repeated = (listed: AnyExercise[]) => listed.map(({ id }) => id).filter((id, i, ids) => ids.indexOf(id) < i);

describe('the list of exercises', () => {
	const listed: AnyExercise[] = Object.values(exercises);
	const files = readdirSync(FOLDER, { withFileTypes: true }).filter((file) => file.isFile() && file.name !== 'index.ts').map((file) => file.name);

	test('exports the exercise of every file of its folder', async () => {
		expect(files).toContain('word-form.ts');
		expect(await missing(files, listed)).toEqual([]);
	});

	test('names a file left out', async () => {
		expect(await missing(files, [])).toContain('word-form.ts is not exported from exercises/index.ts');
	});

	test('has each id once', () => {
		expect(repeated(listed)).toEqual([]);
		expect(repeated([...listed, { ...wordForm }])).toEqual(['word-form']);
	});
});

const FORM: WordFormParams = { entry: 'noun/abatija', cell: 'declension.singular.nominative', baseForm: 'abatijà', label: 'Linksniavimas: Vardininkas, Vienaskaita', forms: ['abatijà', 'abãtija'], gender: 'feminine' };
const PHRASE: WordFormParams = {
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
};
const open = (card: NewCard) => wordForm.open({ ...card, addedAt: '2026-12-24', results: [] })!;

describe('a form of a word', () => {
	test('has the cards the entry pages make', () => {
		expect(wordForm.inputs.write.card(FORM)).toEqual(typedCard(FORM));
		expect(wordForm.inputs.write.card(PHRASE)).toEqual(typedCard(PHRASE));
		expect(wordForm.inputs.letters.card(FORM)).toEqual(lettersCard(FORM));
		expect(wordForm.inputs.choose.card({ ...FORM, wrong: ['abatìjos'] })).toEqual(choiceCard(FORM, ['abatìjos']));
	});

	test('answered by choosing offers one right option, its first form, and the wrong ones', () => {
		const card = open(choiceCard(FORM, ['abatìjos', 'abatìjai']));
		const task = card.show(FIRST_WORDS).task as SelectOptionTask;
		expect(task.options).toEqual([
			{ text: 'abatijà', right: true },
			{ text: 'abatìjos', right: false },
			{ text: 'abatìjai', right: false }
		]);
		expect(task.right).toEqual(['abatijà', 'abãtija']);
	});

	test('without stress marks reads so everywhere, and gives forms that differ in their stress alone once', () => {
		const task = open(choiceCard(FORM, ['abatìjos', 'abatìjai'])).show(PLAIN).task as SelectOptionTask;
		expect(task.prompt.subject).toBe('abatija');
		expect(task.right).toEqual(['abatija']);
		expect(task.options.map(({ text }) => text)).toEqual(['abatija', 'abatijos', 'abatijai']);
		const imperative: WordFormParams = { entry: 'verb/dergeti', cell: 'imperative.imperative.secondSingular', baseForm: 'dergė́ti', label: 'Liepiamoji', forms: ['dergė́k', 'dergė́ki'] };
		expect(open(typedCard(imperative)).show(PLAIN).task.right).toEqual(['dergėk', 'dergėki']);
	});

	test('typed, in boxes and chosen is one subject in three cards', () => {
		const cards = [typedCard(FORM), lettersCard(FORM), choiceCard(FORM, ['abatìjos'])];
		expect(new Set(cards.map(({ key }) => key)).size).toBe(3);
		expect(new Set(cards.map((card) => open(card).subject)).size).toBe(1);
	});

	test('of a phrase stands under its noun and shows the phrase', () => {
		const card = open(typedCard(PHRASE));
		expect(card.row).toEqual({ group: 'noun/gatve', heading: 'gãtvė', label: PHRASE.label, answer: PHRASE.forms });
		const { prompt } = card.show(FIRST_WORDS).task;
		expect(`${prompt.subject} — ${promptText(prompt)}`).toBe('tà naujà gãtvė — be ___ [2-9]');
	});

	test('of a phrase is not asked in boxes', () => {
		expect(wordForm.open({ ...wordForm.inputs.letters.card(PHRASE), addedAt: '2026-12-24', results: [] })).toBeNull();
	});

	test('of a phrase is checked by its whole phrases as it was word by word', () => {
		const parts = [['tų̃', 'tõs'], ['naujų̃'], ['gãtvių']];
		const phrases = ['tų̃ naujų̃ gãtvių', 'tõs naujų̃ gãtvių'];
		const byWord = { answer: parts } as unknown as Sentence;
		const whole = { answer: [phrases] } as unknown as Sentence;
		for (const given of ['tų naujų gatvių', 'TOS  naujų gatvių', 'tų naujos gatvių', 'gatvių', '']) {
			expect(check(whole, given)).toBe(check(byWord, given));
			expect(compare(whole, given)).toEqual(compare(byWord, given));
		}
		expect(check(whole, 'tų naujos gatvių')).toBe(false);
	});
});

describe('the stress of a form', () => {
	const formOf = (entry: string, cell: string, baseForm: string, ...forms: Forms): WordFormParams => ({ entry, cell, baseForm, label: 'Linksniavimas', forms, gender: 'feminine' });
	const openStress = (form: WordFormParams) => stress.open({ ...stressCard(form), addedAt: '2026-12-25', results: [] });
	const taskOf = (form: WordFormParams) => openStress(form)!.show(FIRST_WORDS).task as SelectOptionTask;
	const line = ({ prompt }: SelectOptionTask) => `${prompt.subject} — ${promptText(prompt)}`;
	const GATVIU = formOf('noun/gatve', 'declension.plural.genitive', 'gãtvė', 'gãtvių');

	test('has the card the entry pages make', () => {
		expect(stress.inputs.press.card(GATVIU)).toEqual(stressCard(GATVIU));
	});

	test('shows the form without its mark, whole in the hint and by syllables, with the mark for after the answer', () => {
		const task = taskOf(GATVIU);
		expect(line(task)).toBe('gatvė — be gatvių [2-9]');
		expect(task.options).toEqual([
			{ text: 'ga', right: true, solved: 'gã' },
			{ text: 'tvių', right: false }
		]);
		expect(task.right).toEqual(['gãtvių']);
		expect(task.layout).toBe('inline');
		expect((openStress(GATVIU)!.show(PLAIN).task as SelectOptionTask).options).toEqual(task.options);
		expect(openStress(GATVIU)!.show(PLAIN).task.right).toEqual(['gãtvių']);
	});

	test('differs for two cells spelled the same', () => {
		const rightOf = (form: WordFormParams) => taskOf(form).options.map(({ text, right }) => (right ? text.toUpperCase() : text));
		const genitive = formOf('noun/galva', 'declension.singular.genitive', 'galvà', 'galvõs');
		const nominative = formOf('noun/galva', 'declension.plural.nominative', 'galvà', 'gálvos');
		expect([rightOf(genitive), rightOf(nominative)]).toEqual([['gal', 'VOS'], ['GAL', 'vos']]);
		expect([line(taskOf(genitive)), line(taskOf(nominative))]).toEqual(['galva — be galvos [1]', 'galva — čia yra galvos [2-9]']);
	});

	test('of the base form itself is not given away', () => {
		const task = taskOf(formOf('noun/galva', 'declension.singular.nominative', 'galvà', 'galvà'));
		expect(line(task)).toBe('galva — čia yra galva [1]');
		expect(line(task).normalize('NFD')).not.toMatch(/[\u0300\u0301\u0303]/);
	});

	test('with two accepted stresses is right on either syllable', () => {
		const form = formOf('noun/abatija', 'declension.singular.nominative', 'abatijà', 'abatijà', 'abãtija');
		expect(taskOf(form).options).toEqual([
			{ text: 'a', right: false },
			{ text: 'ba', right: true, solved: 'bã' },
			{ text: 'ti', right: false },
			{ text: 'ja', right: true, solved: 'jà' }
		]);
		expect(taskOf(form).right).toEqual(['abatijà', 'abãtija']);
	});

	test('leaves out a form of the cell spelled otherwise, in the task and on the deck page', () => {
		const form = formOf('verb/vaziuoti', 'conjugation.future.firstPlural', 'važiúoti', 'važiúosime', 'važiúosim');
		expect(taskOf(form).options.map(({ text }) => text)).toEqual(['va', 'žiuo', 'si', 'me']);
		expect(taskOf(form).right).toEqual(['važiúosime']);
		expect(openStress(form)!.row.answer).toEqual(['važiúosime']);
	});

	test('of a cell without a hint shows the form after the base form', () => {
		const task = taskOf(formOf('adjective/naujas', 'pronominal.feminine.singular.genitive', 'naũjas', 'naujõsios'));
		expect(task.prompt).toEqual({ subject: 'naujas', segments: [], label: 'Linksniavimas', given: 'naujosios' });
	});

	test('of one syllable or of a phrase is not asked', () => {
		expect(openStress(formOf('verb/eiti', 'imperative.imperative.secondSingular', 'eĩti', 'eĩk', 'eĩki'))).toBeNull();
		expect(stress.open({ ...stress.inputs.press.card(PHRASE), addedAt: '2026-12-25', results: [] })).toBeNull();
	});
});
