import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { check, compare, type Exercise as Sentence } from 'lt-sentence';
import { describe, expect, test } from 'vitest';

import * as exercises from '../../app/exercises';
import { wordForm } from '../../app/exercises/word-form';
import type { AnyExercise } from '../../app/practice/exercise';
import { FIRST_WORDS, promptText, type SelectOptionTask } from '../../app/practice/task';
import type { NewCard } from '../../shared/decks/cards';
import { choiceCard, lettersCard, typedCard, type WordFormParams } from '../../shared/decks/word-form';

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
